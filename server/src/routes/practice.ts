import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { config } from '../config';
import { authRequired } from '../services/auth';
import { askDeepSeekJSON } from '../services/ai';
import { gradeAnswer } from '../services/grading';

const router = Router();
router.use(authRequired);

const createSchema = z.object({ diagnosisId: z.string().uuid() });
const submitSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    answer: z.string().max(2000),
    selfResult: z.enum(['correct', 'wrong']).optional(),
  })).min(1).max(20),
});

interface QuestionRow {
  id: string;
  question_type: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: unknown;
  answer: string;
  solution: string;
  difficulty: number;
  difficulty_label: string;
  generated_by_ai: boolean;
  knowledge_point_ids: string[];
  score: number;
}

const AI_QUESTION_SCHEMA = [
  '你是高一数学（人教 A 版）出题助手，依据《普通高中数学课程标准（2017年版2025年修订）》。',
  '请严格只输出一个 JSON 对象，字段：question_type（"单选"/"多选"/"填空"/"解答"）、stem、options（单选题/多选题为选项字符串数组，填空/解答题为 null）、answer、solution、difficulty（整数）、difficulty_label（"基础"/"中档"/"提高"/"创新"）、exam_point_tags（字符串数组）、score、time_estimate。',
  '题目必须为原创，答案与解析必须正确且一致；不要编造题目来源。',
].join('\n');

