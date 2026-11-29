import { config } from '../config';

const DEMO_REPLY = '[演示模式] 未配置 DEEPSEEK_API_KEY。配置后将返回：错误类型、薄弱知识点与针对性学习建议。';

export async function askDeepSeek(prompt: string): Promise<string> {
  if (!config.deepseekApiKey) return DEMO_REPLY;

  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.deepseekApiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      stream: false,
    }),
  });

  if (!response.ok) throw new Error(`DeepSeek API 错误: ${response.status}`);

  const data = (await response.json()) as { choices: { message: { content: string } }[] };
  return data.choices?.[0]?.message?.content ?? '未获得有效回复';
}
