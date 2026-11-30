export interface Health {
  status: string;
  db: string;
  ai: string;
  mode: string;
}

export interface User {
  id: string;
  role: 'student' | 'teacher';
  displayName: string;
}

export interface MistakeItem {
  id: string;
  content: string;
  created_at: string;
  diagnosis_id: string | null;
  error_type: string | null;
  error_subtype: string | null;
}

export interface DiagnosisDetail {
  id: string;
  error_type: string;
  error_subtype: string | null;
  analysis: string | null;
  suggestion: string | null;
  suggested_level: string | null;
  weak_point_codes: string[];
  weak_points: { id: string; code: string; title: string; requirement: string }[];
  created_at?: string;
}

export interface MistakeDetail {
  id: string;
  content: string;
  created_at: string;
  knowledge_point_ids: string[];
  diagnoses: DiagnosisDetail[];
}

export interface DiagnosisResult {
  id: string;
  errorType: string;
  errorSubtype: string;
  analysis: string;
  suggestions: string[];
  suggestedLevel: '巩固' | '提高';
  weakPoints: { id: string; code: string; title: string; requirement: string }[];
}

export interface KnowledgePoint {
  id: string;
  chapter_no: string;
  chapter_title: string;
  section_no: string;
  section_title: string;
  point_title: string;
  curriculum_code: string;
}

const TOKEN_KEY = 'math-edu-token';
const USER_KEY = 'math-edu-user';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setAuth(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  // 本地开发走 Vite 代理；生产构建设置 VITE_API_BASE 指向独立后端域名
  const apiBase = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
  const res = await fetch(`${apiBase}/api${path}`, { ...init, headers });
  let data: Record<string, unknown>;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new Error('服务返回异常，请稍后重试');
  }
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      clearAuth();
      window.location.href = '/login';
    }
    throw new Error(String(data.error ?? `请求失败（${res.status}）`));
  }
  return data as T;
}

export function getHealth(): Promise<Health> {
  return request<Health>('/health');
}

export function register(displayName: string, grade: string, password: string) {
  return request<{ token: string; user: User }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ displayName, grade, password }),
  });
}

export function login(account: string, password: string) {
  return request<{ token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ account, password }),
  });
}

export function listMistakes(params?: { errorType?: string; limit?: number }) {
  const query = new URLSearchParams();
  if (params?.errorType) query.set('errorType', params.errorType);
  if (params?.limit) query.set('limit', String(params.limit));
  const suffix = query.toString() ? `?${query}` : '';
  return request<{ items: MistakeItem[]; demo: boolean }>(`/mistakes${suffix}`);
}

export function createMistake(content: string, knowledgePointIds: string[] = []) {
  return request<{ mistake: { id: string; content: string; created_at: string } }>('/mistakes', {
    method: 'POST',
    body: JSON.stringify({ content, knowledgePointIds }),
  });
}

export function getMistake(id: string) {
  return request<{ mistake: MistakeDetail }>(`/mistakes/${id}`);
}

export function diagnose(mistakeId: string) {
  return request<{ diagnosis: DiagnosisResult; demo?: boolean }>('/diagnose', {
    method: 'POST',
    body: JSON.stringify({ mistakeId }),
  });
}

export function listKnowledgePoints() {
  return request<{ items: KnowledgePoint[] }>('/knowledge-points');
}

export interface PracticeQuestion {
  id: string;
  questionType: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: string[] | null;
  difficulty: number;
  difficultyLabel: string;
  generatedByAI: boolean;
  score: number;
}

export function createPractice(diagnosisId: string) {
  return request<{ sessionId: string; level: string; questions: PracticeQuestion[]; errorType: string }>('/practice', {
    method: 'POST',
    body: JSON.stringify({ diagnosisId }),
  });
}

export interface ExerciseRecord {
  id: string;
  level: string;
  content: string;
  is_correct: boolean | null;
  user_answer?: string;
  question_type?: string;
  options?: string[] | null;
  correct_answer?: string | null;
  correct_solution?: string | null;
  difficulty_label?: string;
}

export function getPractice(sessionId: string) {
  return request<{ session: { id: string; score: number | null; submitted_at: string | null }; exercises: ExerciseRecord[] }>(`/practice/${sessionId}`);
}

