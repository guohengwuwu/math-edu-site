import { Router, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { authRequired, roleRequired } from '../services/auth';
import { askDeepSeekJSON } from '../services/ai';

const router = Router();
router.use(authRequired);

// 阶段 5A/5B：教师数据分析（年级聚合口径）+ 个人趋势 + 班级报告
// 冷启动时返回结构完整的空数据，前端不白屏。

function emptyResponse(res: Response, payload: Record<string, unknown>) {
  return res.json({ demo: false, ...payload });
}

// ---------- 公共统计查询（5B 抽出，供三个 GET 接口与报告快照复用） ----------

async function queryBehavior(days: number) {
  const [basic, funnel, trend, activeR] = await Promise.all([
    pool!.query(
      `SELECT
         (SELECT count(*)::int FROM students) AS students,
         (SELECT count(*)::int FROM mistakes) AS mistakes,
         (SELECT count(*)::int FROM diagnoses) AS diagnoses,
         (SELECT count(*)::int FROM practice_sessions) AS sessions,
         (SELECT count(*)::int FROM practice_sessions WHERE submitted_at IS NOT NULL) AS submitted,
         (SELECT count(DISTINCT student_id)::int FROM exam_attempts WHERE submitted_at IS NOT NULL) AS exam_takers`,
    ),
    pool!.query(
      `SELECT
         (SELECT count(*)::int FROM mistakes) AS mistakes,
         (SELECT count(DISTINCT mistake_id)::int FROM diagnoses) AS diagnosed,
         (SELECT count(DISTINCT diagnosis_id)::int FROM practice_sessions WHERE diagnosis_id IS NOT NULL) AS with_practice,
         (SELECT count(DISTINCT ps.diagnosis_id)::int FROM practice_sessions ps WHERE ps.diagnosis_id IS NOT NULL AND ps.submitted_at IS NOT NULL) AS submitted`,
    ),
    pool!.query(
      `WITH days AS (
         SELECT generate_series((current_date - ($1::int - 1)), current_date, interval '1 day')::date AS day
       )
       SELECT to_char(d.day, 'MM-DD') AS day,
              (SELECT count(*)::int FROM mistakes m WHERE m.created_at::date = d.day) AS mistakes,
              (SELECT count(*)::int FROM practice_sessions ps WHERE ps.created_at::date = d.day) AS sessions,
              (SELECT count(*)::int FROM exam_attempts ea WHERE ea.created_at::date = d.day) AS exams
       FROM days d ORDER BY d.day`,
      [days],
    ),
    pool!.query(
      `SELECT count(DISTINCT sid)::int AS n FROM (
         SELECT student_id AS sid FROM mistakes WHERE created_at >= now() - interval '7 days' AND student_id IS NOT NULL
         UNION SELECT student_id FROM practice_sessions WHERE created_at >= now() - interval '7 days' AND student_id IS NOT NULL
         UNION SELECT student_id FROM exam_attempts WHERE created_at >= now() - interval '7 days' AND student_id IS NOT NULL
       ) x`,
    ),
  ]);
  const b = basic.rows[0];
  const f = funnel.rows[0];
  const students = Number(b.students) || 0;
  const active7d = activeR.rows[0].n;
  return {
    overview: {
      students,
      active7d,
      activeRate: students ? Math.round((active7d / students) * 100) : 0,
      mistakes: b.mistakes,
      diagnoses: b.diagnoses,
      sessions: b.sessions,
      submitted: b.submitted,
      submitRate: b.sessions ? Math.round((b.submitted / b.sessions) * 100) : 0,
      examTakers: b.exam_takers,
      examRate: students ? Math.round((b.exam_takers / students) * 100) : 0,
    },
    funnel: { mistakes: f.mistakes, diagnosed: f.diagnosed, withPractice: f.with_practice, submitted: f.submitted },
    trend: trend.rows as { day: string; mistakes: number; sessions: number; exams: number }[],
  };
}

async function queryWeakPoints() {
  const [weak, errors, heat] = await Promise.all([
    pool!.query(
      `SELECT kp.curriculum_code, kp.point_title, kp.chapter_title, kp.section_title,
              count(*)::int AS weak_students,
              ROUND(AVG(sm.mastery_level))::int AS avg_mastery
       FROM student_mastery sm JOIN knowledge_points kp ON kp.id = sm.knowledge_point_id
       WHERE sm.mastery_level < 60
       GROUP BY kp.id, kp.curriculum_code, kp.point_title, kp.chapter_title, kp.section_title
       ORDER BY weak_students DESC, avg_mastery ASC LIMIT 10`,
    ),
    pool!.query(`SELECT error_type AS type, count(*)::int AS count FROM diagnoses GROUP BY error_type ORDER BY count DESC`),
    pool!.query(
      `SELECT kp.chapter_no, kp.chapter_title,
              count(DISTINCT sm.student_id)::int AS students,
              ROUND(AVG(sm.mastery_level))::int AS avg_mastery,
              count(*) FILTER (WHERE sm.mastery_level < 60)::int AS weak_records
       FROM student_mastery sm JOIN knowledge_points kp ON kp.id = sm.knowledge_point_id
       GROUP BY kp.chapter_no, kp.chapter_title
       ORDER BY NULLIF(split_part(kp.chapter_no, '.', 1), '')::int NULLS LAST, kp.chapter_no`,
    ),
  ]);
  return { weakPoints: weak.rows, errorDistribution: errors.rows, chapterHeat: heat.rows };
}

async function queryExamStats() {
  const r = await pool!.query(
    `SELECT p.id, p.title, p.paper_type, p.total_score,
            count(ea.id)::int AS attempts,
            count(ea.id) FILTER (WHERE ea.submitted_at IS NOT NULL)::int AS submitted,
            ROUND(AVG(ea.total_score) FILTER (WHERE ea.submitted_at IS NOT NULL))::int AS avg_score,
            count(ea.id) FILTER (WHERE ea.submitted_at IS NOT NULL AND ea.total_score < 90)::int AS below90,
            count(ea.id) FILTER (WHERE ea.submitted_at IS NOT NULL AND ea.total_score BETWEEN 90 AND 109)::int AS score90to109,
            count(ea.id) FILTER (WHERE ea.submitted_at IS NOT NULL AND ea.total_score BETWEEN 110 AND 129)::int AS score110to129,
            count(ea.id) FILTER (WHERE ea.submitted_at IS NOT NULL AND ea.total_score >= 130)::int AS score130plus
     FROM exam_papers p LEFT JOIN exam_attempts ea ON ea.paper_id = p.id
     WHERE p.status = 'published'
     GROUP BY p.id, p.title, p.paper_type, p.total_score
     ORDER BY p.paper_type, p.created_at`,
  );
  const total = await pool!.query('SELECT count(*)::int AS n FROM exam_attempts WHERE submitted_at IS NOT NULL');
  return { papers: r.rows, totalAttempts: total.rows[0].n };
}

// ---------- 5B：个人掌握度趋势（教师查任意学生 / 学生仅本人） ----------

router.get('/trend/:studentId', async (req, res) => {
  const user = req.user!;
  const studentId = String(req.params.studentId);
  if (user.role !== 'teacher' && user.id !== studentId) {
    return res.status(403).json({ error: '只能查看自己的趋势' });
  }
  if (!pool) return emptyResponse(res, { points: [] });
  const days = Math.min(90, Math.max(7, Number.parseInt(String(req.query.days ?? '30'), 10) || 30));
  try {
    // 该学生掌握度最低的 5 个知识点（确认项：固定 5 个）
    const bottom = await pool.query(
      `SELECT kp.id, kp.curriculum_code, kp.point_title, sm.mastery_level AS current
       FROM student_mastery sm JOIN knowledge_points kp ON kp.id = sm.knowledge_point_id
       WHERE sm.student_id = $1
       ORDER BY sm.mastery_level ASC, kp.curriculum_code ASC LIMIT 5`,
      [studentId],
    );
    const points = await Promise.all(
      bottom.rows.map(async (p) => {
        const [series, classAvg] = await Promise.all([
          pool!.query(
            `SELECT DISTINCT ON (recorded_at::date)
                    to_char(recorded_at::date, 'MM-DD') AS day, mastery_level AS level
             FROM mastery_history
             WHERE student_id = $1 AND knowledge_point_id = $2
               AND recorded_at >= now() - ($3::int || ' days')::interval
             ORDER BY recorded_at::date, recorded_at DESC`,
            [studentId, p.id, days],
          ),
          pool!.query(`SELECT ROUND(AVG(mastery_level))::int AS avg FROM student_mastery WHERE knowledge_point_id = $1`, [p.id]),
        ]);
        return {
          curriculumCode: p.curriculum_code,
          pointTitle: p.point_title,
          current: p.current,
          classAvg: classAvg.rows[0].avg,
          series: series.rows,
        };
      }),
    );
    res.json({ demo: false, points });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '趋势查询失败' });
  }
});

