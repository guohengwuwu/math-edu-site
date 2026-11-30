import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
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

// 生产环境通过 CORS_ORIGIN 限制来源；未配置时保持开放，便于本地开发与同源部署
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

// 单端口部署：Express 托管前端构建产物，API 与页面同源
// client/dist 由 `npm run build -w client` 生成；本地开发时 Vite 独立运行，不影响
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback：非 /api 的 GET 请求返回 index.html，交给前端路由
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.type('html').send(
      '<h1>数学学习网站 API</h1><p>前端构建产物未找到。请在项目根目录执行 <code>npm run build</code> 后重启。</p>',
    );
  });
}

// 绑定 0.0.0.0，监听沙箱注入的 PORT
app.listen(config.port, '0.0.0.0', () => {
  console.log(`服务已启动: http://0.0.0.0:${config.port}`);
  if (fs.existsSync(clientDist)) console.log('已托管前端静态资源: client/dist');
  if (config.isDemo) console.log('演示模式：未配置数据库或 AI Key，部分接口返回示例数据');
});
