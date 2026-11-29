import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { authRequired } from '../services/auth';

const router = Router();
router.use(authRequired);

const createSchema = z.object({
  content: z.string().trim().min(1, '请输入错题内容').max(5000, '错题内容过长'),
  knowledgePointIds: z.array(z.string()).optional().default([]),
});

router.get('/', async (req, res) => {
  if (!pool) return res.json({ items: [], demo: true });

  const isStudent = req.user?.role === 'student';
  const studentId = isStudent ? req.user?.id : (req.query.studentId as string | undefined);
  if (!studentId) return res.status(400).json({ error: '请指定学生' });

  const errorType = req.query.errorType as string | undefined;
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  try {
    const params: (string | number)[] = [studentId];
    let sql = `SELECT m.id, m.content, m.created_at, d.id AS diagnosis_id, d.error_type, d.error_subtype
               FROM mistakes m
               LEFT JOIN LATERAL (
                 SELECT * FROM diagnoses WHERE mistake_id = m.id ORDER BY created_at DESC LIMIT 1
               ) d ON TRUE
               WHERE m.student_id = $1`;
    if (errorType) {
      params.push(errorType);
      sql += ` AND d.error_type = $${params.length}`;
    }
    params.push(limit, offset);
    sql += ` ORDER BY m.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const { rows } = await pool.query(sql, params);
    res.json({ items: rows, demo: false });
  } catch {
    res.status(500).json({ error: '错题查询失败' });
  }
});

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? '参数不正确' });
  }
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持保存错题' });
  if (req.user?.role !== 'student') return res.status(403).json({ error: '只有学生可以录入错题' });

  const { content, knowledgePointIds } = parsed.data;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const validIds = knowledgePointIds.filter((id) => uuidPattern.test(id));

  try {
    const { rows } = await pool.query(
      'INSERT INTO mistakes (student_id, content, knowledge_point_ids) VALUES ($1,$2,$3) RETURNING id, content, created_at',
      [req.user.id, content, validIds],
    );
    res.status(201).json({ mistake: rows[0] });
  } catch {
    res.status(500).json({ error: '错题保存失败' });
  }
});

router.get('/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const { id } = req.params;
  try {
    const owner = await pool.query('SELECT student_id FROM mistakes WHERE id=$1', [id]);
    if (!owner.rows[0]) return res.status(404).json({ error: '错题不存在' });
    if (req.user?.role === 'student' && req.user.id !== owner.rows[0].student_id) {
      return res.status(403).json({ error: '无权查看此错题' });
    }

    const { rows } = await pool.query(
      `SELECT m.id, m.content, m.created_at, m.knowledge_point_ids,
              (SELECT json_agg(
                 json_build_object(
                   'id', d.id,
                   'error_type', d.error_type,
                   'error_subtype', d.error_subtype,
                   'analysis', d.analysis,
                   'suggestion', d.suggestion,
                   'suggested_level', d.suggested_level,
                   'weak_point_codes', d.weak_point_codes,
                   'weak_points', COALESCE((
                     SELECT json_agg(json_build_object(
                       'id', kp.id,
                       'code', kp.curriculum_code,
                       'title', kp.point_title,
                       'requirement', kp.curriculum_requirement
                     ) ORDER BY kp.chapter_no, kp.section_no, kp.point_title)
                     FROM knowledge_points kp WHERE kp.id::text = ANY(d.weak_points)
                   ), '[]'::json)
                 ) ORDER BY d.created_at DESC
               ) FROM diagnoses d WHERE d.mistake_id = m.id) AS diagnoses
       FROM mistakes m WHERE m.id = $1`,
      [id],
    );
    res.json({ mistake: rows[0] });
  } catch {
    res.status(500).json({ error: '查询失败' });
  }
});

export default router;
