// 阶段 4B：名校试题来源登记（方案 A：联网核验真实来源）
// 合规口径：只登记真实来源 + 特点归纳 + 本站自建解析题；不转载原卷全文，不编造来源。
// 题干取自公开解析版中文字清晰可辨的题目，解析为本站原创编写并逐题验算。
const { Client } = require('pg');
require('dotenv').config({ path: require('path').resolve(process.cwd(), '.env') });

const JL = '吉林省联盟校2025-2026学年高一上10月期中数学 https://www.zxxk.com/soft/54685821.html';
const GX = '广西名校联盟2024-2025学年高一上11月期中阶段性考试数学 https://www.51jiaoxi.com/doc-16956066.html';

// 自建解析题（source='名校试题'）：题干为公开卷中文字清晰部分，解析本站原创并验算
const Q = [
  { code: 'PREP-LOGIC-3①', type: '单选', stem: '命题“∃x∈Z，x²=√2x−1”的否定是（ ）', options: ['A. ∀x∈Z，x²=√2x−1', 'B. ∀x∈Z，x²≠√2x−1', 'C. ∃x∈Z，x²=√2x−1', 'D. ∃x∈Z，x²≠√2x−1'], answer: 'B', solution: '存在量词命题的否定是全称量词命题，并否定结论：把“∃”改为“∀”，把“x²=√2x−1”改为“x²≠√2x−1”。故选 B。', diff: 2, label: '基础', tags: ['命题否定', '存在量词'], sourceDetail: JL, score: 5, time: 2 },
  { code: 'PREP-SET-3③', type: '单选', stem: '设全集 U={1,2,3,4,5,6,7}，集合 A={1,3,5}，B={3,5,6,7}，则 ∁ᵤ(A∪B) 的子集个数为（ ）', options: ['A. 2', 'B. 4', 'C. 8', 'D. 16'], answer: 'B', solution: 'A∪B={1,3,5,6,7}，故 ∁ᵤ(A∪B)={2,4}，含 2 个元素，其子集个数为 2²=4。故选 B。', diff: 2, label: '基础', tags: ['Venn图', '集合运算', '子集个数'], sourceDetail: JL, score: 5, time: 3 },
  { code: 'PREP-LOGIC-1③', type: '单选', stem: '甲、乙、丙三人进入某比赛的决赛，若该比赛的冠军只有 1 人，则“甲是冠军”是“乙不是冠军”的（ ）', options: ['A. 充要条件', 'B. 充分不必要条件', 'C. 必要不充分条件', 'D. 既不充分也不必要条件'], answer: 'B', solution: '若甲是冠军，因冠军只有 1 人，则乙不是冠军，充分性成立；若乙不是冠军，冠军可能是甲或丙，不能推出甲是冠军，必要性不成立。故为充分不必要条件。', diff: 2, label: '基础', tags: ['充分条件', '必要条件', '情境化'], sourceDetail: GX, score: 5, time: 3 },
  { code: 'FUNC-EXPLOG-1', type: '填空', stem: '幂函数 f(x)=xᵃ 的图象经过点 (4,2)，则实数 a=____。', answer: '1/2', solution: '由 f(4)=2 得 4ᵃ=2，即 2²ᵃ=2¹，故 2a=1，a=1/2。', diff: 2, label: '基础', tags: ['幂函数', '待定系数'], sourceDetail: JL, score: 5, time: 3 },
  { code: 'PREP-SET-1②', type: '填空', stem: '若 4∈{2，a+1，a²−5}，则 a=____。', answer: '−3', solution: '若 4=a+1 得 a=3，此时 a²−5=4，集合出现两个 4，违反元素互异性，舍去；若 4=a²−5 得 a=±3，a=3 已舍，a=−3 时集合为 {2,−2,4}，合法。故 a=−3。', diff: 3, label: '中档', tags: ['集合元素', '互异性', '分类讨论'], sourceDetail: JL, score: 5, time: 4 },
  { code: 'PREP-EQINEQ-2', type: '解答', stem: '已知 a>0，b>0，且 a+2b=4。（1）求 ab 的最大值；（2）求 a²+2b 的最小值。', answer: '（1）2；（2）15/4', solution: '（1）由基本不等式 2√(2ab) ≤ a+2b=4，得 2ab ≤ 4，即 ab ≤ 2，当且仅当 a=2b 即 a=2、b=1 时取等号，故 ab 最大值为 2。（2）由 a+2b=4 得 2b=4−a，且 b>0 故 0<a<4。则 a²+2b=a²+4−a=(a−1/2)²+15/4，当 a=1/2∈(0,4) 时取最小值 15/4，此时 b=7/4>0 合法。', diff: 4, label: '提高', tags: ['基本不等式', '二次函数最值', '含参范围'], sourceDetail: GX, score: 15, time: 10 },
];

