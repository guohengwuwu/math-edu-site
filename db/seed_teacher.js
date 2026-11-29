// 阶段 3：初始化教师账号（仅开发演示用，上线前务必修改密码）
// 用法：node db/seed_teacher.js
// 可通过环境变量 TEACHER_ACCOUNT / TEACHER_PASSWORD / TEACHER_NAME 覆盖
const { randomBytes, scryptSync, timingSafeEqual } = require('crypto');
const { Client } = require('pg');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

(async () => {
  const account = process.env.TEACHER_ACCOUNT || 'teacher';
  const password = process.env.TEACHER_PASSWORD || 'teacher123456';
  const displayName = process.env.TEACHER_NAME || '数学老师';
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15000,
  });
  try {
    await client.connect();
    const existing = await client.query('SELECT id FROM teachers WHERE account=$1', [account]);
    if (existing.rows.length) {
      console.log(`教师账号 ${account} 已存在，跳过（如需改密码请手动更新）`);
      return;
    }
    await client.query(
      'INSERT INTO teachers (account, display_name, password_hash) VALUES ($1,$2,$3)',
      [account, displayName, hashPassword(password)],
    );
    console.log(`教师账号已创建：${account} / ${password}`);
    console.log('注意：此为开发演示密码，正式上线前请修改。');
  } catch (e) {
    console.error('创建教师账号失败:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();
