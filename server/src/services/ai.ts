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

/** 结构化 JSON 调用：要求模型只输出指定 JSON，服务端再做 schema 校验 */
export async function askDeepSeekJSON<T>(system: string, user: string): Promise<T> {
  if (!config.deepseekApiKey) throw new Error('未配置 DEEPSEEK_API_KEY');

  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.deepseekApiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      stream: false,
    }),
  });

  if (!response.ok) throw new Error(`DeepSeek API 错误: ${response.status}`);

  const data = (await response.json()) as { choices: { message: { content: string } }[] };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('AI 未返回有效内容');

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('AI 返回格式不是合法 JSON');
  }
}
