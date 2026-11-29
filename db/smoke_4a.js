// 阶段 4A 端到端冒烟测试
const BASE = 'http://localhost:3001/api';

async function call(path, { token, method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
function check(label, ok, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}

(async () => {
  // 学生账号
  const reg = await call('/auth/register', {
    method: 'POST', body: { displayName: '4A测试学生', password: 'test123456' },
  });
  const token = reg.data.token;
  check('学生注册', !!token);
  if (!token) return;

  // 1. 章节总结列表
  const list = await call('/summaries', { token });
  check('章节总结列表', list.status === 200 && list.data.items?.length === 24,
    `共 ${list.data.items?.length} 节`);

  // 2. 章节筛选
  const filtered = await call('/summaries?chapter=1', { token });
  check('按章筛选', filtered.status === 200 && filtered.data.items?.length === 5,
    `第一章 ${filtered.data.items?.length} 节`);

  // 3. 总结详情（课标原文 + 典型考题）
  const sid = list.data.items[0].id;
  const detail = await call(`/summaries/${sid}`, { token });
  const s = detail.data.summary;
  check('总结详情', detail.status === 200 && s?.curriculum_requirement && s?.points?.length > 0,
    `知识点 ${s?.points?.length} 个，典型题 ${s?.example_questions?.length} 道`);

  // 4. 专题列表
  const topics = await call('/topics', { token });
  check('专题列表', topics.status === 200 && topics.data.items?.length === 13,
    `共 ${topics.data.items?.length} 个专题`);

  // 5. 专题详情
  const tid = topics.data.items[0].id;
  const td = await call(`/topics/${tid}`, { token });
  check('专题详情', td.status === 200 && td.data.questions?.length > 0,
    `${td.data.topic?.title}，${td.data.questions?.length} 题`);

  // 6. 启动专题练习
  const practice = await call(`/topics/${tid}/practice`, { token, method: 'POST', body: {} });
  const sessionId = practice.data.sessionId;
  check('创建专题练习', practice.status === 200 && !!sessionId,
    `${practice.data.questions?.length} 题`);

  if (sessionId) {
    // 7. 未提交时不返回答案（防作弊）
    const before = await call(`/practice/${sessionId}`, { token });
    const leaked = before.data.exercises?.some((e) => e.correct_answer);
    check('防作弊检查', before.status === 200 && !leaked);

    // 8. 提交答案（用题库真实答案）
    const answers = practice.data.questions.map((q) => {
      const full = td.data.questions.find((x) => x.id === q.id);
      return { questionId: q.id, answer: full?.answer || 'A' };
    });
    const submitted = await call(`/practice/${sessionId}/submit`, { token, method: 'POST', body: { answers } });
    check('专题练习判分', submitted.status === 200 && submitted.data.totalCount > 0,
      `${submitted.data.correctCount}/${submitted.data.totalCount} 正确`);

    // 9. 解析回读
    const after = await call(`/practice/${sessionId}`, { token });
    check('提交后解析回读', !!after.data.exercises?.[0]?.correct_solution);
  }

  // 10. 教师可见草稿、学生不可见（当前全部 published，验证鉴权即可）
  const teacherLogin = await call('/auth/login', {
    method: 'POST', body: { account: 'teacher', password: 'teacher123456' },
  });
  const teacherToken = teacherLogin.data.token;
  const teacherView = await call('/summaries', { token: teacherToken });
  check('教师查看章节总结', teacherView.status === 200 && teacherView.data.items?.length === 24);

  // 11. 越权：学生不能调用教师题库接口（回归验证）
  const denied = await call('/teacher/questions', { token });
  check('学生越权被拒', denied.status === 403);

  // 清理
  const { Client } = require('pg');
  fsReadEnv();
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const cleaned = await client.query("DELETE FROM students WHERE display_name='4A测试学生'");
  console.log(`清理：测试学生 ${cleaned.rowCount}`);
  await client.end();
})();

function fsReadEnv() {
  require('fs').readFileSync('.env', 'utf8').split('\n').forEach((line) => {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  });
}
