import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPractice, submitPractice, type ExerciseRecord, type PracticeQuestion } from '../api/client';

export default function Practice() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [exercises, setExercises] = useState<ExerciseRecord[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selfResults, setSelfResults] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [result, setResult] = useState<{ score: number; correctCount: number; totalCount: number; results: { questionId: string; correct: boolean | null; auto: boolean; hint?: string }[] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) return;
    setLoading(true);
    getPractice(sessionId)
      .then(async (r) => {
        if (r.session.submitted_at) {
          setExercises(r.exercises);
          setResult({
            score: r.session.score ?? 0,
            correctCount: r.exercises.filter((e) => e.is_correct === true).length,
            totalCount: r.exercises.length,
            results: r.exercises.map((e) => ({ questionId: e.id, correct: e.is_correct, auto: true })),
          });
        } else {
          // 未提交：从会话重建题目（不含答案）
          const restored: PracticeQuestion[] = r.exercises.map((e) => ({
            id: e.id,
            questionType: (e.question_type ?? '填空') as PracticeQuestion['questionType'],
            stem: e.content,
            options: e.options ?? null,
            difficulty: 0,
            difficultyLabel: e.difficulty_label ?? '',
            generatedByAI: false,
            score: 5,
          }));
          setQuestions(restored);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : '练习加载失败'))
      .finally(() => setLoading(false));
  }, [sessionId]);

  function setAnswer(id: string, value: string) {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  }

  function toggleMulti(id: string, letter: string) {
    const current = (answers[id] ?? '').split(',').filter(Boolean);
    const next = current.includes(letter) ? current.filter((x) => x !== letter) : [...current, letter];
    setAnswer(id, next.sort().join(','));
  }

  async function submit() {
    if (!sessionId) return;
    if (Object.keys(answers).length < questions.length) {
      setError('请完成所有题目后再提交');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id] ?? '',
        ...(q.questionType === '解答' ? { selfResult: selfResults[q.id] ?? 'wrong' } : {}),
      }));
      const r = await submitPractice(sessionId, payload);
      setResult(r);
      const detail = await getPractice(sessionId);
      setExercises(detail.exercises);
    } catch (e) {
      setError(e instanceof Error ? e.message : '提交失败');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="mx-auto max-w-4xl px-6 py-12 text-center text-sm text-slate-400">练习加载中…</div>;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Link to="/dashboard" className="text-sm text-blue-600 hover:underline">← 学情看板</Link>
      <h1 className="mt-4 text-2xl font-bold">{result ? '练习结果' : '针对性练习'}</h1>
      <p className="mt-2 text-sm text-slate-600">
        {result ? '对照解析订正，薄弱点已同步到学情看板。' : '题目来自已审核题库；AI 生成题会特别标注，仅供参考。'}
      </p>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      {result && (
        <div className="mt-6 rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-6">
          <div className="flex flex-wrap items-end gap-8">
            <div>
              <div className="text-sm text-slate-500">本次得分</div>
              <div className="mt-1 text-4xl font-bold text-blue-700">{result.score}<span className="text-lg">分</span></div>
            </div>
            <div>
              <div className="text-sm text-slate-500">答对</div>
              <div className="mt-1 text-2xl font-semibold text-slate-700">{result.correctCount} / {result.totalCount}</div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {(result ? exercises : questions).map((q, index) => {
          const isSubmitted = Boolean(result);
          const record = isSubmitted ? q as ExerciseRecord : null;
          const question = !isSubmitted ? q as PracticeQuestion : null;
          const questionId = isSubmitted ? record!.id : question!.id;
          const stem = isSubmitted ? record!.content : question!.stem;
          const options = isSubmitted ? record!.options : question!.options;
          const qType = isSubmitted ? record!.question_type : question!.questionType;
          const isCorrect = record?.is_correct;
          const itemResult = result?.results.find((x) => x.questionId === questionId);

          return (
            <div key={questionId} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">第 {index + 1} 题 · {record?.level ?? '练习'}</span>
                <div className="flex gap-2">
                  {!isSubmitted && question?.generatedByAI && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">AI 生成 · 仅供参考</span>
                  )}
                  {isSubmitted && (
                    <span className={`rounded-full px-2 py-0.5 text-xs ${isCorrect === true ? 'bg-emerald-50 text-emerald-700' : isCorrect === false ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
                      {isCorrect === true ? '正确' : isCorrect === false ? '待订正' : '需自评确认'}
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-800">{stem}</p>

              {options && (
                <div className="mt-4 space-y-2">
                  {options.map((opt, i) => {
                    const letter = String.fromCharCode(65 + i);
                    const selected = (answers[questionId] ?? '').split(',').includes(letter);
                    return qType === '多选' && !isSubmitted ? (
                      <button key={i} type="button" onClick={() => toggleMulti(questionId, letter)}
                        className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${selected ? 'border-blue-400 bg-blue-50 text-blue-800' : 'border-slate-200 hover:border-slate-300'}`}>
                        <span className="font-medium">{letter}.</span><span>{opt.replace(/^[A-D][.、]\s*/, '')}</span>
                      </button>
                    ) : (
                      <div key={i} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${selected ? 'border-blue-400 bg-blue-50 text-blue-800' : 'border-slate-100'}`}>
                        <span className="font-medium">{letter}.</span><span>{opt.replace(/^[A-D][.、]\s*/, '')}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isSubmitted && qType === '单选' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {['A', 'B', 'C', 'D'].map((letter) => (
                    <button key={letter} type="button" onClick={() => setAnswer(questionId, letter)}
                      className={`h-9 w-9 rounded-lg border text-sm font-medium transition ${answers[questionId] === letter ? 'border-blue-500 bg-blue-600 text-white' : 'border-slate-200 hover:border-blue-300'}`}>
                      {letter}
                    </button>
                  ))}
                </div>
              )}

              {!isSubmitted && (qType === '填空' || qType === '解答') && (
                <div className="mt-4">
                  <textarea value={answers[questionId] ?? ''} onChange={(e) => setAnswer(questionId, e.target.value)}
                    rows={qType === '解答' ? 5 : 2}
                    placeholder={qType === '填空' ? '填写答案（按标准格式，如 {0,1,1/2}）' : '写出你的解答过程'}
                    className="w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
                  {qType === '解答' && (
                    <div className="mt-3 flex items-center gap-3 text-xs">
                      <span className="text-slate-500">对照解析后自评：</span>
                      {(['correct', 'wrong'] as const).map((v) => (
                        <button key={v} type="button" onClick={() => setSelfResults((p) => ({ ...p, [questionId]: v }))}
                          className={`rounded-md border px-3 py-1 ${selfResults[questionId] === v ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}>
                          {v === 'correct' ? '做对了' : '做错了'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isSubmitted && (
                <div className="mt-4 space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
                  <p><span className="text-slate-500">你的答案：</span><span className="text-slate-800">{record!.user_answer || '（未作答）'}</span></p>
                  <p><span className="text-slate-500">参考答案：</span><span className="font-medium text-slate-800">{record!.correct_answer || '（见解析）'}</span></p>
                  {itemResult?.hint && <p className="text-amber-700">{itemResult.hint}</p>}
                  <p className="whitespace-pre-wrap leading-7 text-slate-600"><span className="font-medium text-slate-700">解析：</span>{record!.correct_solution || '（暂无解析）'}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!result && (
        <div className="mt-6 flex items-center gap-4">
          <button onClick={() => void submit()} disabled={busy}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50">
            {busy ? '判分中…' : '提交并查看解析'}
          </button>
          <Link to="/dashboard" className="text-sm text-slate-500 hover:underline">暂不作答，返回看板</Link>
        </div>
      )}
      {result && (
        <Link to="/dashboard" className="mt-6 inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
          查看学情看板 →
        </Link>
      )}
    </div>
  );
}
