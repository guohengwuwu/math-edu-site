import { Router } from 'express';
import { pool } from '../db/pool';

const router = Router();

router.get('/', async (_req, res) => {
  if (!pool) return res.json({ items: [], demo: true });

  try {
    const { rows } = await pool.query(
      'SELECT id, content, created_at FROM mistakes ORDER BY created_at DESC LIMIT 20',
    );
    res.json({ items: rows, demo: false });
  } catch {
    res.status(500).json({ error: '数据库查询失败，请检查 schema 是否已执行' });
  }
});

export default router;
