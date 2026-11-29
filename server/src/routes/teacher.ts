import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { authRequired, roleRequired } from '../services/auth';

const router = Router();
router.use(authRequired, roleRequired('teacher'));

const questionTypes = ['单选', '多选', '填空', '解答'] as const;
const difficultyLabels = ['基础', '中档', '提高', '创新'] as const;
const sources = ['教材改编', '名校试题', '2025全国二卷', '2026全国二卷', '原创'] as const;
const statuses = ['draft', 'reviewed', 'published'] as const;

const questionSchema = z.object({
  knowledgePointIds: z.array(z.string().uuid()).default([]),
  questionType: z.enum(questionTypes),
  stem: z.string().trim().min(4, '题干过短'),
  options: z.array(z.string().trim().min(1)).nullable().optional(),
  answer: z.string().trim().min(1, '答案不能为空'),
  solution: z.string().trim().min(4, '解析过短'),
  difficulty: z.number().int().min(1).max(6),
  difficultyLabel: z.enum(difficultyLabels),
  examPointTags: z.array(z.string().trim()).default([]),
  source: z.enum(sources),
  sourceDetail: z.string().trim().nullable().optional(),
  score: z.number().int().min(1).max(100).default(5),
  timeEstimate: z.number().int().min(1).max(60).default(3),
});

type QuestionInput = z.infer<typeof questionSchema>;

function badRequest(res: Response, message: string) {
  return res.status(400).json({ error: message });
}

// 教师录入的知识点必须真实存在，避免题库出现指向空节点的脏数据
async function filterValidPointIds(ids: string[]): Promise<string[]> {
  if (!pool || ids.length === 0) return [];
  const r = await pool.query<{ id: string }>(
    'SELECT id::text AS id FROM knowledge_points WHERE id = ANY($1::uuid[])',
    [ids],
  );
  return r.rows.map((row) => row.id);
}

function validateShape(input: QuestionInput, res: Response): boolean {
  const isChoice = input.questionType === '单选' || input.questionType === '多选';
  if (isChoice && (!input.options || input.options.length < 2)) {
    badRequest(res, '选择题至少需要 2 个选项');
    return false;
  }
  if (!isChoice && input.options && input.options.length > 0) {
    badRequest(res, '填空/解答题不应带选项');
    return false;
  }
  if (input.questionType === '单选' && !/^[A-Z]$/.test(input.answer.toUpperCase())) {
    badRequest(res, '单选题答案应为 A–Z 字母');
    return false;
  }
  if (input.questionType === '多选') {
    try {
      const arr = JSON.parse(input.answer) as unknown;
      if (!Array.isArray(arr) || arr.length < 2 || arr.some((v) => typeof v !== 'string' || !/^[A-Z]$/.test(v))) {
        badRequest(res, '多选题答案应为 JSON 数组，如 ["A","B"]');
        return false;
      }
    } catch {
      badRequest(res, '多选题答案应为 JSON 数组，如 ["A","B"]');
      return false;
    }
  }
  return true;
}

const QUESTION_SELECT = `
  SELECT q.id, q.question_type, q.stem, q.options, q.answer, q.solution,
         q.difficulty, q.difficulty_label, q.exam_point_tags, q.source, q.source_detail,
         q.score, q.time_estimate, q.status, q.generated_by_ai, q.reviewed_by, q.reviewed_at,
         q.created_by, q.created_at,
         COALESCE((
           SELECT json_agg(json_build_object('id', kp.id::text, 'code', kp.curriculum_code,
                                             'title', kp.point_title, 'chapter', kp.chapter_title)
                           ORDER BY kp.chapter_no, kp.section_no, kp.point_title)
           FROM knowledge_points kp WHERE kp.id = ANY(q.knowledge_point_ids)
         ), '[]'::json) AS points
  FROM questions q`;

interface ListQuery {
  status?: string;
  difficulty?: string;
  source?: string;
  chapter?: string;
  keyword?: string;
}

