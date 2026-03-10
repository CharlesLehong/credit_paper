import { Router } from 'express';
import { settings } from '../config/settings';

const router = Router();

// GET /api/settings/keys — API key configuration status
router.get('/keys', (_req, res) => {
  res.json({
    google_api_key: !!settings.googleApiKey,
    llamaparse_api_key: !!settings.llamaParseApiKey,
    firecrawl_api_key: !!settings.firecrawlApiKey,
    azure_storage: !!settings.azureStorageConnectionString,
  });
});

// PUT /api/settings/keys — Update API keys (runtime only, not persisted to .env)
router.put('/keys', (req, res) => {
  const { google_api_key, llamaparse_api_key, firecrawl_api_key } = req.body;

  if (google_api_key !== undefined) {
    (settings as any).googleApiKey = google_api_key;
    process.env.GOOGLE_API_KEY = google_api_key;
  }
  if (llamaparse_api_key !== undefined) {
    (settings as any).llamaParseApiKey = llamaparse_api_key;
    process.env.LLAMAPARSE_API_KEY = llamaparse_api_key;
  }
  if (firecrawl_api_key !== undefined) {
    (settings as any).firecrawlApiKey = firecrawl_api_key;
    process.env.FIRECRAWL_API_KEY = firecrawl_api_key;
  }

  res.json({ status: 'updated' });
});

// GET /api/settings/models — Available models
router.get('/models', (_req, res) => {
  res.json({
    default_model: settings.defaultModel,
    thinking_model: settings.thinkingModel,
    available: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
    ],
  });
});

// GET /api/settings/directories — Storage container info
router.get('/directories', (_req, res) => {
  res.json({
    containers: settings.containers,
    storage_configured: !!settings.azureStorageConnectionString,
  });
});

export default router;
