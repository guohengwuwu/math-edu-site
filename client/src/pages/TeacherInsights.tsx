import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getStudentInsight, listStudentInsights, type StudentDetail, type StudentInsight,
} from '../api/client';

function StudentList() {
  const [items, setItems] = useState<StudentInsight[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listStudentInsights().then((r) => setItems(r.items)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-bold">学情查看</h1>
      <p className="mt-1 text-sm text-slate-500">共 {items.length} 名学生 · 点击姓名查看薄弱点与学习轨迹</p>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3">学生</th><th className="px-3 py-3">错题</th><th className="px-3 py-3">诊断</th>
              <th className="px-3 py-3">练习</th><th className="px-3 py-3">已提交</th><th className="px-3 py-3">平均分</th>
              <th className="px-3 py-3">最近活跃</th><th className="px-3 py-3">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{s.display_name}</p>
                  <p className="text-xs text-slate-400">{s.grade ?? '未填写年级'}</p>
                </td>
                <td className="px-3 py-3">{s.mistakes}</td>
                <td className="px-3 py-3">{s.diagnoses}</td>
                <td className="px-3 py-3">{s.sessions}</td>
                <td className="px-3 py-3">{s.submitted}</td>
                <td className="px-3 py-3">{s.avg_score ?? '—'}</td>
                <td className="px-3 py-3 text-xs text-slate-500">
                  {s.last_active ? new Date(s.last_active).toLocaleDateString('zh-CN') : '—'}
                </td>
                <td className="px-3 py-3">
                  <Link to={`/teacher/insights/${s.id}`} className="text-xs text-blue-600 hover:underline">查看详情</Link>
                </td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400">暂无学生数据</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StudentDetailView({ studentId }: { studentId: string }) {
  const [data, setData] = useState<StudentDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getStudentInsight(studentId).then(setData).catch((e) => setError(e.message));
  }, [studentId]);

  if (error) return <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-slate-400">加载中…</div>;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <Link to="/teacher/insights" className="text-sm text-blue-600 hover:underline">← 返回学生列表</Link>
      <h1 className="mt-4 text-2xl font-bold">{data.student.display_name}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {data.student.grade ?? '未填写年级'} · 注册于 {new Date(data.student.created_at).toLocaleDateString('zh-CN')}
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-4 font-semibold">薄弱知识点（按掌握度升序）</h2>
          {data.weakPoints.length ? (
            <div className="space-y-3">
              {data.weakPoints.map((p, i) => (
                <div key={`${p.curriculum_code}-${i}`}>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{p.curriculum_code} {p.point_title}</span>
                    <span>{p.mastery_level}% · {p.correct_count}/{p.attempt_count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100">
                    <div className={`h-full rounded ${p.mastery_level < 60 ? 'bg-red-400' : p.mastery_level < 80 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${p.mastery_level}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-400">暂无练习数据，完成针对性练习后生成掌握度</p>}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-4 font-semibold">错误类型分布</h2>
          {data.errorDistribution.length ? (
            <div className="space-y-2">
              {data.errorDistribution.map((e) => (
                <div key={e.error_type} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{e.error_type}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{e.count} 次</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-400">暂无诊断记录</p>}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 md:col-span-2">
          <h2 className="mb-4 font-semibold">最近错题</h2>
          <div className="space-y-2">
            {data.recentMistakes.map((m) => (
              <div key={m.id} className="rounded-md bg-slate-50 px-3 py-2 text-sm">
                <p className="line-clamp-2 text-slate-700">{m.content}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {m.error_type ?? '未诊断'} · {new Date(m.created_at).toLocaleDateString('zh-CN')}
                </p>
              </div>
            ))}
            {!data.recentMistakes.length && <p className="text-sm text-slate-400">暂无错题</p>}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 md:col-span-2">
          <h2 className="mb-4 font-semibold">最近练习</h2>
          <div className="space-y-2">
            {data.recentSessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-700">{s.level} · {s.question_count} 题</span>
                <span className="text-xs text-slate-500">
                  {s.submitted_at ? `得分 ${s.score}` : '未提交'} · {new Date(s.created_at).toLocaleDateString('zh-CN')}
                </span>
              </div>
            ))}
            {!data.recentSessions.length && <p className="text-sm text-slate-400">暂无练习记录</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function TeacherInsights() {
  const { studentId } = useParams<{ studentId: string }>();
  return studentId ? <StudentDetailView studentId={studentId} /> : <StudentList />;
}
