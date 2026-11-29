import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { diagnose, listMistakes, type MistakeItem } from '../api/client';

const TYPES = ['概念性错误', '思路性错误', '运算性错误', '逻辑性错误', '审题性错误', '方法性错误', '表达性错误'];

const ERROR_COLORS: Record<string, string> = {
  概念性错误: 'bg-purple-50 text-purple-700',
  思路性错误: 'bg-indigo-50 text-indigo-700',
  运算性错误: 'bg-orange-50 text-orange-700',
  逻辑性错误: 'bg-red-50 text-red-700',
  审题性错误: 'bg-amber-50 text-amber-700',
  方法性错误: 'bg-teal-50 text-teal-700',
  表达性错误: 'bg-slate-100 text-slate-600',
};

export default function Mistakes() {
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const [items, setItems] = useState<MistakeItem[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [diagnosing, setDiagnosing] = useState<string | null>(null);

  function load() {
    setLoading(true);
    listMistakes({ errorType: filter || undefined, limit: 100 })
      .then((r) => setItems(r.items))
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [filter]);

  async function runDiagnose(id: string) {
    setDiagnosing(id);
    setError('');
    try {
      const result = await diagnose(id);
      navigate(`/diagnosis/${id}`, { state: { result: result.diagnosis, demo: result.demo } });
    } catch (e) {
      setError(e instanceof Error ? e.message : '诊断失败');
    } finally {
      setDiagnosing(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">错题本</h1>
          <p className="mt-2 text-sm text-slate-600">按错误类型筛选，回顾诊断结果。</p>
        </div>
        <Link to="/mistakes/new" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + 录入错题
        </Link>
      </div>

      {notice && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">{notice}</p>}
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        <button onClick={() => setFilter('')}
          className={`rounded-full border px-3 py-1 text-xs ${!filter ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}>
          全部
        </button>
        {TYPES.map((t) => (
          <button key={t} onClick={() => setFilter(t)}
            className={`rounded-full border px-3 py-1 text-xs ${filter === t ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}>
            {t}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {loading ? (
          <p className="rounded-xl bg-white py-12 text-center text-sm text-slate-400">加载中…</p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-400">
            暂无错题{filter ? `（${filter}）` : ''}。<Link to="/mistakes/new" className="text-blue-600 hover:underline">录入一道</Link>
          </p>
        ) : items.map((m) => (
          <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4">
              <Link to={m.diagnosis_id ? `/diagnosis/${m.id}` : '#'}
                onClick={(e) => { if (!m.diagnosis_id) e.preventDefault(); }}
                className={`flex-1 text-sm leading-relaxed ${m.diagnosis_id ? 'text-slate-700 hover:text-blue-600' : 'text-slate-500'}`}>
                {m.content}
              </Link>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${m.error_type ? ERROR_COLORS[m.error_type] ?? 'bg-slate-100' : 'bg-slate-100 text-slate-400'}`}>
                {m.error_type ?? '待诊断'}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span>{new Date(m.created_at).toLocaleString('zh-CN')}</span>
              {m.diagnosis_id ? (
                <Link to={`/diagnosis/${m.id}`} className="text-blue-600 hover:underline">查看诊断 →</Link>
              ) : (
                <button onClick={() => void runDiagnose(m.id)} disabled={diagnosing === m.id}
                  className="rounded-md border border-blue-300 px-3 py-1 text-blue-600 hover:bg-blue-50 disabled:opacity-50">
                  {diagnosing === m.id ? '诊断中…' : '开始诊断'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
