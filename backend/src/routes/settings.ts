import { Router } from 'express';
import { settings } from '../config/settings';

const router = Router();

/**
 * @swagger
 * /settings/keys:
 *   get:
 *     tags: [Settings]
 *     summary: Get API key configuration status
 *     description: Returns boolean flags indicating which API keys are configured.
 *     responses:
 *       200:
 *         description: Key configuration status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/KeysConfig'
 */
router.get('/keys', (_req, res) => {
  res.json({
    google_api_key: !!settings.google_api_key,
    llamaparse_api_key: !!settings.llama_parse_api_key,
    firecrawl_api_key: !!settings.firecrawl_api_key,
    azure_storage: !!settings.azure_storage_connection_string,
  });
});

/**
 * @swagger
 * /settings/keys:
 *   put:
 *     tags: [Settings]
 *     summary: Update API keys at runtime
 *     description: Updates API keys in memory only — not persisted to .env file.
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               google_api_key:
 *                 type: string
 *               llamaparse_api_key:
 *                 type: string
 *               firecrawl_api_key:
 *                 type: string
 *     responses:
 *       200:
 *         description: Keys updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatusResponse'
 */
router.put('/keys', (req, res) => {
  const { google_api_key, llamaparse_api_key, firecrawl_api_key } = req.body;

  if (google_api_key !== undefined) {
    (settings as any).google_api_key = google_api_key;
    process.env.GOOGLE_API_KEY = google_api_key;
  }
  if (llamaparse_api_key !== undefined) {
    (settings as any).llama_parse_api_key = llamaparse_api_key;
    process.env.LLAMAPARSE_API_KEY = llamaparse_api_key;
  }
  if (firecrawl_api_key !== undefined) {
    (settings as any).firecrawl_api_key = firecrawl_api_key;
    process.env.FIRECRAWL_API_KEY = firecrawl_api_key;
  }

  res.json({ status: 'updated' });
});

/**
 * @swagger
 * /settings/models:
 *   get:
 *     tags: [Settings]
 *     summary: Get available LLM models
 *     responses:
 *       200:
 *         description: Model configuration
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ModelsConfig'
 */
router.get('/models', (_req, res) => {
  res.json({
    default_model: settings.default_model,
    thinking_model: settings.thinking_model,
    available: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
    ],
  });
});

/**
 * @swagger
 * /settings/directories:
 *   get:
 *     tags: [Settings]
 *     summary: Get Azure Storage container configuration
 *     responses:
 *       200:
 *         description: Storage directory info
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 containers:
 *                   type: object
 *                 storage_configured:
 *                   type: boolean
 */
router.get('/directories', (_req, res) => {
  res.json({
    containers: settings.containers,
    storage_configured: !!settings.azure_storage_connection_string,
  });
});

export default router;
