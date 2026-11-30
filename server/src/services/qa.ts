import { pool } from '../db/pool';

// 阶段 6A：题库质量巡检（8 条纯 SQL 规则，只报告不修改）
// 铁律：巡检不自动修复、不自动下架，一切处理由教师在编辑/审核流程完成。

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

const STEM_PREVIEW = 40;

export async function runInspection(): Promise<{ rules: QaRuleResult[]; issueCount: number }> {
  // 1. 选项完整性：单选/多选 options 为空或少于 4 项
  const r1 = await pool!.query(
    `SELECT id, stem, jsonb_array_length(coalesce(options, '[]'::jsonb)) AS opt_len
     FROM questions
     WHERE question_type IN ('单选','多选') AND (options IS NULL OR jsonb_array_length(options) < 4)
     ORDER BY created_at DESC`,
  );
  const rule1: QaRuleResult = {
    rule: 'optionMissing', label: '选项完整性',
    count: r1.rowCount ?? 0,
    issues: r1.rows.map((x) => ({ questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW), detail: `选项数 ${x.opt_len}` })),
  };

  // 2. 答案合法性：单选应为单个 A–F 字母；多选应为 2–4 个 A–F 字母组合
  const r2 = await pool!.query(
    `SELECT id, stem, question_type, answer
     FROM questions
     WHERE question_type IN ('单选','多选')
       AND ((question_type = '单选' AND answer !~ '^[A-F]$')
         OR (question_type = '多选' AND answer !~ '^[A-F]{2,4}$'))
     ORDER BY created_at DESC`,
  );
  const rule2: QaRuleResult = {
    rule: 'answerIllegal', label: '答案合法性',
    count: r2.rowCount ?? 0,
    issues: r2.rows.map((x) => ({ questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW), detail: `${x.question_type}答案"${x.answer}"格式非法` })),
  };

  // 3. 题干重复：规范化（去空白、小写）后完全重复的题干组
  const r3 = await pool!.query(
    `WITH norm AS (
       SELECT id, stem, lower(regexp_replace(stem, '\\s+', '', 'g')) AS key FROM questions
     )
     SELECT key, array_agg(id::text) AS ids, count(*)::int AS n, min(stem) AS stem
     FROM norm GROUP BY key HAVING count(*) > 1 ORDER BY n DESC, key`,
  );
  const rule3: QaRuleResult = {
    rule: 'duplicateStems', label: '题干重复',
    count: r3.rowCount ?? 0,
    issues: r3.rows.map((x) => ({ stem: String(x.stem).slice(0, STEM_PREVIEW), detail: `${x.n} 道题干完全相同（ID: ${x.ids.join(', ').slice(0, 120)}）` })),
  };

  // 4. 分值异常：score <= 0 或 > 30
  const r4 = await pool!.query(
    `SELECT id, stem, score FROM questions WHERE score <= 0 OR score > 30 ORDER BY score DESC`,
  );
  const rule4: QaRuleResult = {
    rule: 'scoreAbnormal', label: '分值异常',
    count: r4.rowCount ?? 0,
    issues: r4.rows.map((x) => ({ questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW), detail: `分值 ${x.score}` })),
  };

  // 5. 知识点绑定缺失：knowledge_point_ids 为空
  const r5 = await pool!.query(
    `SELECT id, stem FROM questions WHERE cardinality(knowledge_point_ids) = 0 ORDER BY created_at DESC`,
  );
  const rule5: QaRuleResult = {
    rule: 'kpMissing', label: '知识点绑定缺失',
    count: r5.rowCount ?? 0,
    issues: r5.rows.map((x) => ({ questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW), detail: '未绑定任何知识点' })),
  };

  // 6. 解析缺失：solution 为空或少于 10 字
  const r6 = await pool!.query(
    `SELECT id, stem, length(trim(solution)) AS sol_len FROM questions
     WHERE solution IS NULL OR length(trim(solution)) < 10 ORDER BY sol_len NULLS FIRST`,
  );
  const rule6: QaRuleResult = {
    rule: 'solutionMissing', label: '解析缺失',
    count: r6.rowCount ?? 0,
    issues: r6.rows.map((x) => ({ questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW), detail: `解析长度 ${x.sol_len ?? 0}` })),
  };

  // 7. AI 题复核超期：generated_by_ai 且发布超过 30 天未复核
  const r7 = await pool!.query(
    `SELECT id, stem, reviewed_at FROM questions
     WHERE generated_by_ai = true AND status = 'published' AND reviewed_at < now() - interval '30 days'
     ORDER BY reviewed_at NULLS FIRST`,
  );
  const rule7: QaRuleResult = {
    rule: 'aiReviewOverdue', label: 'AI 题复核超期',
    count: r7.rowCount ?? 0,
    issues: r7.rows.map((x) => ({
      questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW),
      detail: x.reviewed_at ? `上次复核 ${new Date(x.reviewed_at).toLocaleDateString('zh-CN')}，已超 30 天` : '从未人工复核',
    })),
  };

  // 8. 草稿积压：draft 超过 14 天未处理
  const r8 = await pool!.query(
    `SELECT id, stem, created_at FROM questions
     WHERE status = 'draft' AND created_at < now() - interval '14 days'
     ORDER BY created_at`,
  );
  const rule8: QaRuleResult = {
    rule: 'draftStale', label: '草稿积压',
    count: r8.rowCount ?? 0,
    issues: r8.rows.map((x) => ({
      questionId: x.id, stem: x.stem.slice(0, STEM_PREVIEW),
      detail: `${new Date(x.created_at).toLocaleDateString('zh-CN')} 创建，积压超 14 天`,
    })),
  };

  const rules = [rule1, rule2, rule3, rule4, rule5, rule6, rule7, rule8];
  return { rules, issueCount: rules.reduce((s, r) => s + r.count, 0) };
}
