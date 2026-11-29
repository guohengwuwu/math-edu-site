import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { login, register, setAuth, getStoredUser } from '../api/client';

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [account, setAccount] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [grade, setGrade] = useState('高一');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const stored = getStoredUser();
  if (stored) return <Navigate to={stored.role === 'teacher' ? '/teacher/questions' : '/'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (mode === 'register' && password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setBusy(true);
    try {
      const data = mode === 'login'
        ? await login(account.trim(), password)
        : await register(displayName.trim(), grade, password);
      setAuth(data.token, data.user);
      navigate(data.user.role === 'teacher' ? '/teacher/questions' : '/', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="text-3xl font-bold text-blue-700">数习</div>
          <p className="mt-2 text-sm text-slate-500">免费数学学习平台 · 高一数学试点</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-6 flex rounded-lg bg-slate-100 p-1">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(''); }}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                  mode === m ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m === 'login' ? '登录' : '注册学生账号'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' ? (
              <>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">昵称</span>
                  <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="同学昵称" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">年级</span>
                  <select value={grade} onChange={(e) => setGrade(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500">
                    {['高一', '高二', '高三', '初中', '小学'].map((g) => <option key={g}>{g}</option>)}
                  </select>
                </label>
              </>
            ) : (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">账号（学生昵称 / 教师账号）</span>
                <input value={account} onChange={(e) => setAccount(e.target.value)} required
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="请输入账号" />
              </label>
            )}

            <label className="block">
              <span className="text-sm font-medium text-slate-700">密码</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="至少 6 位" />
            </label>

            {mode === 'register' && (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">确认密码</span>
                <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </label>
            )}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

            <button type="submit" disabled={busy}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50">
              {busy ? '处理中…' : mode === 'login' ? '登录' : '注册并开始学习'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          教师演示账号：teacher / teacher123456（正式上线前请修改）
        </p>
      </div>
    </div>
  );
}
