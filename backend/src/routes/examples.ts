import { Router } from 'express';
import multer from 'multer';
import { getConnection } from '../config/database';
import { Example } from '../entities/Example';
import { ExampleFile } from '../entities/ExampleFile';
import { storageService } from '../services/storageService';
import { settings } from '../config/settings';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// GET /api/examples — List all examples
router.get('/', async (_req, res, next) => {
  try {
    const repo = getConnection().getRepository(Example);
    const examples = await repo.find({ relations: ['files'], order: { prefix: 'ASC' } });
    res.json(examples);
  } catch (err) {
    next(err);
  }
});

// GET /api/examples/:prefix/preview — Preview markdown content
router.get('/:prefix/preview', async (req, res, next) => {
  try {
    const fileRepo = getConnection().getRepository(ExampleFile);
    const mdFile = await fileRepo.findOne({
      where: { prefix: req.params.prefix, fileType: 'md' },
    });
    if (!mdFile) return res.status(404).json({ error: 'Markdown file not found' });

    const content = await storageService.downloadFile(settings.containers.examples, mdFile.storagePath);
    res.type('text/markdown').send(content.toString('utf-8'));
  } catch (err) {
    next(err);
  }
});

// POST /api/examples — Upload a new example pair (md + pdf)
router.post('/', upload.array('files', 10), async (req, res, next) => {
  try {
    const files = req.files as Express.Multer.File[];
    const { prefix, displayName } = req.body;

    if (!prefix || !displayName || !files?.length) {
      return res.status(400).json({ error: 'prefix, displayName, and files are required' });
    }

    const conn = getConnection();
    const exampleRepo = conn.getRepository(Example);
    const fileRepo = conn.getRepository(ExampleFile);

    // Create example record
    const example = exampleRepo.create({ prefix, displayName });
    await exampleRepo.save(example);

    // Upload and record each file
    for (const file of files) {
      const ext = file.originalname.split('.').pop()?.toLowerCase() || '';
      const storagePath = `${prefix}/${file.originalname}`;

      await storageService.uploadFile(
        settings.containers.examples,
        storagePath,
        file.buffer,
        file.mimetype
      );

      await fileRepo.save(
        fileRepo.create({
          prefix,
          filename: file.originalname,
          fileType: ext,
          sizeBytes: file.size,
          storagePath,
        })
      );
    }

    const saved = await exampleRepo.findOne({ where: { prefix }, relations: ['files'] });
    res.status(201).json(saved);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/examples/:prefix — Delete an example and its files
router.delete('/:prefix', async (req, res, next) => {
  try {
    const conn = getConnection();
    const { prefix } = req.params;

    // Delete storage files
    await storageService.deleteFiles(settings.containers.examples, `${prefix}/`);

    // Delete DB records
    await conn.getRepository(ExampleFile).delete({ prefix });
    await conn.getRepository(Example).delete(prefix);

    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
