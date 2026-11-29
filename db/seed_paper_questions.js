// 阶段 4B：为预测卷批量补充第 1–3 章题目
// 流程：AI 生成（结构化 JSON）→ ①字段格式校验 ②答案与选项一致性校验 ③AI 二次自检答案正确性
// 通过的题落库 status=draft、generated_by_ai=true、source='原创'，再按方案 B 批量发布。
const { Client } = require('pg');
require('dotenv').config({ path: require('path').resolve(process.cwd(), '.env') });

const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
const API_KEY = process.env.DEEPSEEK_API_KEY;

const GEN_SYSTEM = [
  '你是高一数学（人教 A 版必修第一册）命题助手，依据《普通高中数学课程标准（2017年版2025年修订）》。',
  '题目风格对齐 2025、2026 全国二卷：情境自然、设问规范、难度梯度合理，不偏难怪。',
  '严格只输出一个 JSON 对象，字段：',
  'curriculumCode（必须取自题目指定的课标编码白名单）、questionType、stem、',
  'options（单选/多选为4个选项字符串数组，格式如"A. 内容"；填空/解答为 null）、',
  'answer（单选为"A"~"D"之一；多选为选项字母数组如["A","C"]；填空/解答为答案文本）、',
  'solution（简明解析）、difficulty（整数1-6）、difficultyLabel（"基础"/"中档"/"提高"/"创新"）、',
  'examPointTags（考点标签字符串数组）、score（整数）、timeEstimate（预估分钟）。',
  '题目必须原创，答案与解析必须严格一致且数学正确，不得编造题目来源。',
].join('\n');

const CHECK_SYSTEM = [
  '你是高一数学审题专家。请独立验证给定题目的数学正确性。',
  '检查三件事：①答案是否数学正确；②解析推导是否严谨且与答案一致；③题干与选项是否自洽、无歧义。',
  '严格只输出一个 JSON 对象：{"valid": true或false, "reason": "简明理由"}。',
  '只要有任何一处错误或不确定，就判 valid=false。不要修改题目，只做判断。',
].join('\n');

async function callAI(system, user) {
  const resp = await fetch(DEEPSEEK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_object' },
      temperature: 0.3,
      stream: false,
    }),
  });
  if (!resp.ok) throw new Error(`DeepSeek HTTP ${resp.status}`);
  const data = await resp.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('AI 未返回内容');
  return JSON.parse(text);
}

// ① 字段格式校验 + ② 答案与选项一致性校验
function validateFormat(q, whitelist) {
  if (!q || typeof q !== 'object') return '非对象';
  const types = ['单选', '多选', '填空', '解答'];
  if (!types.includes(q.questionType)) return '题型非法';
  if (typeof q.stem !== 'string' || q.stem.trim().length < 8) return '题干过短';
  if (!whitelist.includes(q.curriculumCode)) return `课标编码不在白名单: ${q.curriculumCode}`;
  if (![1, 2, 3, 4, 5, 6].includes(Number(q.difficulty))) return '难度非法';
  if (!['基础', '中档', '提高', '创新'].includes(q.difficultyLabel)) return '难度标签非法';
  if (typeof q.solution !== 'string' || q.solution.trim().length < 10) return '解析过短';
  if (q.questionType === '单选' || q.questionType === '多选') {
    if (!Array.isArray(q.options) || q.options.length !== 4) return '选项必须为4个';
    const letters = q.options.map((o, i) => String(o).trim().charAt(0).toUpperCase());
    for (let i = 0; i < 4; i++) if (letters[i] !== String.fromCharCode(65 + i)) return '选项字母顺序不合规';
  }
  if (q.questionType === '单选') {
    if (typeof q.answer !== 'string' || !/^[A-D]$/.test(q.answer.trim().toUpperCase())) return '单选答案必须为A-D';
  } else if (q.questionType === '多选') {
    if (!Array.isArray(q.answer) || q.answer.length < 2 || q.answer.length > 4) return '多选答案须为2-4个字母';
    const set = new Set(q.answer.map((a) => String(a).trim().toUpperCase()));
    if (set.size !== q.answer.length) return '多选答案有重复';
    for (const a of set) if (!['A', 'B', 'C', 'D'].includes(a)) return '多选答案字母非法';
  } else {
    if (q.options !== null && q.options !== undefined) return '填空/解答 options 必须为 null';
    if (typeof q.answer !== 'string' || q.answer.trim().length === 0) return '答案不能为空';
  }
  return null;
}

function describeQuestion(q) {
  const options = Array.isArray(q.options) ? '\n选项：\n' + q.options.join('\n') : '';
  const answer = Array.isArray(q.answer) ? q.answer.join('、') : q.answer;
  return `题型：${q.questionType}\n题干：${q.stem}${options}\n给出的答案：${answer}\n解析：${q.solution}`;
}

