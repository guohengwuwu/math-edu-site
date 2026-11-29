// 阶段 4B：按题型槽位组 3 套预测卷（精简版）
// 卷结构对齐真题：单选8×5 / 多选3×6 / 填空3×5 / 解答5题(13/15/15/17/17) = 150 分
// 覆盖率：月考第1章、期中第1-3章、期末第1-3章
// 只从 status='published' 的题抽取；优先保证卷内不重复，不足时跨卷复用已验算题。
const { Client } = require('pg');
require('dotenv').config({ path: require('path').resolve(process.cwd(), '.env') });

// [paper_type, title, cover_range, 覆盖章节数组]
const PAPERS = [
  ['月考', '高一上第一次月考数学预测卷', '人教A版必修第一册 第1章 集合与常用逻辑用语', [1]],
  ['期中', '高一上期中数学预测卷（一）', '人教A版必修第一册 第1–3章（集合与逻辑、方程不等式、函数概念与性质）', [1, 2, 3]],
  ['期末', '高一上期末数学预测卷（一）', '人教A版必修第一册 第1–3章（教学进度范围内）', [1, 2, 3]],
];

// 题型槽位：[题型, 题数, 目标难度标签数组] —— 解答题分值按卷面顺序单独赋
const SLOTS = [
  { type: '单选', count: 8, labels: ['基础', '基础', '基础', '中档', '中档', '中档', '提高', '提高'], score: 5 },
  { type: '多选', count: 3, labels: ['中档', '中档', '提高'], score: 6 },
  { type: '填空', count: 3, labels: ['基础', '中档', '中档'], score: 5 },
  { type: '解答', count: 5, labels: ['中档', '中档', '提高', '提高', '创新'], score: null }, // 13/15/15/17/17
];
const ANSWER_SCORE = { 单选: 5, 多选: 6, 填空: 5 };
const ANSWER_SCORE_SEQ = [13, 15, 15, 17, 17];

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    const all = await client.query(
      `SELECT q.id::text, q.question_type, q.stem, q.options, q.answer, q.solution,
              q.difficulty, q.difficulty_label, q.score, q.generated_by_ai, kp.chapter_no
       FROM questions q
       LEFT JOIN LATERAL (SELECT kp.chapter_no FROM knowledge_points kp WHERE kp.id = ANY(q.knowledge_point_ids) LIMIT 1) kp ON true
       WHERE q.status='published'`,
    );
    const used = new Set(); // 全局已用（题ID），优先不重复
    const normalizeStem = (s) => s.replace(/\s+/g, '').replace(/[，,（）()]/g, '').slice(0, 40);
    for (const [paperType, title, cover, chapters] of PAPERS) {
      const qids = [];
      const snapshot = [];
      const stemsInPaper = new Set(); // 卷内题干去重，避免同一卷出现内容重复的题
      let questionNo = 0;
      for (const slot of SLOTS) {
        for (let i = 0; i < slot.count; i++) {
          const label = slot.labels[i];
          const basePool = all.rows.filter((q) => q.question_type === slot.type && q.difficulty_label === label && chapters.includes(Number(q.chapter_no)));
          // 分层回退：本章节目标标签未用 → 本章节目标标签 → 全库目标标签未用 → 全库目标标签 → 全库同题型
          const candidates = [
            basePool.filter((q) => !used.has(q.id) && !stemsInPaper.has(normalizeStem(q.stem))),
            basePool.filter((q) => !stemsInPaper.has(normalizeStem(q.stem))),
            all.rows.filter((q) => q.question_type === slot.type && q.difficulty_label === label && !used.has(q.id) && !stemsInPaper.has(normalizeStem(q.stem))),
            all.rows.filter((q) => q.question_type === slot.type && q.difficulty_label === label && !stemsInPaper.has(normalizeStem(q.stem))),
            all.rows.filter((q) => q.question_type === slot.type && !stemsInPaper.has(normalizeStem(q.stem))),
          ];
          const pickFrom = candidates.find((p) => p.length > 0);
          if (!pickFrom) throw new Error(`组卷失败：${title} 缺少 ${slot.type}/${label} 题`);
          const chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
          used.add(chosen.id);
          stemsInPaper.add(normalizeStem(chosen.stem));
          questionNo++;
          qids.push(chosen.id);
          const score = slot.type === '解答' ? ANSWER_SCORE_SEQ[i] : ANSWER_SCORE[slot.type];
          snapshot.push({
            questionNo, id: chosen.id, type: slot.type, label: slot.difficulty_label,
            score, stem: chosen.stem.slice(0, 30), sourceAI: chosen.generated_by_ai,
          });
        }
      }
      const total = snapshot.reduce((s, q) => s + q.score, 0);
      const structure = {
        '单选': { count: 8, each: 5, total: 40 },
        '多选': { count: 3, each: 6, total: 18 },
        '填空': { count: 3, each: 5, total: 15 },
        '解答': { count: 5, scores: ANSWER_SCORE_SEQ, total: 77 },
      };
      const answerSheet = {};
      snapshot.forEach((q) => { answerSheet[String(q.questionNo)] = q.type === '解答' ? '解答题见解析' : '见题库'; });
      await client.query(
        `INSERT INTO exam_papers (paper_type, title, cover_range, structure, question_ids, answer_sheet, total_score, duration, generated_by, status)
         VALUES ($1,$2,$3,$4,$5,$6,150,120,'teacher','published')
         ON CONFLICT (paper_type, title) DO UPDATE SET cover_range=EXCLUDED.cover_range, structure=EXCLUDED.structure,
           question_ids=EXCLUDED.question_ids, answer_sheet=EXCLUDED.answer_sheet, status='published'`,
        [paperType, title, cover, JSON.stringify(structure), qids, JSON.stringify(answerSheet)],
      );
      console.log(`\n${title}：${qids.length} 题，合计 ${total} 分`);
      snapshot.forEach((q) => console.log(`  ${q.questionNo}. ${q.type}/${q.label} ${q.score}分 ${q.stem}…${q.sourceAI ? ' [AI]' : ''}`));
    }
    const r = await client.query("SELECT paper_type, title, cardinality(question_ids) n, total_score FROM exam_papers ORDER BY paper_type, created_at");
    console.log('\n预测卷表：');
    r.rows.forEach((x) => console.log(`  ${x.title}（${x.paper_type}）：${x.n} 题 ${x.total_score} 分`));
  } catch (e) {
    console.error('组卷失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
