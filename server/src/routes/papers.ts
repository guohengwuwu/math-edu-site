import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { authRequired } from '../services/auth';
import { gradeAnswer } from '../services/grading';

const router = Router();
router.use(authRequired);

const submitSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    answer: z.string().max(2000),
    selfResult: z.enum(['correct', 'wrong']).optional(),
  })).min(1).max(30),
});

interface SnapshotItem {
  questionId: string;
  questionType: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: string[] | null;
  answer: string;
  solution: string;
  score: number;
}

// GET /api/papers — 预测卷列表（学生只看 published；教师看全部）
router.get('/', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const isTeacher = req.user?.role === 'teacher';
  const type = String(req.query.type ?? '');
  try {
    const conditions = [isTeacher ? '' : "status='published'"].filter(Boolean);
    const params: unknown[] = [];
    if (['月考', '期中', '期末'].includes(type)) { params.push(type); conditions.push(`paper_type = $${params.length}`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const r = await pool.query(
      `SELECT id, paper_type, title, cover_range, total_score, duration,
              cardinality(question_ids) AS question_count, status, created_at
       FROM exam_papers ${where}
       ORDER BY paper_type, created_at`,
      params,
    );
    res.json({ items: r.rows });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询预测卷失败' });
  }
});

// GET /api/papers/:id — 卷详情（题目全文，但不含答案与解析，防作弊）
router.get('/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  try {
    const p = await pool.query('SELECT * FROM exam_papers WHERE id = $1', [req.params.id]);
    if (!p.rows[0]) return res.status(404).json({ error: '预测卷不存在' });
    if (p.rows[0].status !== 'published' && req.user?.role !== 'teacher') {
      return res.status(404).json({ error: '预测卷不存在' });
    }
    const questions = await pool.query(
      `WITH ordered AS (
         SELECT q.id::text, q.question_type, q.stem, q.options, q.difficulty_label, q.score,
                ord.ord, (ord.ord + 1) AS question_no
         FROM jsonb_array_elements_text($1::jsonb) WITH ORDINALITY AS ord(qid, ord)
         JOIN questions q ON q.id::text = ord.qid
       )
       SELECT * FROM ordered ORDER BY ord`,
      [JSON.stringify(p.rows[0].question_ids)],
    );
    // 卷面赋分：客观题固定分值，解答题按 13/15/15/17/17
    const DETAIL_ANSWER_SCORE: Record<string, number> = { 单选: 5, 多选: 6, 填空: 5 };
    const DETAIL_SOLUTION_SCORE = [13, 15, 15, 17, 17];
    let detailSolutionIdx = 0;
    const detailScore = (type: string) => DETAIL_ANSWER_SCORE[type] ?? DETAIL_SOLUTION_SCORE[Math.min(detailSolutionIdx++, DETAIL_SOLUTION_SCORE.length - 1)];
    res.json({
      paper: {
        id: p.rows[0].id, paperType: p.rows[0].paper_type, title: p.rows[0].title,
        coverRange: p.rows[0].cover_range, structure: p.rows[0].structure,
        totalScore: p.rows[0].total_score, duration: p.rows[0].duration, status: p.rows[0].status,
      },
      questions: questions.rows.map((q) => ({
        questionNo: q.question_no, id: q.id, questionType: q.question_type,
        stem: q.stem, options: q.options, difficultyLabel: q.difficulty_label,
        score: detailScore(q.question_type),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询试卷详情失败' });
  }
});

// POST /api/papers/:id/start — 开始答题：生成题目快照（含答案，仅存库不返回）
router.post('/:id/start', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  if (req.user?.role !== 'student') return res.status(403).json({ error: '只有学生可以答题' });
  try {
    const p = await pool.query('SELECT * FROM exam_papers WHERE id=$1 AND status=\'published\'', [req.params.id]);
    if (!p.rows[0]) return res.status(404).json({ error: '预测卷不存在或未发布' });
    const paper = p.rows[0];
    const questions = await pool.query(
      `WITH ordered AS (
         SELECT q.id::text, q.question_type, q.stem, q.options, q.answer, q.solution, q.score, ord.ord
         FROM jsonb_array_elements_text($1::jsonb) WITH ORDINALITY AS ord(qid, ord)
         JOIN questions q ON q.id::text = ord.qid
       )
       SELECT * FROM ordered ORDER BY ord`,
      [JSON.stringify(paper.question_ids)],
    );
    if (!questions.rows.length) return res.status(502).json({ error: '试卷暂无可用题目' });

    // 卷面赋分：客观题固定分值，解答题按真题 13/15/15/17/17 序列（不依赖题库自带 score）
    const ANSWER_SCORE: Record<string, number> = { 单选: 5, 多选: 6, 填空: 5 };
    const SOLUTION_SCORE_SEQ = [13, 15, 15, 17, 17];
    let solutionIdx = 0;
    const snapshot: SnapshotItem[] = questions.rows.map((q) => {
      const score = ANSWER_SCORE[q.question_type] ?? SOLUTION_SCORE_SEQ[Math.min(solutionIdx++, SOLUTION_SCORE_SEQ.length - 1)];
      return {
        questionId: q.id, questionType: q.question_type, stem: q.stem,
        options: q.options, answer: q.answer, solution: q.solution, score,
      };
    });
    const attempt = await pool.query(
      `INSERT INTO exam_attempts (paper_id, student_id, question_snapshot)
       VALUES ($1,$2,$3) RETURNING id, created_at`,
      [paper.id, req.user.id, JSON.stringify(snapshot)],
    );
    res.json({
      attemptId: attempt.rows[0].id,
      duration: paper.duration,
      title: paper.title,
      // 只返回题干与选项，绝不含答案与解析
      questions: snapshot.map((q, i) => ({
        questionNo: i + 1, questionId: q.questionId, questionType: q.questionType,
        stem: q.stem, options: q.options, score: q.score,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '开始答题失败' });
  }
});

// GET /api/papers/attempts/:id — 答题会话（未交卷不返回答案/解析）
router.get('/attempts/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  try {
    const a = await pool.query('SELECT * FROM exam_attempts WHERE id=$1', [req.params.id]);
    if (!a.rows[0]) return res.status(404).json({ error: '作答记录不存在' });
    if (req.user?.role === 'student' && req.user.id !== a.rows[0].student_id) {
      return res.status(403).json({ error: '无权查看此作答' });
    }
    const attempt = a.rows[0];
    const snapshot = attempt.question_snapshot as SnapshotItem[];
    const submitted = Boolean(attempt.submitted_at);
    const answers = (attempt.answers ?? {}) as Record<string, string>;
    const questions = snapshot.map((q, i) => {
      const base: Record<string, unknown> = {
        questionNo: i + 1, questionId: q.questionId, questionType: q.questionType,
        stem: q.stem, options: q.options, score: q.score, userAnswer: answers[q.questionId] ?? null,
      };
      if (submitted) {
        base.answer = q.answer;
        base.solution = q.solution;
        const g = (attempt.answers_meta as Record<string, { correct: boolean | null }> | null)?.[q.questionId];
        base.correct = g?.correct ?? null;
      }
      return base;
    });
    const paper = await pool.query('SELECT title, paper_type, duration FROM exam_papers WHERE id=$1', [attempt.paper_id]);
    res.json({
      attempt: {
        id: attempt.id, submittedAt: attempt.submitted_at, createdAt: attempt.created_at,
        totalScore: attempt.total_score, correctCount: attempt.correct_count,
        title: paper.rows[0]?.title ?? '', duration: paper.rows[0]?.duration ?? 120,
      },
      questions,
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '查询作答失败' });
  }
});

// POST /api/papers/attempts/:id/submit — 交卷判分：按快照分值累计 150 分制
router.post('/attempts/:id/submit', async (req, res) => {
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: '答案格式不正确' });
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  try {
    const a = await pool.query('SELECT * FROM exam_attempts WHERE id=$1', [req.params.id]);
    if (!a.rows[0]) return res.status(404).json({ error: '作答记录不存在' });
    if (req.user?.role === 'student' && req.user.id !== a.rows[0].student_id) {
      return res.status(403).json({ error: '无权提交此作答' });
    }
    if (a.rows[0].submitted_at) return res.status(409).json({ error: '该试卷已交卷' });

    const attempt = a.rows[0];
    const snapshot = attempt.question_snapshot as SnapshotItem[];
    const byId = new Map(snapshot.map((q) => [q.questionId, q]));
    const answers = new Map(parsed.data.answers.map((x) => [x.questionId, x]));

    let total = 0;
    let earned = 0;
    let correctCount = 0;
    const answersMeta: Record<string, { correct: boolean | null; auto: boolean; hint?: string; earned: number }> = {};

    for (let i = 0; i < snapshot.length; i++) {
      const q = snapshot[i];
      const submission = answers.get(q.questionId);
      const actual = submission?.answer ?? '';
      const grade = gradeAnswer({
        questionType: q.questionType, expected: q.answer, actual,
        expectedOptions: q.options, selfResult: submission?.selfResult,
      });
      total += q.score;
      const got = grade.correct === true ? q.score : 0;
      earned += got;
      if (grade.correct === true) correctCount++;
      answersMeta[q.questionId] = { correct: grade.correct, auto: grade.auto, hint: grade.hint, earned: got };
    }

    const answersObj = Object.fromEntries(parsed.data.answers.map((x) => [x.questionId, x.answer]));
    await pool.query(
      `UPDATE exam_attempts SET answers=$1, answers_meta=$2, total_score=$3, correct_count=$4, submitted_at=now() WHERE id=$5`,
      [JSON.stringify(answersObj), JSON.stringify(answersMeta), earned, correctCount, req.params.id],
    );

    res.json({
      totalScore: earned, fullScore: total, correctCount, totalCount: snapshot.length,
      results: snapshot.map((q, i) => ({
        questionNo: i + 1, questionId: q.questionId,
        correct: answersMeta[q.questionId].correct, earned: answersMeta[q.questionId].earned,
        score: q.score, hint: answersMeta[q.questionId].hint,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '交卷失败' });
  }
});

export default router;
