// 阶段6A 端到端冒烟：投放脏数据→8条规则逐条命中→接口回读→越权403→清理
const { Pool } = require('pg');
require('dotenv').config({ path: require('path').resolve(process.cwd(), '.env') });
const BASE = 'http://localhost:3001/api';
const results = [];

function check(name, cond, detail = '') {
  results.push(Boolean(cond));
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

async function call(p, o = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (o.token) h.Authorization = 'Bearer ' + o.token;
  const r = await fetch(BASE + p, {
    method: o.method || 'GET', headers: h,
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  let data = null;
  try { data = await r.json(); } catch { /* ignore */ }
  return { status: r.status, data };
}

(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    // 1. 教师登录
    const tl = await call('/auth/login', { method: 'POST', body: { account: 'teacher', password: 'teacher123456' } });
    const ttoken = tl.data.token;
    check('教师登录', tl.status === 200);

    // 2. 投放脏数据（created_by='qa_smoke'，便于清理）
    const ins = await pool.query(
      `INSERT INTO questions (knowledge_point_ids, question_type, stem, options, answer, solution,
        difficulty, difficulty_label, source, score, time_estimate, status, created_by, generated_by_ai, reviewed_at, created_at)
       VALUES
        -- 规则1：单选选项缺失
        ('{}', '单选', 'QA脏数据-选项缺失题', NULL, 'A', 'qa_smoke 解析占位内容足够长', 2, '基础', '原创', 5, 3, 'draft', 'qa_smoke', false, NULL, now()),
        -- 规则2：多选答案非法（单个字母）
        ('{}', '多选', 'QA脏数据-答案非法题', '["选项甲","选项乙","选项丙","选项丁"]'::jsonb, 'A', 'qa_smoke 解析占位内容足够长', 2, '基础', '原创', 6, 3, 'draft', 'qa_smoke', false, NULL, now()),
        -- 规则3：题干重复（两条同题干）
        ('{}', '填空', 'QA脏数据-重复题干 XYZ', NULL, '1', 'qa_smoke 解析占位内容足够长', 2, '基础', '原创', 5, 3, 'draft', 'qa_smoke', false, NULL, now()),
        ('{}', '填空', 'QA脏数据-重复题干 XYZ', NULL, '1', 'qa_smoke 解析占位内容足够长', 2, '基础', '原创', 5, 3, 'draft', 'qa_smoke', false, NULL, now()),
        -- 规则4：分值异常 50 分
        ('{}', '解答', 'QA脏数据-分值异常题', NULL, '略', 'qa_smoke 解析占位内容足够长', 4, '提高', '原创', 50, 15, 'draft', 'qa_smoke', false, NULL, now()),
        -- 规则6：解析缺失（小于10字）
        ('{}', '单选', 'QA脏数据-解析缺失题', '["甲","乙","丙","丁"]'::jsonb, 'A', '略', 2, '基础', '原创', 5, 3, 'draft', 'qa_smoke', false, NULL, now()),
        -- 规则7：AI 题复核超期（发布且复核于 40 天前）
        ('{}', '单选', 'QA脏数据-AI复核超期题', '["甲","乙","丙","丁"]'::jsonb, 'A', 'qa_smoke 解析占位内容足够长', 2, '基础', '原创', 5, 3, 'published', 'qa_smoke', true, now() - interval '40 days', now()),
        -- 规则8：草稿积压（创建于 20 天前）
        ('{}', '单选', 'QA脏数据-草稿积压题', '["甲","乙","丙","丁"]'::jsonb, 'A', 'qa_smoke 解析占位内容足够长', 2, '基础', '原创', 5, 3, 'draft', 'qa_smoke', false, NULL, now() - interval '20 days')`,
    );
    check('投放8条脏数据', ins.rowCount === 8, `rows=${ins.rowCount}`);

    // 3. 立即巡检
    const run = await call('/qa/run', { method: 'POST', token: ttoken, body: {} });
    check('巡检接口200', run.status === 200, run.status !== 200 ? JSON.stringify(run.data).slice(0, 120) : '');
    const report = run.data.report;
    const byRule = {};
    (report?.rules ?? []).forEach((r) => { byRule[r.rule] = r.count; });
    check('规则1选项缺失命中', byRule.optionMissing >= 1, `count=${byRule.optionMissing}`);
    check('规则2答案非法命中', byRule.answerIllegal >= 1, `count=${byRule.answerIllegal}`);
    check('规则3题干重复命中', byRule.duplicateStems >= 1, `count=${byRule.duplicateStems}`);
    check('规则4分值异常命中', byRule.scoreAbnormal >= 1, `count=${byRule.scoreAbnormal}`);
    check('规则5未绑定命中(存量+脏数据)', byRule.kpMissing >= 1, `count=${byRule.kpMissing}`);
    check('规则6解析缺失命中', byRule.solutionMissing >= 1, `count=${byRule.solutionMissing}`);
    check('规则7AI复核超期命中', byRule.aiReviewOverdue >= 1, `count=${byRule.aiReviewOverdue}`);
    check('规则8草稿积压命中', byRule.draftStale >= 1, `count=${byRule.draftStale}`);
    check('问题总数=各规则之和', report?.issueCount === (report?.rules ?? []).reduce((s, r) => s + r.count, -0), `total=${report?.issueCount}`);

    // 4. 报告回读
    const list = await call('/qa/reports', { token: ttoken });
    check('巡检列表包含本次', list.status === 200 && list.data.items?.some((x) => x.id === report.id));
    const detail = await call(`/qa/reports/${report.id}`, { token: ttoken });
    check('巡检详情一致', detail.status === 200 && detail.data.report?.issueCount === report.issueCount &&
      detail.data.report?.rules?.length === 8);

    // 5. 越权
    const reg = await call('/auth/register', { method: 'POST', body: { displayName: 'qa_smoke_stu_' + Date.now(), grade: '高一', password: 'test123456' } });
    const stoken = reg.data.token;
    const forbidden = await call('/qa/run', { method: 'POST', token: stoken, body: {} });
    check('学生巡检403', forbidden.status === 403);

    const pass = results.filter(Boolean).length;
    console.log(`==== 冒烟汇总：${pass}/${results.length} 通过 ====`);
    process.exitCode = pass === results.length ? 0 : 1;
  } catch (e) {
    console.error('SMOKE_ABORT: ' + e.message);
    process.exitCode = 1;
  } finally {
    try {
      const d = await pool.query("DELETE FROM questions WHERE created_by='qa_smoke'");
      console.log('清理脏数据题目: ' + d.rowCount + ' 道');
      const dr = await pool.query("DELETE FROM qa_reports WHERE created_by='teacher' AND run_at > now() - interval '10 minutes'");
      console.log('清理巡检报告: ' + dr.rowCount + ' 份');
      const ds = await pool.query("DELETE FROM students WHERE display_name LIKE 'qa_smoke_stu_%'");
      console.log('清理测试学生: ' + ds.rowCount + ' 名');
    } catch (e) { console.error('清理失败: ' + e.message); }
    await pool.end().catch(() => {});
  }
})();
