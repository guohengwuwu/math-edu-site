import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getTopic, listTopics, startTopicPractice, type TopicItem } from '../api/client';

function TopicList() {
  const [items, setItems] = useState<TopicItem[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listTopics().then((r) => setItems(r.items)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <h1 className="text-2xl font-bold">专题练习</h1>
      <p className="mt-1 text-sm text-slate-500">跨章节方法专项训练，针对高频薄弱点集中突破</p>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {items.map((t) => (
          <Link key={t.id} to={`/topics/${t.id}`}
            className="block rounded-lg border border-slate-200 bg-white p-5 hover:border-blue-300 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold text-slate-800">{t.title}</h2>
              <span className="shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">已发布</span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-slate-500">{t.description}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
              <span>第 {t.chapter_nos.join('、')} 章</span>
              <span>难度 {t.difficulty_range[0]}–{t.difficulty_range[1]}</span>
              <span>{t.question_count} 道精选题</span>
            </div>
          </Link>
        ))}
        {!items.length && <p className="col-span-2 py-12 text-center text-sm text-slate-400">暂无专题</p>}
      </div>
    </div>
  );
}

function TopicDetail({ id }: { id: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getTopic>> | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    getTopic(id).then(setData).catch((e) => setError(e.message));
  }, [id]);

  async function start() {
    setStarting(true);
    setError('');
    try {
      const r = await startTopicPractice(id);
      navigate(`/practice/${r.sessionId}`, { state: { level: r.level } });
    } catch (e) {
      setError(e instanceof Error ? e.message : '开始练习失败');
      setStarting(false);
    }
  }

  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-slate-400">加载中…</div>;

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link to="/topics" className="text-sm text-blue-600 hover:underline">← 返回专题列表</Link>
      <h1 className="mt-4 text-2xl font-bold">{data.topic.title}</h1>
      <p className="mt-2 text-sm text-slate-600">{data.topic.description}</p>

      <div className="mt-6 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <p className="font-medium">共 {data.questions.length} 道精选题</p>
          <p className="mt-1 text-xs text-slate-500">答题方式与错题针对性练习一致：客观题自动判分，解答题对照解析自评</p>
        </div>
        <button onClick={start} disabled={starting || !data.questions.length}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {starting ? '生成中…' : '开始练习 →'}
        </button>
      </div>

      <section className="mt-6 space-y-3">
        <h2 className="font-semibold">题目预览</h2>
        {data.questions.map((q, i) => (
          <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-800">{q.stem}</p>
                <p className="mt-1 text-xs text-slate-400">{q.questionType} · {q.difficultyLabel} · {q.score} 分</p>
              </div>
            </div>
          </div>
        ))}
        {!data.questions.length && <p className="py-8 text-center text-sm text-slate-400">暂无可用题目</p>}
      </section>
    </div>
  );
}

export default function Topics() {
  const { id } = useParams<{ id: string }>();
  return id ? <TopicDetail id={id} /> : <TopicList />;
}
