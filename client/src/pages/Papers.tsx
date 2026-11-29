import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  getPaper, getSource, listPapers, listSources, startPaper,
  type ExamSource, type PaperItem,
} from '../api/client';

const TYPE_STYLE: Record<string, string> = {
  '月考': 'bg-blue-50 text-blue-700',
  '期中': 'bg-amber-50 text-amber-700',
  '期末': 'bg-purple-50 text-purple-700',
};

function PaperList() {
  const [items, setItems] = useState<PaperItem[]>([]);
  const [sources, setSources] = useState<ExamSource[]>([]);
  const [type, setType] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    listPapers(type ? { type } : {}).then((r) => setItems(r.items)).catch((e) => setError(e.message));
    listSources().then((r) => setSources(r.items)).catch(() => {});
  }, [type]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold">预测卷</h1>
      <p className="mt-1 text-sm text-slate-500">对齐 2025 / 2026 全国二卷结构：19 题、150 分、120 分钟，覆盖第 1–3 章</p>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 flex gap-2">
        {['', '月考', '期中', '期末'].map((t) => (
          <button key={t} onClick={() => setType(t)}
            className={`rounded-full px-4 py-1.5 text-sm ${type === t ? 'bg-blue-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'}`}>
            {t || '全部'}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {items.map((p) => (
          <Link key={p.id} to={`/papers/${p.id}`}
            className="block rounded-lg border border-slate-200 bg-white p-5 hover:border-blue-300 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-slate-800">{p.title}</h2>
              <span className={`shrink-0 rounded px-2 py-0.5 text-xs ${TYPE_STYLE[p.paper_type] ?? 'bg-slate-100 text-slate-600'}`}>{p.paper_type}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-slate-500">{p.cover_range}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
              <span>{p.question_count} 题</span><span>{p.total_score} 分</span><span>{p.duration} 分钟</span>
              <span className="rounded bg-emerald-50 px-1.5 text-emerald-700">已发布</span>
            </div>
          </Link>
        ))}
        {!items.length && <p className="col-span-2 py-10 text-center text-sm text-slate-400">暂无预测卷</p>}
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">名校试题来源</h2>
        <p className="mt-1 text-xs text-slate-500">只登记真实来源与考查特点，题目为本站自建解析，不转载原卷</p>
        <div className="mt-4 space-y-3">
          {sources.map((s) => (
            <div key={s.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium text-slate-800">{s.source_name} · {s.exam_name}</p>
                <span className="text-xs text-slate-400">{s.year} 年 · {s.question_count} 道对标题</span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-slate-600">{s.summary}</p>
              <div className="mt-2 flex items-center gap-3 text-xs">
                {s.source_url && <a href={s.source_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">查看来源 ↗</a>}
                <Link to={`/sources/${s.id}`} className="text-blue-600 hover:underline">题目与解析 →</Link>
              </div>
            </div>
          ))}
          {!sources.length && <p className="py-6 text-center text-sm text-slate-400">暂无来源</p>}
        </div>
      </section>
    </div>
  );
}

function PaperDetail({ id }: { id: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getPaper>> | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    getPaper(id).then(setData).catch((e) => setError(e.message));
  }, [id]);

  async function start() {
    setStarting(true);
    setError('');
    try {
      const r = await startPaper(id);
      navigate(`/paper/${r.attemptId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '开始答题失败');
      setStarting(false);
    }
  }

  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-slate-400">加载中…</div>;

  const counts = data.questions.reduce<Record<string, number>>((acc, q) => {
    acc[q.questionType] = (acc[q.questionType] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link to="/papers" className="text-sm text-blue-600 hover:underline">← 返回预测卷列表</Link>
      <h1 className="mt-4 text-2xl font-bold">{data.paper.title}</h1>
      <p className="mt-2 text-sm text-slate-600">{data.paper.coverRange}</p>
      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
        <span className="rounded bg-slate-100 px-2 py-1">共 {data.questions.length} 题</span>
        <span className="rounded bg-slate-100 px-2 py-1">满分 {data.paper.totalScore} 分</span>
        <span className="rounded bg-slate-100 px-2 py-1">限时 {data.paper.duration} 分钟</span>
        {Object.entries(counts).map(([t, n]) => <span key={t} className="rounded bg-slate-100 px-2 py-1">{t} {n} 题</span>)}
      </div>

      <div className="mt-6 flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 p-5">
        <div>
          <p className="font-medium text-blue-900">整卷限时作答</p>
          <p className="mt-1 text-xs text-blue-700">客观题自动判分，解答题对照解析自评；交卷后显示答案与解析</p>
        </div>
        <button onClick={start} disabled={starting || !data.questions.length}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {starting ? '准备中…' : '开始答题 →'}
        </button>
      </div>

      <section className="mt-6 space-y-3">
        <h2 className="font-semibold">卷面结构</h2>
        {data.questions.map((q) => (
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

function SourceDetail({ id }: { id: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getSource>> | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getSource(id).then(setData).catch((e) => setError(e.message));
  }, [id]);
  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-slate-400">加载中…</div>;
  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link to="/papers" className="text-sm text-blue-600 hover:underline">← 返回</Link>
      <h1 className="mt-4 text-2xl font-bold">{data.source.source_name}</h1>
      <p className="mt-1 text-sm text-slate-600">{data.source.exam_name}（{data.source.year}）</p>
      <p className="mt-4 text-sm leading-relaxed text-slate-700">{data.source.summary}</p>
      <div className="mt-2 text-xs text-slate-400">{data.source.copyright_note}</div>
      <section className="mt-6 space-y-3">
        <h2 className="font-semibold">本站自建解析题（{data.questions.length}）</h2>
        {data.questions.map((q) => (
          <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-800">{q.stem}</p>
            <details className="mt-2 text-xs text-slate-500">
              <summary className="cursor-pointer text-blue-600">查看解析</summary>
              <p className="mt-2 whitespace-pre-wrap leading-relaxed">{q.solution}</p>
            </details>
            <p className="mt-2 text-xs text-slate-400">{q.sourceDetail}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function Papers() {
  const { id } = useParams<{ id: string }>();
  const path = window.location.pathname;
  if (path.startsWith('/sources/') && id) return <SourceDetail id={id} />;
  return id ? <PaperDetail id={id} /> : <PaperList />;
}
