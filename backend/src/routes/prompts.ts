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
 * /prompts:
 *   post:
 *     tags: [Prompts]
 *     summary: Create a new prompt
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [promptSetId, promptName]
 *             properties:
 *               promptSetId:
 *                 type: string
 *                 format: uuid
 *               promptName:
 *                 type: string
 *               promptTypeId:
 *                 type: integer
 *                 description: "Prompt type: 1=Assessment, 2=Audit (default: 1)"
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
 *       201:
 *         description: Created prompt
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Prompt'
 *       400:
 *         description: Missing required fields
 */
router.post('/', async (req, res, next) => {
  try {
    const { promptSetId, promptName, sections, promptTypeId } = req.body;
    if (!promptSetId || !promptName) return res.status(400).json({ error: 'promptSetId and promptName are required' });
    const prompt = await prompt_service.create_prompt(
      promptSetId,
      promptName,
      sections || [],
      promptTypeId != null ? Number(promptTypeId) : undefined
    );
    res.status(201).json(prompt);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{id}:
 *   get:
 *     tags: [Prompts]
 *     summary: Get a prompt by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: The prompt with sections
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Prompt'
 *       404:
 *         description: Prompt not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const prompt = await prompt_service.get_prompt_by_id(req.params.id);
    if (!prompt) return res.status(404).json({ error: 'Prompt not found' });
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{id}:
 *   put:
 *     tags: [Prompts]
 *     summary: Update a prompt's sections and type
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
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
 *               promptTypeId:
 *                 type: integer
 *                 description: "Prompt type: 1=Assessment, 2=Audit"
 *     responses:
 *       200:
 *         description: Updated prompt
 *       400:
 *         description: Invalid sections
 */
router.put('/:id', async (req, res, next) => {
  try {
    const { sections, promptTypeId } = req.body;
    if (!sections || !Array.isArray(sections)) return res.status(400).json({ error: 'sections array is required' });
    const prompt = await prompt_service.update_prompt(
      req.params.id,
      sections,
      promptTypeId != null ? Number(promptTypeId) : undefined
    );
    res.json(prompt);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{id}:
 *   delete:
 *     tags: [Prompts]
 *     summary: Delete a prompt by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Deleted
 */
router.delete('/:id', async (req, res, next) => {
  try {
    await prompt_service.delete_prompt_by_id(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{id}/preview:
 *   get:
 *     tags: [Prompts]
 *     summary: Get assembled prompt text preview
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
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
 *       404:
 *         description: Prompt not found
 */
router.get('/:id/preview', async (req, res, next) => {
  try {
    const prompt = await prompt_service.get_prompt_by_id(req.params.id);
    if (!prompt) return res.status(404).json({ error: 'Prompt not found' });

    const sorted_sections = (prompt.sections || []).sort((a, b) => a.sort_order - b.sort_order);
    const sections: Record<string, string> = {};
    for (const s of sorted_sections) {
      sections[s.title] = s.content || '';
    }

    const text = assemble_prompt({ sections });
    res.json({ text, characterCount: text.length });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompts/{id}/versions:
 *   get:
 *     tags: [Prompts]
 *     summary: List version history for a prompt
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Array of versions
 */
router.get('/:id/versions', async (req, res, next) => {
  try {
    const versions = await prompt_service.list_versions_by_id(req.params.id);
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
 *       404:
 *         description: Version not found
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