// ---------- 以下全部教师专属 ----------

router.use(roleRequired('teacher'));

// GET /api/analytics/behavior?days=30 — 学习行为指标 + 每日趋势
router.get('/behavior', async (req, res) => {
  if (!pool)
    return emptyResponse(res, {
      overview: { students: 0, active7d: 0, activeRate: 0, mistakes: 0, diagnoses: 0, sessions: 0, submitted: 0, submitRate: 0, examTakers: 0, examRate: 0 },
      funnel: { mistakes: 0, diagnosed: 0, withPractice: 0, submitted: 0 },
      trend: [],
    });
  const days = Math.min(90, Math.max(7, Number.parseInt(String(req.query.days ?? '30'), 10) || 30));
  try {
    res.json({ demo: false, ...(await queryBehavior(days)) });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '行为分析查询失败' });
  }
});

// GET /api/analytics/weak-points — 班级薄弱点 Top10 / 错误分布 / 章节热力
router.get('/weak-points', async (_req, res) => {
  if (!pool) return emptyResponse(res, { weakPoints: [], errorDistribution: [], chapterHeat: [] });
  try {
    res.json({ demo: false, ...(await queryWeakPoints()) });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '薄弱点分析查询失败' });
  }
});

// GET /api/analytics/exam-stats — 预测卷成绩分布（按卷）
router.get('/exam-stats', async (_req, res) => {
  if (!pool) return emptyResponse(res, { papers: [], totalAttempts: 0 });
  try {
    res.json({ demo: false, ...(await queryExamStats()) });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '成绩分析查询失败' });
  }
});

