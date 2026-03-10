import { Router } from 'express';
import multer from 'multer';
import { get_connection } from '../config/database';
import { Example } from '../entities/Example';
import { ExampleFile } from '../entities/ExampleFile';
import { storage_service } from '../services/storageService';
import { settings } from '../config/settings';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// GET /api/examples — List all examples
router.get('/', async (_req, res, next) => {
  try {
    const repo = get_connection().getRepository(Example);
    const examples = await repo.find({ relations: ['files'], order: { prefix: 'ASC' } });
    res.json(examples);
  } catch (err) {
    next(err);
  }
});

// GET /api/examples/:prefix/preview — Preview markdown content
router.get('/:prefix/preview', async (req, res, next) => {
  try {
    const file_repo = get_connection().getRepository(ExampleFile);
    const md_file = await file_repo.findOne({
      where: { prefix: req.params.prefix, file_type: 'md' },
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
    const { prefix } = req.body;
    const display_name = req.body.displayName || req.body.display_name;

    if (!prefix || !display_name || !files?.length) {
      return res.status(400).json({ error: 'prefix, displayName, and files are required' });
    }

    const conn = get_connection();
    const example_repo = conn.getRepository(Example);
    const file_repo = conn.getRepository(ExampleFile);

    // Create example record
    const example = example_repo.create({ prefix, display_name });
    await example_repo.save(example);

    // Upload and record each file
    for (const file of files) {
      const ext = file.originalname.split('.').pop()?.toLowerCase() || '';
      const storage_path = `${prefix}/${file.originalname}`;

      await storage_service.upload_file(
        settings.containers.examples,
        storage_path,
        file.buffer,
        file.mimetype
      );

      await file_repo.save(
        file_repo.create({
          prefix,
          filename: file.originalname,
          file_type: ext,
          size_bytes: file.size,
          storage_path,
        })
      );
    }

    const saved = await example_repo.findOne({ where: { prefix }, relations: ['files'] });
    res.status(201).json(saved);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/examples/:prefix — Delete an example and its files
router.delete('/:prefix', async (req, res, next) => {
  try {
    const conn = get_connection();
    const { prefix } = req.params;

    // Delete storage files
    await storage_service.delete_files(settings.containers.examples, `${prefix}/`);

    // Delete DB records
    await conn.getRepository(ExampleFile).delete({ prefix });
    await conn.getRepository(Example).delete({ prefix });

    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
