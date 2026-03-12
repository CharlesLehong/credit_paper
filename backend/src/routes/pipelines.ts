import { Router } from 'express';
import multer from 'multer';
import { get_connection } from '../config/database';
import { Pipeline, PipelineFile, PipelineFileType } from '../entities/pipeline';
import { storage_service } from '../services/storageService';
import { settings } from '../config/settings';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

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
    const pipelines = await repo.find({ relations: ['prompt_set', 'files', 'files.file_type'], order: { created_at: 'DESC' } });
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
    const pipeline = await repo.findOne({ where: { id: req.params.id }, relations: ['prompt_set', 'files', 'files.file_type'] });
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
    const { name, audit, compare, model } = req.body;
    const prompt_set_id = req.body.prompt_set_id ?? req.body.promptSetId;
    const is_default = req.body.is_default ?? req.body.isDefault;
    if (!name || !model) {
      return res.status(400).json({ error: 'name and model are required' });
    }

    const repo = get_connection().getRepository(Pipeline);

    // Clear existing default if setting this one as default
    if (is_default) {
      await repo.update({}, { is_default: false });
    }

    const pipeline = repo.create({
      name,
      audit: audit ?? false,
      compare: compare ?? false,
      model,
      prompt_set_id: prompt_set_id || null,
      is_default: is_default ?? false,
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

    const { name, audit, compare, model } = req.body;
    const prompt_set_id = req.body.prompt_set_id ?? req.body.promptSetId;
    const is_default = req.body.is_default ?? req.body.isDefault;
    if (name !== undefined) pipeline.name = name;
    if (audit !== undefined) pipeline.audit = audit;
    if (compare !== undefined) pipeline.compare = compare;
    if (model !== undefined) pipeline.model = model;
    if (prompt_set_id !== undefined) pipeline.prompt_set_id = prompt_set_id || null;
    if (is_default !== undefined) {
      if (is_default) await repo.update({}, { is_default: false });
      pipeline.is_default = is_default;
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

// ── Pipeline Files ──

router.post('/:id/files', upload.array('files', 20), async (req, res, next) => {
  try {
    const pipeline_id = req.params.id as string;
    const files = req.files as Express.Multer.File[];
    const file_type_id = parseInt(req.body.fileTypeId || '1', 10);

    if (!files?.length) {
      return res.status(400).json({ error: 'files are required' });
    }

    const conn = get_connection();
    const file_repo = conn.getRepository(PipelineFile);

    for (const file of files) {
      const storage_path = `${pipeline_id}/${file_type_id}/${file.originalname}`;
      await storage_service.upload_file(
        settings.containers.pipeline_files,
        storage_path,
        file.buffer,
        file.mimetype
      );

      await file_repo.save(
        file_repo.create({
          pipeline_id,
          file_type_id,
          filename: file.originalname,
          size_bytes: file.size,
          storage_path,
        })
      );
    }

    // Reload with relations
    const result = await file_repo.find({ where: { pipeline_id }, relations: ['file_type'] });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/files', async (req, res, next) => {
  try {
    const { id } = req.params;
    const type_id = req.query.typeId ? parseInt(req.query.typeId as string, 10) : undefined;

    const repo = get_connection().getRepository(PipelineFile);
    const where: any = { pipeline_id: id };
    if (type_id !== undefined) where.file_type_id = type_id;

    const files = await repo.find({ where, relations: ['file_type'], order: { created_at: 'DESC' } });
    res.json(files);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/files/:fileId/preview', async (req, res, next) => {
  try {
    const repo = get_connection().getRepository(PipelineFile);
    const file = await repo.findOne({ where: { id: req.params.fileId, pipeline_id: req.params.id } });
    if (!file) return res.status(404).json({ error: 'File not found' });

    const content = await storage_service.download_file(settings.containers.pipeline_files, file.storage_path);
    const ext = file.filename.split('.').pop()?.toLowerCase();
    if (ext === 'md' || ext === 'txt') {
      res.type('text/markdown').send(content.toString('utf-8'));
    } else {
      res.type('application/octet-stream').send(content);
    }
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/files/:fileId', async (req, res, next) => {
  try {
    const repo = get_connection().getRepository(PipelineFile);
    const file = await repo.findOne({ where: { id: req.params.fileId, pipeline_id: req.params.id } });
    if (!file) return res.status(404).json({ error: 'File not found' });

    await storage_service.delete_files(settings.containers.pipeline_files, file.storage_path);
    await repo.delete(file.id);
    res.json({ status: 'deleted' });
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
    const { id } = req.params;
    await storage_service.delete_files(settings.containers.pipeline_files, `${id}/`);
    const repo = get_connection().getRepository(Pipeline);
    await repo.delete(id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
