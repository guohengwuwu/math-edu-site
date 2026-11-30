import { useEffect, useState } from 'react';
import {
  getAnalyticsBehavior, getAnalyticsWeakPoints, getAnalyticsExamStats,
  type BehaviorData, type WeakPointsData, type ExamStatsData,
} from '../api/client';

type Tab = 'behavior' | 'weak' | 'exam';

const TYPE_COLORS: Record<string, string> = {
  概念性错误: '#8b5cf6', 思路性错误: '#6366f1', 运算性错误: '#f97316',
  逻辑性错误: '#ef4444', 审题性错误: '#f59e0b', 方法性错误: '#14b8a6', 表达性错误: '#64748b',
};

export default function TeacherAnalytics() {
  const [tab, setTab] = useState<Tab>('behavior');
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-bold">数据分析</h1>
      <p className="mt-1 text-sm text-slate-500">年级聚合口径 · 数据来自学生真实学习记录</p>

      <div className="mt-6 flex gap-2 border-b border-slate-200">
        {([
          ['behavior', '学习行为'], ['weak', '薄弱点'], ['exam', '预测卷成绩'],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${tab === key ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'behavior' && <BehaviorPanel />}
        {tab === 'weak' && <WeakPanel />}
        {tab === 'exam' && <ExamPanel />}
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-lg border border-dashed border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-400">{text}</p>;
}

function Card({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold text-slate-800">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

function BehaviorPanel() {
  const [data, setData] = useState<BehaviorData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { getAnalyticsBehavior(30).then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-400">加载中…</p>;

  const o = data.overview;
  const f = data.funnel;
  const maxF = Math.max(1, f.mistakes);
  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-4">
        <Card label="注册学生" value={o.students} />
        <Card label="近7日活跃" value={o.active7d} hint={`活跃率 ${o.activeRate}%`} />
        <Card label="练习提交率" value={`${o.submitRate}%`} hint={`${o.submitted} / ${o.sessions} 次`} />
        <Card label="预测卷参与率" value={`${o.examRate}%`} hint={`${o.examTakers} 人提交`} />
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">学习闭环转化</h2>
        <p className="mt-1 text-xs text-slate-400">错题 → 诊断 → 练习 → 提交</p>
        <div className="mt-4 space-y-3">
          {([
            ['录入错题', f.mistakes], ['生成诊断', f.diagnosed],
            ['生成练习', f.withPractice], ['完成提交', f.submitted],
          ] as [string, number][]).map(([label, value]) => (
            <div key={label}>
              <div className="flex justify-between text-xs text-slate-600"><span>{label}</span><span>{value}</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded bg-slate-100">
                <div className="h-full rounded bg-blue-500" style={{ width: `${(value / maxF) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">近 30 天活动趋势</h2>
        {data.trend.length ? <TrendChart trend={data.trend} /> : <p className="mt-6 text-center text-sm text-slate-400">暂无趋势数据</p>}
      </section>
    </div>
  );
}

function TrendChart({ trend }: { trend: BehaviorData['trend'] }) {
  const W = 720, H = 200, pad = 28;
  const max = Math.max(1, ...trend.flatMap((d) => [d.mistakes, d.sessions, d.exams]));
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, trend.length - 1);
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const line = (key: 'mistakes' | 'sessions' | 'exams') =>
    trend.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
  return (
    <div className="mt-4 overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[600px]">
        {[0, 0.5, 1].map((t) => (
          <line key={t} x1={pad} x2={W - pad} y1={y(max * t)} y2={y(max * t)} stroke="#e2e8f0" strokeWidth="1" />
        ))}
        <path d={line('mistakes')} fill="none" stroke="#3b82f6" strokeWidth="2" />
        <path d={line('sessions')} fill="none" stroke="#10b981" strokeWidth="2" />
        <path d={line('exams')} fill="none" stroke="#f59e0b" strokeWidth="2" />
        {trend.map((d, i) => (i % 5 === 0 || i === trend.length - 1) ? (
          <text key={d.day} x={x(i)} y={H - 6} fontSize="9" fill="#94a3b8" textAnchor="middle">{d.day}</text>
        ) : null)}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-slate-500">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-500" />错题</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />练习</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />预测卷</span>
      </div>
    </div>
  );
}

function WeakPanel() {
  const [data, setData] = useState<WeakPointsData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { getAnalyticsWeakPoints().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-400">加载中…</p>;

  const maxErr = Math.max(1, ...data.errorDistribution.map((d) => d.count));
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">全班薄弱知识点 Top 10</h2>
          <p className="mt-1 text-xs text-slate-400">掌握度低于 60 分的学生分布</p>
          {data.weakPoints.length ? (
            <ul className="mt-4 space-y-3">
              {data.weakPoints.map((p) => (
                <li key={p.curriculum_code} className="flex items-center justify-between text-sm">
                  <div className="min-w-0">
                    <span className="mr-1 font-mono text-xs text-slate-400">{p.curriculum_code}</span>
                    <span className="text-slate-700">{p.point_title}</span>
                    <p className="text-xs text-slate-400">{p.chapter_title} · {p.section_title}</p>
                  </div>
                  <span className="ml-2 shrink-0 rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600">
                    {p.weak_students} 人薄弱
                  </span>
                </li>
              ))}
            </ul>
          ) : <Empty text="暂无薄弱点数据（需学生完成针对性练习）" />}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">七类错误分布</h2>
          {data.errorDistribution.length ? (
            <div className="mt-4 space-y-3">
              {data.errorDistribution.map((d) => (
                <div key={d.type}>
                  <div className="flex justify-between text-xs text-slate-600"><span>{d.type}</span><span>{d.count} 次</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded bg-slate-100">
                    <div className="h-full rounded" style={{ width: `${(d.count / maxErr) * 100}%`, background: TYPE_COLORS[d.type] ?? '#64748b' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty text="暂无诊断记录" />}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">章节掌握度</h2>
        {data.chapterHeat.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.chapterHeat.map((c) => {
              const val = Number(c.avg_mastery) || 0;
              const color = val < 60 ? 'border-red-200 bg-red-50' : val < 80 ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50';
              return (
                <div key={c.chapter_no} className={`rounded-lg border p-3 ${color}`}>
                  <p className="text-sm font-medium text-slate-700">{c.chapter_no} {c.chapter_title}</p>
                  <p className="mt-1 text-xs text-slate-500">平均掌握度 {val}% · {c.weak_records} 条薄弱环节</p>
                </div>
              );
            })}
          </div>
        ) : <Empty text="暂无章节掌握度数据" />}
      </section>
    </div>
  );
}

function ExamPanel() {
  const [data, setData] = useState<ExamStatsData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { getAnalyticsExamStats().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-400">加载中…</p>;
  if (!data.papers.length) return <Empty text="暂无预测卷数据" />;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th className="px-4 py-3">试卷</th><th className="px-3 py-3">提交人数</th><th className="px-3 py-3">平均分</th>
            <th className="px-3 py-3">&lt; 90</th><th className="px-3 py-3">90–109</th><th className="px-3 py-3">110–129</th><th className="px-3 py-3">≥ 130</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.papers.map((p) => (
            <tr key={p.id} className="hover:bg-slate-50/60">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{p.title}</p>
                <p className="text-xs text-slate-400">{p.paper_type} · 满分 {p.total_score}</p>
              </td>
              <td className="px-3 py-3">{p.submitted}</td>
              <td className="px-3 py-3 font-semibold text-blue-700">{p.avg_score ?? '—'}</td>
              <td className="px-3 py-3">{p.below90}</td>
              <td className="px-3 py-3">{p.score90to109}</td>
              <td className="px-3 py-3">{p.score110to129}</td>
              <td className="px-3 py-3">{p.score130plus}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-4 py-3 text-xs text-slate-400">累计提交 {data.totalAttempts} 份 · 分数段按 150 分制划分</p>
    </div>
  );
}