async function pickQuestions(db: NonNullable<typeof pool>, weakPoints: string[], level: '巩固' | '提高'): Promise<QuestionRow[]> {
  const difficultyRange = level === '巩固' ? [1, 2] : [4, 5];
  const limit = 2;

  // 优先：已发布且命中薄弱知识点的题
  let result = await db.query<QuestionRow>(
    `SELECT id, question_type, stem, options, answer, solution, difficulty, difficulty_label,
            generated_by_ai, knowledge_point_ids, score
     FROM questions
     WHERE status='published' AND difficulty BETWEEN $1 AND $2
       AND knowledge_point_ids::text[] && $3::text[]
     ORDER BY generated_by_ai, random() LIMIT $4`,
    [difficultyRange[0], difficultyRange[1], weakPoints, limit],
  );
  if (result.rowCount && result.rowCount >= limit) return result.rows;

  // 放宽：已发布同难度题（不限制知识点）
  const already = new Set(result.rows.map((r) => r.id));
  const broader = await db.query<QuestionRow>(
    `SELECT id, question_type, stem, options, answer, solution, difficulty, difficulty_label,
            generated_by_ai, knowledge_point_ids, score
     FROM questions
     WHERE status='published' AND difficulty BETWEEN $1 AND $2
     ORDER BY generated_by_ai, random() LIMIT $3`,
    [difficultyRange[0], difficultyRange[1], limit + 4],
  );
  const picked = [
    ...result.rows,
    ...broader.rows.filter((r) => !already.has(r.id)),
  ].slice(0, limit);

  if (picked.length >= limit || !config.deepseekApiKey) return picked;

  // AI 兜底：题库不足时生成原创题（draft + 标记，学生立即可用但界面提示仅供参考）
  const missing = limit - picked.length;
  const codeList = weakPoints.length ? weakPoints.join('、') : '必修第一册';
  try {
    const generated = await askDeepSeekJSON<Record<string, unknown>>(
      AI_QUESTION_SCHEMA,
      `请围绕薄弱知识点（课标编码：${codeList}）生成 ${missing} 道${level === '巩固' ? '基础' : '提高'}档高一数学题。难度值 ${difficultyRange[0]}–${difficultyRange[1]}。以 JSON 数组不存在，改为只输出一道最典型的题，字段按 system 要求。`,
    );
    const questionType = String(generated.question_type ?? '填空') as QuestionRow['question_type'];
    if (!['单选', '多选', '填空', '解答'].includes(questionType)) return picked;
    const aiRow = await db.query<QuestionRow>(
      `INSERT INTO questions (question_type, stem, options, answer, solution, difficulty, difficulty_label,
                               exam_point_tags, score, time_estimate, status, generated_by_ai, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'draft',true,'ai')
       RETURNING id, question_type, stem, options, answer, solution, difficulty, difficulty_label,
                 generated_by_ai, knowledge_point_ids, score`,
      [
        questionType,
        String(generated.stem ?? ''),
        generated.options ? JSON.stringify(generated.options) : null,
        Array.isArray(generated.answer) ? JSON.stringify(generated.answer) : String(generated.answer ?? ''),
        String(generated.solution ?? ''),
        Math.min(difficultyRange[1], Math.max(difficultyRange[0], Number(generated.difficulty) || difficultyRange[0])),
        level === '巩固' ? '基础' : '提高',
        Array.isArray(generated.exam_point_tags) ? generated.exam_point_tags.map(String) : [],
        Number(generated.score) || 5,
        Number(generated.time_estimate) || 3,
      ],
    );
    if (aiRow.rows[0]?.stem) picked.push(aiRow.rows[0]);
  } catch {
    // AI 生成失败不影响已有题目
  }
  return picked;
}

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: '参数不正确' });
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持练习' });
  if (req.user?.role !== 'student') return res.status(403).json({ error: '只有学生可以生成练习' });

  const db = pool;
  try {
    const d = await db.query('SELECT mistake_id, weak_points, suggested_level, error_type FROM diagnoses WHERE id=$1', [parsed.data.diagnosisId]);
    if (!d.rows[0]) return res.status(404).json({ error: '诊断不存在' });
    const owner = await db.query('SELECT student_id FROM mistakes WHERE id=$1', [d.rows[0].mistake_id]);
    if (owner.rows[0]?.student_id !== req.user?.id) return res.status(403).json({ error: '无权使用此诊断' });

    const weakPoints: string[] = d.rows[0].weak_points ?? [];
    const suggestedLevel = d.rows[0].suggested_level === '提高' ? '提高' : '巩固';

    const consolidate = await pickQuestions(db, weakPoints, '巩固');
    const advance = await pickQuestions(db, weakPoints, '提高');
    const questions = [...consolidate, ...advance];
    if (!questions.length) return res.status(502).json({ error: '题库暂无可用题目，请联系老师' });

    const session = await db.query(
      'INSERT INTO practice_sessions (student_id, diagnosis_id, level) VALUES ($1,$2,$3) RETURNING id, created_at',
      [req.user.id, parsed.data.diagnosisId, suggestedLevel],
    );
    const sessionId = session.rows[0].id;

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const level = i < consolidate.length ? '巩固' : '提高';
      await db.query(
        'INSERT INTO exercises (session_id, diagnosis_id, level, content, answer, question_id) VALUES ($1,$2,$3,$4,$5,$6)',
        [sessionId, parsed.data.diagnosisId, level, q.stem, q.answer, q.id],
      );
    }

    res.json({
      sessionId,
      level: suggestedLevel,
      questions: questions.map((q) => ({
        id: q.id,
        questionType: q.question_type,
        stem: q.stem,
        options: q.options,
        difficulty: q.difficulty,
        difficultyLabel: q.difficulty_label,
        generatedByAI: q.generated_by_ai,
        score: q.score,
      })),
      errorType: d.rows[0].error_type,
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '练习生成失败' });
  }
});

router.get('/:sessionId', async (req, res) => {
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const { sessionId } = req.params;
  try {
    const s = await pool.query('SELECT id, student_id, level, score, submitted_at FROM practice_sessions WHERE id=$1', [sessionId]);
    if (!s.rows[0]) return res.status(404).json({ error: '练习会话不存在' });
    if (req.user?.role === 'student' && req.user.id !== s.rows[0].student_id) {
      return res.status(403).json({ error: '无权查看此练习' });
    }
    const submitted = Boolean(s.rows[0].submitted_at);
    const e = submitted
      ? await pool.query(
          `SELECT ex.id, ex.level, ex.content, ex.is_correct, ex.user_answer,
                  q.question_type, q.options, q.answer AS correct_answer, q.solution AS correct_solution, q.difficulty_label
           FROM exercises ex LEFT JOIN questions q ON q.id = ex.question_id
           WHERE ex.session_id=$1 ORDER BY ex.created_at`,
          [sessionId],
        )
      : await pool.query(
          `SELECT ex.id, ex.level, ex.content, q.question_type, q.options, q.difficulty_label
           FROM exercises ex LEFT JOIN questions q ON q.id = ex.question_id
           WHERE ex.session_id=$1 ORDER BY ex.created_at`,
          [sessionId],
        );
    res.json({ session: s.rows[0], exercises: e.rows });
  } catch {
    res.status(500).json({ error: '练习查询失败' });
  }
});