export function submitPractice(sessionId: string, answers: { questionId: string; answer: string; selfResult?: 'correct' | 'wrong' }[]) {
  return request<{
    score: number;
    correctCount: number;
    totalCount: number;
    results: { questionId: string; correct: boolean | null; auto: boolean; hint?: string }[];
  }>(`/practice/${sessionId}/submit`, { method: 'POST', body: JSON.stringify({ answers }) });
}

export interface DashboardData {
  overview: { mistakes: number; diagnoses: number; sessions: number; submitted: number; avg_score: number | null };
  weakPoints: { chapter_title: string; section_title: string; point_title: string; curriculum_code: string; mastery_level: number; attempt_count: number }[];
  errorDistribution: { type: string; count: number }[];
  recentSessions: { id: string; level: string; score: number | null; submitted_at: string | null; created_at: string; question_count: number }[];
}

export function getDashboard() {
  return request<DashboardData>('/dashboard');
}

// ---------- 教师端 ----------

export interface TeacherQuestion {
  id: string;
  question_type: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: string[] | null;
  answer: string;
  solution: string;
  difficulty: number;
  difficulty_label: string;
  exam_point_tags: string[];
  source: string;
  source_detail: string | null;
  score: number;
  time_estimate: number;
  status: 'draft' | 'reviewed' | 'published';
  generated_by_ai: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_by: string;
  created_at: string;
  points: { id: string; code: string; title: string; chapter: string }[];
}

export interface QuestionInput {
  knowledgePointIds: string[];
  questionType: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: string[] | null;
  answer: string;
  solution: string;
  difficulty: number;
  difficultyLabel: '基础' | '中档' | '提高' | '创新';
  examPointTags: string[];
  source: '教材改编' | '名校试题' | '2025全国二卷' | '2026全国二卷' | '原创';
  sourceDetail: string | null;
  score: number;
  timeEstimate: number;
}

export interface QuestionListResponse {
  items: TeacherQuestion[];
  total: number;
  page: number;
  pageSize: number;
}

export function listTeacherQuestions(params?: {
  status?: string; difficulty?: string; source?: string; chapter?: string; keyword?: string;
  page?: number; pageSize?: number;
}) {
  const query = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) query.set(key, String(value));
  });
  return request<QuestionListResponse>(`/teacher/questions?${query}`);
}

export function listReviewQuestions() {
  return request<QuestionListResponse>('/teacher/review');
}

export function createQuestion(input: QuestionInput) {
  return request<{ question: TeacherQuestion }>('/teacher/questions', {
    method: 'POST', body: JSON.stringify(input),
  });
}

export function updateQuestion(id: string, input: QuestionInput) {
  return request<{ question: TeacherQuestion }>(`/teacher/questions/${id}`, {
    method: 'PUT', body: JSON.stringify(input),
  });
}

export function changeQuestionStatus(id: string, status: 'draft' | 'reviewed' | 'published') {
  return request<{ question: TeacherQuestion }>(`/teacher/questions/${id}/status`, {
    method: 'PATCH', body: JSON.stringify({ status }),
  });
}

export interface StudentInsight {
  id: string;
  display_name: string;
  grade: string | null;
  created_at: string;
  mistakes: number;
  diagnoses: number;
  sessions: number;
  submitted: number;
  avg_score: number | null;
  last_active: string | null;
}

export interface StudentDetail {
  student: { id: string; display_name: string; grade: string | null; created_at: string };
  weakPoints: { chapter_title: string; section_title: string; point_title: string; curriculum_code: string; mastery_level: number; attempt_count: number; correct_count: number }[];
  errorDistribution: { error_type: string; count: number }[];
  recentMistakes: { id: string; content: string; created_at: string; error_type: string | null }[];
  recentSessions: { id: string; level: string; score: number | null; submitted_at: string | null; created_at: string; question_count: number }[];
}

export function listStudentInsights() {
  return request<{ items: StudentInsight[] }>('/teacher/insights');
}

export function getStudentInsight(id: string) {
  return request<StudentDetail>(`/teacher/insights/${id}`);
}

// ---------- 阶段 4A：章节总结与专题练习 ----------

export interface SummaryItem {
  id: string;
  chapter_no: string;
  chapter_title: string;
  section_no: string;
  section_title: string;
  core_knowledge: string;
  common_mistakes: string[];
  curriculum_requirement: string;
  academic_requirement: string;
  core_literacy: string[];
  status: string;
  updated_at: string;
}

