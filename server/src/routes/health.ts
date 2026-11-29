import { Router } from 'express';
import { config } from '../config';
import { pool } from '../db/pool';

const router = Router();

router.get('/', async (_req, res) => {
  let db = 'not_configured';
  if (pool) {
    try {
      await pool.query('SELECT 1');
      db = 'ok';
    } catch {
      db = 'error';
    }
  }

  res.json({
    status: 'ok',
    db,
    ai: config.deepseekApiKey ? 'configured' : 'not_configured',
    mode: config.isDemo ? 'demo' : 'live',
  });
});

export default router;
