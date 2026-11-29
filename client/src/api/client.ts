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

  const res = await fetch(`/api${path}`, { ...init, headers });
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
