import { Router } from 'express';
import { pool } from '../db/pool';
import { authRequired } from '../services/auth';

const router = Router();
router.use(authRequired);

// GET /api/sources — 名校试题来源列表（学生只看 published；教师看全部）
router.get('/', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const isTeacher = req.user?.role === 'teacher';
  try {
    const r = await pool.query(
      `SELECT s.id, s.source_name, s.year, s.exam_name, s.source_url, s.summary,
              s.copyright_note, s.status, s.created_at,
              cardinality(s.question_ids) AS question_count
       FROM exam_sources s
       ${isTeacher ? '' : "WHERE s.status='published'"}
       ORDER BY s.year DESC, s.source_name`,
    );
    res.json({ items: r.rows });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询来源失败' });
  }
});

// GET /api/sources/:id — 来源详情（含关联题目）
router.get('/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  try {
    const s = await pool.query('SELECT * FROM exam_sources WHERE id=$1', [req.params.id]);
    if (!s.rows[0]) return res.status(404).json({ error: '来源不存在' });
    if (s.rows[0].status !== 'published' && req.user?.role !== 'teacher') {
      return res.status(404).json({ error: '来源不存在' });
    }
    const q = await pool.query(
      `SELECT id::text, question_type, stem, options, solution, score, source_detail
       FROM questions WHERE id = ANY($1::uuid[]) AND status='published'`,
      [s.rows[0].question_ids],
    );
    res.json({
      source: s.rows[0],
      questions: q.rows.map((row) => ({
        id: row.id, questionType: row.question_type, stem: row.stem, options: row.options,
        solution: row.solution, score: row.score, sourceDetail: row.source_detail,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询来源详情失败' });
  }
});

export default router;
