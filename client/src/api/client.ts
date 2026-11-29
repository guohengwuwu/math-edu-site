export interface Health {
  status: string;
  db: string;
  ai: string;
  mode: string;
}

export async function getHealth(): Promise<Health> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`API 请求失败: ${res.status}`);
  return res.json() as Promise<Health>;
}
