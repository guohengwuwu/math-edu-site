import express from 'express';
import cors from 'cors';
import { config } from './config';
import healthRouter from './routes/health';
import mistakesRouter from './routes/mistakes';
import diagnoseRouter from './routes/diagnose';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRouter);
app.use('/api/mistakes', mistakesRouter);
app.use('/api/diagnose', diagnoseRouter);

app.listen(config.port, () => {
  console.log(`API 已启动: http://localhost:${config.port}`);
  if (config.isDemo) console.log('演示模式：未配置数据库或 AI Key，部分接口返回示例数据');
});
