import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPaper, getSource, listPapers, listSources, type PaperItem, type ExamSource } from '../api/client';

export default function TeacherPapers() {
  const { id } = useParams<{ id: string }>();
  const [papers, setPapers] = useState<PaperItem[]>([]);
  const [sources, setSources] = useState<ExamSource[]>([]);
  const [paper, setPaper] = useState<Awaited<ReturnType<typeof getPaper>> | null>(null);
  const [source, setSource] = useState<Awaited<ReturnType<typeof getSource>> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) {
      getPaper(id).then(setPaper).catch(() => {
        getSource(id).then(setSource).catch((e) => setError(e.message));
      });
      return;
    }
    listPapers().then((r) => setPapers(r.items)).catch((e) => setError(e.message));
    listSources().then((r) => setSources(r.items)).catch(() => {});
  }, [id]);

  if (error) return <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-red-600">{error}</div>;

  if (paper) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-8">
        <Link to="/teacher/papers" className="text-sm text-blue-600 hover:underline">← 返回试卷管理</Link>
        <h1 className="mt-4 text-2xl font-bold">{paper.paper.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{paper.paper.coverRange}</p>
        <p className="mt-2 text-xs text-slate-400">
          {paper.paper.paperType} · {paper.questions.length} 题 · {paper.paper.totalScore} 分 · {paper.paper.duration} 分钟 · 状态：{paper.paper.status}
        </p>
        <section className="mt-6 space-y-3">
          {paper.questions.map((q) => (
            <div key={q.questionNo} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-start gap-3">
                <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{q.questionNo}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-800">{q.stem}</p>
                  <p className="mt-1 text-xs text-slate-400">{q.questionType} · {q.difficultyLabel} · {q.score} 分</p>
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (source) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-8">
        <Link to="/teacher/papers" className="text-sm text-blue-600 hover:underline">← 返回试卷管理</Link>
        <h1 className="mt-4 text-2xl font-bold">{source.source.source_name}</h1>
        <p className="mt-1 text-sm text-slate-600">{source.source.exam_name}（{source.source.year}）</p>
        <p className="mt-4 text-sm leading-relaxed text-slate-700">{source.source.summary}</p>
        {source.source.source_url && <a href={source.source.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-blue-600 hover:underline">查看来源 ↗</a>}
        <p className="mt-3 text-xs text-slate-400">{source.source.copyright_note}</p>
        <section className="mt-6 space-y-3">
          <h2 className="font-semibold">关联题目（{source.questions.length}）</h2>
          {source.questions.map((q) => (
            <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-800">{q.stem}</p>
              <p className="mt-1 text-xs text-slate-400">{q.questionType} · {q.score} 分 · {q.sourceDetail}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold">试卷管理</h1>
      <p className="mt-1 text-sm text-slate-500">预测卷与名校试题来源总览（组卷脚本生成，题目质量由题库审核把控）</p>
      {!id && (
        <>
          <section className="mt-6">
            <h2 className="font-semibold">预测卷（{papers.length}）</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {papers.map((p) => (
                <Link key={p.id} to={`/teacher/papers/${p.id}`} className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-300">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-slate-800">{p.title}</p>
                    <span className="shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">{p.status === 'published' ? '已发布' : p.status}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{p.cover_range}</p>
                  <p className="mt-2 text-xs text-slate-400">{p.question_count} 题 · {p.total_score} 分 · {p.duration} 分钟</p>
                </Link>
              ))}
            </div>
          </section>
          <section className="mt-8">
            <h2 className="font-semibold">名校试题来源（{sources.length}）</h2>
            <div className="mt-3 space-y-3">
              {sources.map((s) => (
                <Link key={s.id} to={`/teacher/papers/${s.id}`} className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-300">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-slate-800">{s.source_name} · {s.exam_name}</p>
                    <span className="shrink-0 text-xs text-slate-400">{s.year} 年</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{s.summary}</p>
                  <p className="mt-2 text-xs text-slate-400">{s.question_count} 道关联题 · {s.status === 'published' ? '已发布' : s.status}</p>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
