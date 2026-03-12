import { Router } from 'express';
import { prompt_service } from '../services/promptService';
import { assemble_prompt } from '../core/promptBuilder';

const router = Router();

/**
 * @swagger
 * /prompts:
 *   get:
 *     tags: [Prompts]
 *     summary: List prompts in a prompt set
 *     parameters:
 *       - in: query
 *         name: set
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Prompt set ID
 *     responses:
 *       200:
 *         description: Array of prompts
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Prompt'
 *       400:
 *         description: Missing set parameter
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', async (req, res, next) => {
  try {
    const prompt_set_id = req.query.set as string;
    if (!prompt_set_id) return res.status(400).json({ error: 'set query parameter is required' });
    const prompts = await prompt_service.list_prompts(prompt_set_id);
    res.json(prompts);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{setId}/{name}:
 *   get:
 *     tags: [Prompts]
 *     summary: Get a specific prompt
 *     parameters:
 *       - in: path
 *         name: setId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The prompt with sections
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Prompt'
 *       404:
 *         description: Prompt not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:setId/:name', async (req, res, next) => {
  try {
    const prompt = await prompt_service.get_prompt(req.params.setId, req.params.name);
    if (!prompt) return res.status(404).json({ error: 'Prompt not found' });
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{setId}/{name}:
 *   put:
 *     tags: [Prompts]
 *     summary: Save or update a prompt with sections
 *     parameters:
 *       - in: path
 *         name: setId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sections]
 *             properties:
 *               sections:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     title:
 *                       type: string
 *                     description:
 *                       type: string
 *                       nullable: true
 *                     content:
 *                       type: string
 *                     sortOrder:
 *                       type: integer
 *     responses:
 *       200:
 *         description: Updated prompt
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Prompt'
 *       400:
 *         description: Invalid sections
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:setId/:name', async (req, res, next) => {
  try {
    const { sections } = req.body;
    if (!sections || !Array.isArray(sections)) return res.status(400).json({ error: 'sections array is required' });
    const prompt = await prompt_service.save_prompt(
      req.params.setId,
      req.params.name,
      sections
    );
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{setId}/{name}:
 *   delete:
 *     tags: [Prompts]
 *     summary: Delete a prompt
 *     parameters:
 *       - in: path
 *         name: setId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Deleted
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatusResponse'
 */
router.delete('/:setId/:name', async (req, res, next) => {
  try {
    await prompt_service.delete_prompt(req.params.setId, req.params.name);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{setId}/{name}/preview:
 *   get:
 *     tags: [Prompts]
 *     summary: Get assembled prompt text preview
 *     parameters:
 *       - in: path
 *         name: setId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Assembled prompt text
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 text:
 *                   type: string
 *                 characterCount:
 *                   type: integer
 */
router.get('/:setId/:name/preview', async (req, res, next) => {
  try {
    const data = await prompt_service.get_prompt_data(req.params.setId, req.params.name);
    const text = assemble_prompt(data);
    res.json({ text, characterCount: text.length });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{setId}/{name}/versions:
 *   get:
 *     tags: [Prompts]
 *     summary: List version history for a prompt
 *     parameters:
 *       - in: path
 *         name: setId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Array of versions
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/PromptVersion'
 */
router.get('/:setId/:name/versions', async (req, res, next) => {
  try {
    const versions = await prompt_service.list_versions(req.params.setId, req.params.name);
    res.json(versions);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/versions/{id}/revert:
 *   post:
 *     tags: [Prompts]
 *     summary: Revert a prompt to a specific version
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Reverted prompt
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Prompt'
 */
router.post('/versions/:id/revert', async (req, res, next) => {
  try {
    const prompt = await prompt_service.revert_to_version(req.params.id);
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/versions/{id}:
 *   get:
 *     tags: [Prompts]
 *     summary: Get a specific prompt version
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: The prompt version
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PromptVersion'
 *       404:
 *         description: Version not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/versions/:id', async (req, res, next) => {
  try {
    const version = await prompt_service.get_version(req.params.id);
    if (!version) return res.status(404).json({ error: 'Version not found' });
    res.json(version);
  } catch (err) {
    next(err);
  }
});

export default router;
