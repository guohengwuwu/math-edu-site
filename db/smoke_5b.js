// 阶段5B 端到端冒烟：两次练习→趋势接口→权限矩阵→报告生成→快照一致性→AI建议→重生成→清理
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

/** 一轮完整学习：录错题→AI诊断→生成练习→提交 */
async function learnRound(token, seed) {
  const mk = await call('/mistakes', { method: 'POST', token, body: { content: `解不等式 x^2-${seed}x+${seed - 1}>0 时，我把解集写反了，请帮我诊断。` } });
  const dg = await call('/diagnose', { method: 'POST', token, body: { mistakeId: mk.data.mistake?.id } });
  const diagnosisId = dg.data.diagnosis?.id;
  if (!diagnosisId) throw new Error('诊断失败: ' + JSON.stringify(dg.data).slice(0, 120));
  const pr = await call('/practice', { method: 'POST', token, body: { diagnosisId } });
  if (!pr.data.questions?.length) throw new Error('生成练习失败: ' + JSON.stringify(pr.data).slice(0, 120));
  const answers = pr.data.questions.map((q) => ({
    questionId: q.id, answer: 'A',
    ...(q.questionType === '解答' ? { selfResult: 'wrong' } : {}),
  }));
  const sub = await call(`/practice/${pr.data.sessionId}/submit`, { method: 'POST', token, body: { answers } });
  if (sub.status !== 200) throw new Error('提交失败: ' + JSON.stringify(sub.data).slice(0, 120));
  return { diagnosisId, sessionId: pr.data.sessionId };
}

/** 规范化 JSON（键排序递归），规避 JSONB 往返后键序不同 */
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') {
    return Object.keys(v).sort().map((k) => [k, canonical(v[k])]);
  }
  return v;
}

