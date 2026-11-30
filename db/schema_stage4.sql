-- 阶段 4：内容扩展增量表（幂等，可重复执行）

-- 1. 章节知识总结（按节）
CREATE TABLE IF NOT EXISTS chapter_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  volume TEXT NOT NULL DEFAULT '人教A版必修第一册',
  chapter_no TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  section_no TEXT NOT NULL,
  section_title TEXT NOT NULL,
  knowledge_point_ids UUID[] NOT NULL DEFAULT '{}',
  core_knowledge TEXT NOT NULL,
  typical_examples JSONB NOT NULL DEFAULT '[]'::jsonb,
  common_mistakes TEXT[] NOT NULL DEFAULT '{}',
  curriculum_requirement TEXT NOT NULL DEFAULT '',
  academic_requirement TEXT NOT NULL DEFAULT '',
  core_literacy TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','reviewed','published')),
  created_by TEXT NOT NULL DEFAULT 'teacher',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (volume, chapter_no, section_no)
);
CREATE INDEX IF NOT EXISTS idx_summary_section ON chapter_summaries(chapter_no, section_no);
CREATE INDEX IF NOT EXISTS idx_summary_status ON chapter_summaries(status);

-- 2. 专题练习（跨章节方法专题）
CREATE TABLE IF NOT EXISTS topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  chapter_nos TEXT[] NOT NULL DEFAULT '{}',
  knowledge_point_ids UUID[] NOT NULL DEFAULT '{}',
  difficulty_range INT[] NOT NULL DEFAULT '{1,6}',
  question_ids UUID[] NOT NULL DEFAULT '{}',
  practice_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','reviewed','published')),
  created_by TEXT NOT NULL DEFAULT 'teacher',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (title)
);
CREATE INDEX IF NOT EXISTS idx_topics_status ON topics(status);

-- 3. 预测卷
CREATE TABLE IF NOT EXISTS exam_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_type TEXT NOT NULL CHECK (paper_type IN ('月考','期中','期末')),
  title TEXT NOT NULL,
  cover_range TEXT NOT NULL DEFAULT '',
  structure JSONB NOT NULL DEFAULT '{}'::jsonb,
  question_ids UUID[] NOT NULL DEFAULT '{}',
  answer_sheet JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_score INT NOT NULL DEFAULT 150,
  duration INT NOT NULL DEFAULT 120,
  generated_by TEXT NOT NULL DEFAULT 'teacher',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','reviewed','published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (paper_type, title)
);
CREATE INDEX IF NOT EXISTS idx_papers_type ON exam_papers(paper_type, status);

-- 4. 名校试题整理（来源登记 + 归纳 + 自建解析）
CREATE TABLE IF NOT EXISTS exam_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  year INT NOT NULL,
  exam_name TEXT NOT NULL,
  source_url TEXT,
  summary TEXT NOT NULL DEFAULT '',
  question_ids UUID[] NOT NULL DEFAULT '{}',
  copyright_note TEXT NOT NULL DEFAULT '题目经改编，解析为本网站原创，不转载原卷内容',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','reviewed','published')),
  created_by TEXT NOT NULL DEFAULT 'teacher',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_name, year, exam_name)
);
CREATE INDEX IF NOT EXISTS idx_sources_year ON exam_sources(year, status);