export interface SummaryDetail extends SummaryItem {
  typical_examples: { questionId: string; stem: string; target: string; note: string }[];
  points: { id: string; code: string; title: string }[];
  example_questions: {
    id: string; stem: string; options: string[] | null; answer: string;
    solution: string; type: string; score: number;
  }[];
}

export function listSummaries(params?: { chapter?: string; section?: string }) {
  const query = new URLSearchParams();
  if (params?.chapter) query.set('chapter', params.chapter);
  if (params?.section) query.set('section', params.section);
  return request<{ items: SummaryItem[] }>(`/summaries?${query}`);
}

export function getSummary(id: string) {
  return request<{ summary: SummaryDetail }>(`/summaries/${id}`);
}

export interface TopicItem {
  id: string;
  title: string;
  description: string;
  chapter_nos: string[];
  difficulty_range: number[];
  practice_config: Record<string, unknown>;
  question_count: number;
  status: string;
}

export function listTopics() {
  return request<{ items: TopicItem[] }>('/topics');
}

export function getTopic(id: string) {
  return request<{
    topic: TopicItem & { knowledge_point_ids: string[]; question_ids: string[] };
    questions: { id: string; questionType: string; stem: string; options: string[] | null; difficultyLabel: string; score: number; solution: string }[];
  }>(`/topics/${id}`);
}

export function startTopicPractice(id: string) {
  return request<{ sessionId: string; level: string; questions: PracticeQuestion[] }>(`/topics/${id}/practice`, {
    method: 'POST', body: JSON.stringify({}),
  });
}

// ---------- 阶段 4B：预测卷与名校试题 ----------

export interface PaperItem {
  id: string;
  paper_type: string;
  title: string;
  cover_range: string;
  total_score: number;
  duration: number;
  question_count: number;
  status: string;
  created_at: string;
}

export interface PaperQuestion {
  questionNo: number;
  id: string;
  questionType: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: string[] | null;
  difficultyLabel: string;
  score: number;
}

export interface PaperDetail {
  paper: {
    id: string; paperType: string; title: string; coverRange: string;
    structure: Record<string, unknown>; totalScore: number; duration: number; status: string;
  };
  questions: PaperQuestion[];
}

export function listPapers(params?: { type?: string }) {
  const query = new URLSearchParams();
  if (params?.type) query.set('type', params.type);
  return request<{ items: PaperItem[] }>(`/papers?${query}`);
}

export function getPaper(id: string) {
  return request<PaperDetail>(`/papers/${id}`);
}

export interface AttemptQuestion {
  questionNo: number;
  questionId: string;
  questionType: '单选' | '多选' | '填空' | '解答';
  stem: string;
  options: string[] | null;
  score: number;
  userAnswer: string | null;
  answer?: string;
  solution?: string;
  correct?: boolean | null;
}

export function startPaper(id: string) {
  return request<{
    attemptId: string; duration: number; title: string;
    questions: { questionNo: number; questionId: string; questionType: string; stem: string; options: string[] | null; score: number }[];
  }>(`/papers/${id}/start`, { method: 'POST', body: JSON.stringify({}) });
}

export function getAttempt(id: string) {
  return request<{
    attempt: { id: string; submittedAt: string | null; createdAt: string; totalScore: number | null; correctCount: number | null; title: string; duration: number };
    questions: AttemptQuestion[];
  }>(`/papers/attempts/${id}`);
}

export function submitPaper(id: string, answers: { questionId: string; answer: string; selfResult?: 'correct' | 'wrong' }[]) {
  return request<{
    totalScore: number; fullScore: number; correctCount: number; totalCount: number;
    results: { questionNo: number; questionId: string; correct: boolean | null; earned: number; score: number; hint?: string }[];
  }>(`/papers/attempts/${id}/submit`, { method: 'POST', body: JSON.stringify({ answers }) });
}

export interface ExamSource {
  id: string;
  source_name: string;
  year: number;
  exam_name: string;
  source_url: string | null;
  summary: string;
  copyright_note: string;
  status: string;
  question_count: number;
}

export function listSources() {
  return request<{ items: ExamSource[] }>('/sources');
}

export function getSource(id: string) {
  return request<{
    source: ExamSource;
    questions: { id: string; questionType: string; stem: string; options: string[] | null; solution: string; score: number; sourceDetail: string | null }[];
  }>(`/sources/${id}`);
}

// ---------- 阶段 5A：教师数据分析 ----------

