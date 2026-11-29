import { useEffect, useState } from 'react';
import { getHealth, type Health } from './api/client';

const features = [
  { title: '错题诊断', desc: '录入错题，定位错误类型与薄弱知识点', badge: '阶段 3', color: 'bg-blue-50 text-blue-700 border-blue-100' },
  { title: '针对性练习', desc: '按诊断结果生成巩固与提高两档练习', badge: '阶段 3', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  { title: '学情看板', desc: '记录掌握度，追踪薄弱点变化', badge: '阶段 5', color: 'bg-amber-50 text-amber-700 border-amber-100' },
];

export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getHealth().then(setHealth).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="text-xl font-bold text-blue-700">
            数习 <span className="ml-2 text-sm font-normal text-slate-500">免费数学学习平台</span>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">阶段 1 · 骨架版</span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-bold">从一道错题开始</h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          首期试点：高一数学（人教 A 版）。学生零付费，通过错题诊断生成针对性练习；教师端负责题库管理与内容审核。
        </p>

        <section className="mt-10 grid gap-4 md:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className={`inline-block rounded-full border px-2 py-0.5 text-xs ${f.color}`}>{f.badge}</div>
              <h2 className="mt-3 text-lg font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-10 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">系统状态</h2>
          {error ? (
            <p className="mt-3 text-sm text-red-600">后端未连接：{error}</p>
          ) : !health ? (
            <p className="mt-3 text-sm text-slate-500">检测中…</p>
          ) : (
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-slate-500">服务</dt><dd className="mt-1 font-medium">{health.status}</dd></div>
              <div><dt className="text-slate-500">数据库</dt><dd className="mt-1 font-medium">{health.db}</dd></div>
              <div><dt className="text-slate-500">AI 服务</dt><dd className="mt-1 font-medium">{health.ai}</dd></div>
            </dl>
          )}
          <p className="mt-4 text-xs text-slate-400">
            当前为基础设施骨架，业务功能将在阶段 3 起逐步上线。{health?.mode === 'demo' ? '演示模式：未配置数据库或 AI Key。' : ''}
          </p>
        </section>
      </main>
    </div>
  );
}
