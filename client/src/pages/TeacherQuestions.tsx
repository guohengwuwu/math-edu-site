import { useEffect, useState } from 'react';
import {
  listKnowledgePoints, listTeacherQuestions, createQuestion, updateQuestion,
  changeQuestionStatus, type TeacherQuestion, type QuestionInput, type KnowledgePoint,
} from '../api/client';

const STATUS_LABEL: Record<string, string> = {
  draft: '草稿', reviewed: '已审核', published: '已发布',
};
const STATUS_CLASS: Record<string, string> = {
  draft: 'bg-amber-50 text-amber-700',
  reviewed: 'bg-blue-50 text-blue-700',
  published: 'bg-emerald-50 text-emerald-700',
};

function emptyForm(): QuestionInput {
  return {
    knowledgePointIds: [], questionType: '单选', stem: '', options: ['A. ', 'B. ', 'C. ', 'D. '],
    answer: '', solution: '', difficulty: 2, difficultyLabel: '中档',
    examPointTags: [], source: '原创', sourceDetail: '', score: 5, timeEstimate: 3,
  };
}

function toInput(q: TeacherQuestion): QuestionInput {
  return {
    knowledgePointIds: q.points.map((p) => p.id),
    questionType: q.question_type, stem: q.stem, options: q.options,
    answer: q.answer, solution: q.solution, difficulty: q.difficulty,
    difficultyLabel: q.difficulty_label as QuestionInput['difficultyLabel'],
    examPointTags: q.exam_point_tags, source: q.source as QuestionInput['source'],
    sourceDetail: q.source_detail ?? '', score: q.score, timeEstimate: q.time_estimate,
  };
}

