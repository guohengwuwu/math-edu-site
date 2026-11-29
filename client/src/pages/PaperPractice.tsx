import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAttempt, submitPaper, type AttemptQuestion } from '../api/client';

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PaperPractice() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<AttemptQuestion[]>([]);
  const [title, setTitle] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selfResults, setSelfResults] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [remaining, setRemaining] = useState(120 * 60);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!attemptId) return;
    getAttempt(attemptId).then((r) => {
      if (r.attempt.submittedAt) {
        navigate(`/paper-result/${attemptId}`, { replace: true });
        return;
      }
      setQuestions(r.questions);
      setTitle(r.attempt.title);
      setRemaining(r.attempt.duration * 60);
      const init: Record<string, string> = {};
      r.questions.forEach((q) => { if (q.userAnswer) init[q.questionId] = q.userAnswer; });
      setAnswers(init);
      setLoaded(true);
    }).catch((e) => setError(e.message));
  }, [attemptId, navigate]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setInterval(() => {
      setRemaining((s) => {
        if (s <= 1) {
          window.clearInterval(timer);
          void doSubmit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const answeredCount = useMemo(
    () => questions.filter((q) => (answers[q.questionId] ?? '').trim()).length,
    [questions, answers],
  );

  function setAnswer(qid: string, value: string) {
    setAnswers((prev) => ({ ...prev, [qid]: value }));
  }

  async function doSubmit(auto = false) {
    if (!attemptId || submitting) return;
    if (!auto && answeredCount < questions.length && !window.confirm(`已作答 ${answeredCount}/${questions.length} 题，仍有未答题，确定交卷吗？`)) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = questions
        .filter((q) => (answers[q.questionId] ?? '').trim() || q.questionType === '解答')
        .map((q) => ({
          questionId: q.questionId,
          answer: answers[q.questionId] ?? '',
          ...(q.questionType === '解答' && selfResults[q.questionId] ? { selfResult: selfResults[q.questionId] } : {}),
        }));
      await submitPaper(attemptId, payload.length ? payload : [{
        questionId: questions[0].questionId, answer: '',
      }]);
      navigate(`/paper-result/${attemptId}`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : '交卷失败');
      setSubmitting(false);
    }
  }

  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!loaded) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-slate-400">加载中…</div>;

  const urgent = remaining < 300;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="sticky top-0 z-10 -mx-6 mb-6 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-3 backdrop-blur">
        <div>
          <h1 className="font-bold text-slate-800">{title}</h1>
          <p className="text-xs text-slate-500">已作答 {answeredCount} / {questions.length} 题</p>
        </div>
        <div className={`rounded-lg px-4 py-2 font-mono text-lg font-semibold ${urgent ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'}`}>
          {formatTime(remaining)}
        </div>
      </div>

      <div className="space-y-5">
        {questions.map((q) => (
          <div key={q.questionId} className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <span className="shrink-0 rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">{q.questionNo}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium text-slate-800">{q.stem}</p>
                  <span className="shrink-0 text-xs text-slate-400">{q.questionType} · {q.score} 分</span>
                </div>

                {q.questionType === '单选' && q.options && (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt, i) => {
                      const letter = String.fromCharCode(65 + i);
                      const checked = (answers[q.questionId] ?? '') === letter;
                      return (
                        <label key={i} className={`flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm ${checked ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-slate-200 hover:border-blue-300'}`}>
                          <input type="radio" name={q.questionId} checked={checked} onChange={() => setAnswer(q.questionId, letter)} className="accent-blue-600" />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {q.questionType === '多选' && q.options && (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt, i) => {
                      const letter = String.fromCharCode(65 + i);
                      const chosen = (answers[q.questionId] ?? '').split(',').filter(Boolean);
                      const checked = chosen.includes(letter);
                      return (
                        <label key={i} className={`flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm ${checked ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-slate-200 hover:border-blue-300'}`}>
                          <input type="checkbox" checked={checked} onChange={() => {
                            const next = checked ? chosen.filter((x) => x !== letter) : [...chosen, letter];
                            setAnswer(q.questionId, next.sort().join(','));
                          }} className="accent-blue-600" />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                    <p className="text-xs text-slate-400">全部选对得满分，部分选对得部分分，有选错得 0 分</p>
                  </div>
                )}

                {q.questionType === '填空' && (
                  <input value={answers[q.questionId] ?? ''} onChange={(e) => setAnswer(q.questionId, e.target.value)}
                    placeholder="请输入答案" className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none" />
                )}

                {q.questionType === '解答' && (
                  <div className="mt-3">
                    <textarea value={answers[q.questionId] ?? ''} onChange={(e) => setAnswer(q.questionId, e.target.value)}
                      placeholder="可在此写下解题过程（供自己参考）" rows={3}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none" />
                    <p className="mt-2 text-xs text-slate-500">解答题需对照解析自评：</p>
                    <div className="mt-1 flex gap-2">
                      {(['correct', 'wrong'] as const).map((v) => (
                        <button key={v} onClick={() => setSelfResults((prev) => ({ ...prev, [q.questionId]: v }))}
                          className={`rounded-md border px-3 py-1 text-xs ${selfResults[q.questionId] === v ? (v === 'correct' ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'border-red-400 bg-red-50 text-red-700') : 'border-slate-200 text-slate-500'}`}>
                          {v === 'correct' ? '✓ 我做对了' : '✗ 我做错了'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-5">
        <Link to="/papers" className="text-sm text-slate-500 hover:text-slate-700">← 退出（不保存）</Link>
        <button onClick={() => doSubmit(false)} disabled={submitting}
          className="rounded-lg bg-blue-600 px-8 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {submitting ? '交卷中…' : '交卷并查看成绩'}
        </button>
      </div>
    </div>
  );
}