// ---------- 5B：班级学情报告 ----------

// AI 教学建议 schema：只输出文字建议，禁止输出任何数字
const aiAdviceSchema = z.object({
  overall: z.string().min(1).max(800),
  weakAdvice: z.array(z.string().min(1).max(400)).max(8),
  errorAdvice: z.string().min(1).max(800),
  examAdvice: z.string().min(1).max(800),
});

type ReportSnapshot = {
  generatedAt: string;
  overview: Record<string, number>;
  funnel: Record<string, number>;
  weakPoints: { curriculum_code: string; point_title: string; chapter_title: string; section_title: string; weak_students: number; avg_mastery: number }[];
  errorDistribution: { type: string; count: number }[];
  chapterHeat: { chapter_no: string; chapter_title: string; students: number; avg_mastery: number; weak_records: number }[];
  examPapers: { id: string; title: string; paper_type: string; total_score: number; attempts: number; submitted: number; avg_score: number | null; below90: number; score90to109: number; score110to129: number; score130plus: number }[];
  totalExamAttempts: number;
};

/** 组装报告统计快照：所有数字由服务端从数据库计算，AI 不参与任何数字 */
async function buildReportSnapshot(): Promise<ReportSnapshot> {
  const [behavior, weak, exam] = await Promise.all([queryBehavior(30), queryWeakPoints(), queryExamStats()]);
  return {
    generatedAt: new Date().toISOString(),
    overview: behavior.overview,
    funnel: behavior.funnel,
    weakPoints: weak.weakPoints.slice(0, 5),
    errorDistribution: weak.errorDistribution,
    chapterHeat: weak.chapterHeat,
    examPapers: exam.papers,
    totalExamAttempts: exam.totalAttempts,
  };
}

