-- 阶段 6A：题库质量巡检报告
CREATE TABLE IF NOT EXISTS qa_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rules_result JSONB NOT NULL,
  issue_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('done', 'failed')),
  created_by TEXT NOT NULL DEFAULT 'teacher'
);
CREATE INDEX IF NOT EXISTS idx_qa_reports_run ON qa_reports(run_at DESC);
