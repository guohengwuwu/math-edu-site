import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getAttempt } from '../api/client';

export default function PaperResult() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<Awaited<ReturnType<typeof getAttempt>> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!attemptId) return;
    getAttempt(attemptId).then(setData).catch((e) => setError(e.message));
  }, [attemptId]);

  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-slate-400">加载中…</div>;

  const { attempt, questions } = data;
  const full = questions.reduce((s, q) => s + q.score, 0);
  const score = attempt.totalScore ?? 0;
  const pct = full ? Math.round((score / full) * 100) : 0;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link to="/papers" className="text-sm text-blue-600 hover:underline">← 返回预测卷列表</Link>
      <h1 className="mt-4 text-2xl font-bold">成绩单</h1>
      <p className="mt-1 text-sm text-slate-500">{attempt.title}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-5 text-center">
          <p className="text-xs text-blue-700">得分</p>
          <p className="mt-1 text-3xl font-bold text-blue-900">{score}<span className="text-base font-normal"> / {full}</span></p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 text-center">
          <p className="text-xs text-slate-500">正确题数</p>
          <p className="mt-1 text-3xl font-bold text-slate-800">{attempt.correctCount ?? 0}<span className="text-base font-normal"> / {questions.length}</span></p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5 text-center">
          <p className="text-xs text-slate-500">得分率</p>
          <p className="mt-1 text-3xl font-bold text-slate-800">{pct}<span className="text-base font-normal">%</span></p>
        </div>
      </div>

      <section className="mt-8 space-y-4">
        <h2 className="font-semibold">逐题解析</h2>
        {questions.map((q) => (
          <div key={q.questionId} className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${
                q.correct === true ? 'bg-emerald-50 text-emerald-700' : q.correct === false ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
              }`}>
                {q.questionNo} · {q.correct === true ? '正确' : q.correct === false ? '错误' : '需自评'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-800">{q.stem}</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                  <span className="text-slate-500">你的答案：<b className={q.correct === true ? 'text-emerald-700' : 'text-red-600'}>{q.userAnswer || '（未作答）'}</b></span>
                  <span className="text-slate-500">正确答案：<b className="text-slate-800">{q.answer}</b></span>
                  <span className="text-slate-400">{q.questionType} · {q.score} 分</span>
                </div>
                {q.solution && (
                  <details className="mt-2 text-xs text-slate-500" open={q.correct !== true}>
                    <summary className="cursor-pointer text-blue-600">查看解析</summary>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed">{q.solution}</p>
                  </details>
                )}
              </div>
            </div>
          </div>
        ))}
      </section>

      <div className="mt-8 flex gap-3">
        <Link to="/papers" className="rounded-lg border border-slate-200 px-5 py-2 text-sm text-slate-600 hover:border-blue-300">再做一套</Link>
        <Link to="/dashboard" className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white">查看学情看板 →</Link>
      </div>
    </div>
  );
}
