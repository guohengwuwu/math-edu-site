import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getSummary, listSummaries, type SummaryDetail, type SummaryItem } from '../api/client';

function SummaryList() {
  const [items, setItems] = useState<SummaryItem[]>([]);
  const [chapter, setChapter] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    listSummaries(chapter ? { chapter } : {}).then((r) => setItems(r.items)).catch((e) => setError(e.message));
  }, [chapter]);

  // 按章分组
  const grouped: Record<string, SummaryItem[]> = {};
  items.forEach((item) => { (grouped[item.chapter_no] = grouped[item.chapter_no] ?? []).push(item); });

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold">知识总结</h1>
      <p className="mt-1 text-sm text-slate-500">按人教 A 版必修第一册章节整理，逐节绑定课标内容要求与典型考题</p>

      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => setChapter('')} className={`rounded-full px-3 py-1 text-sm ${!chapter ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}>全部章节</button>
        {['1', '2', '3', '4', '5'].map((n) => (
          <button key={n} onClick={() => setChapter(n)} className={`rounded-full px-3 py-1 text-sm ${chapter === n ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}>
            第{n}章
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 space-y-8">
        {Object.entries(grouped).map(([ch, list]) => (
          <section key={ch}>
            <h2 className="mb-3 text-lg font-semibold text-slate-800">{list[0].chapter_title}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {list.map((item) => (
                <Link key={item.id} to={`/summaries/${item.id}`}
                  className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-300 hover:shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-blue-700">{item.section_no} {item.section_title}</span>
                    <span className="text-xs text-slate-400">{item.core_literacy.length} 项素养</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-slate-500">{item.curriculum_requirement}</p>
                  <p className="mt-2 text-xs text-blue-600">查看详情 →</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!items.length && <p className="py-12 text-center text-sm text-slate-400">暂无章节总结</p>}
      </div>
    </div>
  );
}

function SummaryDetailView({ id }: { id: string }) {
  const [data, setData] = useState<SummaryDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getSummary(id).then((r) => setData(r.summary)).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-slate-400">加载中…</div>;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link to="/summaries" className="text-sm text-blue-600 hover:underline">← 返回知识总结</Link>
      <h1 className="mt-4 text-2xl font-bold">{data.section_no} {data.section_title}</h1>
      <p className="mt-1 text-sm text-slate-500">{data.chapter_title}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {data.core_literacy.map((l) => <span key={l} className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{l}</span>)}
        {data.points.map((p) => <span key={p.id} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{p.code} {p.title}</span>)}
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="mb-3 font-semibold">核心知识</h2>
        <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-7 text-slate-700">
          {data.core_knowledge}
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="mb-3 font-semibold">课标依据</h2>
        <dl className="space-y-3 text-sm">
          <div><dt className="font-medium text-slate-600">内容要求</dt><dd className="mt-1 text-slate-700">{data.curriculum_requirement}</dd></div>
          <div><dt className="font-medium text-slate-600">学业要求</dt><dd className="mt-1 text-slate-700">{data.academic_requirement}</dd></div>
        </dl>
      </section>

      {data.example_questions.length > 0 && (
        <section className="mt-4 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="mb-3 font-semibold">典型考题</h2>
          {data.example_questions.map((q) => (
            <div key={q.id} className="mb-4 rounded-md bg-slate-50 p-4">
              <p className="text-sm text-slate-800">{q.stem}</p>
              {q.options && <p className="mt-2 text-xs text-slate-600">{q.options.join('  ')}</p>}
              <details className="mt-2 text-xs text-blue-600">
                <summary className="cursor-pointer">查看答案与解析</summary>
                <p className="mt-2 text-slate-700">答案：{q.answer}</p>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{q.solution}</p>
              </details>
            </div>
          ))}
        </section>
      )}

      <section className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-6">
        <h2 className="mb-3 font-semibold text-amber-900">高频易错点</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-amber-900">
          {data.common_mistakes.map((m, i) => <li key={i}>{m}</li>)}
        </ul>
      </section>
    </div>
  );
}

export default function Summaries() {
  const { id } = useParams<{ id: string }>();
  return id ? <SummaryDetailView id={id} /> : <SummaryList />;
}