function QuestionForm({ initial, editId, points, onCancel, onSaved }: {
  initial: QuestionInput;
  editId?: string;
  points: KnowledgePoint[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<QuestionInput>(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function set<K extends keyof QuestionInput>(key: K, value: QuestionInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit() {
    setError('');
    setSaving(true);
    try {
      const payload: QuestionInput = {
        ...form,
        stem: form.stem.trim(),
        answer: form.answer.trim(),
        solution: form.solution.trim(),
        options: form.questionType === '单选' || form.questionType === '多选'
          ? (form.options ?? []).map((o) => o.trim()).filter(Boolean)
          : null,
        examPointTags: form.examPointTags.map((t) => t.trim()).filter(Boolean),
        sourceDetail: form.sourceDetail?.trim() || null,
        difficultyLabel: form.difficulty <= 2 ? '基础' : form.difficulty === 3 ? '中档' : form.difficulty <= 5 ? '提高' : '创新',
      };
      if (editId) {
        await updateQuestion(editId, payload);
      } else {
        await createQuestion(payload);
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  const isChoice = form.questionType === '单选' || form.questionType === '多选';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div className="my-4 w-full max-w-3xl rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{editId ? '编辑题目' : '新增题目'}</h3>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">题型
            <select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.questionType} onChange={(e) => set('questionType', e.target.value as QuestionInput['questionType'])}>
              <option>单选</option><option>多选</option><option>填空</option><option>解答</option>
            </select>
          </label>
          <label className="text-sm">难度（1–6）
            <input type="number" min={1} max={6} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.difficulty} onChange={(e) => set('difficulty', Number(e.target.value))} />
          </label>
          <label className="text-sm sm:col-span-2">题干
            <textarea rows={3} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.stem} onChange={(e) => set('stem', e.target.value)} />
          </label>
          {isChoice && (
            <label className="text-sm sm:col-span-2">选项（每行一个）
              <textarea rows={4} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
                value={(form.options ?? []).join('\n')}
                onChange={(e) => set('options', e.target.value.split('\n'))} />
            </label>
          )}
          <label className="text-sm">答案
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              placeholder={form.questionType === '多选' ? '["A","B"]' : form.questionType === '单选' ? 'B' : '填空/解答答案文本'}
              value={form.answer} onChange={(e) => set('answer', e.target.value)} />
          </label>
          <label className="text-sm">题源
            <select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.source} onChange={(e) => set('source', e.target.value as QuestionInput['source'])}>
              <option>原创</option><option>教材改编</option><option>名校试题</option>
              <option>2025全国二卷</option><option>2026全国二卷</option>
            </select>
          </label>
          <label className="text-sm sm:col-span-2">解析
            <textarea rows={3} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.solution} onChange={(e) => set('solution', e.target.value)} />
          </label>
          <label className="text-sm">考点标签（逗号分隔）
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.examPointTags.join(',')}
              onChange={(e) => set('examPointTags', e.target.value.split(/[,，]/))} />
          </label>
          <label className="text-sm">来源明细
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.sourceDetail ?? ''} onChange={(e) => set('sourceDetail', e.target.value)} />
          </label>
          <label className="text-sm">分值
            <input type="number" min={1} max={100} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.score} onChange={(e) => set('score', Number(e.target.value))} />
          </label>
          <label className="text-sm">预计用时（分钟）
            <input type="number" min={1} max={60} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={form.timeEstimate} onChange={(e) => set('timeEstimate', Number(e.target.value))} />
          </label>
          <label className="text-sm sm:col-span-2">关联知识点（按住 Ctrl/Cmd 多选）
            <select multiple size={5} className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              value={form.knowledgePointIds}
              onChange={(e) => set('knowledgePointIds', Array.from(e.target.selectedOptions).map((o) => o.value))}>
              {points.map((p) => (
                <option key={p.id} value={p.id} className="py-0.5">
                  {p.chapter_no} · {p.section_title} · {p.point_title}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-md border border-slate-200 px-4 py-2 text-sm text-slate-600">取消</button>
          <button onClick={submit} disabled={saving} className="rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TeacherQuestions() {
  const [items, setItems] = useState<TeacherQuestion[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({ status: '', difficulty: '', source: '', keyword: '' });
  const [points, setPoints] = useState<KnowledgePoint[]>([]);
  const [editing, setEditing] = useState<{ input: QuestionInput; id?: string } | null>(null);
  const [error, setError] = useState('');

  const pageSize = 20;

  async function load() {
    try {
      const r = await listTeacherQuestions({ ...filter, page, pageSize });
      setItems(r.items);
      setTotal(r.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载题库失败');
    }
  }

  useEffect(() => {
    listKnowledgePoints().then((r) => setPoints(r.items)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [filter, page]);

  async function changeStatus(id: string, status: 'draft' | 'published') {
    try {
      await changeQuestionStatus(id, status);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '状态更新失败');
    }
  }

  function openEdit(q: TeacherQuestion) {
    setEditing({ input: toInput(q), id: q.id });
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">题库管理</h1>
          <p className="mt-1 text-sm text-slate-500">共 {total} 道题 · 新增题目默认进入草稿，需审核后发布</p>
        </div>
        <button onClick={() => setEditing({ input: emptyForm() })} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + 新增题目
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <input placeholder="搜索题干/解析" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          value={filter.keyword} onChange={(e) => { setFilter({ ...filter, keyword: e.target.value }); setPage(1); }} />
        <select className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          value={filter.status} onChange={(e) => { setFilter({ ...filter, status: e.target.value }); setPage(1); }}>
          <option value="">全部状态</option><option value="draft">草稿</option>
          <option value="reviewed">已审核</option><option value="published">已发布</option>
        </select>
        <select className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          value={filter.difficulty} onChange={(e) => { setFilter({ ...filter, difficulty: e.target.value }); setPage(1); }}>
          <option value="">全部难度</option>{[1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          value={filter.source} onChange={(e) => { setFilter({ ...filter, source: e.target.value }); setPage(1); }}>
          <option value="">全部来源</option>
          <option>原创</option><option>教材改编</option><option>名校试题</option>
          <option>2025全国二卷</option><option>2026全国二卷</option>
        </select>
      </div>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr><th className="px-4 py-3">题干</th><th className="px-3 py-3">题型/难度</th>
              <th className="px-3 py-3">状态</th><th className="px-3 py-3">来源</th><th className="px-3 py-3">操作</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((q) => (
              <tr key={q.id} className="hover:bg-slate-50/60">
                <td className="max-w-md px-4 py-3">
                  <p className="truncate font-medium text-slate-800">{q.stem}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {q.points.map((p) => p.code).join('、') || '未关联知识点'}
                    {q.generated_by_ai && <span className="ml-2 text-amber-600">AI 生成</span>}
                  </p>
                </td>
                <td className="px-3 py-3 text-slate-600">{q.question_type} · {q.difficulty}({q.difficulty_label})</td>
                <td className="px-3 py-3"><span className={`rounded px-2 py-0.5 text-xs ${STATUS_CLASS[q.status]}`}>{STATUS_LABEL[q.status]}</span></td>
                <td className="px-3 py-3 text-slate-500">{q.source}</td>
                <td className="px-3 py-3">
                  <div className="flex gap-2 text-xs">
                    <button onClick={() => openEdit(q)} className="text-blue-600 hover:underline">编辑</button>
                    {q.status !== 'published' && (
                      <button onClick={() => changeStatus(q.id, 'published')} className="text-emerald-600 hover:underline">发布</button>
                    )}
                    {q.status === 'published' && (
                      <button onClick={() => changeStatus(q.id, 'draft')} className="text-slate-500 hover:underline">回退</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">没有符合条件的题目</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
        <span>第 {page} 页 / 共 {Math.max(1, Math.ceil(total / pageSize))} 页</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}
            className="rounded border border-slate-200 px-3 py-1 disabled:opacity-40">上一页</button>
          <button disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}
            className="rounded border border-slate-200 px-3 py-1 disabled:opacity-40">下一页</button>
        </div>
      </div>

      {editing && (
        <QuestionForm
          initial={editing.input}
          editId={editing.id}
          points={points}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
