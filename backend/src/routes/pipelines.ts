import { Router } from 'express';
import { get_connection } from '../config/database';
import { Pipeline } from '../entities/pipeline';

const router = Router();

/**
 * @swagger
 * /pipelines:
 *   get:
 *     tags: [Pipelines]
 *     summary: List all saved pipeline configurations
 *     responses:
 *       200:
 *         description: Array of pipeline configs
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Pipeline'
 */
router.get('/', async (_req, res, next) => {
  try {
    const repo = get_connection().getRepository(Pipeline);
    const pipelines = await repo.find({ relations: ['prompt_set'], order: { created_at: 'DESC' } });
    res.json(pipelines);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /pipelines/{id}:
 *   get:
 *     tags: [Pipelines]
 *     summary: Get a pipeline configuration by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Pipeline config
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Pipeline'
 *       404:
 *         description: Not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const repo = get_connection().getRepository(Pipeline);
    const pipeline = await repo.findOne({ where: { id: req.params.id }, relations: ['prompt_set'] });
    if (!pipeline) return res.status(404).json({ error: 'Pipeline not found' });
    res.json(pipeline);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /pipelines:
 *   post:
 *     tags: [Pipelines]
 *     summary: Create a new pipeline configuration
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, model]
 *             properties:
 *               name:
 *                 type: string
 *               audit:
 *                 type: boolean
 *               compare:
 *                 type: boolean
 *               model:
 *                 type: string
 *               promptSetId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Created pipeline config
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Pipeline'
 *       400:
 *         description: Missing required fields
 */
router.post('/', async (req, res, next) => {
  try {
    const { name, audit, compare, model, promptSetId, isDefault } = req.body;
    if (!name || !model) {
      return res.status(400).json({ error: 'name and model are required' });
    }

    const repo = get_connection().getRepository(Pipeline);

    // Clear existing default if setting this one as default
    if (isDefault) {
      await repo.update({}, { is_default: false });
    }

    const pipeline = repo.create({
      name,
      audit: audit ?? false,
      compare: compare ?? false,
      model,
      prompt_set_id: promptSetId || null,
      is_default: isDefault ?? false,
    });
    await repo.save(pipeline);

    const saved = await repo.findOne({ where: { id: pipeline.id }, relations: ['prompt_set'] });
    res.status(201).json(saved);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /pipelines/{id}:
 *   put:
 *     tags: [Pipelines]
 *     summary: Update a pipeline configuration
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
 *             properties:
 *               name:
 *                 type: string
 *               audit:
 *                 type: boolean
 *               compare:
 *                 type: boolean
 *               model:
 *                 type: string
 *               promptSetId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Updated pipeline config
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Pipeline'
 *       404:
 *         description: Not found
 */
router.put('/:id', async (req, res, next) => {
  try {
    const repo = get_connection().getRepository(Pipeline);
    const pipeline = await repo.findOne({ where: { id: req.params.id } });
    if (!pipeline) return res.status(404).json({ error: 'Pipeline not found' });

    const { name, audit, compare, model, promptSetId, isDefault } = req.body;
    if (name !== undefined) pipeline.name = name;
    if (audit !== undefined) pipeline.audit = audit;
    if (compare !== undefined) pipeline.compare = compare;
    if (model !== undefined) pipeline.model = model;
    if (promptSetId !== undefined) pipeline.prompt_set_id = promptSetId || null;
    if (isDefault !== undefined) {
      if (isDefault) await repo.update({}, { is_default: false });
      pipeline.is_default = isDefault;
    }

    await repo.save(pipeline);

    const saved = await repo.findOne({ where: { id: pipeline.id }, relations: ['prompt_set'] });
    res.json(saved);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /pipelines/{id}/default:
 *   put:
 *     tags: [Pipelines]
 *     summary: Set a pipeline as the default
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Default set
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatusResponse'
 *       404:
 *         description: Not found
 */
router.put('/:id/default', async (req, res, next) => {
  try {
    const repo = get_connection().getRepository(Pipeline);
    const pipeline = await repo.findOne({ where: { id: req.params.id } });
    if (!pipeline) return res.status(404).json({ error: 'Pipeline not found' });

    await repo.update({}, { is_default: false });
    pipeline.is_default = true;
    await repo.save(pipeline);

    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /pipelines/{id}:
 *   delete:
 *     tags: [Pipelines]
 *     summary: Delete a pipeline configuration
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
    const repo = get_connection().getRepository(Pipeline);
    await repo.delete(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
