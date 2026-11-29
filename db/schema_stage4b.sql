-- 阶段 4B：预测卷作答增量表（幂等，可重复执行）
-- 独立判分路径：与错题诊断的 practice_sessions 分离，承载真题 150 分制。

-- 预测卷作答会话
CREATE TABLE IF NOT EXISTS exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID REFERENCES exam_papers(id) ON DELETE SET NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  -- 卷面题目快照：按卷面顺序存 {questionId, questionType, stem, options, answer, solution, score}
  -- 快照保证历史成绩不受后续题库改动影响；未交卷时接口层剔除 answer/solution 防作弊
  question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- 逐题判分元数据 {questionId: {correct, auto, hint, earned}}
  answers_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_score INT,
  correct_count INT,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exam_attempts_student ON exam_attempts(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_paper ON exam_attempts(paper_id);
