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

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/mistakes', mistakesRouter);
app.use('/api/diagnose', diagnoseRouter);
app.use('/api/knowledge-points', knowledgeRouter);
app.use('/api/practice', practiceRouter);
app.use('/api/dashboard', dashboardRouter);

app.listen(config.port, () => {
  console.log(`API 已启动: http://localhost:${config.port}`);
  if (config.isDemo) console.log('演示模式：未配置数据库或 AI Key，部分接口返回示例数据');
});
