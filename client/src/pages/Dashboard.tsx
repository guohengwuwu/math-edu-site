import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard, getAnalyticsTrend, getStoredUser, type DashboardData, type TrendPoint } from '../api/client';

const TYPE_COLORS: Record<string, string> = {
  概念性错误: 'bg-purple-400', 思路性错误: 'bg-indigo-400', 运算性错误: 'bg-orange-400',
  逻辑性错误: 'bg-red-400', 审题性错误: 'bg-amber-400', 方法性错误: 'bg-teal-400', 表达性错误: 'bg-slate-400',
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getDashboard().then(setData).catch((e) => setError(e instanceof Error ? e.message : '加载失败'));
  }, []);

  if (error) return <div className="mx-auto max-w-5xl px-6 py-12"><p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p></div>;
  if (!data) return <div className="mx-auto max-w-5xl px-6 py-12 text-center text-sm text-slate-400">学情数据加载中…</div>;

  const { overview, weakPoints, errorDistribution, recentSessions } = data;
  const maxError = Math.max(1, ...errorDistribution.map((x) => x.count));

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">学情看板</h1>
          <p className="mt-2 text-sm text-slate-600">掌握度、薄弱点与练习表现，数据来自你每次练习的真实记录。</p>
        </div>
        <Link to="/mistakes/new" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">+ 录入错题</Link>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-4">
        <Card label="错题" value={overview.mistakes} hint="累计录入" />
        <Card label="诊断" value={overview.diagnoses} hint="定位薄弱点" />
        <Card label="练习" value={overview.sessions} hint={`已提交 ${overview.submitted}`} />
        <Card label="平均得分" value={overview.avg_score ?? '—'} hint="提交练习均分" />
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">薄弱知识点 Top 8</h2>
          <p className="mt-1 text-xs text-slate-400">按掌握度从低到高排序，优先攻克排在前面的知识点。</p>
          {weakPoints.length === 0 ? (
            <p className="mt-8 text-center text-sm text-slate-400">完成一次练习后，这里会显示知识点掌握度。</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {weakPoints.map((p) => (
                <li key={p.curriculum_code}>
                  <div className="flex items-center justify-between text-sm">
                    <div className="min-w-0">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-500">{p.curriculum_code}</span>
                      <span className="text-slate-700">{p.point_title}</span>
                    </div>
                    <span className={`ml-2 shrink-0 font-semibold ${p.mastery_level < 60 ? 'text-red-600' : p.mastery_level < 80 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {p.mastery_level}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${p.mastery_level < 60 ? 'bg-red-400' : p.mastery_level < 80 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${p.mastery_level}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">{p.chapter_title} · {p.section_title} ｜ 练习 {p.attempt_count} 次</div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">错误类型分布</h2>
          <p className="mt-1 text-xs text-slate-400">看看哪类错误最常出现，针对性改进。</p>
          {errorDistribution.length === 0 ? (
            <p className="mt-8 text-center text-sm text-slate-400">还没有诊断记录。</p>
          ) : (
            <div className="mt-5 space-y-3">
              {errorDistribution.map((d) => (
                <div key={d.type}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-700">{d.type}</span>
                    <span className="text-slate-500">{d.count} 次</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${TYPE_COLORS[d.type] ?? 'bg-slate-400'}`}
                      style={{ width: `${(d.count / maxError) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <MyTrendSection />

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">最近练习</h2>
        {recentSessions.length === 0 ? (
          <p className="mt-6 text-center text-sm text-slate-400">还没有练习记录。从一道错题的诊断结果页生成练习吧。</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {recentSessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="font-medium text-slate-700">{s.level}档练习</span>
                  <span className="ml-3 text-xs text-slate-400">{s.question_count} 题 · {new Date(s.created_at).toLocaleString('zh-CN')}</span>
                </div>
                <div className="flex items-center gap-4">
                  {s.submitted_at ? (
                    <span className="font-semibold text-blue-700">{s.score} 分</span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">未提交</span>
                  )}
                  <Link to={`/practice/${s.id}`} className="text-blue-600 hover:underline">{s.submitted_at ? '看解析' : '继续'} →</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Card({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-2 text-3xl font-bold text-slate-800">{value}</div>
      <div className="mt-1 text-xs text-slate-400">{hint}</div>
    </div>
  );
}

// ---------- 5B：我的掌握度趋势（最低 5 个知识点 + 班级平均对比） ----------

const TREND_COLORS = ['#ef4444', '#f97316', '#8b5cf6', '#0ea5e9', '#10b981'];

function MyTrendSection() {
  const [points, setPoints] = useState<TrendPoint[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const user = getStoredUser();
    if (!user?.id) { setError('未登录'); return; }
    getAnalyticsTrend(user.id, 30).then((r) => setPoints(r.points)).catch((e) => setError(e instanceof Error ? e.message : '加载失败'));
  }, []);

  const hasData = (points?.length ?? 0) > 0;
  const enoughSeries = hasData && points!.some((p) => p.series.length >= 2);

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold">我的掌握度趋势</h2>
      <p className="mt-1 text-xs text-slate-400">掌握度最低的 5 个知识点，近 30 天变化与班级平均对比。</p>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!error && points === null && <p className="mt-6 text-center text-sm text-slate-400">趋势加载中…</p>}
      {!error && points !== null && !hasData && (
        <p className="mt-6 text-center text-sm text-slate-400">完成一次针对性练习后，这里会显示你的掌握度变化。</p>
      )}
      {!error && hasData && !enoughSeries && (
        <p className="mt-6 text-center text-sm text-slate-400">趋势图需在不同日期至少练习 2 次后才有意义，坚持几天再来查看吧。</p>
      )}
      {hasData && enoughSeries && <TrendChart points={points!} />}
    </section>
  );
}

function TrendChart({ points }: { points: TrendPoint[] }) {
  const W = 720, H = 220, pad = 30;
  const maxLen = Math.max(...points.map((p) => p.series.length));
  const y = (v: number) => H - pad - (v / 100) * (H - pad * 2);
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, maxLen - 1);
  return (
    <div className="mt-4 overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[600px]">
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={pad} x2={W - pad} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth="1" />
            <text x={pad - 6} y={y(t) + 3} fontSize="9" fill="#94a3b8" textAnchor="end">{t}</text>
          </g>
        ))}
        {points.map((p, pi) => {
          const path = p.series.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.level).toFixed(1)}`).join(' ');
          return (
            <g key={p.curriculumCode}>
              <path d={path} fill="none" stroke={TREND_COLORS[pi % TREND_COLORS.length]} strokeWidth="2" />
              {p.classAvg != null && p.series.length > 0 && (
                <line x1={pad} x2={W - pad} y1={y(p.classAvg)} y2={y(p.classAvg)}
                  stroke={TREND_COLORS[pi % TREND_COLORS.length]} strokeWidth="1" strokeDasharray="4 4" opacity="0.45" />
              )}
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 grid gap-1 text-xs text-slate-500 sm:grid-cols-2 lg:grid-cols-3">
        {points.map((p, pi) => (
          <li key={p.curriculumCode}>
            <i className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: TREND_COLORS[pi % TREND_COLORS.length] }} />
            <span className="font-mono text-slate-400">{p.curriculumCode}</span> {p.pointTitle}
            <span className="ml-1 text-slate-400">（现 {p.current}%，班均 {p.classAvg ?? '—'}%）</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-400">实线 = 我的掌握度，虚线 = 班级平均（同色对应同一知识点）。</p>
    </div>
  );
}
