import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { authRequired } from '../services/auth';

const router = Router();
router.use(authRequired);

// GET /api/summaries — 章节总结列表（可按章/节筛选，学生只看 published）
router.get('/summaries', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const chapter = String(req.query.chapter ?? '');
  const section = String(req.query.section ?? '');
  const isTeacher = req.user?.role === 'teacher';
  try {
    const conditions = [isTeacher ? '' : "status='published'"].filter(Boolean);
    const params: unknown[] = [];
    if (/^\d+$/.test(chapter)) { params.push(chapter); conditions.push(`chapter_no = $${params.length}`); }
    if (section) { params.push(section); conditions.push(`section_no = $${params.length}`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const r = await pool.query(
      `SELECT id, chapter_no, chapter_title, section_no, section_title, core_knowledge,
              typical_examples, common_mistakes, curriculum_requirement, academic_requirement,
              core_literacy, status, updated_at
       FROM chapter_summaries ${where}
       ORDER BY chapter_no::int, split_part(section_no, '.', 1)::int, section_no`,
      params,
    );
    res.json({ items: r.rows });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询章节总结失败' });
  }
});

// GET /api/summaries/:id — 单节总结详情（含关联知识点与典型考题全文）
router.get('/summaries/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  try {
    const r = await pool.query(
      `SELECT cs.*,
              COALESCE((SELECT json_agg(json_build_object('id',kp.id::text,'code',kp.curriculum_code,'title',kp.point_title))
                        FROM knowledge_points kp WHERE kp.id = ANY(cs.knowledge_point_ids)),'[]'::json) AS points,
              COALESCE((SELECT json_agg(json_build_object('id',q.id::text,'stem',q.stem,'options',q.options,
                        'answer',q.answer,'solution',q.solution,'type',q.question_type,'score',q.score))
                        FROM questions q
                        WHERE q.id::text IN (
                          SELECT e->>'questionId' FROM jsonb_array_elements(cs.typical_examples) e
                        )),'[]'::json) AS example_questions
       FROM chapter_summaries cs WHERE cs.id = $1`,
      [req.params.id],
    );
    if (!r.rows[0]) return res.status(404).json({ error: '章节总结不存在' });
    if (r.rows[0].status !== 'published' && req.user?.role !== 'teacher') {
      return res.status(404).json({ error: '章节总结不存在' });
    }
    res.json({ summary: r.rows[0] });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询总结详情失败' });
  }
});

// GET /api/topics — 专题列表
router.get('/topics', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const isTeacher = req.user?.role === 'teacher';
  try {
    const r = await pool.query(
      `SELECT id, title, description, chapter_nos, difficulty_range, practice_config,
              cardinality(question_ids) AS question_count, status
       FROM topics ${isTeacher ? '' : "WHERE status='published'"}
       ORDER BY chapter_nos[1]::int NULLS LAST, created_at`,
    );
    res.json({ items: r.rows });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询专题失败' });
  }
});

// GET /api/topics/:id — 专题详情（含题目）
router.get('/topics/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  try {
    const t = await pool.query('SELECT * FROM topics WHERE id = $1', [req.params.id]);
    if (!t.rows[0]) return res.status(404).json({ error: '专题不存在' });
    if (t.rows[0].status !== 'published' && req.user?.role !== 'teacher') {
      return res.status(404).json({ error: '专题不存在' });
    }
    const q = await pool.query(
      `SELECT id::text, question_type, stem, options, difficulty_label, score, solution
       FROM questions WHERE id = ANY($1::uuid[]) AND status='published'`,
      [t.rows[0].question_ids],
    );
    res.json({
      topic: t.rows[0],
      questions: q.rows.map((row) => ({
        id: row.id, questionType: row.question_type, stem: row.stem, options: row.options,
        difficultyLabel: row.difficulty_label, score: row.score, solution: row.solution,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询专题详情失败' });
  }
});

// POST /api/topics/:id/practice — 以专题题目创建练习会话（复用现有答题与判分）
router.post('/topics/:id/practice', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  if (req.user?.role !== 'student') return res.status(403).json({ error: '只有学生可以开始练习' });
  const parsed = z.object({}).safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: '参数不正确' });
  try {
    const t = await pool.query('SELECT title, question_ids FROM topics WHERE id=$1 AND status=\'published\'', [req.params.id]);
    if (!t.rows[0]) return res.status(404).json({ error: '专题不存在或未发布' });
    const q = await pool.query(
      `SELECT id::text, question_type, stem, answer, options, score
       FROM questions WHERE id = ANY($1::uuid[]) AND status='published'`,
      [t.rows[0].question_ids],
    );
    if (!q.rows.length) return res.status(502).json({ error: '专题暂无可用题目' });
    // level 列受 CHECK 约束（仅 巩固/提高），专题名放在返回的 level 展示字段
    const session = await pool.query(
      `INSERT INTO practice_sessions (student_id, level) VALUES ($1,'巩固') RETURNING id`,
      [req.user.id],
    );
    const sessionId = session.rows[0].id;
    for (const item of q.rows) {
      await pool.query(
        'INSERT INTO exercises (session_id, level, content, answer, question_id) VALUES ($1,$2,$3,$4,$5)',
        [sessionId, '巩固', item.stem, item.answer, item.id],
      );
    }
    res.json({
      sessionId,
      level: `专题·${t.rows[0].title}`,
      questions: q.rows.map((item) => ({
        id: item.id, questionType: item.question_type, stem: item.stem,
        options: item.options, score: item.score, generatedByAI: false,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '创建专题练习失败' });
  }
});

export default router;
