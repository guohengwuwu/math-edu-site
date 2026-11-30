-- 阶段 5：数据分析师增量表（幂等，可重复执行）
-- 依赖 db/schema.sql / schema_content.sql / schema_stage3.sql / schema_stage4.sql 已执行

-- 掌握度历史快照：每次练习提交写入一条，支撑"薄弱点趋势"分析
-- 年级聚合口径、每次提交粒度（用户确认）；预测卷作答不写此表，保持 4B 独立判分路径
CREATE TABLE IF NOT EXISTS mastery_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  knowledge_point_id UUID NOT NULL REFERENCES knowledge_points(id) ON DELETE CASCADE,
  mastery_level INT NOT NULL CHECK (mastery_level BETWEEN 0 AND 100),
  attempt_count INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'practice',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mastery_history_student
  ON mastery_history(student_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_mastery_history_kp
  ON mastery_history(knowledge_point_id, recorded_at DESC);

-- 班级学情报告：教师按需生成，存统计快照 + AI 教学建议，可列表回溯
CREATE TABLE IF NOT EXISTS class_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_label TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  ai_summary TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_class_reports_created
  ON class_reports(created_at DESC);
