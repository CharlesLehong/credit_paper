import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { settings } from './config/settings';
import { init_database } from './config/database';
import { swagger_spec } from './config/swagger';
import { error_handler } from './middleware/errorHandler';
import { spa_fallback } from './middleware/spaFallback';
import logger from './utils/logging';

// Route imports
import health_router from './routes/health';
import settings_router from './routes/settings';
import prompt_sets_router from './routes/promptSets';
import prompts_router from './routes/prompts';
import examples_router from './routes/examples';
import assessment_router from './routes/assessment';
import pipeline_router from './routes/pipeline';
import pipelines_router from './routes/pipelines';

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static frontend files in production
const frontend_dist_path = path.resolve(__dirname, '../..', 'frontend', 'dist', 'frontend', 'browser');
app.use(express.static(frontend_dist_path));

// Swagger docs
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swagger_spec, { customSiteTitle: 'Cyte Credit Paper API' }));
app.get('/api/docs.json', (_req, res) => res.json(swagger_spec));

// API routes
app.use('/api/health', health_router);
app.use('/api/settings', settings_router);
app.use('/api/prompt-sets', prompt_sets_router);
app.use('/api/prompts', prompts_router);
app.use('/api/examples', examples_router);
app.use('/api/assessment', assessment_router);
app.use('/api/pipeline', pipeline_router);
app.use('/api/pipelines', pipelines_router);

// SPA fallback — must be after API routes
app.use(spa_fallback);

// Error handler — must be last
app.use(error_handler);

async function start() {
  try {
    await init_database();
    logger.info('Database connected');
  } catch (err) {
    logger.warn(`Database connection failed: ${(err as Error).message}. Starting without DB.`);
  }

  app.listen(settings.port, () => {
    logger.info(`Server running on http://localhost:${settings.port} [${settings.node_env}]`);
  });
}

start();

export default app;