router.post('/:sessionId/submit', async (req, res) => {
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: '答案格式不正确' });
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持' });
  const { sessionId } = req.params;

  try {
    const s = await pool.query('SELECT student_id, submitted_at FROM practice_sessions WHERE id=$1', [sessionId]);
    if (!s.rows[0]) return res.status(404).json({ error: '练习会话不存在' });
    if (req.user?.role === 'student' && req.user.id !== s.rows[0].student_id) {
      return res.status(403).json({ error: '无权提交此练习' });
    }
    if (s.rows[0].submitted_at) return res.status(409).json({ error: '该练习已提交' });

    const exercises = await pool.query(
      `SELECT ex.id, ex.question_id, q.question_type, q.answer, q.options, q.knowledge_point_ids
       FROM exercises ex LEFT JOIN questions q ON q.id=ex.question_id
       WHERE ex.session_id=$1`,
      [sessionId],
    );
    const byId = new Map(exercises.rows.map((r) => [r.question_id as string, r]));

    let total = 0;
    let earned = 0;
    let correctCount = 0;
    const updates: { questionId: string; correct: boolean | null; auto: boolean; hint?: string }[] = [];

    for (const submission of parsed.data.answers) {
      const row = byId.get(submission.questionId);
      if (!row) continue;
      const grade = gradeAnswer({
        questionType: row.question_type as '单选' | '多选' | '填空' | '解答',
        expected: row.answer as string,
        actual: submission.answer,
        expectedOptions: row.options as string[] | null,
        selfResult: submission.selfResult,
      });
      const score = Number(row.question_type === '解答' ? 15 : 5);
      total += score;
      if (grade.correct === true) { earned += score; correctCount++; }

      await pool.query(
        'UPDATE exercises SET user_answer=$1, is_correct=$2 WHERE session_id=$3 AND question_id=$4',
        [submission.answer, grade.correct, sessionId, submission.questionId],
      );

      // 掌握度 = 正确次数 / 尝试次数 × 100；不确定答案不计入正确但计入尝试
      const gained = grade.correct === true ? 1 : 0;
      for (const kpId of (row.knowledge_point_ids ?? []) as string[]) {
        const updated = await pool.query<{ mastery_level: number; attempt_count: number; correct_count: number }>(
          `INSERT INTO student_mastery (student_id, knowledge_point_id, attempt_count, correct_count, mastery_level, last_practiced_at)
           VALUES ($1,$2,1,$3,$4,now())
           ON CONFLICT (student_id, knowledge_point_id) DO UPDATE SET
             attempt_count = student_mastery.attempt_count + 1,
             correct_count = student_mastery.correct_count + EXCLUDED.correct_count,
             mastery_level = (ROUND(100.0 * (student_mastery.correct_count + EXCLUDED.correct_count) / (student_mastery.attempt_count + 1)))::int,
             last_practiced_at = now()
           RETURNING mastery_level, attempt_count, correct_count`,
          [s.rows[0].student_id, kpId, gained, gained * 100],
        );
        // 阶段 5：每次提交写一条历史快照，供趋势分析使用（预测卷不写，保持独立判分路径）
        const snap = updated.rows[0];
        await pool.query(
          `INSERT INTO mastery_history (student_id, knowledge_point_id, mastery_level, attempt_count, correct_count, source)
           VALUES ($1,$2,$3,$4,$5,'practice')`,
          [s.rows[0].student_id, kpId, snap.mastery_level, snap.attempt_count, snap.correct_count],
        );
      }
      updates.push({ questionId: submission.questionId, correct: grade.correct, auto: grade.auto, hint: grade.hint });
    }

    await pool.query(
      'UPDATE practice_sessions SET score=$1, submitted_at=now() WHERE id=$2',
      [total ? Math.round((earned / total) * 100) : 0, sessionId],
    );

    res.json({
      score: total ? Math.round((earned / total) * 100) : 0,
      correctCount,
      totalCount: exercises.rows.length,
      results: updates,
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '提交失败' });
  }
});

export default router;
