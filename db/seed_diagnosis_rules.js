// 阶段 2：错题诊断规则种子数据（七类错误）
const { Client } = require('pg');

const RULES = [
  {
    error_type: '概念性错误', error_subtype: '交集与并集混淆',
    detect_keywords: ['交集写成并集', '并集写成交集', 'A∪B写成A∩B', '把或当成且'],
    weak_codes: ['PREP-SET-3①', 'PREP-SET-3③'],
    diagnostic_prompt: '判断学生是否混淆交集（且）与并集（或）的定义，是否未借助Venn图区分两种运算。',
    remediation_strategy: '用Venn图对比两种运算：交集取公共部分，并集取全部覆盖部分；配2道图示题巩固。',
    practice_config: { 巩固: { count: 2, difficulty: [1, 2] }, 提高: { count: 1, difficulty: [4, 5] } },
    priority: 8,
  },
  {
    error_type: '概念性错误', error_subtype: '充分必要条件方向颠倒',
    detect_keywords: ['充分当必要', '必要当充分', '方向反了', 'p推q判断颠倒'],
    weak_codes: ['PREP-LOGIC-1①', 'PREP-LOGIC-1②', 'PREP-LOGIC-1③'],
    diagnostic_prompt: '判断学生是否混淆p⇒q中p是q的充分条件、q是p的必要条件，是否未用集合包含关系辅助判断。',
    remediation_strategy: '用集合包含关系重讲：小集合⇒大集合，范围小的是充分条件；配2道判断题+1道含参数充要条件题。',
    practice_config: { 巩固: { count: 2, difficulty: [2, 3] }, 提高: { count: 1, difficulty: [5, 6] } },
    priority: 8,
  },
  {
    error_type: '思路性错误', error_subtype: '含参数集合题不知从分类讨论入手',
    detect_keywords: ['空白未答', '只写由B⊆A得', '没有分类', '不知从何入手', '直接代入参数'],
    weak_codes: ['PREP-SET-1③', 'PREP-SET-2'],
    diagnostic_prompt: '学生未建立解题方向：面对含参数集合关系题，是否没想到先判断参数是否使集合为空，从而建立分类讨论框架。',
    remediation_strategy: '入手策略引导：第一步问"参数能否使集合为空"→ 第二步讨论非空情形 → 建立分类讨论框架；配阶梯式题（先判断空集再讨论）。',
    practice_config: { 巩固: { count: 2, difficulty: [2, 3], stepped: true }, 提高: { count: 1, difficulty: [6] } },
    priority: 9,
  },
  {
    error_type: '思路性错误', error_subtype: '见到函数性质题不会用图象入手',
    detect_keywords: ['没有画图', '直接代数硬算', '想不到图象', '不会转化'],
    weak_codes: ['FUNC-PROP-1①', 'FUNC-PROP-1②'],
    diagnostic_prompt: '学生面对单调性、最值、零点问题未建立"数形结合"的入手策略，只做代数运算而无图象辅助。',
    remediation_strategy: '建立策略：先画草图 → 观察趋势与交点 → 再代数验证；配2道"先画图再求解"引导题。',
    practice_config: { 巩固: { count: 2, difficulty: [3, 4], requiresGraph: true }, 提高: { count: 1, difficulty: [5, 6] } },
    priority: 8,
  },
  {
    error_type: '运算性错误', error_subtype: '因式分解或解方程漏根',
    detect_keywords: ['只写一个根', '漏根', '只求出一个解', '因式分解错'],
    weak_codes: ['PREP-QUAD-1', 'PREP-EQINEQ-1'],
    diagnostic_prompt: '判断学生是否遗漏"两个因式乘积为0则至少一个为0"的或逻辑，导致只写一个根；或因式分解本身出错。',
    remediation_strategy: '强化零因子逻辑：明确写出"所以x₁=…，或x₂=…"；解完代入检验并用韦达定理交叉核对。',
    practice_config: { 巩固: { count: 2, difficulty: [1, 2] }, 提高: { count: 1, difficulty: [4, 5] } },
    priority: 9,
  },
  {
    error_type: '逻辑性错误', error_subtype: '忽略空集是任何集合的子集',
    detect_keywords: ['分类只讨论a≠0', '答案漏0', '漏掉空集', 'B为空集没考虑'],
    weak_codes: ['PREP-SET-1③', 'PREP-SET-2'],
    diagnostic_prompt: '学生在处理B⊆A时是否只考虑了B非空，遗漏了参数使B=∅的情形。',
    remediation_strategy: '微课"空集是任何集合的子集"；变式训练：先判断参数能否使集合为空再讨论。',
    practice_config: { 巩固: { count: 2, difficulty: [2, 3] }, 提高: { count: 1, difficulty: [5, 6] } },
    priority: 9,
  },
  {
    error_type: '审题性错误', error_subtype: '忽略定义域或参数范围',
    detect_keywords: ['没看定义域', '漏条件', '忽略a>0', '范围没限制'],
    weak_codes: ['FUNC-CONCEPT-1①', 'FUNC-EXPLOG-3①'],
    diagnostic_prompt: '学生是否忽略了题目中的定义域、参数取值范围（如对数真数大于0、底数不等于1）等限制条件。',
    remediation_strategy: '建立审题清单：圈出所有限制条件，解题前先写出定义域/参数范围，每一步核对。',
    practice_config: { 巩固: { count: 2, difficulty: [2, 3] }, 提高: { count: 1, difficulty: [4, 5] } },
    priority: 7,
  },
  {
    error_type: '方法性错误', error_subtype: '不用函数图象解二次不等式',
    detect_keywords: ['纯代数硬解', '没用图象', '方法绕远', '解集写错符号'],
    weak_codes: ['PREP-QUAD-2①', 'PREP-QUAD-2②'],
    diagnostic_prompt: '学生解一元二次不等式时是否未借助二次函数图象判断解集方向，导致大于取两边/小于取中间判断错误。',
    remediation_strategy: '方法优选：画开口向上的抛物线，找零点，"大于取两边、小于取中间"；配2道图象辅助题。',
    practice_config: { 巩固: { count: 2, difficulty: [2, 3] }, 提高: { count: 1, difficulty: [4, 5] } },
    priority: 7,
  },
  {
    error_type: '表达性错误', error_subtype: '步骤缺失或结论未写全',
    detect_keywords: ['步骤不全', '只写答案', '没有写所以', '结论漏写'],
    weak_codes: ['PREP-QUAD-1', 'FUNC-PROP-1①'],
    diagnostic_prompt: '学生是否只写结果缺少关键推理步骤，或解答题结论未写全（如漏写定义域、单位、取值范围）。',
    remediation_strategy: '对照高考评分标准，训练规范书写：设→列→解→验→答，每题补全关键步骤。',
    practice_config: { 巩固: { count: 2, difficulty: [2, 3] }, 提高: { count: 1, difficulty: [4, 5] } },
    priority: 6,
  },
];

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    for (const r of RULES) {
      const codes = await client.query('SELECT id FROM knowledge_points WHERE curriculum_code = ANY($1)', [r.weak_codes]);
      const ids = codes.rows.map((x) => x.id);
      await client.query(
        `INSERT INTO diagnosis_rules (error_type,error_subtype,detect_keywords,likely_weak_points,diagnostic_prompt,remediation_strategy,practice_config,priority)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT DO NOTHING`,
        [r.error_type, r.error_subtype, r.detect_keywords, ids, r.diagnostic_prompt, r.remediation_strategy, JSON.stringify(r.practice_config), r.priority]
      );
    }
    await client.query('COMMIT');
    const q = await client.query('SELECT error_type, count(*)::int AS n FROM diagnosis_rules GROUP BY error_type ORDER BY error_type');
    console.log('诊断规则写入完成：', q.rows.map((x) => `${x.error_type}:${x.n}`).join('  '));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('写入失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
