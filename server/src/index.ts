import express from 'express';
import cors from 'cors';
import { config } from './config';
import healthRouter from './routes/health';
import authRouter from './routes/auth';
import mistakesRouter from './routes/mistakes';
import diagnoseRouter from './routes/diagnose';
import knowledgeRouter from './routes/knowledge';
import practiceRouter from './routes/practice';
import dashboardRouter from './routes/dashboard';
import teacherRouter from './routes/teacher';
import contentRouter from './routes/content';
import papersRouter from './routes/papers';
import sourcesRouter from './routes/sources';
import analyticsRouter from './routes/analytics';
import qaRouter from './routes/qa';

const app = express();

// 生产环境通过 CORS_ORIGIN 限制来源；未配置时保持开放，便于本地开发
app.use(cors(config.corsOrigin ? { origin: config.corsOrigin.split(',').map((s) => s.trim()) } : undefined));
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/mistakes', mistakesRouter);
app.use('/api/diagnose', diagnoseRouter);
app.use('/api/knowledge-points', knowledgeRouter);
app.use('/api/practice', practiceRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/teacher', teacherRouter);
app.use('/api', contentRouter);
app.use('/api/papers', papersRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/qa', qaRouter);

app.listen(config.port, () => {
  console.log(`API 已启动: http://localhost:${config.port}`);
  if (config.isDemo) console.log('演示模式：未配置数据库或 AI Key，部分接口返回示例数据');
});
