import { Router, type Response } from 'express';
import { pool } from '../db/pool';
import { authRequired, roleRequired } from '../services/auth';

const router = Router();
router.use(authRequired, roleRequired('teacher'));

// 阶段 5A：教师数据分析三接口（年级聚合口径）
// 冷启动时返回结构完整的空数据，前端不白屏。

function emptyResponse(res: Response, payload: Record<string, unknown>) {
  return res.json({ demo: false, ...payload });
}

// GET /api/analytics/behavior?days=30 — 学习行为指标 + 每日趋势
router.get('/behavior', async (req, res) => {
  if (!pool) return emptyResponse(res, {
    overview: { students: 0, active7d: 0, activeRate: 0, mistakes: 0, diagnoses: 0, sessions: 0, submitted: 0, submitRate: 0, examTakers: 0, examRate: 0 },
    funnel: { mistakes: 0, diagnosed: 0, withPractice: 0, submitted: 0 },
    trend: [],
  });
  const days = Math.min(90, Math.max(7, Number.parseInt(String(req.query.days ?? '30'), 10) || 30));
  try {
    const [basic, funnel, trend] = await Promise.all([
      pool.query(
        `         SELECT
           (SELECT count(*)::int FROM students) AS students,
           (SELECT count(*)::int FROM mistakes) AS mistakes,
           (SELECT count(*)::int FROM diagnoses) AS diagnoses,
           (SELECT count(*)::int FROM practice_sessions) AS sessions,
           (SELECT count(*)::int FROM practice_sessions WHERE submitted_at IS NOT NULL) AS submitted,
           (SELECT count(DISTINCT student_id)::int FROM exam_attempts WHERE submitted_at IS NOT NULL) AS exam_takers`,
      ),
      pool.query(
        `SELECT
           (SELECT count(*)::int FROM mistakes) AS mistakes,
           (SELECT count(DISTINCT mistake_id)::int FROM diagnoses) AS diagnosed,
           (SELECT count(DISTINCT diagnosis_id)::int FROM practice_sessions WHERE diagnosis_id IS NOT NULL) AS with_practice,
           (SELECT count(DISTINCT ps.diagnosis_id)::int FROM practice_sessions ps WHERE ps.diagnosis_id IS NOT NULL AND ps.submitted_at IS NOT NULL) AS submitted`,
      ),
      pool.query(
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
    ]);

    const b = basic.rows[0];
    const f = funnel.rows[0];
    const students = Number(b.students) || 0;
    // 活跃学生数需跨三张行为表去重，单独查询
    const activeR = await pool.query(
      `SELECT count(DISTINCT sid)::int AS n FROM (
         SELECT student_id AS sid FROM mistakes WHERE created_at >= now() - interval '7 days' AND student_id IS NOT NULL
         UNION SELECT student_id FROM practice_sessions WHERE created_at >= now() - interval '7 days' AND student_id IS NOT NULL
         UNION SELECT student_id FROM exam_attempts WHERE created_at >= now() - interval '7 days' AND student_id IS NOT NULL
       ) x`,
    );
    const active7d = activeR.rows[0].n;
    res.json({
      demo: false,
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
      funnel: {
        mistakes: f.mistakes,
        diagnosed: f.diagnosed,
        withPractice: f.with_practice,
        submitted: f.submitted,
      },
      trend: trend.rows,
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '行为分析查询失败' });
  }
});

// GET /api/analytics/weak-points — 班级薄弱点 Top10 / 错误分布 / 章节热力
router.get('/weak-points', async (_req, res) => {
  if (!pool) return emptyResponse(res, { weakPoints: [], errorDistribution: [], chapterHeat: [] });
  try {
    const [weak, errors, heat] = await Promise.all([
      pool.query(
        `SELECT kp.curriculum_code, kp.point_title, kp.chapter_title, kp.section_title,
                count(*)::int AS weak_students,
                ROUND(AVG(sm.mastery_level))::int AS avg_mastery
         FROM student_mastery sm JOIN knowledge_points kp ON kp.id = sm.knowledge_point_id
         WHERE sm.mastery_level < 60
         GROUP BY kp.id, kp.curriculum_code, kp.point_title, kp.chapter_title, kp.section_title
         ORDER BY weak_students DESC, avg_mastery ASC LIMIT 10`,
      ),
      pool.query(
        `SELECT error_type AS type, count(*)::int AS count
         FROM diagnoses GROUP BY error_type ORDER BY count DESC`,
      ),
      pool.query(
        `SELECT kp.chapter_no, kp.chapter_title,
                count(DISTINCT sm.student_id)::int AS students,
                ROUND(AVG(sm.mastery_level))::int AS avg_mastery,
                count(*) FILTER (WHERE sm.mastery_level < 60)::int AS weak_records
         FROM student_mastery sm JOIN knowledge_points kp ON kp.id = sm.knowledge_point_id
         GROUP BY kp.chapter_no, kp.chapter_title
         ORDER BY NULLIF(split_part(kp.chapter_no, '.', 1), '')::int NULLS LAST, kp.chapter_no`,
      ),
    ]);
    res.json({ demo: false, weakPoints: weak.rows, errorDistribution: errors.rows, chapterHeat: heat.rows });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '薄弱点分析查询失败' });
  }
});

// GET /api/analytics/exam-stats — 预测卷成绩分布（按卷）
router.get('/exam-stats', async (_req, res) => {
  if (!pool) return emptyResponse(res, { papers: [], totalAttempts: 0 });
  try {
    const r = await pool.query(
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
    const total = await pool.query('SELECT count(*)::int AS n FROM exam_attempts WHERE submitted_at IS NOT NULL');
    res.json({ demo: false, papers: r.rows, totalAttempts: total.rows[0].n });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '成绩分析查询失败' });
  }
});

export default router;