// 按章节/题型/难度生成指定数量，轮换课标编码
const KP = {
  1: ['PREP-SET-1①', 'PREP-SET-1②', 'PREP-SET-1③', 'PREP-SET-2', 'PREP-SET-3①', 'PREP-SET-3②', 'PREP-SET-3③', 'PREP-LOGIC-1①', 'PREP-LOGIC-1②', 'PREP-LOGIC-1③', 'PREP-LOGIC-2', 'PREP-LOGIC-3①', 'PREP-LOGIC-3②'],
  2: ['PREP-EQINEQ-1', 'PREP-EQINEQ-2', 'PREP-QUAD-1', 'PREP-QUAD-2①', 'PREP-QUAD-2②'],
  3: ['FUNC-CONCEPT-1①', 'FUNC-CONCEPT-1②', 'FUNC-CONCEPT-1③', 'FUNC-PROP-1①', 'FUNC-PROP-1②', 'FUNC-PROP-1③', 'FUNC-EXPLOG-1', 'FUNC-APP-2①'],
};
const CH_TOPIC = { 1: '集合与常用逻辑用语', 2: '一元二次函数、方程和不等式', 3: '函数的概念与性质' };
// [章节, 题型, 难度标签, 数量, 难度值]
const TASKS = [
  [1, '单选', '基础', 3, 1], [1, '单选', '中档', 2, 3], [1, '单选', '提高', 1, 4],
  [2, '单选', '基础', 2, 1], [2, '单选', '中档', 2, 3], [2, '单选', '提高', 1, 4],
  [3, '单选', '基础', 2, 1], [3, '单选', '中档', 2, 3], [3, '单选', '提高', 1, 4],
  [1, '多选', '中档', 2, 3], [1, '多选', '提高', 1, 4],
  [2, '多选', '中档', 1, 3], [2, '多选', '提高', 1, 4],
  [3, '多选', '中档', 1, 3], [3, '多选', '提高', 1, 4],
  [1, '填空', '基础', 1, 1], [1, '填空', '中档', 1, 3],
  [2, '填空', '基础', 1, 1], [2, '填空', '中档', 1, 3],
  [3, '填空', '基础', 1, 1], [3, '填空', '中档', 1, 3],
  [1, '解答', '中档', 2, 3], [1, '解答', '提高', 2, 4],
  [2, '解答', '中档', 1, 3], [2, '解答', '提高', 2, 4],
  [3, '解答', '中档', 1, 3], [3, '解答', '提高', 1, 4], [3, '解答', '创新', 1, 6],
];

const SCORE = { 单选: 5, 多选: 6, 填空: 5, 解答: 15 };
const TIME = { 单选: 3, 多选: 4, 填空: 4, 解答: 10 };

(async () => {
  if (!API_KEY) { console.error('缺少 DEEPSEEK_API_KEY'); process.exit(1); }
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  const kpRows = await (async () => {
    await client.connect();
    const r = await client.query('SELECT id, curriculum_code FROM knowledge_points');
    return r.rows;
  })().catch(async (e) => { console.error('数据库连接失败:', e.message); await client.end().catch(() => {}); process.exit(1); });
  const codeToId = new Map(kpRows.map((r) => [r.curriculum_code, r.id]));

  let generated = 0, rejected = 0, inserted = 0;
  let kpCursor = 0;
  for (const [ch, type, label, count, diff] of TASKS) {
    for (let i = 0; i < count; i++) {
      const code = KP[ch][kpCursor++ % KP[ch].length];
      let ok = false;
      for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
        try {
          const user = `请生成 1 道题。章节：第${ch}章 ${CH_TOPIC[ch]}；题型：${type}；难度标签：${label}（难度值 ${diff}）。\n课标编码白名单（必须从其中选一个，并用它对应的知识点命题）：${code}（如需更贴合可选：${KP[ch].join('、')}）。`;
          const q = await callAI(GEN_SYSTEM, user);
          const fmtErr = validateFormat(q, KP[ch]);
          if (fmtErr) { rejected++; console.log(`  [弃] ${ch}章${type}${label} 格式校验失败: ${fmtErr}`); continue; }
          const check = await callAI(CHECK_SYSTEM, `请验证以下题目：\n${describeQuestion(q)}`);
          if (check.valid !== true) { rejected++; console.log(`  [弃] ${ch}章${type}${label} 二次自检未通过: ${check.reason}`); continue; }
          const kpId = codeToId.get(q.curriculumCode);
          if (!kpId) { rejected++; console.log(`  [弃] 课标编码 ${q.curriculumCode} 无对应知识点`); continue; }
          await client.query(
            `INSERT INTO questions (knowledge_point_ids, question_type, stem, options, answer, solution, difficulty, difficulty_label, exam_point_tags, source, source_detail, score, time_estimate, status, created_by, generated_by_ai)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'原创',$10,$11,$12,'draft','ai',true)`,
            [[kpId], q.questionType, q.stem,
              q.options ? JSON.stringify(q.options) : null,
              Array.isArray(q.answer) ? JSON.stringify(q.answer) : q.answer,
              q.solution, Number(q.difficulty), q.difficultyLabel,
              Array.isArray(q.examPointTags) ? q.examPointTags.map(String) : [],
              `阶段4B AI生成·依据${q.curriculumCode}`, SCORE[type], TIME[type]],
          );
          inserted++; generated++;
          ok = true;
          console.log(`  [通过] ${ch}章${type}${label}（第${generated}题）：${q.stem.slice(0, 34)}…`);
        } catch (e) {
          rejected++;
          console.log(`  [弃] ${ch}章${type}${label} 第${attempt}次异常: ${e.message}`);
        }
      }
    }
  }
  const stat = await client.query("SELECT question_type, difficulty_label, count(*)::int n FROM questions WHERE generated_by_ai=true AND status='draft' GROUP BY question_type, difficulty_label ORDER BY question_type, difficulty_label");
  console.log(`\n补题完成：通过 ${inserted} 道，弃用 ${rejected} 道`);
  console.log('AI 题库现状：', stat.rows.map((r) => `${r.question_type}/${r.difficulty_label}:${r.n}`).join(' '));
  await client.end();
})();
