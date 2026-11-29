-- 阶段 3C：教师端审核留痕字段（幂等，可重复执行）
ALTER TABLE questions
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_questions_review ON questions(status, created_at DESC);
