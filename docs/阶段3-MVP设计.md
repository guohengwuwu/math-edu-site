# 阶段 3 MVP 设计（待确认）

> 状态：**设计中，尚未写业务代码**。确认后按 3A / 3B / 3C 三个子批次开发，每批可演示、再确认。

---

## 一、现状盘点（设计依据）

| 已有 | 状态 | 本阶段处理 |
|---|---|---|
| `client/src/App.tsx` 骨架页 | 仅展示系统状态 | 替换为真实页面与路由 |
| `GET /api/health` | 正常 | 保留 |
| `GET /api/mistakes` | 返回全部错题，无用户隔离 | **改造**为按当前学生过滤 |
| `POST /api/diagnose` | 接收 `content`，返回纯文本 | **保留兼容**，新增 `mistakeId` 与结构化输出 |
| `services/ai.ts` | 单轮文本 prompt | 扩展为 JSON 结构化调用，保留原函数 |
| 7 张表 | 44 知识点 / 30 题 / 9 规则 | 增量扩展 4 张字段 + 3 张新表 |

---

## 二、页面结构

### 2.1 学生端（6 个页面）

| 路径 | 页面 | 核心操作 |
|---|---|---|
| `/login` | 登录 / 注册 | 学生注册（昵称 + 密码）；教师账号由初始化脚本创建 |
| `/` | 学习首页 | 学习概览（错题数、待练习数、薄弱点数）+ 快速入口 |
| `/mistakes/new` | 错题录入 | 文字录入 / 拍照 OCR → **人工确认文本** → 保存 |
| `/mistakes` | 错题本 | 列表、按错误类型筛选、查看诊断与练习记录 |
| `/diagnosis/:id` | 诊断结果 | 错误类型、薄弱知识点（绑定课标条目原文）、学习建议、生成练习按钮 |
| `/practice/:sessionId` | 针对性练习 | 巩固 2 题 + 提高 2 题，逐题作答、提交、看解析 |
| `/dashboard` | 学情看板 | 知识点掌握度、薄弱点 Top5、七类错误分布 |

### 2.2 教师端（3 个页面，精简版）

| 路径 | 页面 | 核心操作 |
|---|---|---|
| `/teacher/questions` | 题库管理 | 按章节/难度/状态筛选，新增、编辑、审核发布 |
| `/teacher/review` | 内容审核 | 待审核列表（含 AI 生成题），通过 / 驳回 |
| `/teacher/insights` | 学情查看 | 学生列表 → 单个学生详情（薄弱点、错题、练习正确率） |

导航：顶部栏左侧品牌 + 学生端菜单，右侧身份标识与退出；教师端独立二级导航，无 `teacher` 角色访问时跳转 `/login`。

### 2.3 关键交互决策

1. **拍照不上传服务器**：浏览器端 OCR 出文字 → 学生必须确认/修改文本框 → 只把确认后的文字入库。图片本身不存数据库、不传云端，零存储成本，也降低未成年人隐私风险。`image_url` 字段保留但首期留空。
2. **练习判分**：单选/多选/填空由服务端自动判分；解答题学生对照解析自评"做对/做错"（首期不引入 AI 阅卷，避免误判与额外成本）。
3. **学情看板首期只做静态统计**：掌握度、薄弱点、错误分布；不做时间趋势图（数据积累不足，避免无意义图表）。

---

## 三、API 接口清单

统一约定：Bearer Token 认证；成功返回数据对象，失败返回 `{ "error": string }` + HTTP 状态码。

### 3.1 认证

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| POST | `/api/auth/register` | 学生注册：`{ displayName, grade, password }` → `{ token, user }` | 公开 |
| POST | `/api/auth/login` | 登录：`{ account, password }` → `{ token, user }`（学生用昵称，教师用账号） | 公开 |
| GET | `/api/auth/me` | 当前用户身份 | 登录 |

