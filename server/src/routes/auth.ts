import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { authRequired, signToken } from '../services/auth';
import { hashPassword, verifyPassword } from '../services/password';

const router = Router();

const registerSchema = z.object({
  displayName: z.string().trim().min(1, '请输入昵称').max(30),
  grade: z.string().trim().max(20).optional().default('高一'),
  password: z.string().min(6, '密码至少 6 位').max(100),
});

const loginSchema = z.object({
  account: z.string().trim().min(1, '请输入账号'),
  password: z.string().min(1, '请输入密码'),
});

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? '参数不正确' });
  }
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持注册' });

  const { displayName, grade, password } = parsed.data;
  try {
    const dup = await pool.query('SELECT id FROM students WHERE display_name=$1', [displayName]);
    if (dup.rows.length) return res.status(409).json({ error: '该昵称已被使用' });

    const { rows } = await pool.query(
      'INSERT INTO students (display_name, grade, password_hash) VALUES ($1,$2,$3) RETURNING id, display_name, grade',
      [displayName, grade, hashPassword(password)],
    );
    const user = { id: rows[0].id as string, role: 'student' as const, displayName: rows[0].display_name as string };
    res.status(201).json({ token: signToken(user), user });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '注册失败' });
  }
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? '参数不正确' });
  }
  if (!pool) return res.status(503).json({ error: '演示模式暂不支持登录' });

  const { account, password } = parsed.data;
  try {
    const student = await pool.query(
      'SELECT id, display_name, password_hash FROM students WHERE display_name=$1',
      [account],
    );
    if (student.rows[0]?.password_hash && verifyPassword(password, student.rows[0].password_hash)) {
      const user = {
        id: student.rows[0].id as string,
        role: 'student' as const,
        displayName: student.rows[0].display_name as string,
      };
      return res.json({ token: signToken(user), user });
    }

    const teacher = await pool.query(
      'SELECT id, account, display_name, password_hash FROM teachers WHERE account=$1',
      [account],
    );
    if (teacher.rows[0] && verifyPassword(password, teacher.rows[0].password_hash)) {
      const user = {
        id: teacher.rows[0].id as string,
        role: 'teacher' as const,
        displayName: teacher.rows[0].display_name as string,
      };
      return res.json({ token: signToken(user), user });
    }

    return res.status(401).json({ error: '账号或密码错误' });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '登录失败' });
  }
});

router.get('/me', authRequired, (req, res) => {
  res.json({ user: req.user });
});

export default router;