(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  const reportIds = [];
  try {
    // 1. 注册两个学生
    const suffix = Date.now();
    const regA = await call('/auth/register', { method: 'POST', body: { displayName: `smoke5b_a_${suffix}`, grade: '高一', password: 'test123456' } });
    const regB = await call('/auth/register', { method: 'POST', body: { displayName: `smoke5b_b_${suffix}`, grade: '高一', password: 'test123456' } });
    check('注册学生A/B', (regA.status === 200 || regA.status === 201) && (regB.status === 200 || regB.status === 201));
    const stokenA = regA.data.token;
    const stokenB = regB.data.token;
    const sidA = regA.data.user?.id ?? regA.data.student?.id;
    const sidB = regB.data.user?.id ?? regB.data.student?.id;
    check('取得学生ID', Boolean(sidA) && Boolean(sidB), `A=${sidA?.slice(0, 8)}…`);

    // 2. 学生A完成两轮学习（每次提交各写一条历史快照）
    const r1 = await learnRound(stokenA, 5);
    const r2 = await learnRound(stokenA, 7);
    check('学生A两轮学习完成', Boolean(r1.sessionId) && Boolean(r2.sessionId));
    const hist = await pool.query('SELECT count(*)::int n FROM mastery_history WHERE student_id = $1', [sidA]);
    check('历史快照两轮均写入', hist.rows[0].n >= 2, `rows=${hist.rows[0].n}`);

    // 3. 教师登录
    const tl = await call('/auth/login', { method: 'POST', body: { account: 'teacher', password: 'teacher123456' } });
    const ttoken = tl.data.token;
    check('教师登录', tl.status === 200);

    // 4. 趋势接口
    const tr = await call(`/analytics/trend/${sidA}?days=30`, { token: stokenA });
    check('学生查本人趋势200', tr.status === 200 && Array.isArray(tr.data.points) && tr.data.points.length >= 1,
      `points=${tr.data.points?.length}`);
    // 趋势序列按"每日最后一条"取点；同日两次提交合并为 1 个点属设计行为
    const withSeries = tr.data.points?.filter((p) => p.series.length >= 1) ?? [];
    check('趋势序列有数据点', withSeries.length >= 1, `有${withSeries.length}个知识点序列非空`);
    check('趋势含班级平均', tr.data.points?.every((p) => p.classAvg !== undefined));

    const trB = await call(`/analytics/trend/${sidB}?days=30`, { token: stokenA });
    check('学生查他人趋势403', trB.status === 403, `status=${trB.status}`);

    const trT = await call(`/analytics/trend/${sidA}?days=30`, { token: ttoken });
    check('教师查学生趋势200', trT.status === 200);

    // 5. 报告权限
    const repForbidden = await call('/analytics/reports', { token: stokenA });
    check('学生访问报告列表403', repForbidden.status === 403);
    const repPostForbidden = await call('/analytics/reports', { method: 'POST', token: stokenA, body: {} });
    check('学生生成报告403', repPostForbidden.status === 403);

    // 6. 教师生成报告
    const studentsCount = (await pool.query('SELECT count(*)::int n FROM students')).rows[0].n;
    const mistakesCount = (await pool.query('SELECT count(*)::int n FROM mistakes')).rows[0].n;
    const gen = await call('/analytics/reports', { method: 'POST', token: ttoken, body: {} });
    check('生成报告200', gen.status === 200, gen.status !== 200 ? JSON.stringify(gen.data).slice(0, 150) : '');
    const report = gen.data.report;
    if (report) reportIds.push(report.id);
    check('快照人数与SQL一致', report?.snapshot?.overview?.students === studentsCount,
      `snapshot=${report?.snapshot?.overview?.students} sql=${studentsCount}`);
    check('快照错题数与SQL一致', report?.snapshot?.overview?.mistakes === mistakesCount,
      `snapshot=${report?.snapshot?.overview?.mistakes} sql=${mistakesCount}`);
    check('AI建议已生成', typeof report?.aiSummary === 'string' && report.aiSummary.length > 20,
      `len=${report?.aiSummary?.length ?? 0}`);
    check('periodLabel自动格式', /^\d{4}-\d{2}-\d{2} 快照$/.test(report?.periodLabel ?? ''), report?.periodLabel);
    check('AI建议不含编造数字标记', !report?.aiSummary || !/undefined|null/.test(report.aiSummary));

    // 7. 报告列表与详情
    const list = await call('/analytics/reports', { token: ttoken });
    check('报告列表包含新报告', list.status === 200 && list.data.items?.some((x) => x.id === report.id),
      `items=${list.data.items?.length}`);

    const detail = await call(`/analytics/reports/${report.id}`, { token: ttoken });
    check('报告详情快照一致', detail.status === 200 &&
      JSON.stringify(canonical(detail.data.report?.snapshot)) === JSON.stringify(canonical(report.snapshot)));
    check('详情AI建议一致', detail.data.report?.aiSummary === report.aiSummary);

    // 8. 重新生成 AI 建议
    const regen = await call(`/analytics/reports/${report.id}/regenerate`, { method: 'POST', token: ttoken, body: {} });
    check('重新生成AI建议', regen.status === 200 && typeof regen.data.aiSummary === 'string' && regen.data.aiSummary.length > 20,
      `status=${regen.status} len=${regen.data.aiSummary?.length ?? 0}`);

    // 汇总
    const pass = results.filter(Boolean).length;
    console.log(`==== 冒烟汇总：${pass}/${results.length} 通过 ====`);
    process.exitCode = pass === results.length ? 0 : 1;
  } catch (e) {
    console.error('SMOKE_ABORT: ' + e.message);
    process.exitCode = 1;
  } finally {
    try {
      const d = await pool.query("DELETE FROM students WHERE display_name LIKE 'smoke5b_%'");
      console.log('清理测试学生: ' + d.rowCount + ' 名');
      if (reportIds.length) {
        const dr = await pool.query('DELETE FROM class_reports WHERE id = ANY($1::uuid[])', [reportIds]);
        console.log('清理测试报告: ' + dr.rowCount + ' 份');
      }
      const remain = await pool.query('SELECT count(*)::int n FROM class_reports');
      console.log('剩余报告: ' + remain.rows[0].n);
    } catch (e) { console.error('清理失败: ' + e.message); }
    await pool.end().catch(() => {});
  }
})();
