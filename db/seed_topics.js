// 阶段 4A：跨章节方法专题填充
// 依据：诊断规则的高频错误类型 + 课标条目；题目只关联已验算题库，不编造
const fs = require('fs');
const { Client } = require('pg');

fs.readFileSync('.env', 'utf8').split('\n').forEach((line) => {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
});

const topics = [
  {
    title: '集合关系中的参数问题',
    description: '针对含参集合的子集、交集问题，重点训练分类讨论与空集意识。对应诊断规则"逻辑性错误·忽略空集"的针对性补救。',
    chapters: ['1'], codes: ['PREP-SET-2', 'PREP-SET-1③', 'PREP-EQINEQ-1'],
    range: [3, 5], config: { count: 5, levels: { 中档: 2, 提高: 2, 创新: 1 }, types: ['填空', '解答'] },
    stems: ['已知集合 A={x | x²−3x+2=0}', '设集合 A={x | −1≤x≤3}'],
  },
  {
    title: '充分条件与必要条件的判断',
    description: '用集合包含关系判断充分必要条件，纠正"方向弄反"的高频错误，对接高考选择题常考题型。',
    chapters: ['1'], codes: ['PREP-LOGIC-1①', 'PREP-LOGIC-1②', 'PREP-LOGIC-1③'],
    range: [1, 4], config: { count: 4, levels: { 基础: 2, 中档: 2 }, types: ['单选', '多选'] },
    stems: ['设 x∈R，则“x>2”是“x>1”的'],
  },
  {
    title: '全称量词与存在量词命题的否定',
    description: '专项训练量词命题的否定规则：改量词、否结论、范围不变。对应"逻辑性错误"的命题转换薄弱点。',
    chapters: ['1'], codes: ['PREP-LOGIC-2', 'PREP-LOGIC-3①', 'PREP-LOGIC-3②'],
    range: [1, 3], config: { count: 3, levels: { 基础: 2, 中档: 1 }, types: ['单选', '填空'] },
    stems: ['命题“∀x∈R，x²+1>0”的否定是'],
  },
  {
    title: '不等式性质与基本不等式求最值',
    description: '巩固不等式性质（尤其乘除负数变号）与基本不等式"一正二定三相等"的最值求法。',
    chapters: ['2'], codes: ['PREP-EQINEQ-1', 'PREP-EQINEQ-2'],
    range: [2, 5], config: { count: 4, levels: { 基础: 2, 中档: 1, 提高: 1 }, types: ['单选', '填空', '解答'] },
    stems: ['若 a>b>0，则下列不等式一定成立的是', '若 x>0，则 x+4/x 的最小值为', '用长 20 m 的篱笆围成一个矩形菜园'],
  },
  {
    title: '二次函数与一元二次不等式的函数观点',
    description: '用二次函数图象统一处理一元二次方程根与一元二次不等式解集，纠正"a<0 未化正"与端点开闭错误。',
    chapters: ['2'], codes: ['PREP-QUAD-1', 'PREP-QUAD-2①', 'PREP-QUAD-2②'],
    range: [2, 5], config: { count: 4, levels: { 基础: 2, 中档: 1, 提高: 1 }, types: ['单选', '填空', '解答'] },
    stems: ['不等式 x²−5x+6>0 的解集是', '已知关于 x 的方程 x²−(m+1)x+m=0'],
  },
  {
    title: '函数定义域与分段函数求值',
    description: '系统训练定义域求解（分式、根式、对数、实际问题）与分段函数区间判断，对应"审题性错误"的补救。',
    chapters: ['3'], codes: ['FUNC-CONCEPT-1①', 'FUNC-CONCEPT-1②', 'FUNC-CONCEPT-1③'],
    range: [1, 4], config: { count: 4, levels: { 基础: 2, 中档: 2 }, types: ['单选', '填空'] },
    stems: ['函数 f(x)=√(x−1) 的定义域是', '设 f(x)={x+1, x≤0；x², x>0}'],
  },
  {
    title: '函数单调性与奇偶性的证明和应用',
    description: '单调性五步证明法与奇偶性定义应用（先查定义域对称），对应"思路性错误·方法选择不当"的补救。',
    chapters: ['3'], codes: ['FUNC-PROP-1①', 'FUNC-PROP-1②', 'FUNC-PROP-1③'],
    range: [3, 6], config: { count: 4, levels: { 中档: 1, 提高: 2, 创新: 1 }, types: ['单选', '解答'] },
    stems: ['函数 f(x)=x²−2x 在区间 [1,+∞) 上', '下列函数中为偶函数的是', '已知定义在 R 上的函数 f(x) 满足 f(−x)=f(x)'],
  },
  {
    title: '指数与对数的运算性质',
    description: '指数幂运算与对数运算的专项训练，纠正"同底数幂相乘误把指数相乘""对数相加误写真数相加"等运算错误。',
    chapters: ['4'], codes: ['FUNC-EXPLOG-2①', 'FUNC-EXPLOG-3①'],
    range: [1, 4], config: { count: 4, levels: { 基础: 3, 中档: 1 }, types: ['单选', '填空'] },
    stems: ['计算 2^(1/2) · 2^(3/2)', '计算 log₂8 + log₃(1/3)'],
  },
  {
    title: '指数函数与对数函数的图象和性质',
    description: '对比指数函数与对数函数的定点、单调性、渐近线与反函数关系，结合图象直观理解。',
    chapters: ['4'], codes: ['FUNC-EXPLOG-2②', 'FUNC-EXPLOG-2③', 'FUNC-EXPLOG-3②', 'FUNC-EXPLOG-3③'],
    range: [2, 5], config: { count: 4, levels: { 基础: 2, 中档: 1, 提高: 1 }, types: ['单选', '解答'] },
    stems: ['函数 y=2^x 的图象一定经过点', '函数 y=log₂x 与 y=2^x 的图象', '比较 2^100、3^60、5^40 的大小'],
  },
  {
    title: '函数零点与二分法',
    description: '函数零点与方程解的关系、零点存在定理与二分法求近似解，对应"方法性错误"的补救。',
    chapters: ['4'], codes: ['FUNC-APP-1①', 'FUNC-APP-1②'],
    range: [3, 5], config: { count: 3, levels: { 中档: 1, 提高: 2 }, types: ['解答'] },
    stems: ['已知 f(x)=x²−2，用二分法求方程'],
  },
  {
    title: '同角关系与诱导公式',
    description: '同角三角函数基本关系与诱导公式的综合应用，强化符号判断（"奇变偶不变，符号看象限"）。',
    chapters: ['5'], codes: ['FUNC-TRIG-3', 'FUNC-TRIG-2①'],
    range: [1, 4], config: { count: 4, levels: { 基础: 2, 中档: 2 }, types: ['单选', '填空'] },
    stems: ['已知 sinα=3/5，且 α 为第一象限角', '计算 cos60°cos30° − sin60°sin30°'],
  },
  {
    title: '三角函数图象变换与参数意义',
    description: 'y=Asin(ωx+φ) 中 A、ω、φ 的意义与图象变换路径，专门纠正"先伸缩后平移时平移量算错"的高频错误。',
    chapters: ['5'], codes: ['FUNC-TRIG-2②', 'FUNC-TRIG-2③'],
    range: [3, 6], config: { count: 3, levels: { 提高: 2, 创新: 1 }, types: ['单选', '解答'] },
    stems: ['函数 y=sinx 的最小正周期是', '已知函数 f(x)=2sin(2x+π/6)'],
  },
  {
    title: '三角函数的实际应用',
    description: '从实际情境提取周期、振幅、初相建立三角函数模型，对接课标数学建模素养要求。',
    chapters: ['5'], codes: ['FUNC-TRIG-5'],
    range: [4, 6], config: { count: 2, levels: { 提高: 1, 创新: 1 }, types: ['解答'] },
    stems: ['某摩天轮半径为 50 m'],
  },
];

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    const kpRes = await client.query('SELECT id::text AS id, curriculum_code FROM knowledge_points');
    const qRes = await client.query("SELECT id::text AS id, stem FROM questions WHERE status='published'");
    let inserted = 0;
    for (const t of topics) {
      const kpIds = kpRes.rows.filter((k) => t.codes.includes(k.curriculum_code)).map((k) => k.id);
      const qIds = t.stems.map((stem) => qRes.rows.find((q) => q.stem.includes(stem))?.id).filter(Boolean);
      await client.query(
        `INSERT INTO topics (title, description, chapter_nos, knowledge_point_ids, difficulty_range, question_ids, practice_config, status, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'published','AI整理-教师复核')
         ON CONFLICT (title) DO UPDATE SET
          description=EXCLUDED.description, knowledge_point_ids=EXCLUDED.knowledge_point_ids,
          question_ids=EXCLUDED.question_ids, practice_config=EXCLUDED.practice_config`,
        [t.title, t.description, t.chapters, kpIds, t.range, qIds, JSON.stringify(t.config)],
      );
      inserted++;
    }
    const v = await client.query('SELECT count(*)::int n, count(*) FILTER (WHERE cardinality(question_ids)>0)::int with_q FROM topics');
    console.log(`专题写入 ${inserted} 个，当前共 ${v.rows[0].n} 个，其中 ${v.rows[0].with_q} 个关联了题库题`);
  } catch (e) {
    console.error('填充失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
