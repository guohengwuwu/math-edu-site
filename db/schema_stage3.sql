-- 阶段 3 增量表：认证、练习会话、掌握度与诊断结构化扩展
-- 依赖 db/schema.sql 与 db/schema_content.sql 已执行

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 学生密码哈希（Node 内置 crypto.scrypt 生成，格式 salt:hash）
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
  ADD COLUMN IF NOT EXISTS suggested_level TEXT CHECK (suggested_level IN ('巩固', '提高'));

-- 练习会话
CREATE TABLE IF NOT EXISTS practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  diagnosis_id UUID REFERENCES diagnoses(id) ON DELETE SET NULL,
  level TEXT NOT NULL CHECK (level IN ('巩固', '提高')),
  score NUMERIC,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 既有练习表关联会话与题库题目
ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES practice_sessions(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS user_answer TEXT,
  ADD COLUMN IF NOT EXISTS solution TEXT;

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

-- 索引
CREATE INDEX IF NOT EXISTS idx_sessions_student ON practice_sessions(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mastery_student ON student_mastery(student_id, mastery_level);
CREATE INDEX IF NOT EXISTS idx_exercises_session ON exercises(session_id);