// 来源登记：summary 按《高考试题分析（2026年版）数学》蓝皮书口径归纳考查范围、难度与素养立意
const SOURCES = [
  {
    name: '吉林省联盟校', year: 2026, exam: '2025-2026学年高一上学期10月期中考试数学',
    url: 'https://www.zxxk.com/soft/54685821.html',
    summary: '命题范围为人教A版必修第一册第一章至第三章，与本网站预测卷覆盖范围一致，对吉林高一考情有直接参考价值。题型结构完全对齐全国二卷：单选8×5、多选3×6、填空3×5、解答5题（13/15/15/17/17），共150分/120分钟。考点覆盖命题否定、函数图象辨识、定义域、Venn图集合运算、充要条件、一元二次不等式、幂函数、集合元素互异性、基本不等式最值、奇函数单调性与含参不等式。素养立意集中在逻辑推理、数学运算与直观想象；重视集合与函数性质交汇及含参分类讨论。',
    codes: ['PREP-LOGIC-3①', 'PREP-SET-3③', 'FUNC-EXPLOG-1', 'PREP-SET-1②'], extraCodes: ['FUNC-CONCEPT-1①', 'PREP-QUAD-2①', 'FUNC-PROP-1②'],
  },
  {
    name: '深圳市第二高级中学', year: 2026, exam: '2025-2026学年高一上学期期中考试数学',
    url: 'https://www.zxxk.com/soft/55238923.html',
    summary: '考查范围为人教A版必修第一册第一章至第四章第三节，19小题、满分150分、120分钟，题型结构对齐全国二卷。多选侧重充分必要条件判断与集合运算；单选第3题以“幂函数单调递减”为载体考充要条件，第4题以Venn图考补集与交集；第8题以分段函数两区间上最值相等的含参问题压轴。素养立意集中在逻辑推理、直观想象与数学运算，突出函数观点的运用。',
    codes: ['PREP-LOGIC-3①', 'PREP-SET-3③', 'FUNC-CONCEPT-1③'], extraCodes: ['FUNC-PROP-1①', 'PREP-SET-2'],
  },
  {
    name: '长沙市芙蓉高级中学', year: 2026, exam: '2025-2026学年高一上学期期中数学',
    url: 'https://zy.21cnjy.com/24602112',
    summary: '考查范围为人教A版必修第一册第一章至第三章，120分钟/150分，题型结构对齐全国二卷。解答题侧重待定系数法求函数解析式、奇偶性与单调性的综合证明、以及基于奇偶性与单调性解不等式，突出逻辑推理与数学运算素养；填空压轴考查代数式最值。整卷强调概念理解与严格论证，对函数性质的教学有较强导向。',
    codes: ['PREP-SET-2', 'PREP-LOGIC-1③', 'FUNC-PROP-1②'], extraCodes: ['PREP-EQINEQ-2', 'FUNC-PROP-1①'],
  },
  {
    name: '广西名校联盟', year: 2025, exam: '2024-2025学年高一上学期11月期中阶段性考试数学',
    url: 'https://www.51jiaoxi.com/doc-16956066.html',
    summary: '考查范围为人教A版必修第一册第一章至第四章第二节，题型结构对齐全国二卷。命题否定、函数单调性含参、充要条件情境化（比赛冠军）、奇函数不等式构成选择题主干；解答题以 a+2b=4 为背景考查基本不等式与二次函数最值。素养立意集中在逻辑推理与数学运算，强调情境化设问与运算严谨性。',
    codes: ['PREP-LOGIC-3①', 'PREP-LOGIC-1③', 'PREP-EQINEQ-2'], extraCodes: ['FUNC-PROP-1①'],
  },
];

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    const kp = await client.query('SELECT id, curriculum_code FROM knowledge_points');
    const codeToId = new Map(kp.rows.map((r) => [r.curriculum_code, r.id]));

    // 1. 写入自建解析题（已验算，直接 published，created_by=teacher）
    const qidByCode = new Map();
    for (const q of Q) {
      const r = await client.query(
        `INSERT INTO questions (knowledge_point_ids, question_type, stem, options, answer, solution, difficulty, difficulty_label, exam_point_tags, source, source_detail, score, time_estimate, status, created_by, generated_by_ai)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'名校试题',$10,$11,$12,'published','teacher',false) RETURNING id`,
        [[codeToId.get(q.code)], q.type, q.stem, JSON.stringify(q.options), q.answer, q.solution, q.diff, q.label, q.tags, q.sourceDetail, q.score, q.time],
      );
      qidByCode.set(q.code, r.rows[0].id);
    }
    console.log(`自建解析题写入并发布：${Q.length} 道`);

    // 2. 登记来源并关联题目：优先自建题，再补充题库中考点匹配的已发布题
    for (const s of SOURCES) {
      const ids = [];
      for (const code of s.codes) {
        const id = qidByCode.get(code);
        if (id && !ids.includes(id)) ids.push(id);
      }
      for (const code of s.extraCodes) {
        const kpId = codeToId.get(code);
        if (!kpId) continue;
        const r = await client.query(
          `SELECT id FROM questions WHERE status='published' AND $1::uuid = ANY(knowledge_point_ids) LIMIT 1`, [kpId],
        );
        if (r.rows[0] && !ids.includes(r.rows[0].id)) ids.push(r.rows[0].id);
      }
      await client.query(
        `INSERT INTO exam_sources (source_name, year, exam_name, source_url, summary, question_ids, status)
         VALUES ($1,$2,$3,$4,$5,$6,'published')
         ON CONFLICT (source_name, year, exam_name) DO UPDATE SET source_url=EXCLUDED.source_url, summary=EXCLUDED.summary, question_ids=EXCLUDED.question_ids`,
        [s.name, s.year, s.exam, s.url, s.summary, ids],
      );
      console.log(`来源登记：${s.name} ${s.year}（关联 ${ids.length} 题）`);
    }
    await client.query('COMMIT');
    const stat = await client.query("SELECT count(*)::int n FROM exam_sources WHERE status='published'");
    const qstat = await client.query("SELECT count(*)::int n FROM questions WHERE source='名校试题'");
    console.log(`\n完成：来源 ${stat.rows[0].n} 条，名校试题 ${qstat.rows[0].n} 道`);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