### 3.2 学生端

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| POST | `/api/mistakes` | 新增错题：`{ content, knowledgePointIds? }` → `{ mistake }` | 学生 |
| GET | `/api/mistakes` | 我的错题（分页 + 错误类型筛选） | 学生 |
| GET | `/api/mistakes/:id` | 错题详情（含诊断、练习会话） | 本人 / 教师 |
| POST | `/api/diagnose` | `{ mistakeId }` 或兼容 `{ content }` → `{ diagnosis }` | 学生 |
| POST | `/api/practice` | `{ diagnosisId, level }` → `{ sessionId, questions[] }` | 学生 |
| POST | `/api/practice/:sessionId/submit` | `{ answers: [{ questionId, answer, selfResult? }] }` → `{ score, masteryUpdates }` | 学生 |
| GET | `/api/practice/:sessionId` | 会话详情与判分结果 | 本人 / 教师 |
| GET | `/api/dashboard` | 学情汇总数据 | 学生 |
| GET | `/api/knowledge-points` | 知识点树（`?volume=&chapter=`） | 登录 |

### 3.3 教师端

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| GET | `/api/teacher/questions` | 题库查询（章节/难度/状态/来源筛选） | 教师 |
| POST | `/api/teacher/questions` | 新增题目 | 教师 |
| PUT | `/api/teacher/questions/:id` | 编辑题目 | 教师 |
| PATCH | `/api/teacher/questions/:id/status` | 状态流转 `draft → reviewed → published` | 教师 |
| GET | `/api/teacher/review` | 待审核列表 | 教师 |
| GET | `/api/teacher/insights` | 学情汇总（学生列表） | 教师 |
| GET | `/api/teacher/insights/:studentId` | 单个学生详情 | 教师 |

**共 19 个接口**。所有 SQL 使用参数化查询；教师接口统一挂角色中间件。

---

## 四、AI 策略（诊断与出题）

### 4.1 诊断：给 AI 设边界，不信任其输出

- **System prompt 注入**：高一数学（人教 A 版）身份、《普通高中数学课程标准（2017年版2025年修订）》依据、七类错误定义（含"思路性 vs 方法性"的区分）、JSON 输出格式。
- **User prompt 注入**：学生确认后的错题文字 + 从 `knowledge_points` 读取的候选课标编码清单 + 从 `diagnosis_rules` 读取的关键词与诊断提示。
- **输出 schema**：
  ```json
  {
    "errorType": "思路性错误",
    "errorSubtype": "缺少分类讨论意识",
    "analysis": "……",
    "weakPointCodes": ["PREP-SET-2"],
    "suggestions": ["……"],
    "suggestedLevel": "巩固"
  }
  ```
- **服务端强制校验（关键）**：解析 JSON → schema 校验 → `weakPointCodes` 必须与候选列表取交集 → 查表换成真实 UUID → 才写入 `diagnoses`。**AI 编造的编码/ID 一律丢弃**，不进数据库。
- **失败降级**：超时或格式错误时保留错题、返回明确错误提示并允许重试；不写脏数据。

### 4.2 出题：优先题库，AI 兜底

1. 按诊断出的知识点 UUID + 难度档位，从 `questions` 表查 `status='published'` 的题（巩固 1–2 级 2 题，提高 4–5 级 2 题）；
2. 题库不足时调用 DeepSeek 生成同 schema 的题目，落库标记 `generated_by_ai=true`、`status='draft'`，学生端可立即使用但界面标注"AI 生成，仅供参考"，教师端可事后审核或修正；
3. 每次练习写入 `practice_sessions` + `exercises`（关联 `question_id`），提交后更新 `student_mastery`。

### 4.3 成本

诊断约 800–1200 token/次，出题约 600–1000 token/次；按 DeepSeek 当前计费，单次练习闭环约 ¥0.01 以内。OCR 前端运行，零费用。

---

## 五、数据库增量（确认后执行）

