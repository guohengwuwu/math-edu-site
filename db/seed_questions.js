// 阶段 2：高一必修第一册种子题库（30 题）
// 说明：本批题目为「依据课标条目原创」或「教材例题改编」，不虚构名校/真题来源。
// 全部答案经逐题验算；status=draft，需教师端审核后才发布。
const { Client } = require('pg');

const Q = [
  // ===== 第一章 集合与常用逻辑用语 =====
  { codes:['PREP-SET-3①'], type:'单选', stem:'已知集合 A={1,2,3}，B={2,3,4}，则 A∩B=（ ）', options:['A. {1,2}','B. {2,3}','C. {1,2,3,4}','D. {2}'], answer:'B', solution:'交集由同时属于 A 与 B 的元素组成，公共元素为 2 和 3，故 A∩B={2,3}。', diff:1, label:'基础', tags:['集合运算','交集'], source:'原创', detail:'依据 PREP-SET-3① 原创', score:5, time:2 },
  { codes:['PREP-SET-2','PREP-SET-1③'], type:'填空', stem:'已知集合 A={x | x²−3x+2=0}，B={x | ax−1=0}，若 B⊆A，则实数 a 的取值集合为____。', answer:'{0, 1, 1/2}', solution:'A={1,2}。当 a=0 时 B=∅，由空集是任何集合的子集得 B⊆A 成立；当 a≠0 时 B={1/a}，由 B⊆A 得 1/a=1 或 1/a=2，即 a=1 或 a=1/2。综上 a∈{0,1,1/2}。', diff:3, label:'中档', tags:['集合关系','子集','空集','分类讨论'], source:'原创', detail:'依据 PREP-SET-2 原创（空集易错点）', score:5, time:4 },
  { codes:['PREP-LOGIC-1①','PREP-LOGIC-1②'], type:'单选', stem:'设 x∈R，则“x>2”是“x>1”的（ ）', options:['A. 充分不必要条件','B. 必要不充分条件','C. 充要条件','D. 既不充分也不必要条件'], answer:'A', solution:'由 x>2 必得 x>1，充分性成立；由 x>1 不能推出 x>2（如 x=1.5），必要性不成立。故为充分不必要条件。也可用集合包含判断：(2,+∞)⊂(1,+∞)，小范围⇒大范围。', diff:2, label:'基础', tags:['充分条件','必要条件'], source:'教材改编', detail:'人教A版必修第一册 1.4 例题改编', score:5, time:2 },
  { codes:['PREP-LOGIC-3①'], type:'单选', stem:'命题“∀x∈R，x²+1>0”的否定是（ ）', options:['A. ∀x∈R，x²+1≤0','B. ∃x∈R，x²+1≤0','C. ∃x∈R，x²+1>0','D. ∀x∈R，x²+1<0'], answer:'B', solution:'全称量词命题的否定规则：改变量词、否定结论。故否定为“∃x∈R，x²+1≤0”。', diff:2, label:'基础', tags:['全称量词','命题否定'], source:'教材改编', detail:'人教A版必修第一册 1.5 例题改编', score:5, time:2 },
  { codes:['PREP-SET-3①','PREP-SET-3③'], type:'多选', stem:'已知集合 A={1,2}，B={2,3}，则下列结论正确的是（ ）', options:['A. A∩B={2}','B. A∪B={1,2,3}','C. A∩B={1,2,3}','D. A∪B={2}'], answer:['A','B'], solution:'交集取公共元素得 {2}，并集取所有元素得 {1,2,3}。可用 Venn 图辅助区分两种运算。', diff:2, label:'基础', tags:['集合运算','交集','并集'], source:'原创', detail:'依据 PREP-SET-3①③ 原创', score:6, time:3 },
  { codes:['PREP-SET-2','PREP-SET-1③'], type:'解答', stem:'设集合 A={x | −1≤x≤3}，B={x | m−1≤x≤2m+1}，若 B⊆A，求实数 m 的取值范围。', answer:'m∈(−∞,−2)∪[0,1]', solution:'分两种情形：①B=∅ 时 m−1>2m+1，解得 m<−2，空集是任何集合的子集，满足条件；②B≠∅ 时需同时满足 m−1≤2m+1、m−1≥−1、2m+1≤3，即 m≥−2、m≥0、m≤1，得 0≤m≤1。综上 m∈(−∞,−2)∪[0,1]。', diff:5, label:'提高', tags:['集合关系','含参数','分类讨论','空集'], source:'原创', detail:'依据 PREP-SET-2 原创（含参数分类讨论）', score:13, time:10 },

  // ===== 第二章 一元二次函数、方程和不等式 =====
  { codes:['PREP-EQINEQ-1'], type:'单选', stem:'若 a>b>0，则下列不等式一定成立的是（ ）', options:['A. a²<b²','B. 1/a<1/b','C. a−b<0','D. ab<0'], answer:'B', solution:'由 a>b>0 且 ab>0，两边同除以 ab 得 1/b>1/a，即 1/a<1/b。A 错误（a²>b²）；C 错误（a−b>0）；D 错误（ab>0）。', diff:2, label:'基础', tags:['不等式性质'], source:'教材改编', detail:'人教A版必修第一册 2.1 例题改编', score:5, time:3 },
  { codes:['PREP-EQINEQ-2'], type:'填空', stem:'若 x>0，则 x+4/x 的最小值为____。', answer:'4', solution:'由基本不等式 x+4/x ≥ 2√(x·4/x)=4，当且仅当 x=4/x 即 x=2 时取等号，故最小值为 4。', diff:2, label:'基础', tags:['基本不等式','最值'], source:'教材改编', detail:'人教A版必修第一册 2.2 例题改编', score:5, time:3 },
  { codes:['PREP-QUAD-2①'], type:'单选', stem:'不等式 x²−5x+6>0 的解集是（ ）', options:['A. (2,3)','B. (−∞,2)∪(3,+∞)','C. [2,3]','D. R'], answer:'B', solution:'因式分解得 (x−2)(x−3)>0。对应抛物线开口向上，零点为 2、3，由图象“大于取两边”得解集 (−∞,2)∪(3,+∞)。', diff:2, label:'基础', tags:['一元二次不等式','函数图象'], source:'教材改编', detail:'人教A版必修第一册 2.3 例题改编', score:5, time:3 },
  { codes:['PREP-QUAD-1','PREP-EQINEQ-1'], type:'解答', stem:'已知关于 x 的方程 x²−(m+1)x+m=0。求：（1）实数 m 的取值范围使方程有实根；（2）当 m=3 时方程的根。', answer:'（1）m∈R；（2）x=1 或 x=3', solution:'（1）判别式 Δ=(m+1)²−4m=m²−2m+1=(m−1)²≥0 对任意实数 m 恒成立，故 m∈R。（2）m=3 时方程为 x²−4x+3=0，因式分解得 (x−1)(x−3)=0，故 x=1 或 x=3。', diff:3, label:'中档', tags:['一元二次方程','判别式','因式分解'], source:'原创', detail:'依据 PREP-QUAD-1 原创', score:15, time:10 },
  { codes:['PREP-EQINEQ-2'], type:'解答', stem:'用长 20 m 的篱笆围成一个矩形菜园，怎样围才能使菜园面积最大？最大面积是多少？', answer:'围成正方形（边长 5 m）时面积最大，最大面积 25 m²', solution:'设矩形一边长为 x m，则邻边为 (10−x) m，其中 0<x<10。面积 S=x(10−x)。由基本不等式，当两数和 x+(10−x)=10 为定值时，积在两数相等时最大，即 x=10−x=5，S_max=5×5=25 m²。', diff:3, label:'中档', tags:['基本不等式','最值','实际问题'], source:'教材改编', detail:'人教A版必修第一册 2.2 应用题改编', score:15, time:10 },
  { codes:['PREP-QUAD-2①','PREP-QUAD-2②'], type:'多选', stem:'若关于 x 的不等式 ax²+bx+c>0 的解集为 (−1,2)，则下列结论正确的是（ ）', options:['A. a<0','B. a+b+c=0','C. 不等式 ax²+bx+c<0 的解集为 (−∞,−1)∪(2,+∞)','D. b>0'], answer:['A','C','D'], solution:'解集为两根之间，说明抛物线开口向下，a<0（A 对）。不等式的两根为 −1、2，由韦达定理 −b/a=−1+2=1，故 b=−a>0（D 对）。ax²+bx+c<0 的解集为两根之外，即 (−∞,−1)∪(2,+∞)（C 对）。又 x=1∈(−1,2) 属于解集，故 f(1)=a+b+c>0，B 错误。', diff:6, label:'创新', tags:['一元二次不等式','韦达定理','含参'], source:'原创', detail:'依据 PREP-QUAD-2 原创（创新题）', score:6, time:6 },

  // ===== 第三章 函数的概念与性质 =====
  { codes:['FUNC-CONCEPT-1①'], type:'单选', stem:'函数 f(x)=√(x−1) 的定义域是（ ）', options:['A. R','B. [1,+∞)','C. (1,+∞)','D. (−∞,1]'], answer:'B', solution:'偶次根式要求被开方数非负：x−1≥0，解得 x≥1，故定义域为 [1,+∞)。', diff:1, label:'基础', tags:['函数定义域'], source:'教材改编', detail:'人教A版必修第一册 3.1 例题改编', score:5, time:2 },
  { codes:['FUNC-CONCEPT-1③'], type:'填空', stem:'设 f(x)={x+1, x≤0；x², x>0}，则 f(f(−1))=____。', answer:'1', solution:'先求内层：−1≤0，故 f(−1)=−1+1=0。再求外层：0≤0，适用第一段，f(0)=0+1=1。故 f(f(−1))=1。分段函数复合求值需逐层判断自变量所在区间。', diff:3, label:'中档', tags:['分段函数','复合求值'], source:'教材改编', detail:'人教A版必修第一册 3.1 练习改编', score:5, time:4 },
  { codes:['FUNC-PROP-1①'], type:'单选', stem:'函数 f(x)=x²−2x 在区间 [1,+∞) 上（ ）', options:['A. 单调递增','B. 单调递减','C. 先增后减','D. 先减后增'], answer:'A', solution:'配方得 f(x)=(x−1)²−1，抛物线开口向上，对称轴为 x=1，故在对称轴右侧 [1,+∞) 上单调递增。', diff:2, label:'基础', tags:['函数单调性','二次函数'], source:'教材改编', detail:'人教A版必修第一册 3.2 例题改编', score:5, time:3 },
  { codes:['FUNC-PROP-1②'], type:'单选', stem:'下列函数中为偶函数的是（ ）', options:['A. f(x)=x³','B. f(x)=x²+1','C. f(x)=x+1','D. f(x)=1/x'], answer:'B', solution:'B 中 f(−x)=(−x)²+1=x²+1=f(x)，且定义域 R 关于原点对称，故为偶函数。A、D 满足 f(−x)=−f(x) 为奇函数；C 非奇非偶。', diff:2, label:'基础', tags:['函数奇偶性'], source:'原创', detail:'依据 FUNC-PROP-1② 原创', score:5, time:3 },
  { codes:['FUNC-PROP-1①','FUNC-PROP-1②'], type:'解答', stem:'已知定义在 R 上的函数 f(x) 满足 f(−x)=f(x)，且在 [0,+∞) 上单调递增。比较 f(−2)、f(1)、f(3) 的大小。', answer:'f(1)<f(−2)<f(3)', solution:'由偶函数性质得 f(−2)=f(2)。因为 1<2<3 且都在 [0,+∞) 上，由单调递增得 f(1)<f(2)<f(3)，即 f(1)<f(−2)<f(3)。', diff:4, label:'提高', tags:['函数奇偶性','单调性','综合'], source:'原创', detail:'依据 FUNC-PROP-1 原创', score:15, time:10 },
  { codes:['FUNC-APP-2①'], type:'解答', stem:'某商品原价 100 元，先涨价 x%，再降价 x%，最终价格为 99 元，求 x 的值。', answer:'x=10', solution:'最终价格为 100(1+x/100)(1−x/100)=100(1−x²/10000)=99，得 x²/10000=0.01，即 x²=100，故 x=10（涨价幅度取正值）。', diff:5, label:'提高', tags:['函数建模','二次函数'], source:'原创', detail:'依据 FUNC-APP-2① 原创', score:17, time:12 },

  // ===== 第四章 指数函数与对数函数 =====
  { codes:['FUNC-EXPLOG-2①'], type:'单选', stem:'计算 2^(1/2) · 2^(3/2) =（ ）', options:['A. 2','B. 4','C. 8','D. 16'], answer:'B', solution:'同底数幂相乘，底数不变指数相加：2^(1/2+3/2)=2²=4。', diff:1, label:'基础', tags:['指数幂运算'], source:'教材改编', detail:'人教A版必修第一册 4.1 例题改编', score:5, time:2 },
  { codes:['FUNC-EXPLOG-2③'], type:'单选', stem:'函数 y=2^x 的图象一定经过点（ ）', options:['A. (0,0)','B. (0,1)','C. (1,0)','D. (1,1)'], answer:'B', solution:'任何非零实数的 0 次幂等于 1，故 x=0 时 y=2^0=1，图象经过点 (0,1)。', diff:1, label:'基础', tags:['指数函数','特殊点'], source:'教材改编', detail:'人教A版必修第一册 4.2 例题改编', score:5, time:2 },
  { codes:['FUNC-EXPLOG-3①'], type:'填空', stem:'计算 log₂8 + log₃(1/3) = ____。', answer:'2', solution:'log₂8=log₂2³=3；log₃(1/3)=log₃3⁻¹=−1。故原式=3+(−1)=2。', diff:2, label:'基础', tags:['对数运算'], source:'教材改编', detail:'人教A版必修第一册 4.3 例题改编', score:5, time:3 },
  { codes:['FUNC-EXPLOG-3②','FUNC-EXPLOG-3③'], type:'单选', stem:'函数 y=log₂x 与 y=2^x 的图象（ ）', options:['A. 关于 x 轴对称','B. 关于 y 轴对称','C. 关于直线 y=x 对称','D. 重合'], answer:'C', solution:'对数函数 y=log₂x 与指数函数 y=2^x 互为反函数，反函数的图象关于直线 y=x 对称。', diff:2, label:'基础', tags:['对数函数','反函数'], source:'教材改编', detail:'人教A版必修第一册 4.4 例题改编', score:5, time:3 },
  { codes:['FUNC-APP-1①','FUNC-APP-1②'], type:'解答', stem:'已知 f(x)=x²−2，用二分法求方程 f(x)=0 在区间 [1,2] 内的一个近似解（精确到 0.1）。', answer:'1.4', solution:'f(1)=−1<0，f(2)=2>0，故 [1,2] 内有零点。取中点 1.5，f(1.5)=0.25>0，零点在 (1,1.5)；取 1.25，f(1.25)=−0.4375<0，在 (1.25,1.5)；取 1.375，f(1.375)≈−0.109<0，在 (1.375,1.5)；取 1.4375，f(1.4375)≈0.066>0，在 (1.375,1.4375)。区间长度 0.0625<0.1，取近似解 1.4。', diff:4, label:'提高', tags:['二分法','函数零点'], source:'教材改编', detail:'人教A版必修第一册 4.5 例题改编', score:15, time:12 },
  { codes:['FUNC-APP-2②','FUNC-EXPLOG-2③'], type:'解答', stem:'比较 2^100、3^60、5^40 的大小，并说明理由。', answer:'2^100 > 3^60 > 5^40', solution:'取常用对数比较：lg(2^100)=100lg2≈100×0.3010=30.10；lg(3^60)=60lg3≈60×0.4771=28.63；lg(5^40)=40lg5≈40×0.6990=27.96。因对数函数单调递增，故 2^100>3^60>5^40。', diff:6, label:'创新', tags:['指数函数','对数运算','增长差异'], source:'原创', detail:'依据 FUNC-APP-2② 原创（创新题）', score:17, time:15 },

  // ===== 第五章 三角函数 =====
  { codes:['FUNC-TRIG-1'], type:'填空', stem:'把 60° 化为弧度：60° = ____ rad。', answer:'π/3', solution:'由 180°=π rad，得 60°=(60/180)π=π/3 rad。', diff:1, label:'基础', tags:['弧度制','角度互化'], source:'教材改编', detail:'人教A版必修第一册 5.1 例题改编', score:5, time:2 },
  { codes:['FUNC-TRIG-3'], type:'单选', stem:'已知 sinα=3/5，且 α 为第一象限角，则 cosα=（ ）', options:['A. 4/5','B. −4/5','C. 3/4','D. 4/3'], answer:'A', solution:'由同角关系 sin²α+cos²α=1 得 cos²α=1−9/25=16/25。α 在第一象限，cosα>0，故 cosα=4/5。', diff:2, label:'基础', tags:['同角三角函数关系'], source:'教材改编', detail:'人教A版必修第一册 5.2 例题改编', score:5, time:3 },
  { codes:['FUNC-TRIG-2①','FUNC-TRIG-2②'], type:'单选', stem:'函数 y=sinx 的最小正周期是（ ）', options:['A. π/2','B. π','C. 2π','D. 4π'], answer:'C', solution:'正弦函数 y=sinx 的最小正周期为 2π。', diff:1, label:'基础', tags:['三角函数周期'], source:'教材改编', detail:'人教A版必修第一册 5.4 例题改编', score:5, time:2 },
  { codes:['FUNC-TRIG-4①②'], type:'填空', stem:'计算 cos60°cos30° − sin60°sin30° = ____。', answer:'0', solution:'逆用两角和的余弦公式 cos(α+β)=cosαcosβ−sinαsinβ，原式=cos(60°+30°)=cos90°=0。', diff:3, label:'中档', tags:['两角和余弦公式','三角恒等变换'], source:'教材改编', detail:'人教A版必修第一册 5.5 例题改编', score:5, time:4 },
  { codes:['FUNC-TRIG-2③'], type:'解答', stem:'已知函数 f(x)=2sin(2x+π/6)，求它的振幅、周期、初相，并写出它的单调递增区间。', answer:'振幅 2，周期 π，初相 π/6；递增区间为 [kπ−π/3, kπ+π/6]（k∈Z）', solution:'由 f(x)=Asin(ωx+φ) 得振幅 A=2，周期 T=2π/ω=2π/2=π，初相 φ=π/6。求递增区间：令 −π/2+2kπ ≤ 2x+π/6 ≤ π/2+2kπ，解得 −π/3+kπ ≤ x ≤ π/6+kπ，故递增区间为 [kπ−π/3, kπ+π/6]（k∈Z）。', diff:4, label:'提高', tags:['三角函数图象','参数意义','单调区间'], source:'原创', detail:'依据 FUNC-TRIG-2③ 原创', score:15, time:12 },
  { codes:['FUNC-TRIG-5'], type:'解答', stem:'某摩天轮半径为 50 m，圆心距地面 60 m，以角速度 π/30 rad/min 逆时针旋转。游客从最低点上线，求 15 分钟后游客离地面的高度，并写出高度 h 关于时间 t（min）的函数解析式。', answer:'60 m；h(t)=60−50cos(πt/30)', solution:'以圆心为参考，最低点时游客在圆心正下方 50 m 处，离地 60−50=10 m。t 分钟后转过角度 θ=πt/30，游客相对圆心的竖直位移为 −50cos(πt/30)，故 h(t)=60−50cos(πt/30)（t≥0）。当 t=15 时，πt/30=π/2，cos(π/2)=0，得 h=60 m。检验：t=0 时 h=10 m（最低点），t=30 时 h=110 m（最高点），符合实际。', diff:6, label:'创新', tags:['三角函数建模','周期变化','实际应用'], source:'原创', detail:'依据 FUNC-TRIG-5 原创（创新题）', score:17, time:15 },
];

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    let n = 0;
    for (const q of Q) {
      const kp = await client.query('SELECT id FROM knowledge_points WHERE curriculum_code = ANY($1)', [q.codes]);
      await client.query(
        `INSERT INTO questions (knowledge_point_ids,question_type,stem,options,answer,solution,difficulty,difficulty_label,exam_point_tags,source,source_detail,score,time_estimate,status,created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft','teacher')`,
        [kp.rows.map((x) => x.id), q.type, q.stem, q.options ? JSON.stringify(q.options) : null, Array.isArray(q.answer) ? JSON.stringify(q.answer) : q.answer, q.solution, q.diff, q.label, q.tags, q.source, q.detail, q.score, q.time]
      );
      n++;
    }
    await client.query('COMMIT');
    const r = await client.query('SELECT difficulty_label, count(*)::int AS n FROM questions GROUP BY difficulty_label ORDER BY difficulty_label');
    const s = await client.query('SELECT source, count(*)::int AS n FROM questions GROUP BY source ORDER BY source');
    console.log(`种子题库写入完成：${n} 题`);
    console.log('难度分布：' + r.rows.map((x) => `${x.difficulty_label}:${x.n}`).join(' '));
    console.log('来源分布：' + s.rows.map((x) => `${x.source}:${x.n}`).join(' '));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('写入失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
