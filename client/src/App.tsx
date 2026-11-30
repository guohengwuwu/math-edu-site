import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { clearAuth, getStoredUser, type User } from './api/client';
import Login from './pages/Login';
import Home from './pages/Home';
import Mistakes from './pages/Mistakes';
import MistakesNew from './pages/MistakesNew';
import Diagnosis from './pages/Diagnosis';
import Practice from './pages/Practice';
import Dashboard from './pages/Dashboard';
import TeacherQuestions from './pages/TeacherQuestions';
import TeacherReview from './pages/TeacherReview';
import TeacherInsights from './pages/TeacherInsights';
import Summaries from './pages/Summaries';
import Topics from './pages/Topics';
import Papers from './pages/Papers';
import PaperPractice from './pages/PaperPractice';
import PaperResult from './pages/PaperResult';
import TeacherPapers from './pages/TeacherPapers';
import TeacherAnalytics from './pages/TeacherAnalytics';

function Layout({ children }: { children: React.ReactNode }) {
  const user = getStoredUser();
  const navigate = useNavigate();

  function logout() {
    clearAuth();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="text-xl font-bold text-blue-700">数习</Link>
            {user?.role === 'student' && (
              <nav className="flex gap-4 text-sm text-slate-600">
                <Link to="/" className="hover:text-blue-600">首页</Link>
                <Link to="/summaries" className="hover:text-blue-600">知识总结</Link>
                <Link to="/topics" className="hover:text-blue-600">专题练习</Link>
                <Link to="/papers" className="hover:text-blue-600">预测卷</Link>
                <Link to="/mistakes" className="hover:text-blue-600">错题本</Link>
                <Link to="/dashboard" className="hover:text-blue-600">学情看板</Link>
              </nav>
            )}
            {user?.role === 'teacher' && (
              <nav className="flex gap-4 text-sm text-slate-600">
                <Link to="/teacher/questions" className="hover:text-blue-600">题库管理</Link>
                <Link to="/teacher/review" className="hover:text-blue-600">内容审核</Link>
                <Link to="/teacher/insights" className="hover:text-blue-600">学情查看</Link>
                <Link to="/teacher/papers" className="hover:text-blue-600">试卷管理</Link>
                <Link to="/teacher/analytics" className="hover:text-blue-600">数据分析</Link>
              </nav>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">{user?.displayName}{user?.role === 'teacher' ? '（教师）' : ''}</span>
            <button onClick={logout} className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-500 hover:border-slate-300 hover:text-slate-700">
              退出
            </button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mx-auto mt-16 max-w-5xl px-6 pb-8 text-center text-xs text-slate-400">
        数习 · 面向小初高的免费数学学习平台 ｜ 首期试点：高一数学（人教 A 版）
      </footer>
    </div>
  );
}

function defaultPath(role: User['role']) {
  return role === 'teacher' ? '/teacher/questions' : '/';
}

function RequireAuth({ children, role }: { children: React.ReactNode; role?: User['role'] }) {
  const user = getStoredUser();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={defaultPath(user.role)} replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
        <Route path="/mistakes" element={<RequireAuth role="student"><Mistakes /></RequireAuth>} />
        <Route path="/mistakes/new" element={<RequireAuth role="student"><MistakesNew /></RequireAuth>} />
        <Route path="/mistakes/:id" element={<RequireAuth role="student"><Diagnosis /></RequireAuth>} />
        <Route path="/practice/:sessionId" element={<RequireAuth role="student"><Practice /></RequireAuth>} />
        <Route path="/dashboard" element={<RequireAuth role="student"><Dashboard /></RequireAuth>} />
        <Route path="/summaries" element={<RequireAuth role="student"><Summaries /></RequireAuth>} />
        <Route path="/summaries/:id" element={<RequireAuth role="student"><Summaries /></RequireAuth>} />
        <Route path="/topics" element={<RequireAuth role="student"><Topics /></RequireAuth>} />
        <Route path="/topics/:id" element={<RequireAuth role="student"><Topics /></RequireAuth>} />
        <Route path="/papers" element={<RequireAuth role="student"><Papers /></RequireAuth>} />
        <Route path="/papers/:id" element={<RequireAuth role="student"><Papers /></RequireAuth>} />
        <Route path="/sources/:id" element={<RequireAuth role="student"><Papers /></RequireAuth>} />
        <Route path="/paper/:attemptId" element={<RequireAuth role="student"><PaperPractice /></RequireAuth>} />
        <Route path="/paper-result/:attemptId" element={<RequireAuth role="student"><PaperResult /></RequireAuth>} />
        <Route path="/teacher/questions" element={<RequireAuth role="teacher"><TeacherQuestions /></RequireAuth>} />
        <Route path="/teacher/review" element={<RequireAuth role="teacher"><TeacherReview /></RequireAuth>} />
        <Route path="/teacher/insights" element={<RequireAuth role="teacher"><TeacherInsights /></RequireAuth>} />
        <Route path="/teacher/insights/:studentId" element={<RequireAuth role="teacher"><TeacherInsights /></RequireAuth>} />
        <Route path="/teacher/papers" element={<RequireAuth role="teacher"><TeacherPapers /></RequireAuth>} />
        <Route path="/teacher/papers/:id" element={<RequireAuth role="teacher"><TeacherPapers /></RequireAuth>} />
        <Route path="/teacher/analytics" element={<RequireAuth role="teacher"><TeacherAnalytics /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
