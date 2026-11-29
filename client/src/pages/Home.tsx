import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard, getStoredUser, listMistakes, type DashboardData, type MistakeItem } from '../api/client';

const ERROR_COLORS: Record<string, string> = {
  概念性错误: 'bg-purple-50 text-purple-700',
  思路性错误: 'bg-indigo-50 text-indigo-700',
  运算性错误: 'bg-orange-50 text-orange-700',
  逻辑性错误: 'bg-red-50 text-red-700',
  审题性错误: 'bg-amber-50 text-amber-700',
  方法性错误: 'bg-teal-50 text-teal-700',
  表达性错误: 'bg-slate-100 text-slate-600',
};

export default function Home() {
  const user = getStoredUser();
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (user?.role === 'student') {
      listMistakes({ limit: 5 }).then((r) => setMistakes(r.items)).catch(() => {});
      getDashboard().then(setDashboard).catch(() => {});
    }
  }, [user?.role]);

  if (user?.role === 'teacher') {
    return (
      <div className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-bold">老师，您好</h1>
        <p className="mt-3 text-slate-600">教师端将在 3C 批次开放（题库管理、内容审核、学情查看）。</p>
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-500">当前已完成：认证、错题录入、结构化诊断。学生端可正常使用。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-bold">你好，{user?.displayName ?? '同学'}</h1>
      <p className="mt-2 text-slate-600">从一道错题开始，找到真正卡住你的地方。</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="已录入错题" value={dashboard?.overview.mistakes ?? mistakes.length} to="/mistakes" hint="查看全部" />
        <StatCard label="已诊断" value={dashboard?.overview.diagnoses ?? mistakes.filter((m) => m.diagnosis_id).length} to="/mistakes" hint="定位薄弱点" />
        <StatCard label="练习次数" value={dashboard?.overview.sessions ?? 0} to="/dashboard" hint={`均分 ${dashboard?.overview.avg_score ?? '—'}`} />
      </div>

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <Link to="/mistakes/new"
          className="group rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-6 transition hover:border-blue-300 hover:shadow-sm">
          <div className="text-lg font-semibold text-blue-800">录入一道错题 →</div>
          <p className="mt-2 text-sm text-slate-600">文字录入或拍照识别，诊断错误类型与薄弱知识点。</p>
        </Link>
        <Link to="/mistakes"
          className="group rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-6 transition hover:border-emerald-300 hover:shadow-sm">
          <div className="text-lg font-semibold text-emerald-800">打开错题本 →</div>
          <p className="mt-2 text-sm text-slate-600">按错误类型筛选，回顾诊断结果，生成针对性练习。</p>
        </Link>
      </section>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">最近错题</h2>
          <Link to="/mistakes" className="text-sm text-blue-600 hover:underline">全部 →</Link>
        </div>
        {mistakes.length === 0 ? (
          <p className="mt-6 rounded-lg bg-slate-50 py-10 text-center text-sm text-slate-400">
            还没有错题，<Link to="/mistakes/new" className="text-blue-600 hover:underline">录入第一道</Link>
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {mistakes.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-4 py-3">
                <Link to={`/mistakes/${m.id}`} className="line-clamp-2 flex-1 text-sm text-slate-700 hover:text-blue-600">
                  {m.content}
                </Link>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${m.error_type ? ERROR_COLORS[m.error_type] ?? 'bg-slate-100 text-slate-600' : 'bg-slate-100 text-slate-400'}`}>
                  {m.error_type ?? '待诊断'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value, to, hint }: { label: string; value: string | number; to: string; hint: string }) {
  const inner = (
    <>
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-2 text-3xl font-bold text-slate-800">{value}</div>
      <div className="mt-1 text-xs text-slate-400">{hint}</div>
    </>
  );
  return to === '#' ? (
    <div className="rounded-xl border border-slate-200 bg-white p-5">{inner}</div>
  ) : (
    <Link to={to} className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-sm">{inner}</Link>
  );
}