function buildWhere(q: ListQuery): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, ...values: unknown[]) => {
    let rendered = sql;
    for (const value of values) {
      params.push(value);
      rendered = rendered.replace('?', `$${params.length}`);
    }
    conditions.push(rendered);
  };
  if (q.status && statuses.includes(q.status as (typeof statuses)[number])) add('q.status = ?', q.status);
  if (q.source && sources.includes(q.source as (typeof sources)[number])) add('q.source = ?', q.source);
  if (q.difficulty && /^[1-6]$/.test(q.difficulty)) add('q.difficulty = ?', Number(q.difficulty));
  if (q.chapter?.trim()) {
    add(`EXISTS (SELECT 1 FROM knowledge_points kp
          WHERE kp.id = ANY(q.knowledge_point_ids) AND kp.chapter_no = ?)`, q.chapter.trim());
  }
  if (q.keyword?.trim()) {
    const kw = `%${q.keyword.trim()}%`;
    add('(q.stem ILIKE ? OR q.solution ILIKE ?)', kw, kw);
  }
  return { clause: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

async function listQuestions(req: Request, res: Response, forcedStatus?: string) {
  if (!pool) return res.status(503).json({ error: '数据库未配置' });
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(String(req.query.pageSize ?? '20'), 10) || 20));
  const query: ListQuery = {
    status: forcedStatus ?? String(req.query.status ?? ''),
    difficulty: String(req.query.difficulty ?? ''),
    source: String(req.query.source ?? ''),
    chapter: String(req.query.chapter ?? ''),
    keyword: String(req.query.keyword ?? ''),
  };
  try {
    const { clause, params } = buildWhere(query);
    const count = await pool.query<{ total: number }>(`SELECT count(*)::int AS total FROM questions q ${clause}`, params);
    const items = await pool.query(
      `${QUESTION_SELECT} ${clause} ORDER BY q.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, (page - 1) * pageSize],
    );
    return res.json({ items: items.rows, total: count.rows[0].total, page, pageSize });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : '查询题库失败' });
  }
}

// GET /api/teacher/questions — 题库查询（章节/难度/状态/来源/关键词筛选，分页）
router.get('/questions', (req, res) => listQuestions(req, res));

// GET /api/teacher/review — 待审核列表（draft，含 AI 生成题）
router.get('/review', (req, res) => listQuestions(req, res, 'draft'));

// POST /api/teacher/questions — 新增题目（默认 draft）
router.post('/questions', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '数据库未配置' });
  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues[0]?.message ?? '参数错误');
  const input = parsed.data;
  if (!validateShape(input, res)) return;
  try {
    const ids = await filterValidPointIds(input.knowledgePointIds);
    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO questions
       (knowledge_point_ids, question_type, stem, options, answer, solution, difficulty, difficulty_label,
        exam_point_tags, source, source_detail, score, time_estimate, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft',$14) RETURNING id`,
      [ids, input.questionType, input.stem, input.options ? JSON.stringify(input.options) : null, input.answer, input.solution,
       input.difficulty, input.difficultyLabel, input.examPointTags, input.source, input.sourceDetail ?? null,
       input.score, input.timeEstimate, req.user!.displayName],
    );
    const row = await pool.query(`${QUESTION_SELECT} WHERE q.id = $1`, [inserted.rows[0].id]);
    return res.status(201).json({ question: row.rows[0] });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : '新增题目失败' });
  }
});

// PUT /api/teacher/questions/:id — 编辑题目（不改变状态）
router.put('/questions/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '数据库未配置' });
  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.issues[0]?.message ?? '参数错误');
  const input = parsed.data;
  if (!validateShape(input, res)) return;
  try {
    const ids = await filterValidPointIds(input.knowledgePointIds);
    const updated = await pool.query(
      `UPDATE questions SET
        knowledge_point_ids=$1, question_type=$2, stem=$3, options=$4, answer=$5, solution=$6,
        difficulty=$7, difficulty_label=$8, exam_point_tags=$9, source=$10, source_detail=$11,
        score=$12, time_estimate=$13, updated_at=now()
       WHERE id=$14 RETURNING id`,
      [ids, input.questionType, input.stem, input.options ? JSON.stringify(input.options) : null, input.answer, input.solution,
       input.difficulty, input.difficultyLabel, input.examPointTags, input.source, input.sourceDetail ?? null,
       input.score, input.timeEstimate, req.params.id],
    );
    if (!updated.rowCount) return res.status(404).json({ error: '题目不存在' });
    const row = await pool.query(`${QUESTION_SELECT} WHERE q.id = $1`, [req.params.id]);
    return res.json({ question: row.rows[0] });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : '编辑题目失败' });
  }
});