```sql
-- 学生密码（scrypt 哈希 + 随机 salt，Node 内置 crypto，无新依赖）
ALTER TABLE students ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- 教师账号
CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 诊断结果结构化扩展
ALTER TABLE diagnoses
  ADD COLUMN IF NOT EXISTS error_subtype TEXT,
  ADD COLUMN IF NOT EXISTS analysis TEXT,
  ADD COLUMN IF NOT EXISTS weak_point_codes TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS suggested_level TEXT CHECK (suggested_level IN ('巩固','提高'));

-- 练习会话与题目关联
CREATE TABLE IF NOT EXISTS practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  diagnosis_id UUID REFERENCES diagnoses(id) ON DELETE SET NULL,
  level TEXT NOT NULL,
  score NUMERIC,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES practice_sessions(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS question_id UUID REFERENCES questions(id) ON DELETE SET NULL;

-- 知识点掌握度
CREATE TABLE IF NOT EXISTS student_mastery (
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  knowledge_point_id UUID REFERENCES knowledge_points(id) ON DELETE CASCADE,
  mastery_level INT NOT NULL DEFAULT 0 CHECK (mastery_level BETWEEN 0 AND 100),
  attempt_count INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  last_practiced_at TIMESTAMPTZ,
  PRIMARY KEY (student_id, knowledge_point_id)
);

-- AI 生成题标记（不改 source 的 CHECK 约束）
ALTER TABLE questions ADD COLUMN IF NOT EXISTS generated_by_ai BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_sessions_student ON practice_sessions(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mastery_student ON student_mastery(student_id, mastery_level);
```

**发布前置问题**：阶段 2 的 30 道题目前全是 `draft`。若保持 draft，练习器将全部走 AI 生成，教师审核环节形同虚设。建议开发开始时由我以"教师批量导入"脚本把这 30 道已逐题验算的原创题置为 `published`，你可在教师端随时回退状态。

---

## 六、技术依赖与工程约束

| 用途 | 方案 | 理由 |
|---|---|---|
| 前端路由 | `react-router-dom` | 标准方案 |
| 服务端校验 | `zod` | 统一 schema，AI 输出校验也复用 |
| 密码哈希 | Node 内置 `crypto.scrypt` + 随机 salt | 零新依赖，避免原生编译问题 |
| Token | `jsonwebtoken` | 成熟稳定，有效期 7 天 |
| 拍照 OCR | `tesseract.js`（前端懒加载） | 免费、零服务器成本；识别后强制人工确认 |
| 图表 | 原生 SVG/CSS 条形图 | 不引图表库，控制体积 |
| 测试 | `vitest` + `supertest`（后端） | 至少覆盖诊断与选题接口 |

工程约束：
- 保留 `GET /api/health` 与 `/api/diagnose` 的 `content` 入参兼容；
- 演示模式（未配 `.env`）仍可启动，UI 显示提示而非白屏；
- 数学内容零容忍：AI 输出只做"诊断建议"，不直接进入已发布题库；教师端审核保留。

---

## 七、开发批次（每批完成即演示、确认后再继续）

| 批次 | 内容 | 验收标准 |
|---|---|---|
| **3A** | 数据库增量 + 认证 + 错题录入（文字/OCR 确认）+ 结构化诊断 | 注册学生 → 录错题 → 得到结构化诊断结果 |
| **3B** | 针对性练习（题库优先 + AI 兜底）+ 判分 + 学情看板 | 完成一次巩固/提高练习，掌握度与看板同步更新 |
| **3C** | 教师端精简版（题库管理、审核、学情）+ 测试与文档 | 教师登录 → 审核题目 → 查看学生学情 |

---

## 八、待你确认的 5 个问题

1. **页面与流程**：上述学生端 6 页 + 教师端 3 页，是否满足首期预期？要增删哪一页？
2. **拍照方案**：浏览器端 OCR + 强制人工确认 + 图片不上传服务器，是否接受？（零成本、隐私友好，但公式识别率有限）
3. **解答题判分**：学生对照解析自评"做对/做错"，是否接受？（不引入 AI 阅卷）
4. **题库发布**：30 道种子题批量置为 `published`，是否同意？（否则首期练习全走 AI 生成）
5. **开发批次**：3A → 3B → 3C 分批演示确认，是否按此节奏？

---

**确认后我先执行数据库增量与 3A 批次**，不会一次性把三个批次全写完。