export interface BehaviorData {
  overview: {
    students: number; active7d: number; activeRate: number;
    mistakes: number; diagnoses: number; sessions: number; submitted: number;
    submitRate: number; examTakers: number; examRate: number;
  };
  funnel: { mistakes: number; diagnosed: number; withPractice: number; submitted: number };
  trend: { day: string; mistakes: number; sessions: number; exams: number }[];
}

export function getAnalyticsBehavior(days = 30) {
  return request<BehaviorData>(`/analytics/behavior?days=${days}`);
}

export interface WeakPointsData {
  weakPoints: {
    curriculum_code: string; point_title: string; chapter_title: string; section_title: string;
    weak_students: number; avg_mastery: number;
  }[];
  errorDistribution: { type: string; count: number }[];
  chapterHeat: {
    chapter_no: string; chapter_title: string; students: number; avg_mastery: number; weak_records: number;
  }[];
}

export function getAnalyticsWeakPoints() {
  return request<WeakPointsData>('/analytics/weak-points');
}

export interface ExamStatsData {
  papers: {
    id: string; title: string; paper_type: string; total_score: number;
    attempts: number; submitted: number; avg_score: number | null;
    below90: number; score90to109: number; score110to129: number; score130plus: number;
  }[];
  totalAttempts: number;
}

export function getAnalyticsExamStats() {
  return request<ExamStatsData>('/analytics/exam-stats');
}

// ---------- 阶段 5B：个人趋势 + 班级报告 ----------

export interface TrendPoint {
  curriculumCode: string;
  pointTitle: string;
  current: number;
  classAvg: number | null;
  series: { day: string; level: number }[];
}

export function getAnalyticsTrend(studentId: string, days = 30) {
  return request<{ points: TrendPoint[] }>(`/analytics/trend/${studentId}?days=${days}`);
}

export interface ReportSummary {
  id: string;
  periodLabel: string;
  createdBy: string;
  createdAt: string;
  hasAi: boolean;
  aiPreview: string | null;
}

export function getAnalyticsReports() {
  return request<{ items: ReportSummary[] }>('/analytics/reports');
}

export interface ReportDetail {
  id: string;
  periodLabel: string;
  createdBy: string;
  createdAt: string;
  aiSummary: string | null;
  aiFailed: boolean;
  snapshot: {
    generatedAt: string;
    overview: {
      students: number; active7d: number; activeRate: number; mistakes: number; diagnoses: number;
      sessions: number; submitted: number; submitRate: number; examTakers: number; examRate: number;
    };
    funnel: { mistakes: number; diagnosed: number; withPractice: number; submitted: number };
    weakPoints: {
      curriculum_code: string; point_title: string; chapter_title: string; section_title: string;
      weak_students: number; avg_mastery: number;
    }[];
    errorDistribution: { type: string; count: number }[];
    chapterHeat: { chapter_no: string; chapter_title: string; students: number; avg_mastery: number; weak_records: number }[];
    examPapers: {
      id: string; title: string; paper_type: string; total_score: number;
      attempts: number; submitted: number; avg_score: number | null;
      below90: number; score90to109: number; score110to129: number; score130plus: number;
    }[];
    totalExamAttempts: number;
  };
}

export function generateAnalyticsReport() {
  return request<{ report: ReportDetail }>('/analytics/reports', { method: 'POST', body: JSON.stringify({}) });
}

export function getAnalyticsReport(id: string) {
  return request<{ report: ReportDetail }>(`/analytics/reports/${id}`);
}

export function regenerateReportAdvice(id: string) {
  return request<{ aiSummary: string }>(`/analytics/reports/${id}/regenerate`, { method: 'POST', body: JSON.stringify({}) });
}

// ---------- 阶段 6A：题库质量巡检 ----------

export interface QaIssue {
  questionId?: string;
  stem?: string;
  detail: string;
}

export interface QaRuleResult {
  rule: string;
  label: string;
  count: number;
  issues: QaIssue[];
}

export interface QaReport {
  id: string;
  runAt: string;
  rules: QaRuleResult[];
  issueCount: number;
  status: string;
}

export function runQaInspection() {
  return request<{ report: QaReport }>('/qa/run', { method: 'POST', body: JSON.stringify({}) });
}

export function getQaReports() {
  return request<{ items: { id: string; runAt: string; issueCount: number; status: string }[] }>('/qa/reports');
}

export function getQaReport(id: string) {
  return request<{ report: QaReport }>(`/qa/reports/${id}`);
}
