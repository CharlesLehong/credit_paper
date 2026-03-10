import express from 'express';
import cors from 'cors';
import path from 'path';
import { settings } from './config/settings';
import { initDatabase } from './config/database';
import { errorHandler } from './middleware/errorHandler';
import { spaFallback } from './middleware/spaFallback';
import logger from './utils/logging';

// Route imports
import healthRouter from './routes/health';
import settingsRouter from './routes/settings';
import promptSetsRouter from './routes/promptSets';
import promptsRouter from './routes/prompts';
import examplesRouter from './routes/examples';
import reportsRouter from './routes/reports';
import assessmentRouter from './routes/assessment';
import pipelineRouter from './routes/pipeline';

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static frontend files in production
const frontendDistPath = path.resolve(__dirname, '../..', 'frontend', 'dist', 'frontend', 'browser');
app.use(express.static(frontendDistPath));

// API routes
app.use('/api/health', healthRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/prompt-sets', promptSetsRouter);
app.use('/api/prompts', promptsRouter);
app.use('/api/examples', examplesRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/assessment', assessmentRouter);
app.use('/api/pipeline', pipelineRouter);

// SPA fallback — must be after API routes
app.use(spaFallback);

// Error handler — must be last
app.use(errorHandler);

async function start() {
  try {
    await initDatabase();
    logger.info('Database connected');
  } catch (err) {
    logger.warn(`Database connection failed: ${(err as Error).message}. Starting without DB.`);
  }

  app.listen(settings.port, () => {
    logger.info(`Server running on http://localhost:${settings.port} [${settings.nodeEnv}]`);
  });
}

start();

export default app;
