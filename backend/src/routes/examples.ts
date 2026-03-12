import { Router } from 'express';
import multer from 'multer';
import { get_connection } from '../config/database';
import { Example, ExampleFile } from '../entities/example';
import { storage_service } from '../services/storageService';
import { settings } from '../config/settings';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

/**
 * @swagger
 * /examples:
 *   get:
 *     tags: [Examples]
 *     summary: List all examples
 *     responses:
 *       200:
 *         description: Array of examples with their files
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Example'
 */
router.get('/', async (_req, res, next) => {
  try {
    const repo = get_connection().getRepository(Example);
    const examples = await repo.find({ relations: ['files'], order: { created_at: 'DESC' } });
    res.json(examples);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /examples/{id}/preview:
 *   get:
 *     tags: [Examples]
 *     summary: Preview markdown content of an example
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Markdown content
 *         content:
 *           text/markdown:
 *             schema:
 *               type: string
 *       404:
 *         description: Markdown file not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id/preview', async (req, res, next) => {
  try {
    const file_repo = get_connection().getRepository(ExampleFile);
    const md_file = await file_repo.findOne({
      where: { example_id: req.params.id, file_type: 'md' },
    });
    if (!md_file) return res.status(404).json({ error: 'Markdown file not found' });

    const content = await storage_service.download_file(settings.containers.examples, md_file.storage_path);
    res.type('text/markdown').send(content.toString('utf-8'));
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /examples:
 *   post:
 *     tags: [Examples]
 *     summary: Upload a new example (markdown + PDF pair)
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [displayName, files]
 *             properties:
 *               displayName:
 *                 type: string
 *                 description: Display name for the example
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Example files (markdown + PDF)
 *     responses:
 *       201:
 *         description: Created example with files
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Example'
 *       400:
 *         description: Missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', upload.array('files', 10), async (req, res, next) => {
  try {
    const files = req.files as Express.Multer.File[];
    const display_name = req.body.displayName || req.body.display_name;

    if (!display_name || !files?.length) {
      return res.status(400).json({ error: 'displayName and files are required' });
    }

    const conn = get_connection();
    const example_repo = conn.getRepository(Example);
    const file_repo = conn.getRepository(ExampleFile);

    // Create example record
    const example = example_repo.create({ display_name });
    await example_repo.save(example);

    // Upload and record each file
    for (const file of files) {
      const ext = file.originalname.split('.').pop()?.toLowerCase() || '';
      const storage_path = `${example.id}/${file.originalname}`;

      await storage_service.upload_file(
        settings.containers.examples,
        storage_path,
        file.buffer,
        file.mimetype
      );

      await file_repo.save(
        file_repo.create({
          example_id: example.id,
          filename: file.originalname,
          file_type: ext,
          size_bytes: file.size,
          storage_path,
        })
      );
    }

    const saved = await example_repo.findOne({ where: { id: example.id }, relations: ['files'] });
    res.status(201).json(saved);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /examples/{id}:
 *   delete:
 *     tags: [Examples]
 *     summary: Delete an example and its files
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
    const conn = get_connection();
    const { id } = req.params;

    // Delete storage files
    await storage_service.delete_files(settings.containers.examples, `${id}/`);

    // Delete DB records (cascade handles files)
    await conn.getRepository(Example).delete(id);

    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
