import { Router } from 'express';
import { getConnection } from '../config/database';
import { Report } from '../entities/Report';
import { storageService } from '../services/storageService';
import { settings } from '../config/settings';

const router = Router();

// GET /api/reports — List all reports
router.get('/', async (_req, res, next) => {
  try {
    const repo = getConnection().getRepository(Report);
    const reports = await repo.find({ order: { createdAt: 'DESC' } });
    res.json(reports);
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/:id/preview — Get report HTML for iframe preview
router.get('/:id/preview', async (req, res, next) => {
  try {
    const repo = getConnection().getRepository(Report);
    const report = await repo.findOne({ where: { id: parseInt(req.params.id, 10) } });
    if (!report) return res.status(404).json({ error: 'Report not found' });

    const content = await storageService.downloadFile(
      settings.containers.reports,
      report.storagePath
    );
    res.type('text/html').send(content.toString('utf-8'));
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/:id/download — Download report file
router.get('/:id/download', async (req, res, next) => {
  try {
    const repo = getConnection().getRepository(Report);
    const report = await repo.findOne({ where: { id: parseInt(req.params.id, 10) } });
    if (!report) return res.status(404).json({ error: 'Report not found' });

    const content = await storageService.downloadFile(
      settings.containers.reports,
      report.storagePath
    );

    res.setHeader('Content-Disposition', `attachment; filename="${report.filename}"`);
    res.setHeader('Content-Type', 'text/html');
    res.send(content);
  } catch (err) {
    next(err);
  }
});

export default router;
