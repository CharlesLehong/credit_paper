import { Router } from 'express';
import { prompt_service } from '../services/promptService';

const router = Router();

/**
 * @swagger
 * /prompt-sets:
 *   get:
 *     tags: [Prompt Sets]
 *     summary: List all prompt sets
 *     responses:
 *       200:
 *         description: Array of prompt sets
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/PromptSet'
 */
router.get('/', async (_req, res, next) => {
  try {
    const sets = await prompt_service.list_prompt_sets();
    res.json(sets);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets/default:
 *   get:
 *     tags: [Prompt Sets]
 *     summary: Get the default prompt set
 *     responses:
 *       200:
 *         description: The default prompt set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PromptSet'
 *       404:
 *         description: No default prompt set configured
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/default', async (_req, res, next) => {
  try {
    const set = await prompt_service.get_default_prompt_set();
    if (!set) return res.status(404).json({ error: 'No default prompt set configured' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets/{id}:
 *   get:
 *     tags: [Prompt Sets]
 *     summary: Get a prompt set by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: The prompt set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PromptSet'
 *       404:
 *         description: Prompt set not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', async (req, res, next) => {
  try {
    const set = await prompt_service.get_prompt_set(req.params.id);
    if (!set) return res.status(404).json({ error: 'Prompt set not found' });
    res.json(set);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets:
 *   post:
 *     tags: [Prompt Sets]
 *     summary: Create a new prompt set
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Created prompt set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PromptSet'
 *       400:
 *         description: Name is required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', async (req, res, next) => {
  try {
    const name = req.body.name || req.body.displayName || req.body.display_name;
    const description = req.body.description;
    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }
    const set = await prompt_service.create_prompt_set({ name, description });
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets/{id}:
 *   put:
 *     tags: [Prompt Sets]
 *     summary: Update a prompt set
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Updated prompt set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PromptSet'
 */
router.put('/:id', async (req, res, next) => {
  try {
    const set = await prompt_service.update_prompt_set(req.params.id, req.body);
    res.json(set);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets/{id}/clone:
 *   post:
 *     tags: [Prompt Sets]
 *     summary: Clone an existing prompt set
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
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *     responses:
 *       201:
 *         description: Cloned prompt set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PromptSet'
 *       400:
 *         description: Name is required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/:id/clone', async (req, res, next) => {
  try {
    const name = req.body.name || req.body.displayName || req.body.display_name;
    if (!name) {
      return res.status(400).json({ error: 'name is required' });
    }
    const set = await prompt_service.clone_prompt_set(req.params.id, name);
    res.status(201).json(set);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets/{id}/default:
 *   put:
 *     tags: [Prompt Sets]
 *     summary: Set a prompt set as the default
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Default updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatusResponse'
 */
router.put('/:id/default', async (req, res, next) => {
  try {
    await prompt_service.set_default_prompt_set(req.params.id);
    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /prompt-sets/{id}:
 *   delete:
 *     tags: [Prompt Sets]
 *     summary: Delete a prompt set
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
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatusResponse'
 */
router.delete('/:id', async (req, res, next) => {
  try {
    await prompt_service.delete_prompt_set(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
