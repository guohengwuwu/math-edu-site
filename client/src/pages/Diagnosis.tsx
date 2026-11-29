import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { createPractice, getMistake, type DiagnosisDetail, type DiagnosisResult } from '../api/client';

const TYPE_COLORS: Record<string, string> = {
  概念性错误: 'bg-purple-100 text-purple-800',
  思路性错误: 'bg-indigo-100 text-indigo-800',
  运算性错误: 'bg-orange-100 text-orange-800',
  逻辑性错误: 'bg-red-100 text-red-800',
  审题性错误: 'bg-amber-100 text-amber-800',
  方法性错误: 'bg-teal-100 text-teal-800',
  表达性错误: 'bg-slate-200 text-slate-700',
};

export default function Diagnosis() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const passed = (location.state as { result?: DiagnosisResult; demo?: boolean } | null)?.result;
  const [result, setResult] = useState<DiagnosisResult | null>(passed ?? null);
  const [content, setContent] = useState('');
  const [historical, setHistorical] = useState<DiagnosisDetail[]>([]);
  const [error, setError] = useState('');
  const [startingPractice, setStartingPractice] = useState(false);

  async function startPractice() {
    if (!result) return;
    setStartingPractice(true);
    setError('');
    try {
      const session = await createPractice(result.id);
      navigate(`/practice/${session.sessionId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '练习生成失败');
    } finally {
      setStartingPractice(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    if (passed) {
      void getMistake(id).then((r) => setContent(r.mistake.content)).catch(() => {});
      return;
    }
    getMistake(id)
      .then((r) => {
        setContent(r.mistake.content);
        const diagnostics = r.mistake.diagnoses ?? [];
        setHistorical(diagnostics);
        const latest = diagnostics[0];
        if (latest?.analysis) {
          setResult({
            id: latest.id,
            errorType: latest.error_type,
            errorSubtype: latest.error_subtype ?? '',
            analysis: latest.analysis,
            suggestions: (latest.suggestion ?? '').split('\n').filter(Boolean),
            suggestedLevel: latest.suggested_level === '提高' ? '提高' : '巩固',
            weakPoints: latest.weak_points ?? [],
          });
        } else if (!diagnostics.length) {
          setError('这道错题还没有诊断结果。');
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'));
  }, [id, passed]);

  if (!result) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-10">
        <Link to="/mistakes" className="text-sm text-blue-600 hover:underline">← 返回错题本</Link>
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-500">{error || '加载诊断中…'}</p>
          {historical.length > 0 && (
            <p className="mt-3 text-xs text-slate-400">该诊断为早期文本格式，重新诊断可获得结构化结果。</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link to="/mistakes" className="text-sm text-blue-600 hover:underline">← 返回错题本</Link>

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="text-xs font-medium text-slate-400">错题回顾</div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{content}</p>
      </div>

      <div className="mt-5 rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${TYPE_COLORS[result.errorType] ?? 'bg-blue-100 text-blue-800'}`}>
            {result.errorType}
          </span>
          <span className="text-sm text-slate-600">{result.errorSubtype}</span>
          <span className="ml-auto rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-500">
            建议档位：{result.suggestedLevel}
          </span>
        </div>
        <p className="mt-4 text-sm leading-7 text-slate-700">{result.analysis}</p>
      </div>

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">薄弱知识点（对应课标内容要求）</h2>
        {result.weakPoints.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">本次诊断未匹配到具体知识点，建议补充错题描述后重试。</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {result.weakPoints.map((p) => (
              <li key={p.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-xs text-blue-700">{p.code}</span>
                  <span className="text-sm font-medium text-slate-800">{p.title}</span>
                </div>
                <p className="mt-2 text-xs leading-6 text-slate-500">课标要求：{p.requirement}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">针对性建议</h2>
        <ol className="mt-4 space-y-3">
          {result.suggestions.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm leading-7 text-slate-700">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-700">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-6 flex items-center gap-4">
        <button onClick={() => void startPractice()} disabled={startingPractice}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50">
          {startingPractice ? '正在选题…' : '生成针对性练习 →'}
        </button>
        <Link to="/mistakes/new" className="text-sm text-blue-600 hover:underline">再录入一道 →</Link>
      </div>
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      {(location.state as { demo?: boolean } | null)?.demo && (
        <p className="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
          演示模式：AI 未配置，当前显示为示例文本。配置 Key 后将返回结构化诊断。
        </p>
      )}
    </div>
  );
}
