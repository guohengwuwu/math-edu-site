-- 阶段 2：内容体系增量表
-- 依赖 db/schema.sql 已执行

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. 知识点树
CREATE TABLE IF NOT EXISTS knowledge_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stage TEXT NOT NULL DEFAULT '高中',
  textbook TEXT NOT NULL DEFAULT '人教A版',
  volume TEXT NOT NULL,
  chapter_no TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  section_no TEXT NOT NULL,
  section_title TEXT NOT NULL,
  point_title TEXT NOT NULL,
  curriculum_theme TEXT NOT NULL,
  curriculum_unit TEXT NOT NULL,
  curriculum_code TEXT NOT NULL,
  curriculum_requirement TEXT NOT NULL,
  academic_requirement TEXT,
  core_literacy TEXT[] NOT NULL DEFAULT '{}',
  difficulty INT NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 6),
  parent_id UUID REFERENCES knowledge_points(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (volume, section_no, point_title)
);

-- 2. 题库
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_point_ids UUID[] NOT NULL DEFAULT '{}',
  question_type TEXT NOT NULL CHECK (question_type IN ('单选','多选','填空','解答')),
  stem TEXT NOT NULL,
  options JSONB,
  answer TEXT NOT NULL,
  solution TEXT NOT NULL,
  difficulty INT NOT NULL CHECK (difficulty BETWEEN 1 AND 6),
  difficulty_label TEXT NOT NULL CHECK (difficulty_label IN ('基础','中档','提高','创新')),
  exam_point_tags TEXT[] NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT '原创' CHECK (source IN ('教材改编','名校试题','2025全国二卷','2026全国二卷','原创')),
  source_detail TEXT,
  score INT NOT NULL DEFAULT 5,
  time_estimate INT NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','reviewed','published')),
  created_by TEXT NOT NULL DEFAULT 'teacher',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. 错题诊断规则
CREATE TABLE IF NOT EXISTS diagnosis_rules (
  rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  error_type TEXT NOT NULL CHECK (error_type IN ('概念性错误','思路性错误','运算性错误','逻辑性错误','审题性错误','方法性错误','表达性错误')),
  error_subtype TEXT NOT NULL,
  detect_keywords TEXT[] NOT NULL DEFAULT '{}',
  likely_weak_points UUID[] NOT NULL DEFAULT '{}',
  diagnostic_prompt TEXT NOT NULL,
  remediation_strategy TEXT NOT NULL,
  practice_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  priority INT NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. 既有表增加内容关联字段
ALTER TABLE mistakes ADD COLUMN IF NOT EXISTS knowledge_point_ids UUID[] DEFAULT '{}';
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS rule_id UUID REFERENCES diagnosis_rules(rule_id) ON DELETE SET NULL;

-- 5. 索引
CREATE INDEX IF NOT EXISTS idx_kp_curriculum ON knowledge_points(curriculum_code);
CREATE INDEX IF NOT EXISTS idx_kp_section ON knowledge_points(volume, chapter_no, section_no);
CREATE INDEX IF NOT EXISTS idx_questions_kp ON questions USING GIN (knowledge_point_ids);
CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status, difficulty_label);
CREATE INDEX IF NOT EXISTS idx_rules_type ON diagnosis_rules(error_type, priority);
