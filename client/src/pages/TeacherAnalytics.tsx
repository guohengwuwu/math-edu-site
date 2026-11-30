import { useEffect, useState } from 'react';
import {
  getAnalyticsBehavior, getAnalyticsWeakPoints, getAnalyticsExamStats,
  getAnalyticsReports, getAnalyticsReport, generateAnalyticsReport, regenerateReportAdvice,
  runQaInspection, getQaReports, getQaReport,
  type BehaviorData, type WeakPointsData, type ExamStatsData,
  type ReportSummary, type ReportDetail, type QaReport,
} from '../api/client';

type Tab = 'behavior' | 'weak' | 'exam' | 'report' | 'qa';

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
          ['behavior', '学习行为'], ['weak', '薄弱点'], ['exam', '预测卷成绩'], ['report', '班级报告'], ['qa', '题库巡检'],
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
        {tab === 'report' && <ReportPanel />}
        {tab === 'qa' && <QaPanel />}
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

// ---------- 5B：班级报告 ----------

function ReportPanel() {
  const [view, setView] = useState<'list' | 'detail'>('list');
  const [items, setItems] = useState<ReportSummary[] | null>(null);
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [generating, setGenerating] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');

  const loadList = () => getAnalyticsReports().then((r) => setItems(r.items)).catch((e) => setError(e.message));
  useEffect(() => { loadList(); }, []);

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      const r = await generateAnalyticsReport();
      setDetail(r.report);
      setView('detail');
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败');
    } finally {
      setGenerating(false);
    }
  }

  async function handleRegenerate() {
    if (!detail) return;
    setRegenerating(true);
    setError('');
    try {
      const r = await regenerateReportAdvice(detail.id);
      setDetail({ ...detail, aiSummary: r.aiSummary, aiFailed: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : '重新生成失败');
    } finally {
      setRegenerating(false);
    }
  }

  if (generating) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-slate-600">正在生成班级学情报告…</p>
        <p className="mt-2 text-xs text-slate-400">统计快照已完成，AI 正在撰写教学建议（约 5–15 秒）。即使 AI 失败，报告仍会生成。</p>
      </div>
    );
  }

  if (view === 'detail' && detail) {
    return (
      <ReportView
        report={detail}
        regenerating={regenerating}
        error={error}
        onBack={() => { setView('list'); setDetail(null); loadList(); }}
        onRegenerate={handleRegenerate}
      />
    );
  }

  return (
    <div className="space-y-4">
      {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">按需生成班级学情报告，含统计快照与 AI 教学建议，可导出 PDF 存档。</p>
        <button onClick={handleGenerate} disabled={generating}
          className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
          生成报告
        </button>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {items === null ? (
          <p className="px-4 py-8 text-center text-sm text-slate-400">加载中…</p>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-400">还没有报告。点击上方"生成报告"创建第一份。</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((r) => (
              <li key={r.id} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50/60">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{r.periodLabel}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {new Date(r.createdAt).toLocaleString('zh-CN')}
                    {r.hasAi && r.aiPreview ? ` · ${r.aiPreview}` : r.hasAi ? '' : ' · AI 建议未生成'}
                  </p>
                </div>
                <button
                  onClick={() => getAnalyticsReport(r.id).then((x) => { setDetail(x.report); setView('detail'); }).catch((e) => setError(e.message))}
                  className="ml-4 shrink-0 text-sm text-blue-600 hover:underline">
                  查看 →
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ReportView({ report, regenerating, error, onBack, onRegenerate }: {
  report: ReportDetail;
  regenerating: boolean;
  error: string;
  onBack: () => void;
  onRegenerate: () => void;
}) {
  const s = report.snapshot;
  const o = s.overview;
  const maxErr = Math.max(1, ...s.errorDistribution.map((d) => d.count));
  return (
    <div className="print-report space-y-5">
      <div className="no-print flex items-center justify-between">
        <button onClick={onBack} className="text-sm text-blue-600 hover:underline">← 返回报告列表</button>
        <div className="flex gap-2">
          {report.aiFailed && (
            <button onClick={onRegenerate} disabled={regenerating}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-100 disabled:opacity-50">
              {regenerating ? '重新生成中…' : '重新生成 AI 建议'}
            </button>
          )}
          <button onClick={() => window.print()}
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-700">
            导出 PDF
          </button>
        </div>
      </div>
      {error && <p className="no-print rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      <header className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-bold text-slate-900">高一数学班级学情报告</h2>
        <p className="mt-1 text-xs text-slate-500">
          报告期间：{report.periodLabel} · 生成时间：{new Date(report.createdAt).toLocaleString('zh-CN')} · 生成人：{report.createdBy}
        </p>
      </header>

      <section>
        <h3 className="mb-2 font-semibold text-slate-800">一、班级概况</h3>
        <div className="grid gap-2 sm:grid-cols-4">
          <Card label="注册学生" value={o.students} />
          <Card label="近7日活跃" value={o.active7d} hint={`活跃率 ${o.activeRate}%`} />
          <Card label="练习提交率" value={`${o.submitRate}%`} hint={`${o.submitted} / ${o.sessions} 次`} />
          <Card label="预测卷参与率" value={`${o.examRate}%`} hint={`${o.examTakers} 人提交`} />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          学习闭环：录入错题 {s.funnel.mistakes} → 生成诊断 {s.funnel.diagnosed} → 生成练习 {s.funnel.withPractice} → 完成提交 {s.funnel.submitted}
        </p>
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-slate-800">二、高频薄弱知识点 Top 5</h3>
        {s.weakPoints.length ? (
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">课标编码</th><th className="py-2">知识点</th><th className="py-2">章节</th><th className="py-2">薄弱人数</th><th className="py-2">平均掌握度</th>
            </tr></thead>
            <tbody>
              {s.weakPoints.map((p) => (
                <tr key={p.curriculum_code} className="border-b border-slate-100">
                  <td className="py-2 font-mono text-xs text-slate-500">{p.curriculum_code}</td>
                  <td className="py-2">{p.point_title}</td>
                  <td className="py-2 text-xs text-slate-500">{p.chapter_title} · {p.section_title}</td>
                  <td className="py-2 font-medium text-red-600">{p.weak_students}</td>
                  <td className="py-2">{p.avg_mastery}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="text-sm text-slate-400">暂无薄弱点数据（需学生完成针对性练习）。</p>}
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-slate-800">三、错误类型分布</h3>
        {s.errorDistribution.length ? (
          <div className="space-y-2">
            {s.errorDistribution.map((d) => (
              <div key={d.type}>
                <div className="flex justify-between text-xs text-slate-600"><span>{d.type}</span><span>{d.count} 次</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded bg-slate-100">
                  <div className="h-full rounded" style={{ width: `${(d.count / maxErr) * 100}%`, background: TYPE_COLORS[d.type] ?? '#64748b' }} />
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-slate-400">暂无诊断记录。</p>}
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-slate-800">四、预测卷成绩分布</h3>
        {s.examPapers.length ? (
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">试卷</th><th className="py-2">提交</th><th className="py-2">平均分</th>
              <th className="py-2">&lt;90</th><th className="py-2">90–109</th><th className="py-2">110–129</th><th className="py-2">≥130</th>
            </tr></thead>
            <tbody>
              {s.examPapers.map((p) => (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="py-2">{p.title} <span className="text-xs text-slate-400">（满分 {p.total_score}）</span></td>
                  <td className="py-2">{p.submitted}</td>
                  <td className="py-2 font-semibold text-blue-700">{p.avg_score ?? '—'}</td>
                  <td className="py-2">{p.below90}</td>
                  <td className="py-2">{p.score90to109}</td>
                  <td className="py-2">{p.score110to129}</td>
                  <td className="py-2">{p.score130plus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="text-sm text-slate-400">暂无预测卷提交数据。</p>}
      </section>

      <section>
        <h3 className="mb-2 font-semibold text-slate-800">五、教学建议（AI 生成）</h3>
        {report.aiSummary ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-slate-700">{report.aiSummary}</pre>
            <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-400">
              以上建议基于本报告统计数据自动生成，供教师参考；所有统计数字由系统计算，未经 AI 修改。
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-700">
            AI 建议生成失败，统计部分不受影响。可点击上方"重新生成 AI 建议"重试（使用本次快照数字）。
          </div>
        )}
      </section>
    </div>
  );
}

// ---------- 阶段 6A：题库质量巡检 ----------

function QaPanel() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<QaReport | null>(null);
  const [history, setHistory] = useState<{ id: string; runAt: string; issueCount: number }[] | null>(null);
  const [error, setError] = useState('');

  const loadHistory = () => getQaReports().then((r) => setHistory(r.items)).catch((e) => setError(e.message));
  useEffect(() => { loadHistory(); }, []);

  async function handleRun() {
    setRunning(true);
    setError('');
    try {
      const r = await runQaInspection();
      setReport(r.report);
      loadHistory();
    } catch (e) {
      setError(e instanceof Error ? e.message : '巡检失败');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">8 条规则自动巡检题库（选项/答案/重复/分值/绑定/解析/AI 复核/草稿积压）。</p>
          <p className="mt-0.5 text-xs text-slate-400">巡检只报告问题、不自动修改；修复请在题库管理与审核流程中完成。</p>
        </div>
        <button onClick={handleRun} disabled={running}
          className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
          {running ? '巡检中…' : '立即巡检'}
        </button>
      </div>
      {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      {report && <QaResult report={report} />}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <p className="border-b border-slate-100 px-4 py-2 text-xs font-medium text-slate-500">最近巡检记录</p>
        {history === null ? (
          <p className="px-4 py-6 text-center text-sm text-slate-400">加载中…</p>
        ) : history.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-400">还没有巡检记录。点击"立即巡检"开始第一次检查。</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-slate-50/60">
                <span className="text-slate-600">{new Date(h.runAt).toLocaleString('zh-CN')}</span>
                <span className="flex items-center gap-3">
                  <span className={h.issueCount > 0 ? 'font-medium text-amber-600' : 'font-medium text-emerald-600'}>
                    {h.issueCount > 0 ? `${h.issueCount} 个问题` : '无问题'}
                  </span>
                  <button onClick={() => getQaReport(h.id).then((x) => setReport(x.report)).catch((e) => setError(e.message))}
                    className="text-blue-600 hover:underline">查看</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function QaResult({ report }: { report: QaReport }) {
  const problemRules = report.rules.filter((r) => r.count > 0);
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">巡检结果 · {new Date(report.runAt).toLocaleString('zh-CN')}</h3>
        <span className={`rounded px-2 py-1 text-xs font-medium ${report.issueCount > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
          {report.issueCount > 0 ? `共 ${report.issueCount} 个问题` : '8 项规则全部通过'}
        </span>
      </div>
      {problemRules.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">本次巡检未发现问题。</p>
      ) : (
        <div className="mt-4 space-y-4">
          {problemRules.map((r) => (
            <div key={r.rule}>
              <p className="text-sm font-medium text-slate-700">
                {r.label} <span className="ml-1 rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-600">{r.count}</span>
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {r.issues.slice(0, 10).map((it, i) => (
                  <li key={i} className="rounded border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs">
                    {it.stem && <span className="mr-2 text-slate-700">{it.stem}…</span>}
                    <span className="text-slate-500">{it.detail}</span>
                  </li>
                ))}
                {r.issues.length > 10 && <li className="text-xs text-slate-400">…还有 {r.issues.length - 10} 条</li>}
              </ul>
            </div>
          ))}
          <p className="text-xs text-slate-400">含题 ID 的问题可在「题库管理」中检索处理；重复题干组请人工比对后删除冗余。</p>
        </div>
      )}
    </div>
  );
}
