import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listReviewQuestions, changeQuestionStatus, type TeacherQuestion } from '../api/client';

export default function TeacherReview() {
  const [items, setItems] = useState<TeacherQuestion[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    try {
      const r = await listReviewQuestions();
      setItems(r.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载待审核列表失败');
    }
  }

  useEffect(() => { load(); }, []);

  async function act(q: TeacherQuestion, status: 'published' | 'draft') {
    setBusy(q.id);
    setError('');
    try {
      await changeQuestionStatus(q.id, status);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">内容审核</h1>
        <p className="mt-1 text-sm text-slate-500">
          待审核 {items.length} 道 · AI 生成题与学生练习反馈题均会进入此队列，发布前请核对答案与解析
        </p>
      </div>

      {error && <p className="mb-4 rounded-md bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>}

      <div className="space-y-4">
        {items.map((q) => {
          const open = expanded === q.id;
          return (
            <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    {q.generated_by_ai && <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-700">AI 生成</span>}
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{q.question_type}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">难度 {q.difficulty}（{q.difficulty_label}）</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{q.source}</span>
                    <span className="text-slate-400">创建于 {new Date(q.created_at).toLocaleString('zh-CN')}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-800">{q.stem}</p>
                  {q.points.length > 0 && (
                    <p className="mt-1.5 text-xs text-blue-600">
                      {q.points.map((p) => `${p.code} ${p.title}`).join(' · ')}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-2">
                  <button disabled={busy === q.id} onClick={() => act(q, 'published')}
                    className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
                    通过并发布
                  </button>
                  <Link to="/teacher/questions" className="text-center text-xs text-blue-600 hover:underline">去编辑</Link>
                </div>
              </div>

              {open && (
                <div className="mt-4 space-y-2 rounded-md bg-slate-50 p-4 text-sm">
                  {q.options && (
                    <div>
                      <p className="font-medium text-slate-600">选项</p>
                      <p className="mt-1 whitespace-pre-wrap text-slate-700">{q.options.join('\n')}</p>
                    </div>
                  )}
                  <div>
                    <p className="font-medium text-slate-600">答案</p>
                    <p className="mt-1 font-mono text-slate-800">{q.answer}</p>
                  </div>
                  <div>
                    <p className="font-medium text-slate-600">解析</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{q.solution}</p>
                  </div>
                  {q.exam_point_tags.length > 0 && (
                    <p className="text-xs text-slate-500">考点：{q.exam_point_tags.join('、')}</p>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-center gap-4 text-xs">
                <button onClick={() => setExpanded(open ? null : q.id)} className="text-blue-600 hover:underline">
                  {open ? '收起' : '查看答案与解析'}
                </button>
                <span className="text-slate-400">草稿状态 · 如需修改请到题库管理编辑后再发布</span>
              </div>
            </div>
          );
        })}
        {!items.length && (
          <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center">
            <p className="text-slate-500">暂无待审核题目</p>
            <Link to="/teacher/questions" className="mt-2 inline-block text-sm text-blue-600 hover:underline">前往题库管理 →</Link>
          </div>
        )}
      </div>
    </div>
  );
}
