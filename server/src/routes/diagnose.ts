import { Router } from 'express';
import { askDeepSeek } from '../services/ai';

const router = Router();

router.post('/', async (req, res) => {
  const { content } = req.body as { content?: string };

  if (!content || !content.trim()) {
    return res.status(400).json({ error: '请提供错题内容' });
  }

  try {
    const prompt = [
      '你是高一数学（人教 A 版）错题诊断助手。',
      '请分析以下错题，按三部分输出：1. 错误类型；2. 涉及的薄弱知识点（对应课标内容要求）；3. 针对性学习建议。',
      '不要编造题目没有的信息。',
      '',
      content,
    ].join('\n');

    const result = await askDeepSeek(prompt);
    res.json({ result });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '诊断失败' });
  }
});

export default router;
