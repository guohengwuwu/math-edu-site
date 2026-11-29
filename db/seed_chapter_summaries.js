// 阶段 4A：按节填充章节知识总结
// 依据：课标（2017版2025修订）内容要求原文 + 人教A版必修第一册章节 + 已验算题库
// 典型考题的 questionId 从题库按题干匹配，匹配不到则留空（不编造题目）
const fs = require('fs');
const { Client } = require('pg');

fs.readFileSync('.env', 'utf8').split('\n').forEach((line) => {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
});

// 每节：key=section_no, title, core(核心知识), mistakes(易错点), exampleStem(题库题干片段，用于关联)
const summaries = [
  {
    key: '1.1.1', title: '集合的概念',
    core: `**集合与元素**：集合是由一些确定的对象组成的整体，这些对象称为元素。元素与集合的关系是"属于"($a\\in A$)或"不属于"($a\\notin A$)。\n\n**集合的特性**：确定性（元素归属明确）、互异性（元素不重复）、无序性（元素无先后）。\n\n**常用数集**：$\\mathbb{N}$（自然数集）、$\\mathbb{Z}$（整数集）、$\\mathbb{Q}$（有理数集）、$\\mathbb{R}$（实数集）。\n\n**表示方法**：列举法（如 $\\{1,2,3\\}$）、描述法（如 $\\{x\\mid x>0\\}$）。\n\n**全集与空集**：全集 $U$ 是所研究问题涉及的全部对象组成的集合；空集 $\\varnothing$ 是不含任何元素的集合。注意 $\\varnothing\\neq\\{\\varnothing\\}$。`,
    mistakes: ['把 $a$ 与 $\\{a\\}$ 混为一谈（课标教学提示明确指出：$a\\in\\{a\\}$，但 $a$ 与 $\\{a\\}$ 不相同）', '忽略集合元素的互异性，如 $\\{1,1,2\\}$ 写法错误', '描述法中混淆代表元素，如把 $\\{y\\mid y=x^2\\}$ 误认为定义域'],
    exampleStem: '已知集合 A={1,2,3}',
  },
  {
    key: '1.1.2', title: '集合间的基本关系',
    core: `**子集**：若集合 $A$ 的任一元素都是 $B$ 的元素，则 $A\\subseteq B$。\n\n**真子集**：$A\\subseteq B$ 且 $A\\neq B$，记作 $A\\subsetneqq B$。\n\n**集合相等**：$A\\subseteq B$ 且 $B\\subseteq A$，则 $A=B$。\n\n**空集的性质**：空集是任何集合的子集，是任何非空集合的真子集（$\\varnothing\\subseteq A$ 恒成立）。\n\n**子集个数**：含 $n$ 个元素的集合有 $2^n$ 个子集、$2^n-1$ 个真子集、$2^n-2$ 个非空真子集。\n\n**表示**：子集关系可用 Venn 图直观表示——小圆在大圆内部。`,
    mistakes: ['求含参集合的子集时**忽略空集情形**（诊断规则"逻辑性错误·忽略空集"的直接对应训练点）', '混淆 $\\subseteq$ 与 $\\subsetneqq$ 的符号', '把"属于"与"包含于"混用：元素与集合用 $\\in$，集合与集合用 $\\subseteq$'],
    exampleStem: '已知集合 A={x | x²−3x+2=0}',
  },
  {
    key: '1.1.3', title: '集合的基本运算',
    core: `**交集**：$A\\cap B=\\{x\\mid x\\in A\\text{ 且 }x\\in B\\}$。\n\n**并集**：$A\\cup B=\\{x\\mid x\\in A\\text{ 或 }x\\in B\\}$（"或"含两者兼具的情形）。\n\n**补集**：$\\complement_U A=\\{x\\mid x\\in U\\text{ 且 }x\\notin A\\}$，依赖给定全集 $U$。\n\n**运算律**：交换律、结合律、分配律；德摩根律 $\\complement_U(A\\cap B)=(\\complement_U A)\\cup(\\complement_U B)$，$\\complement_U(A\\cup B)=(\\complement_U A)\\cap(\\complement_U B)$。\n\n**Venn 图**：用图形表达集合关系与运算，体现"图形语言→符号语言"的转换（课标强调三种语言的互相转换）。`,
    mistakes: ['混淆交集"且"与并集"或"', '求补集时未指明或不注意全集 $U$ 的范围', '含参数集合运算后不检验结果是否满足原条件'],
    exampleStem: '已知集合 A={1,2,3}，B={2,3,4}',
  },
  {
    key: '1.1.4', title: '充分条件与必要条件',
    core: `**充分条件**：若 $p\\Rightarrow q$，则 $p$ 是 $q$ 的充分条件。\n\n**必要条件**：若 $p\\Rightarrow q$，则 $q$ 是 $p$ 的必要条件。\n\n**充要条件**：若 $p\\Rightarrow q$ 且 $q\\Rightarrow p$，则 $p$ 是 $q$ 的充要条件，记作 $p\\Leftrightarrow q$。\n\n**与定理的关系**：判定定理给出的是充分条件，性质定理给出的是必要条件，数学定义给出的是充要条件（课标内容要求原文）。\n\n**集合视角**：若 $A=\\{x\\mid p(x)\\}$，$B=\\{x\\mid q(x)\\}$，则 $A\\subseteq B\\Leftrightarrow p$ 是 $q$ 的充分条件——"小范围推大范围"是判断方向的直观口诀。`,
    mistakes: ['把充分与必要的方向弄反（高频错误：混淆"谁推谁"）', '忽略集合为空集时充分条件的vacuous成立', '判断充要条件只验证一个方向'],
    exampleStem: '设 x∈R，则“x>2”是“x>1”的',
  },
  {
    key: '1.1.5', title: '全称量词与存在量词',
    core: `**全称量词**："所有的""任意一个"，符号 $\\forall$。全称量词命题 $\\forall x\\in M,p(x)$。\n\n**存在量词**："存在一个""至少有一个"，符号 $\\exists$。存在量词命题 $\\exists x\\in M,p(x)$。\n\n**命题的否定**（课标要求重点）：\n- 全称量词命题的否定是存在量词命题：$\\neg(\\forall x\\in M,p(x))=\\exists x\\in M,\\neg p(x)$。\n- 存在量词命题的否定是全称量词命题：$\\neg(\\exists x\\in M,p(x))=\\forall x\\in M,\\neg p(x)$。\n\n**要点**：量词改变，结论否定，变量的取值范围 $M$ 不变。`,
    mistakes: ['否定时只否定结论而忘记改变量词', '否定时误改变量的取值范围', '把"命题的否定"与"否命题"混淆'],
    exampleStem: '命题“∀x∈R，x²+1>0”的否定是',
  },
  {
    key: '2.2.1', title: '等式性质与不等式性质',
    core: `**不等式的基本性质**（课标要求掌握）：\n1. 对称性：$a>b\\Leftrightarrow b<a$。\n2. 传递性：$a>b,b>c\\Rightarrow a>c$。\n3. 加法单调性：$a>b\\Rightarrow a+c>b+c$。\n4. 乘法单调性：$a>b,c>0\\Rightarrow ac>bc$；$a>b,c<0\\Rightarrow ac<bc$（**乘除负数要变号**）。\n5. 同向可加性：$a>b,c>d\\Rightarrow a+c>b+d$。\n6. 同向同正可乘性：$a>b>0,c>d>0\\Rightarrow ac>bd$。\n\n**比较大小**：作差法 $a-b$ 与 0 比较；作商法（同正时）$a/b$ 与 1 比较。`,
    mistakes: ['不等式两边乘除负数时忘记改变不等号方向（最高频运算错误）', '误用同向可乘性而未验证"同正"条件', '作差后符号判断错误'],
    exampleStem: '若 a>b>0，则下列不等式一定成立的是',
  },
  {
    key: '2.2.2', title: '基本不等式',
    core: `**基本不等式**：$\\sqrt{ab}\\leq\\dfrac{a+b}{2}$（$a\\geq0,b\\geq0$），当且仅当 $a=b$ 时取等号。\n\n**变形**：$a+b\\geq2\\sqrt{ab}$；$ab\\leq\\left(\\dfrac{a+b}{2}\\right)^2$。\n\n**求最值三步）：一正（各项为正）、二定（和或积为定值）、三相等（验证取等条件能否成立）。\n\n**应用模型**：已知和求积的最大值；已知积求和的最小值。`,
    mistakes: ['忽略"一正二定三相等"中的取等验证，导致最值取不到', '各项非正时直接使用基本不等式', '拼凑定值失败时强行套用'],
    exampleStem: '若 x>0，则 x+4/x 的最小值为',
  },
  {
    key: '2.2.3', title: '二次函数与一元二次方程、不等式',
    core: `**函数观点（课标核心立意）**：一元二次方程 $ax^2+bx+c=0$ 的实根就是二次函数 $y=ax^2+bx+c$ 图象与 $x$ 轴交点的横坐标；一元二次不等式 $ax^2+bx+c>0$ 的解集就是图象在 $x$ 轴上方部分对应的 $x$ 取值范围。\n\n**判别式**：$\\Delta=b^2-4ac$。$\\Delta>0$ 两个不等实根；$\\Delta=0$ 两个相等实根；$\\Delta<0$ 无实根。\n\n**解不等式步骤**（$a>0$）：①化标准形；②求 $\\Delta$ 与根；③画抛物线草图；④"大于取两边，小于取中间"（$a<0$ 先化正）。\n\n**解集表示**：用区间或集合表示，如 $\\{x\\mid x<-1\\text{ 或 }x>2\\}$。`,
    mistakes: ['$a<0$ 时未化为正就直接用"大于取两边"', '把解集端点开闭写错（严格不等号用开区间）', '忽略 $\\Delta<0$ 时不等式恒正/恒负的情形'],
    exampleStem: '不等式 x²−5x+6>0 的解集是',
  },
  {
    key: '3.3.1', title: '函数的概念及其表示',
    core: `**函数定义**（集合与对应观点）：设 $A,B$ 是非空实数集，若对 $A$ 中每一个 $x$，按某个对应法则 $f$，在 $B$ 中都有唯一确定的 $y$ 与之对应，则 $f:A\\rightarrow B$ 是函数。\n\n**三要素**：定义域、对应关系、值域。定义域与对应关系确定，值域随之确定。\n\n**定义域求解**：分式分母不为零；偶次根式被开方数非负；对数真数为正；实际问题符合实际意义。\n\n**表示方法**：解析法、图象法、列表法。\n\n**分段函数**：在不同区间用不同解析式表示，是一个函数而非多个函数；求值时先判断自变量所在区间。`,
    mistakes: ['求定义域时只看解析式忽略实际意义', '分段函数求值时选错区间', '把 $f(x)$ 理解成 $f$ 乘 $x$'],
    exampleStem: '函数 f(x)=√(x−1) 的定义域是',
  },
  {
    key: '3.3.2', title: '函数的基本性质',
    core: `**单调性**：$f(x)$ 在区间 $D$ 上单调递增 $\\Leftrightarrow$ 任意 $x_1<x_2\\in D$，$f(x_1)<f(x_2)$。证明用"取值—作差—变形—定号—下结论"五步法。\n\n**最值**：最大值/最小值是函数在整个定义域（或给定区间）上的整体概念。\n\n**奇偶性**：$f(-x)=f(x)$ 为偶函数（图象关于 $y$ 轴对称）；$f(-x)=-f(x)$ 为奇函数（图象关于原点对称）。**前提是定义域关于原点对称**。\n\n**周期性**：存在非零常数 $T$，使 $f(x+T)=f(x)$ 恒成立。`,
    mistakes: ['判断奇偶性前不检查定义域是否关于原点对称', '单调区间写成并集（应用逗号或"和"连接）', '把"单调递增"与"严格递增"的表述混用'],
    exampleStem: '下列函数中为偶函数的是',
  },
  {
    key: '3.3.3', title: '幂函数',
    core: `**定义**：形如 $y=x^\\alpha$（$\\alpha\\in\\mathbb{R}$）的函数称为幂函数。\n\n**五个代表函数**：$y=x,\\;y=x^2,\\;y=x^3,\\;y=\\sqrt{x}=x^{1/2}$，$y=\\dfrac{1}{x}=x^{-1}$（课标指定的五个实例）。\n\n**图象规律**：$\\alpha>0$ 时在第一象限递增；$\\alpha<0$ 时在第一象限递减且过定点 $(1,1)$。所有幂函数都过 $(1,1)$。\n\n**性质比较**：结合图象看定义域、值域、奇偶性、单调性。`,
    mistakes: ['把幂函数 $y=x^\\alpha$ 与指数函数 $y=a^x$ 混淆（自变量位置不同）', '忽略 $\\alpha<0$ 时 $x=0$ 无定义', '记错各函数经过的定点'],
    exampleStem: '',
  },
  {
    key: '3.3.4', title: '函数的应用（一）',
    core: `**函数模型**：用函数刻画现实问题中变量之间的依赖关系，是数学建模的核心环节。\n\n**建模步骤**：读题理解实际情境 → 抽象出变量与关系 → 选择恰当函数类型（一次、二次、指数、对数、分段等）→ 求解 → 回代检验实际意义。\n\n**常见模型**：二次函数求最值（面积、利润）；分段函数（阶梯计价）；指数函数（增长、衰减）。\n\n**课标要求**：在实际情境中，会选择合适的函数类型刻画现实问题的变化规律。`,
    mistakes: ['求出的数学解不考虑实际意义（如长度为负）', '忽略自变量的实际取值范围', '建错函数类型导致模型偏差'],
    exampleStem: '用长 20 m 的篱笆围成一个矩形菜园',
  },
  {
    key: '4.4.1', title: '指数',
    core: `**指数幂的拓展**：由整数指数幂逐步拓展到分数指数幂、无理数指数幂，最终到实数指数幂 $a^\\alpha$（$a>0$）。\n\n**运算性质**（$a>0,b>0$）：\n- $a^m\\cdot a^n=a^{m+n}$；$(a^m)^n=a^{mn}$；$\\dfrac{a^m}{a^n}=a^{m-n}$\n- $(ab)^n=a^nb^n$；$a^0=1$；$a^{-n}=\\dfrac{1}{a^n}$\n\n**分数指数幂**：$a^{m/n}=\\sqrt[n]{a^m}$（$a>0$）。`,
    mistakes: ['同底数幂相乘误把指数相乘', '负指数幂误认为结果为负', '忽略底数 $a>0$ 的前提'],
    exampleStem: '计算 2^(1/2) · 2^(3/2)',
  },
  {
    key: '4.4.2', title: '指数函数',
    core: `**定义**：形如 $y=a^x$（$a>0$ 且 $a\\neq1$）的函数。\n\n**图象**：过定点 $(0,1)$；定义域 $\\mathbb{R}$，值域 $(0,+\\infty)$。\n\n**性质**：\n- $a>1$ 时在 $\\mathbb{R}$ 上单调递增；$0<a<1$ 时单调递减。\n- 图象都在 $x$ 轴上方，且以 $x$ 轴为渐近线。\n\n**底数影响**：在第一象限，底数越大图象上升越快。`,
    mistakes: ['忽略底数 $a>0$ 且 $a\\neq1$ 的限制', '把指数函数与幂函数的图象特征记混', '误认为指数函数值可以取到 0'],
    exampleStem: '函数 y=2^x 的图象一定经过点',
  },
  {
    key: '4.4.3', title: '对数',
    core: `**定义**：若 $a^b=N$（$a>0,a\\neq1$），则 $b=\\log_a N$。\n\n**恒等式**：$a^{\\log_a N}=N$；$\\log_a a^b=b$。\n\n**运算性质**（$M,N>0$）：\n- $\\log_a(MN)=\\log_a M+\\log_a N$\n- $\\log_a\\dfrac{M}{N}=\\log_a M-\\log_a N$\n- $\\log_a M^n=n\\log_a M$\n\n**换底公式**：$\\log_a b=\\dfrac{\\log_c b}{\\log_c a}$（$c>0,c\\neq1$），可化为自然对数或常用对数（课标要求）。`,
    mistakes: ['真数非正时强行取对数', '对数相加误写成真数相加', '换底公式分子分母颠倒'],
    exampleStem: '计算 log₂8 + log₃(1/3)',
  },
  {
    key: '4.4.4', title: '对数函数',
    core: `**定义**：形如 $y=\\log_a x$（$a>0$ 且 $a\\neq1$）的函数。\n\n**图象与性质**：过定点 $(1,0)$；定义域 $(0,+\\infty)$，值域 $\\mathbb{R}$。\n- $a>1$ 时单调递增；$0<a<1$ 时单调递减。\n- 以 $y$ 轴为渐近线。\n\n**反函数**：$y=\\log_a x$ 与 $y=a^x$ 互为反函数，图象关于直线 $y=x$ 对称（课标要求）。`,
    mistakes: ['求定义域时忽略真数大于 0', '忽略底数范围对单调性的影响', '反函数图象对称轴记成 $y=-x$'],
    exampleStem: '函数 y=log₂x 与 y=2^x 的图象',
  },
  {
    key: '4.4.5', title: '函数的应用（二）',
    core: `**零点与方程**：函数 $f(x)$ 的零点就是方程 $f(x)=0$ 的实数解，即图象与 $x$ 轴交点的横坐标。\n\n**零点存在定理**：若 $f(x)$ 在 $[a,b]$ 上连续且 $f(a)\\cdot f(b)<0$，则在 $(a,b)$ 内至少有一个零点。\n\n**二分法**：反复把零点所在区间一分为二，通过判断端点函数值符号逐步缩小范围，求得近似解。\n\n**增长速度比较**：$\\log_a x$（对数增长）$< x$（直线上升）$< a^x$（指数爆炸）（$a>1$，$x$ 充分大）。课标要求借助计算工具体会。`,
    mistakes: ['把零点理解为点坐标而非横坐标数值', '零点存在定理未验证连续性', '误认为 $f(a)f(b)>0$ 时区间内一定无零点（可能有两个）'],
    exampleStem: '已知 f(x)=x²−2，用二分法求方程',
  },
  {
    key: '5.5.1', title: '任意角和弧度制',
    core: `**任意角**：角可以看作射线绕端点旋转而成，分正角（逆时针）、负角（顺时针）、零角。\n\n**终边相同的角**：与 $\\alpha$ 终边相同的角集合为 $\\beta=\\alpha+k\\cdot360^\\circ$（$k\\in\\mathbb{Z}$）。\n\n**弧度制**：长度等于半径的圆弧所对的圆心角为 1 弧度（rad）。换算：$180^\\circ=\\pi$ rad，$1^\\circ=\\dfrac{\\pi}{180}$ rad。\n\n**弧长与扇形面积**：$l=|\\alpha|r$， $S=\\dfrac{1}{2}|\\alpha|r^2$（$\\alpha$ 为弧度数）。`,
    mistakes: ['角度与弧度混用（如 $\\sin30$ 未写 $\\circ$）', '终边相同角的集合漏写 $k\\in\\mathbb{Z}$', '弧长公式中 $\\alpha$ 未用弧度制'],
    exampleStem: '把 60° 化为弧度',
  },
  {
    key: '5.5.2', title: '三角函数的概念',
    core: `**单位圆定义**：设角 $\\alpha$ 的终边与单位圆交于点 $P(x,y)$，则 $\\sin\\alpha=y$，$\\cos\\alpha=x$，$\\tan\\alpha=\\dfrac{y}{x}$（$x\\neq0$）。\n\n**三角函数值符号**：正弦看纵坐标、余弦看横坐标、正切看横纵坐标之比，按象限判断符号（一全正、二正弦、三正切、四余弦）。\n\n**同角基本关系**：$\\sin^2\\alpha+\\cos^2\\alpha=1$；$\\dfrac{\\sin\\alpha}{\\cos\\alpha}=\\tan\\alpha$。\n\n**诱导公式基础**：利用单位圆的对称性可得 $\\sin(\\alpha+2k\\pi)=\\sin\\alpha$ 等周期性结论。`,
    mistakes: ['求三角函数值时忽略角的终边所在象限导致符号错误', '同角关系平方时丢符号', '把 $\\tan\\alpha$ 存在的条件（$\\cos\\alpha\\neq0$）遗漏'],
    exampleStem: '已知 sinα=3/5，且 α 为第一象限角',
  },
  {
    key: '5.5.3', title: '诱导公式',
    core: `**推导基础**：借助单位圆的对称性（课标要求"利用定义推导"而非死记）。\n\n**常用公式**（$\\alpha$ 为任意角）：\n- $\\sin(\\pi+\\alpha)=-\\sin\\alpha$，$\\cos(\\pi+\\alpha)=-\\cos\\alpha$\n- $\\sin(-\\alpha)=-\\sin\\alpha$，$\\cos(-\\alpha)=\\cos\\alpha$\n- $\\sin(\\pi-\\alpha)=\\sin\\alpha$，$\\cos(\\pi-\\alpha)=-\\cos\\alpha$\n- $\\sin(\\dfrac{\\pi}{2}-\\alpha)=\\cos\\alpha$，$\\cos(\\dfrac{\\pi}{2}-\\alpha)=\\sin\\alpha$\n\n**口诀**：奇变偶不变（看 $\\dfrac{k\\pi}{2}$ 中 $k$ 的奇偶），符号看象限。`,
    mistakes: ['公式中函数名变与不变的判断出错', '符号判断错误（把 $\\alpha$ 误当锐角看象限）', '弧度与角度混用'],
    exampleStem: '计算 cos60°cos30° − sin60°sin30°',
  },
  {
    key: '5.5.4', title: '三角函数的图象与性质',
    core: `**正弦函数** $y=\\sin x$：定义域 $\\mathbb{R}$，值域 $[-1,1]$，最小正周期 $2\\pi$，奇函数；在 $[-\\dfrac{\\pi}{2}+2k\\pi,\\dfrac{\\pi}{2}+2k\\pi]$ 上递增。\n\n**余弦函数** $y=\\cos x$：值域 $[-1,1]$，周期 $2\\pi$，偶函数；在 $[-\\pi+2k\\pi,2k\\pi]$ 上递增。\n\n**正切函数** $y=\\tan x$：定义域 $\\{x\\mid x\\neq\\dfrac{\\pi}{2}+k\\pi\\}$，值域 $\\mathbb{R}$，周期 $\\pi$，奇函数；在每个区间 $(-\\dfrac{\\pi}{2}+k\\pi,\\dfrac{\\pi}{2}+k\\pi)$ 上递增。\n\n**课标要求**：借助图象理解三函数在指定区间上的性质。`,
    mistakes: ['正切函数的周期记成 $2\\pi$', '单调区间漏加周期 $k\\pi$ 或 $2k\\pi$', '正切函数的定义域遗漏排除点'],
    exampleStem: '函数 y=sinx 的最小正周期是',
  },
  {
    key: '5.5.5', title: '三角恒等变换',
    core: `**两角和差公式**：\n- $\\cos(\\alpha-\\beta)=\\cos\\alpha\\cos\\beta+\\sin\\alpha\\sin\\beta$（基础公式，课标要求经历推导）\n- $\\cos(\\alpha+\\beta)=\\cos\\alpha\\cos\\beta-\\sin\\alpha\\sin\\beta$\n- $\\sin(\\alpha\\pm\\beta)=\\sin\\alpha\\cos\\beta\\pm\\cos\\alpha\\sin\\beta$\n- $\\tan(\\alpha\\pm\\beta)=\\dfrac{\\tan\\alpha\\pm\\tan\\beta}{1\\mp\\tan\\alpha\\tan\\beta}$\n\n**二倍角公式**：$\\sin2\\alpha=2\\sin\\alpha\\cos\\alpha$；$\\cos2\\alpha=\\cos^2\\alpha-\\sin^2\\alpha=2\\cos^2\\alpha-1=1-2\\sin^2\\alpha$。\n\n**恒等变换常用技巧**：角的配凑（如 $2\\alpha=(\\alpha+\\beta)+(\\alpha-\\beta)$）、升幂降幂、辅助角公式。课标明确积化和差、和差化积、半角公式不要求记忆。`,
    mistakes: ['公式符号记错（尤其 $\\cos(\\alpha+\\beta)$ 的减号）', '忽视公式适用条件（如 $\\tan$ 公式分母非零）', '过度记忆课标不要求的公式增加负担'],
    exampleStem: '计算 cos60°cos30° − sin60°sin30°',
  },
  {
    key: '5.5.6', title: '函数 y=Asin(ωx+φ) 的图象',
    core: `**参数意义**（$A\\neq0,\\omega\\neq0$）：\n- $A$：振幅，决定纵向伸缩，值域 $[-|A|,|A|]$。\n- $\\omega$：角频率，周期 $T=\\dfrac{2\\pi}{|\\omega|}$，决定横向伸缩。\n- $\\varphi$：初相，决定左右平移（相位）。\n\n**图象变换两条路径**：\n1. 先平移后伸缩：$y=\\sin x\\rightarrow y=\\sin(x+\\varphi)\\rightarrow y=\\sin(\\omega x+\\varphi)\\rightarrow y=A\\sin(\\omega x+\\varphi)$\n2. 先伸缩后平移：$y=\\sin x\\rightarrow y=\\sin\\omega x\\rightarrow y=\\sin\\omega(x+\\dfrac{\\varphi}{\\omega})$（**注意平移量是 $\\dfrac{\\varphi}{\\omega}$ 而非 $\\varphi$**）\n\n**课标要求**：结合具体实例了解 $A,\\omega,\\varphi$ 的实际意义，借助图象理解参数变化的影响。`,
    mistakes: ['先伸缩后平移时平移量算错（高频错误）', '周期公式漏绝对值或记成 $\\dfrac{\\pi}{\\omega}$', '振幅 $A$ 为负时未取绝对值'],
    exampleStem: '已知函数 f(x)=2sin(2x+π/6)',
  },
  {
    key: '5.5.7', title: '三角函数的应用',
    core: `**建模思想**：三角函数是刻画周期性现象（如潮汐、气温、摩天轮、交流电）的基本数学模型。\n\n**建模步骤**：理解实际情境 → 确定周期 $T$ 从而求 $\\omega=\\dfrac{2\\pi}{T}$ → 确定振幅 $A$ 与平衡位置 → 由初始条件定 $\\varphi$ → 建立 $y=A\\sin(\\omega x+\\varphi)+b$ 模型 → 求解并检验。\n\n**课标要求**：会用三角函数解决简单的实际问题，体会构建刻画事物周期变化的数学模型。`,
    mistakes: ['从实际情境中提取周期与振幅错误', '初相 $\\varphi$ 的确定忽略初始状态', '解出结果未回归实际情境检验'],
    exampleStem: '某摩天轮半径为 50 m',
  },
];

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    // 取所有知识点的编码与 id 映射
    const kpRes = await client.query('SELECT id::text AS id, curriculum_code, chapter_no, section_no, section_title, curriculum_requirement, academic_requirement, core_literacy FROM knowledge_points');
    const qRes = await client.query("SELECT id::text AS id, stem FROM questions WHERE status='published'");
    let inserted = 0;
    let skipped = 0;
    for (const s of summaries) {
      const kps = kpRes.rows.filter((k) => `${k.chapter_no}.${k.section_no}` === s.key);
      if (!kps.length) { console.log('跳过（无知识点）:', s.key); skipped++; continue; }
      const pointIds = kps.map((k) => k.id);
      const requirements = [...new Set(kps.map((k) => k.curriculum_requirement).filter(Boolean))].join(' ');
      const academic = [...new Set(kps.map((k) => k.academic_requirement).filter(Boolean))].join(' ');
      const literacy = [...new Set(kps.flatMap((k) => k.core_literacy || []))];
      const chapter = kps[0].chapter_no;
      const sectionTitle = kps[0].section_title;
      // 关联题库题（按题干片段匹配，不编造）
      const matched = s.exampleStem ? qRes.rows.find((q) => q.stem.includes(s.exampleStem)) : null;
      const typical = matched ? [{
        questionId: matched.id,
        stem: matched.stem,
        target: `${sectionTitle}的核心概念与方法（${literacy.join('、') || '数学运算'}素养）`,
        note: '引用自本站已验算题库',
      }] : [];
      await client.query(
        `INSERT INTO chapter_summaries
         (volume, chapter_no, chapter_title, section_no, section_title, knowledge_point_ids,
          core_knowledge, typical_examples, common_mistakes, curriculum_requirement,
          academic_requirement, core_literacy, status, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'published','AI整理-教师复核')
         ON CONFLICT (volume, chapter_no, section_no) DO UPDATE SET
          core_knowledge=EXCLUDED.core_knowledge, typical_examples=EXCLUDED.typical_examples,
          common_mistakes=EXCLUDED.common_mistakes, updated_at=now()`,
        ['人教A版必修第一册', chapter, `第${chapter}章`, kps[0].section_no, s.title, pointIds,
         s.core, JSON.stringify(typical), s.mistakes, requirements, academic, literacy],
      );
      inserted++;
    }
    const v = await client.query('SELECT count(*)::int n, count(*) FILTER (WHERE jsonb_array_length(typical_examples)>0)::int with_q FROM chapter_summaries');
    console.log(`章节总结写入 ${inserted} 节，跳过 ${skipped}，当前共 ${v.rows[0].n} 节，其中 ${v.rows[0].with_q} 节关联了题库题`);
  } catch (e) {
    console.error('填充失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
