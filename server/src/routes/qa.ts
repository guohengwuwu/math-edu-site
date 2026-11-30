import { Router, type Response } from 'express';
import { pool } from '../db/pool';
import { authRequired, roleRequired } from '../services/auth';
import { runInspection } from '../services/qa';

const router = Router();
router.use(authRequired, roleRequired('teacher'));

// 阶段 6A：题库质量巡检（教师专属，只报告不修改）

// POST /api/qa/run — 立即巡检并保存报告
router.post('/run', async (_req, res) => {
  if (!pool) return res.status(502).json({ error: '数据库不可用' });
  try {
    const { rules, issueCount } = await runInspection();
    const r = await pool.query(
      `INSERT INTO qa_reports (rules_result, issue_count, status, created_by)
       VALUES ($1,$2,'done','teacher') RETURNING id, run_at`,
      [JSON.stringify(rules), issueCount],
    );
    res.json({
      demo: false,
      report: { id: r.rows[0].id, runAt: r.rows[0].run_at, rules, issueCount, status: 'done' },
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '巡检执行失败' });
  }
});

// GET /api/qa/reports — 巡检报告列表（最近 20 次）
router.get('/reports', async (_req, res) => {
  if (!pool) return res.json({ demo: false, items: [] });
  try {
    const r = await pool.query(
      `SELECT id, run_at, issue_count, status FROM qa_reports ORDER BY run_at DESC LIMIT 20`,
    );
    res.json({
      demo: false,
      items: r.rows.map((x) => ({ id: x.id, runAt: x.run_at, issueCount: x.issue_count, status: x.status })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '巡检列表查询失败' });
  }
});

// GET /api/qa/reports/:id — 巡检报告详情（从快照渲染）
router.get('/reports/:id', async (req, res) => {
  if (!pool) return res.status(502).json({ error: '数据库不可用' });
  try {
    const r = await pool.query('SELECT * FROM qa_reports WHERE id = $1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: '报告不存在' });
    const x = r.rows[0];
    res.json({
      demo: false,
      report: { id: x.id, runAt: x.run_at, rules: x.rules_result, issueCount: x.issue_count, status: x.status },
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '巡检详情查询失败' });
  }
});

export default router;
