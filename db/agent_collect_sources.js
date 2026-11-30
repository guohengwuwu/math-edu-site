// 数字员工·试卷搜集员登记脚本（阶段 6B）
// 用法：node db/agent_collect_sources.js [batch.json]  默认读取 db/_collect_batch.json
// 输入 JSON 数组格式：
// [ { "sourceName": "学校/机构/地区名", "year": 2025, "examName": "高一上期中数学试卷",
//     "url": "公开链接（核验过；搜不到可靠链接则省略）", "summary": "一句话考查范围归纳" } ]
// 幂等：UNIQUE(source_name, year, exam_name) 冲突自动跳过；一律登记为 draft，教师审核后发布。
// 合规红线：不虚构来源；不转载原卷内容；题目一律走"本站自建解析题"模式。

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const batchFile = process.argv[2] || path.join(__dirname, '_collect_batch.json');

function fail(msg) {
  console.error('COLLECT_FAIL: ' + msg);
  process.exit(1);
}

let batch;
try {
  batch = JSON.parse(fs.readFileSync(batchFile, 'utf8'));
} catch (e) {
  fail('批次文件读取/解析失败: ' + e.message);
}
if (!Array.isArray(batch) || batch.length === 0) fail('批次为空或不是数组');

const URL_RE = /^https?:\/\/\S+$/i;
(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  let added = 0;
  let skipped = 0;
  const errors = [];
  try {
    for (const [i, s] of batch.entries()) {
      const no = `#${i + 1}`;
      const sourceName = String(s.sourceName ?? '').trim();
      const examName = String(s.examName ?? '').trim();
      const year = Number(s.year);
      const url = s.url ? String(s.url).trim() : null;
      const summary = String(s.summary ?? '').trim();

      if (!sourceName) { errors.push(`${no} 缺少 sourceName`); continue; }
      if (!examName) { errors.push(`${no} 缺少 examName`); continue; }
      if (!Number.isInteger(year) || year < 2020 || year > 2030) { errors.push(`${no} year 非法: ${s.year}`); continue; }
      if (url && !URL_RE.test(url)) { errors.push(`${no} url 格式非法: ${url}`); continue; }

      try {
        const r = await pool.query(
          `INSERT INTO exam_sources (source_name, year, exam_name, source_url, summary, status, created_by)
           VALUES ($1,$2,$3,$4,$5,'draft','agent')
           ON CONFLICT (source_name, year, exam_name) DO NOTHING
           RETURNING id`,
          [sourceName, year, examName, url, summary],
        );
        if (r.rowCount) { added++; console.log(`ADDED  ${no} ${sourceName} ${year} ${examName}${url ? ' (含链接)' : ' (无链接)'}`); }
        else { skipped++; console.log(`SKIP   ${no} ${sourceName} ${year} ${examName} 已存在`); }
      } catch (e) {
        errors.push(`${no} 入库失败: ${e.message}`);
      }
    }
    console.log(`==== 搜集登记汇总：新增 ${added} / 跳过重复 ${skipped} / 错误 ${errors.length} ====`);
    if (errors.length) errors.forEach((e) => console.log('ERR ' + e));
    process.exitCode = errors.length && added === 0 && skipped === 0 ? 1 : 0;
  } finally {
    await pool.end().catch(() => {});
  }
})();
