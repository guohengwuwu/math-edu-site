import { Router } from 'express';
import { pool } from '../db/pool';
import { authRequired } from '../services/auth';

const router = Router();
router.use(authRequired);

router.get('/', async (req, res) => {
  if (!pool) return res.json({ items: [], demo: true });

  const chapter = req.query.chapter as string | undefined;
  try {
    const params: string[] = [];
    let sql = `SELECT id, chapter_no, chapter_title, section_no, section_title, point_title, curriculum_code
               FROM knowledge_points WHERE stage='高中' AND textbook='人教A版'`;
    if (chapter) {
      params.push(`%${chapter}%`);
      sql += ` AND (chapter_no LIKE $1 OR chapter_title LIKE $1)`;
    }
    sql += ' ORDER BY chapter_no, section_no, point_title';
    const { rows } = await pool.query(sql, params);
    res.json({ items: rows, demo: false });
  } catch {
    res.status(500).json({ error: '知识点查询失败' });
  }
});

export default router;
