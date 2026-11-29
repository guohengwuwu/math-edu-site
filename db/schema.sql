-- 阶段 1 数据库骨架：核心四张表
-- 在 Supabase SQL Editor 中整体执行即可；本地 PostgreSQL 用 psql -f 执行。

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 学生
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '高一',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 错题（文字或拍照后确认的文本）
CREATE TABLE IF NOT EXISTS mistakes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 诊断结果
CREATE TABLE IF NOT EXISTS diagnoses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mistake_id UUID REFERENCES mistakes(id) ON DELETE CASCADE,
  error_type TEXT NOT NULL,
  weak_points TEXT[] NOT NULL DEFAULT '{}',
  suggestion TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 针对性练习
CREATE TABLE IF NOT EXISTS exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  diagnosis_id UUID REFERENCES diagnoses(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('巩固', '提高')),
  content TEXT NOT NULL,
  answer TEXT,
  is_correct BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mistakes_student ON mistakes(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_diagnoses_mistake ON diagnoses(mistake_id);
