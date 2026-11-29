// 阶段 4B 端到端冒烟测试
const BASE = 'http://localhost:3001/api';
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? ' → ' + JSON.stringify(detail) : '')); }
}
async function call(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data;
  try { data = await res.json(); } catch { data = {}; }
  return { status: res.status, data };
}

(async () => {
  console.log('=== 阶段 4B 冒烟测试 ===');
  // 1. 注册学生
  const uname = 'smoke4b_' + Date.now();
  const reg = await call('/auth/register', { method: 'POST', body: { displayName: uname, grade: '高一', password: 'test123456' } });
  ok('学生注册', reg.status === 200 || reg.status === 201, reg.data);
  const token = reg.data.token;
  if (!token) { console.log('注册失败，终止'); process.exit(1); }

  // 2. 教师登录
  const teacher = await call('/auth/login', { method: 'POST', body: { account: 'teacher', password: 'teacher123456' } });
  ok('教师登录', teacher.status === 200, teacher.data);
  const tToken = teacher.data.token;

  // 3. 卷列表（学生）
  const papers = await call('/papers', { token });
  ok('卷列表 3 套', papers.status === 200 && papers.data.items?.length === 3, papers.data.items?.length);
  ok('每卷 19 题 150 分', papers.data.items?.every((p) => p.question_count === 19 && p.total_score === 150));
  const paper = papers.data.items[0];

  // 4. 卷详情（学生，不含答案）
  const detail = await call(`/papers/${paper.id}`, { token });
  ok('卷详情 19 题', detail.status === 200 && detail.data.questions?.length === 19);
  ok('卷详情不含答案', detail.data.questions?.every((q) => q.answer === undefined));

  // 5. 开始答题
  const started = await call(`/papers/${paper.id}/start`, { method: 'POST', token, body: {} });
  ok('开始答题', started.status === 200 && started.data.questions?.length === 19, started.data);
  const attemptId = started.data.attemptId;
  ok('答题返回不含答案', started.data.questions?.every((q) => q.answer === undefined && q.solution === undefined));

  // 6. 防作弊：未交卷查询不含答案
  const before = await call(`/papers/attempts/${attemptId}`, { token });
  ok('未交卷查询无答案', before.status === 200 && before.data.questions?.every((q) => q.answer === undefined));

  // 7. 越权：另一学生不能查看此作答
  const uname2 = 'smoke4b_' + Date.now() + 'x';
  const reg2 = await call('/auth/register', { method: 'POST', body: { displayName: uname2, grade: '高一', password: 'test123456' } });
  const other = await call(`/papers/attempts/${attemptId}`, { token: reg2.data.token });
  ok('越权查看 403', other.status === 403, other.status);

  // 8. 交卷判分：全部选第一项 / 解答自评正确（验证 150 分制累计）
  const answers = started.data.questions.map((q, i) => {
    if (q.questionType === '单选') return { questionId: q.questionId, answer: 'A' };
    if (q.questionType === '多选') return { questionId: q.questionId, answer: 'A' };
    if (q.questionType === '填空') return { questionId: q.questionId, answer: '测试' + i };
    return { questionId: q.questionId, answer: '解答过程', selfResult: 'correct' };
  });
  const submitted = await call(`/papers/attempts/${attemptId}/submit`, { method: 'POST', token, body: { answers } });
  ok('交卷成功', submitted.status === 200, submitted.data);
  ok('满分 150 制', submitted.data.fullScore === 150, submitted.data.fullScore);
  ok('得分在 0-150 之间', submitted.data.totalScore >= 0 && submitted.data.totalScore <= 150, submitted.data.totalScore);
  ok('逐题结果 19 条', submitted.data.results?.length === 19);

  // 9. 重复提交 409
  const again = await call(`/papers/attempts/${attemptId}/submit`, { method: 'POST', token, body: { answers } });
  ok('重复交卷 409', again.status === 409, again.status);

  // 10. 成绩单回读（交卷后有答案）
  const after = await call(`/papers/attempts/${attemptId}`, { token });
  ok('交卷后含答案', after.status === 200 && after.data.questions?.some((q) => q.answer !== undefined));
  ok('成绩单总分一致', after.data.attempt.totalScore === submitted.data.totalScore);

  // 11. 来源接口
  const sources = await call('/sources', { token });
  ok('来源列表 4 条', sources.status === 200 && sources.data.items?.length === 4, sources.data.items?.length);
  const src = sources.data.items[0];
  const srcDetail = await call(`/sources/${src.id}`, { token });
  ok('来源详情含题目', srcDetail.status === 200 && srcDetail.data.questions?.length > 0);
  ok('来源有真实链接', Boolean(src.source_url && src.source_url.startsWith('http')));

  // 12. 教师看全部卷（含 draft，当前全 published）
  const tPapers = await call('/papers', { token: tToken });
  ok('教师查看卷列表', tPapers.status === 200 && tPapers.data.items?.length === 3);

  console.log(`\n结果：通过 ${pass}，失败 ${fail}`);
  process.exitCode = fail ? 1 : 0;
})();
