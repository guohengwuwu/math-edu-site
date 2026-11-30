// 阶段5A 端到端冒烟：注册→错题→AI诊断→练习→提交→历史快照→三接口→越权→清理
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
    // 1. 注册学生
    const uname = 'smoke5a_' + Date.now();
    const reg = await call('/auth/register', { method: 'POST', body: { displayName: uname, grade: '高一', password: 'test123456' } });
    check('注册学生', reg.status === 200 || reg.status === 201);
    const stoken = reg.data.token;

    // 2. 录错题
    const mk = await call('/mistakes', { method: 'POST', token: stoken, body: { content: '解不等式 x^2-5x+6>0 时，我得到 2<x<3，请帮我看看哪里出了问题。' } });
    check('录入错题', mk.status === 200 || mk.status === 201);
    const mistakeId = mk.data.mistake?.id;

    // 3. AI 诊断
    const dg = await call('/diagnose', { method: 'POST', token: stoken, body: { mistakeId } });
    const diagnosisId = dg.data.diagnosis?.id;
    check('AI诊断', Boolean(diagnosisId), 'errorType=' + (dg.data.diagnosis?.errorType ?? dg.data.error ?? '未知'));
    if (!diagnosisId) throw new Error('诊断失败（可能 AI 服务未恢复），中止');

    // 4. 生成练习
    const pr = await call('/practice', { method: 'POST', token: stoken, body: { diagnosisId } });
    check('生成练习', pr.status === 200 && pr.data.questions?.length > 0, '题数=' + (pr.data.questions?.length ?? 0));

    // 5. 提交前历史基线
    const before = await pool.query('SELECT count(*)::int n FROM mastery_history');

    // 6. 提交练习（解答题自评 wrong，客观题答 A）
    const answers = pr.data.questions.map((q) => ({
      questionId: q.id, answer: 'A',
      ...(q.questionType === '解答' ? { selfResult: 'wrong' } : {}),
    }));
    const sub = await call(`/practice/${pr.data.sessionId}/submit`, { method: 'POST', token: stoken, body: { answers } });
    check('练习提交', sub.status === 200, 'score=' + sub.data.score);

    // 7. 历史快照增长
    const after = await pool.query('SELECT count(*)::int n FROM mastery_history');
    check('mastery_history增长', after.rows[0].n > before.rows[0].n, `before=${before.rows[0].n} after=${after.rows[0].n}`);

    // 8. 教师登录 + 三接口
    const tl = await call('/auth/login', { method: 'POST', body: { account: 'teacher', password: 'teacher123456' } });
    check('教师登录', tl.status === 200);
    const ttoken = tl.data.token;

    const bh = await call('/analytics/behavior?days=30', { token: ttoken });
    check('behavior接口', bh.status === 200 && bh.data.overview && bh.data.funnel && bh.data.trend?.length === 30,
      `students=${bh.data.overview?.students} active7d=${bh.data.overview?.active7d}`);
    check('behavior数值正确', bh.data.overview?.mistakes >= 1 && bh.data.funnel?.mistakes >= 1);

    const wp = await call('/analytics/weak-points', { token: ttoken });
    check('weak-points接口', wp.status === 200 && Array.isArray(wp.data.weakPoints) && Array.isArray(wp.data.errorDistribution) && Array.isArray(wp.data.chapterHeat),
      `weakTop=${wp.data.weakPoints?.length} errors=${wp.data.errorDistribution?.length}`);

    const es = await call('/analytics/exam-stats', { token: ttoken });
    check('exam-stats接口', es.status === 200 && Array.isArray(es.data.papers) && es.data.papers.length >= 3,
      `papers=${es.data.papers?.length}`);

    // 9. 越权
    const forbidden = await call('/analytics/behavior', { token: stoken });
    check('学生越权403', forbidden.status === 403);

    // 汇总
    const pass = results.filter(Boolean).length;
    console.log(`==== 冒烟汇总：${pass}/${results.length} 通过 ====`);
    process.exitCode = pass === results.length ? 0 : 1;
  } catch (e) {
    console.error('SMOKE_ABORT: ' + e.message);
    process.exitCode = 1;
  } finally {
    // 清理测试学生（级联删除错题/诊断/练习/历史快照）
    try {
      const d = await pool.query("DELETE FROM students WHERE display_name LIKE 'smoke5a_%'");
      console.log('清理测试学生: ' + d.rowCount + ' 名');
    } catch (e) { console.error('清理失败: ' + e.message); }
    await pool.end().catch(() => {});
  }
})();
