import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { config } from '../config';
import { authRequired } from '../services/auth';
import { askDeepSeek, askDeepSeekJSON } from '../services/ai';

const router = Router();
router.use(authRequired);

const ERROR_TYPES = [
  '概念性错误', '思路性错误', '运算性错误', '逻辑性错误',
  '审题性错误', '方法性错误', '表达性错误',
] as const;

const diagnosisSchema = z.object({
  errorType: z.enum(ERROR_TYPES),
  errorSubtype: z.string().trim().min(1, '缺少错误子类').max(60),
  analysis: z.string().trim().min(1, '缺少诊断分析').max(2000),
  weakPointCodes: z.array(z.string().trim().min(1)).max(8),
  suggestions: z.array(z.string().trim().min(1)).min(1, '缺少学习建议').max(8),
  suggestedLevel: z.enum(['巩固', '提高']),
});

type DiagnosisOutput = z.infer<typeof diagnosisSchema>;

interface CandidatePoint {
  curriculum_code: string;
  point_title: string;
  curriculum_requirement: string;
  id: string;
}

const requestSchema = z.object({
  mistakeId: z.string().uuid().optional(),
  content: z.string().trim().min(1).max(5000).optional(),
}).refine((v) => v.mistakeId || v.content, { message: '请提供错题内容或错题 ID' });

const SYSTEM_PROMPT = [
  '你是高一数学（人教 A 版）错题诊断助手，依据《普通高中数学课程标准（2017年版2025年修订）》。',
  '错误类型只能取以下七类之一：概念性错误（概念理解不到位）、思路性错误（找不到解题入口、不会拆解问题、想不到分类讨论）、运算性错误（计算或公式失误）、逻辑性错误（推理不严密）、审题性错误（漏看或误解条件）、方法性错误（选错具体方法或工具）、表达性错误（书写不规范）。',
  '注意区分「思路性」与「方法性」：前者是不知道如何入手或拆解，后者是知道方向但选错工具/方法。',
  'weakPointCodes 只能从用户消息给出的候选编码中选择，严禁编造编码。',
  '请只输出一个 JSON 对象，字段：errorType, errorSubtype, analysis, weakPointCodes（字符串数组）, suggestions（字符串数组）, suggestedLevel（"巩固"或"提高"）。',
  '不要编造题目没有的信息；信息不足时在 analysis 中说明。',
].join('\n');

router.post('/', async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? '参数不正确' });
  }

  let content = parsed.data.content ?? '';
  if (parsed.data.mistakeId) {
    if (!pool) return res.status(503).json({ error: '演示模式暂不支持按错题诊断' });
    try {
      const owner = await pool.query('SELECT student_id, content FROM mistakes WHERE id=$1', [parsed.data.mistakeId]);
      if (!owner.rows[0]) return res.status(404).json({ error: '错题不存在' });
      if (req.user?.role === 'student' && req.user.id !== owner.rows[0].student_id) {
        return res.status(403).json({ error: '无权诊断此错题' });
      }
      content = owner.rows[0].content;
    } catch {
      return res.status(500).json({ error: '错题读取失败' });
    }
  }

  // 演示模式：无 Key 时沿用原有纯文本返回，保证骨架可用
  if (!pool || !config.deepseekApiKey) {
    try {
      const prompt = `请诊断以下高一数学错题，输出错误类型、薄弱知识点与学习建议：\n${content}`;
      const result = await askDeepSeek(prompt);
      return res.json({ result, demo: true });
    } catch (e) {
      return res.status(500).json({ error: e instanceof Error ? e.message : '诊断失败' });
    }
  }

  // 此处 pool 必非空（上面分支已拦截）
  const db = pool;
  try {
    const candidatesResult = await db.query<CandidatePoint>(
      `SELECT id, curriculum_code, point_title, curriculum_requirement
       FROM knowledge_points WHERE stage='高中' AND textbook='人教A版' AND volume LIKE '%必修第一册%'
       ORDER BY chapter_no, section_no, point_title`,
    );
    const candidates = candidatesResult.rows;
    const allowedCodes = new Set(candidates.map((c) => c.curriculum_code));
    if (!candidates.length) return res.status(500).json({ error: '知识点树为空，请先执行内容种子脚本' });

    const rules = await db.query(
      'SELECT error_type, error_subtype, detect_keywords, diagnostic_prompt FROM diagnosis_rules ORDER BY priority DESC, rule_id',
    );

    const userMessage = [
      '【错题】', content, '',
      '【候选课标编码清单（weakPointCodes 只能从中选择）】',
      ...candidates.map((c) => `- ${c.curriculum_code}：${c.point_title}（${c.curriculum_requirement.slice(0, 90)}）`),
      '',
      '【诊断规则参考】',
      ...rules.rows.map((r) => `- ${r.error_type} / ${r.error_subtype}：线索[${(r.detect_keywords as string[]).join('、')}]；${r.diagnostic_prompt}`),
    ].join('\n');

    const raw = await askDeepSeekJSON<unknown>(SYSTEM_PROMPT, userMessage);
    const aiResult = diagnosisSchema.parse(raw);

    // 关键防线：AI 编造或不在候选清单的编码一律丢弃
    const safeCodes = [...new Set(aiResult.weakPointCodes)].filter((code) => allowedCodes.has(code));
    const matched = candidates.filter((c) => safeCodes.includes(c.curriculum_code));
    const weakPointIds = matched.map((c) => c.id);

    const rule = rules.rows.find((r) => r.error_type === aiResult.errorType);
    const insert = await db.query(
      `INSERT INTO diagnoses
         (mistake_id, error_type, error_subtype, weak_points, weak_point_codes, analysis, suggestion, suggested_level, rule_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, created_at`,
      [
        parsed.data.mistakeId ?? null,
        aiResult.errorType,
        aiResult.errorSubtype,
        weakPointIds,
        safeCodes,
        aiResult.analysis,
        aiResult.suggestions.join('\n'),
        aiResult.suggestedLevel,
        rule?.rule_id ?? null,
      ],
    );

    res.json({
      diagnosis: {
        id: insert.rows[0].id,
        errorType: aiResult.errorType,
        errorSubtype: aiResult.errorSubtype,
        analysis: aiResult.analysis,
        suggestions: aiResult.suggestions,
        suggestedLevel: aiResult.suggestedLevel,
        weakPoints: matched.map((c) => ({
          id: c.id,
          code: c.curriculum_code,
          title: c.point_title,
          requirement: c.curriculum_requirement,
        })),
      },
      demo: false,
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(502).json({ error: 'AI 诊断结果格式不符合要求，请重试' });
    }
    res.status(500).json({ error: e instanceof Error ? e.message : '诊断失败' });
  }
});

export default router;
