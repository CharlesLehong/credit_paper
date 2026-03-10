import { Router } from 'express';
import multer from 'multer';
import { get_connection } from '../config/database';
import { Example, ExampleFile } from '../entities/example';
import { storage_service } from '../services/storageService';
import { settings } from '../config/settings';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// GET /api/examples — List all examples
router.get('/', async (_req, res, next) => {
  try {
    const repo = get_connection().getRepository(Example);
    const examples = await repo.find({ relations: ['files'], order: { created_at: 'DESC' } });
    res.json(examples);
  } catch (err) {
    next(err);
  }
});

// GET /api/examples/:id/preview — Preview markdown content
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

// POST /api/examples — Upload a new example pair (md + pdf)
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

// DELETE /api/examples/:id — Delete an example and its files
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
