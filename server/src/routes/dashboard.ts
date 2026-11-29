import { Router } from 'express';
import { pool } from '../db/pool';
import { authRequired } from '../services/auth';

const router = Router();
router.use(authRequired);

router.get('/', async (req, res) => {
  if (!pool) return res.json({ demo: true, overview: {}, weakPoints: [], errorDistribution: [], recentSessions: [] });
  const isStudent = req.user?.role === 'student';
  const studentId = isStudent ? req.user?.id : (req.query.studentId as string | undefined);
  if (!studentId) return res.status(400).json({ error: '请指定学生' });

  try {
    const overview = await pool.query(
      `SELECT
         (SELECT count(*)::int FROM mistakes WHERE student_id=$1) AS mistakes,
         (SELECT count(*)::int FROM diagnoses d JOIN mistakes m ON m.id=d.mistake_id WHERE m.student_id=$1) AS diagnoses,
         (SELECT count(*)::int FROM practice_sessions WHERE student_id=$1) AS sessions,
         (SELECT count(*)::int FROM practice_sessions WHERE student_id=$1 AND submitted_at IS NOT NULL) AS submitted,
         (SELECT ROUND(AVG(score))::int FROM practice_sessions WHERE student_id=$1 AND submitted_at IS NOT NULL) AS avg_score`,
      [studentId],
    );

    const weakPoints = await pool.query(
      `SELECT kp.chapter_title, kp.section_title, kp.point_title, kp.curriculum_code,
              m.mastery_level, m.attempt_count, m.correct_count
       FROM student_mastery m JOIN knowledge_points kp ON kp.id=m.knowledge_point_id
       WHERE m.student_id=$1 ORDER BY m.mastery_level ASC LIMIT 8`,
      [studentId],
    );

    const distribution = await pool.query(
      `SELECT d.error_type AS type, count(*)::int AS count
       FROM diagnoses d JOIN mistakes m ON m.id=d.mistake_id
       WHERE m.student_id=$1 GROUP BY d.error_type ORDER BY count DESC`,
      [studentId],
    );

    const recent = await pool.query(
      `SELECT ps.id, ps.level, ps.score, ps.submitted_at, ps.created_at,
              (SELECT count(*)::int FROM exercises ex WHERE ex.session_id=ps.id) AS question_count
       FROM practice_sessions ps WHERE ps.student_id=$1
       ORDER BY ps.created_at DESC LIMIT 10`,
      [studentId],
    );

    res.json({
      demo: false,
      overview: overview.rows[0],
      weakPoints: weakPoints.rows,
      errorDistribution: distribution.rows,
      recentSessions: recent.rows,
    });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : '学情查询失败' });
  }
});

export default router;
