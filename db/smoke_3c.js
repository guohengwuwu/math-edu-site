// 阶段 3C 教师端接口冒烟测试
const BASE = 'http://localhost:3001/api';

async function call(path, { token, method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function check(label, ok, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}

(async () => {
  // 1. 教师登录
  const login = await call('/auth/login', {
    method: 'POST', body: { account: 'teacher', password: 'teacher123456' },
  });
  const token = login.data.token;
  check('教师登录', login.status === 200 && login.data.user?.role === 'teacher');
  if (!token) return;

  // 2. 题库分页查询
  const list = await call('/teacher/questions?page=1&pageSize=5', { token });
  check('题库分页查询', list.status === 200 && list.data.items?.length === 5,
    `总数 ${list.data.total}`);

  // 3. 筛选（关键词 + 状态）
  const filtered = await call('/teacher/questions?status=published&keyword=集合&pageSize=5', { token });
  check('题库组合筛选', filtered.status === 200 && filtered.data.items?.every((q) => q.status === 'published'),
    `命中 ${filtered.data.total}`);

  // 4. 待审核列表
  const review = await call('/teacher/review', { token });
  check('待审核列表', review.status === 200 && Array.isArray(review.data.items));

  // 5. 新增题目（参数错误应被拦截）
  const bad = await call('/teacher/questions', {
    token, method: 'POST', body: { questionType: '单选', stem: '太短' },
  });
  check('新增题目参数校验', bad.status === 400, bad.data.error);

  // 6. 新增合法题目 → 编辑 → 状态流转 → 回退
  const kp = (await call('/knowledge-points', { token })).data.items?.[0];
  const created = await call('/teacher/questions', {
    token, method: 'POST',
    body: {
      knowledgePointIds: kp ? [kp.id] : [],
      questionType: '单选', stem: '3C冒烟测试题：1+1=（ ）',
      options: ['A. 1', 'B. 2', 'C. 3', 'D. 4'], answer: 'B',
      solution: '1+1=2，故选 B。', difficulty: 1, difficultyLabel: '基础',
      examPointTags: ['冒烟测试'], source: '原创', score: 5, timeEstimate: 1,
    },
  });
  const qid = created.data.question?.id;
  check('新增题目', created.status === 201 && !!qid, `status=${created.data.question?.status}`);

  if (qid) {
    const edited = await call(`/teacher/questions/${qid}`, {
      token, method: 'PUT',
      body: {
        knowledgePointIds: kp ? [kp.id] : [],
        questionType: '单选', stem: '3C冒烟测试题（已编辑）：2+2=（ ）',
        options: ['A. 2', 'B. 3', 'C. 4', 'D. 5'], answer: 'C',
        solution: '2+2=4，故选 C。', difficulty: 1, difficultyLabel: '基础',
        examPointTags: ['冒烟测试'], source: '原创', score: 5, timeEstimate: 1,
      },
    });
    check('编辑题目', edited.status === 200 && edited.data.question?.stem?.includes('已编辑'));

    const published = await call(`/teacher/questions/${qid}/status`, {
      token, method: 'PATCH', body: { status: 'published' },
    });
    check('审核发布', published.status === 200 && published.data.question?.status === 'published'
      && !!published.data.question?.reviewed_by,
    `审核人 ${published.data.question?.reviewed_by}`);

    const reverted = await call(`/teacher/questions/${qid}/status`, {
      token, method: 'PATCH', body: { status: 'draft' },
    });
    check('回退草稿', reverted.status === 200 && reverted.data.question?.status === 'draft'
      && reverted.data.question?.reviewed_at === null);
  }

  // 7. 学情汇总与学生详情
  const insights = await call('/teacher/insights', { token });
  check('学情汇总', insights.status === 200 && Array.isArray(insights.data.items));
  if (insights.data.items?.length) {
    const sid = insights.data.items[0].id;
    const detail = await call(`/teacher/insights/${sid}`, { token });
    check('学生详情', detail.status === 200 && Array.isArray(detail.data.weakPoints),
      `薄弱点 ${detail.data.weakPoints?.length}`);
  }

  // 8. 越权：学生 token 访问教师接口应 403
  const stu = await call('/auth/register', {
    method: 'POST', body: { displayName: '3C越权测试学生', password: 'test123456' },
  });
  const denied = await call('/teacher/questions', { token: stu.data.token });
  check('学生越权访问被拒', denied.status === 403, `HTTP ${denied.status}`);
  const anon = await call('/teacher/questions');
  check('未登录访问被拒', anon.status === 401, `HTTP ${anon.status}`);

  // 9. 清理测试题与测试学生
  const { Client } = require('pg');
  require('fs').readFileSync('.env', 'utf8').split('\n').forEach((line) => {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  });
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const dq = await client.query("DELETE FROM questions WHERE exam_point_tags @> ARRAY['冒烟测试']");
  const ds = await client.query("DELETE FROM students WHERE display_name='3C越权测试学生'");
  console.log(`清理：测试题 ${dq.rowCount}，测试学生 ${ds.rowCount}`);
  await client.end();
})();