/** 基于（已有或新生成的）快照调 AI 生成教学建议；失败返回 null，不阻塞报告 */
async function generateAiSummary(snapshot: ReportSnapshot): Promise<string | null> {
  try {
    const statsText = JSON.stringify(
      {
        班级概况: snapshot.overview,
        学习闭环: snapshot.funnel,
        薄弱知识点Top5: snapshot.weakPoints,
        错误类型分布: snapshot.errorDistribution,
        章节掌握度: snapshot.chapterHeat,
        预测卷成绩: snapshot.examPapers,
      },
      null,
      1,
    );
    const advice = await askDeepSeekJSON(
      '你是一名高中数学教研组长，根据教师提供的班级学情统计数据撰写教学建议。'
        + '硬性要求：1) 只能引用给定统计中的事实，禁止编造或修改任何数字、人名、题目；'
        + '2) 不输出任何数字统计（数字由系统展示），只给定性判断与可操作建议；'
        + '3) 语言精炼专业，符合高中数学教学语境；4) 只输出 JSON，字段：'
        + '{"overall":"班级整体评价(150字内)","weakAdvice":["针对薄弱知识点逐条建议,每条60字内"],'
        + '"errorAdvice":"错误类型改进建议(150字内)","examAdvice":"预测卷备考建议(150字内)"}。',
      `班级学情统计如下：\n${statsText}`,
    );
    const parsed = aiAdviceSchema.parse(advice);
    const lines = [
      `【整体评价】${parsed.overall}`,
      '【薄弱知识点建议】',
      ...parsed.weakAdvice.map((s, i) => `${i + 1}. ${s}`),
      `【错误类型改进】${parsed.errorAdvice}`,
      `【预测卷备考】${parsed.examAdvice}`,
    ];
    return lines.join('\n');
  } catch {
    return null;
  }
}

// POST /api/analytics/reports — 生成班级报告（AI 失败不阻塞）
router.post('/reports', async (_req, res) => {
  if (!pool) return res.status(502).json({ error: '数据库不可用' });
  try {
    const snapshot = await buildReportSnapshot();
    const periodLabel = `${new Date().toLocaleDateString('sv-SE')} 快照`;
    const aiSummary = await generateAiSummary(snapshot);
    const r = await pool.query(
      `INSERT INTO class_reports (period_label, snapshot, ai_summary, created_by)
       VALUES ($1,$2,$3,$4) RETURNING id, created_at`,
      [periodLabel, JSON.stringify(snapshot), aiSummary, 'teacher'],
    );
    res.json({
      demo: false,
      report: {
        id: r.rows[0].id,
        periodLabel,
        snapshot,
        aiSummary,
        createdBy: 'teacher',
        createdAt: r.rows[0].created_at,
        aiFailed: aiSummary === null,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '报告生成失败' });
  }
});

// POST /api/analytics/reports/:id/regenerate — 基于已有快照重新生成 AI 建议
router.post('/reports/:id/regenerate', async (req, res) => {
  if (!pool) return res.status(502).json({ error: '数据库不可用' });
  try {
    const r = await pool.query('SELECT snapshot FROM class_reports WHERE id = $1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: '报告不存在' });
    const snapshot = r.rows[0].snapshot as ReportSnapshot;
    const aiSummary = await generateAiSummary(snapshot);
    if (aiSummary === null) return res.status(502).json({ error: 'AI 建议生成失败，请稍后重试' });
    await pool.query('UPDATE class_reports SET ai_summary = $1 WHERE id = $2', [aiSummary, req.params.id]);
    res.json({ demo: false, aiSummary });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '重新生成失败' });
  }
});

// GET /api/analytics/reports — 报告列表
router.get('/reports', async (_req, res) => {
  if (!pool) return emptyResponse(res, { items: [] });
  try {
    const r = await pool.query(
      `SELECT id, period_label, created_by, created_at,
              (ai_summary IS NOT NULL) AS has_ai,
              left(coalesce(ai_summary, ''), 80) AS ai_preview
       FROM class_reports ORDER BY created_at DESC LIMIT 50`,
    );
    res.json({
      demo: false,
      items: r.rows.map((x) => ({
        id: x.id, periodLabel: x.period_label, createdBy: x.created_by,
        createdAt: x.created_at, hasAi: x.has_ai, aiPreview: x.ai_preview,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '报告列表查询失败' });
  }
});

// GET /api/analytics/reports/:id — 报告详情（从快照渲染，不重算）
router.get('/reports/:id', async (req, res) => {
  if (!pool) return res.status(502).json({ error: '数据库不可用' });
  try {
    const r = await pool.query('SELECT * FROM class_reports WHERE id = $1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: '报告不存在' });
    const x = r.rows[0];
    res.json({
      demo: false,
      report: {
        id: x.id,
        periodLabel: x.period_label,
        snapshot: x.snapshot,
        aiSummary: x.ai_summary,
        createdBy: x.created_by,
        createdAt: x.created_at,
        aiFailed: x.ai_summary === null,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '报告详情查询失败' });
  }
});

export default router;
