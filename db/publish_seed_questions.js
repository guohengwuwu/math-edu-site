// 阶段 3：将阶段 2 已逐题验算的种子题批量发布
// 仅发布非 AI 生成的原创题，不影响后续 AI 生成题的 draft 状态
const { Client } = require('pg');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15000,
  });
  try {
    await client.connect();
    const r = await client.query(
      "UPDATE questions SET status='published', created_by='teacher' WHERE generated_by_ai=false AND status='draft' RETURNING id",
    );
    console.log(`已发布 ${r.rowCount} 道种子题（原创/教材改编）`);
  } catch (e) {
    console.error('发布失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