// PATCH /api/teacher/questions/:id/status — 状态流转，发布时自动记录审核人
router.patch('/questions/:id/status', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '数据库未配置' });
  const parsed = z.object({ status: z.enum(statuses) }).safeParse(req.body);
  if (!parsed.success) return badRequest(res, '状态须为 draft / reviewed / published');
  const status = parsed.data.status;
  try {
    const isApprove = status !== 'draft';
    const updated = await pool.query(
      `UPDATE questions SET status=$1, reviewed_by=CASE WHEN $2 THEN $3 ELSE NULL END,
         reviewed_at=CASE WHEN $2 THEN now() ELSE NULL END, updated_at=now()
       WHERE id=$4 RETURNING id`,
      [status, isApprove, req.user!.displayName, req.params.id],
    );
    if (!updated.rowCount) return res.status(404).json({ error: '题目不存在' });
    const row = await pool.query(`${QUESTION_SELECT} WHERE q.id = $1`, [req.params.id]);
    return res.json({ question: row.rows[0] });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : '状态更新失败' });
  }
});

// GET /api/teacher/insights — 学情汇总（学生列表）
router.get('/insights', async (_req, res) => {
  if (!pool) return res.status(503).json({ error: '数据库未配置' });
  try {
    const r = await pool.query(
      `SELECT s.id, s.display_name, s.grade, s.created_at,
              (SELECT count(*)::int FROM mistakes m WHERE m.student_id = s.id) AS mistakes,
              (SELECT count(*)::int FROM diagnoses d JOIN mistakes m ON m.id = d.mistake_id
               WHERE m.student_id = s.id) AS diagnoses,
              (SELECT count(*)::int FROM practice_sessions ps WHERE ps.student_id = s.id) AS sessions,
              (SELECT count(*)::int FROM practice_sessions ps WHERE ps.student_id = s.id AND ps.submitted_at IS NOT NULL) AS submitted,
              (SELECT round(avg(ps.score))::int FROM practice_sessions ps WHERE ps.student_id = s.id AND ps.submitted_at IS NOT NULL) AS avg_score,
              (SELECT max(t) FROM (
                 SELECT max(created_at) AS t FROM mistakes WHERE student_id = s.id
                 UNION ALL SELECT max(created_at) FROM practice_sessions WHERE student_id = s.id
               ) x) AS last_active
       FROM students s ORDER BY s.created_at DESC`,
    );
    return res.json({ items: r.rows });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : '查询学情失败' });
  }
});

// GET /api/teacher/insights/:studentId — 单个学生详情
router.get('/insights/:studentId', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '数据库未配置' });
  try {
    const student = await pool.query(
      'SELECT id::text, display_name, grade, created_at FROM students WHERE id = $1',
      [req.params.studentId],
    );
    if (!student.rowCount) return res.status(404).json({ error: '学生不存在' });
    const [weak, errors, mistakes, sessions] = await Promise.all([
      pool.query(
        `SELECT kp.chapter_title, kp.section_title, kp.point_title, kp.curriculum_code,
                sm.mastery_level, sm.attempt_count, sm.correct_count
         FROM student_mastery sm JOIN knowledge_points kp ON kp.id = sm.knowledge_point_id
         WHERE sm.student_id = $1 ORDER BY sm.mastery_level ASC, sm.attempt_count DESC LIMIT 12`,
        [req.params.studentId],
      ),
      pool.query(
        `SELECT d.error_type, count(*)::int AS count
         FROM diagnoses d JOIN mistakes m ON m.id = d.mistake_id
         WHERE m.student_id = $1 GROUP BY d.error_type ORDER BY count DESC`,
        [req.params.studentId],
      ),
      pool.query(
        `SELECT m.id::text, m.content, m.created_at,
                (SELECT d.error_type FROM diagnoses d WHERE d.mistake_id = m.id ORDER BY d.created_at DESC LIMIT 1) AS error_type
         FROM mistakes m WHERE m.student_id = $1 ORDER BY m.created_at DESC LIMIT 10`,
        [req.params.studentId],
      ),
      pool.query(
        `SELECT ps.id::text, ps.level, ps.score, ps.submitted_at, ps.created_at,
                (SELECT count(*)::int FROM exercises ex WHERE ex.session_id = ps.id) AS question_count
         FROM practice_sessions ps WHERE ps.student_id = $1 ORDER BY ps.created_at DESC LIMIT 10`,
        [req.params.studentId],
      ),
    ]);
    return res.json({
      student: student.rows[0],
      weakPoints: weak.rows,
      errorDistribution: errors.rows,
      recentMistakes: mistakes.rows,
      recentSessions: sessions.rows,
    });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : '查询学生详情失败' });
  }
});

export default router;
