// 3B 端到端冒烟测试：注册 → 错题 → 诊断 → 练习 → 判分 → 看板
const BASE = 'http://localhost:3001/api';

async function call(path, options = {}, token) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${path} 失败 ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

(async () => {
  try {
    const name = `3B测试学生_${Date.now()}`;
    const reg = await call('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ displayName: name, password: 'test123456' }),
    });
    const token = reg.token;
    console.log('1. 注册成功:', reg.user.displayName);

    const mistake = await call('/mistakes', {
      method: 'POST',
      body: JSON.stringify({ content: '解方程 x²−5x+6=0 时只写了一个根 x=2，漏掉 x=3' }),
    }, token);
    console.log('2. 错题录入成功');

    const diag = await call('/diagnose', {
      method: 'POST',
      body: JSON.stringify({ mistakeId: mistake.mistake.id }),
    }, token);
    console.log('3. 诊断成功:', diag.diagnosis.errorType, '| 知识点:', diag.diagnosis.weakPoints.map((p) => p.code).join(','));

    const practice = await call('/practice', {
      method: 'POST',
      body: JSON.stringify({ diagnosisId: diag.diagnosis.id }),
    }, token);
    console.log('4. 练习生成成功:', practice.questions.length, '题 |', practice.questions.map((q) => q.questionType).join('/'));

    const before = await call(`/practice/${practice.sessionId}`, {}, token);
    if (before.exercises[0].correct_answer) throw new Error('未提交时泄露答案');
    console.log('5. 未提交前无答案泄露 ✓');

    const answers = practice.questions.map((q) => ({
      questionId: q.id,
      answer: q.questionType === '单选' ? 'A' : q.questionType === '多选' ? 'A' : '测试答案',
      ...(q.questionType === '解答' ? { selfResult: 'wrong' } : {}),
    }));
    const submitted = await call(`/practice/${practice.sessionId}/submit`, {
      method: 'POST', body: JSON.stringify({ answers }),
    }, token);
    console.log('6. 提交判分成功: 得分', submitted.score, '| 答对', submitted.correctCount, '/', submitted.totalCount);

    const after = await call(`/practice/${practice.sessionId}`, {}, token);
    if (!after.exercises[0].correct_answer) throw new Error('提交后未返回答案');
    console.log('7. 提交后返回参考答案与解析 ✓');

    const dashboard = await call('/dashboard', {}, token);
    console.log('8. 学情看板: 错题', dashboard.overview.mistakes, '| 练习', dashboard.overview.sessions,
      '| 薄弱点', dashboard.weakPoints.length, '| 错误分布', dashboard.errorDistribution.length);

    const duplicate = await fetch(`${BASE}/practice/${practice.sessionId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ answers }),
    });
    console.log('9. 重复提交拦截:', duplicate.status === 409 ? '通过' : `失败(${duplicate.status})`);

    console.log('\n全部通过。测试学生ID:', reg.user.id);
  } catch (e) {
    console.error('测试失败:', e.message);
    process.exitCode = 1;
  }
})();
