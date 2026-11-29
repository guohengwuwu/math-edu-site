import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 3001),
  databaseUrl: process.env.DATABASE_URL || '',
  deepseekApiKey: process.env.DEEPSEEK_API_KEY || '',
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  corsOrigin: process.env.CORS_ORIGIN || '',
  get isDemo() {
    return !this.databaseUrl || !this.deepseekApiKey;
  },
};
