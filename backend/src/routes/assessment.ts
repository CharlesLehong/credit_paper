import { Router } from 'express';
import multer from 'multer';
import { assessmentService } from '../services/assessmentService';
import { streamSSE } from '../services/logManager';
import * as geminiClient from '../core/geminiClient';
import { pushLog, createLogQueue } from '../services/logManager';
import logger from '../utils/logging';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// POST /api/assessment/start — Start a new assessment
router.post(
  '/start',
  upload.fields([
    { name: 'ratio_file', maxCount: 1 },
    { name: 'pdf_files', maxCount: 20 },
  ]),
  async (req, res, next) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const ratioFile = files['ratio_file']?.[0];
      const pdfFiles = files['pdf_files'] || [];

      if (!ratioFile) {
        return res.status(400).json({ error: 'ratio_file is required' });
      }

      const config = {
        companyName: req.body.company_name || req.body.companyName || 'Unknown Company',
        reportName: req.body.report_name || req.body.reportName || '',
        modelChoice: req.body.model_choice || req.body.modelChoice,
        promptSet: req.body.prompt_set || req.body.promptSet,
        websiteUrl: req.body.website_url || req.body.websiteUrl,
      };

      const id = await assessmentService.startAssessment(ratioFile, pdfFiles, config);
      res.status(201).json({ id });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/assessment/:id/logs — SSE log stream
router.get('/:id/logs', (req, res) => {
  streamSSE(req.params.id, res);
});

// GET /api/assessment/:id/status — Assessment status
router.get('/:id/status', async (req, res, next) => {
  try {
    // Try to resume from DB if not in memory
    await assessmentService.resumeAssessment(req.params.id);
    const status = assessmentService.getStatus(req.params.id);
    if (!status) return res.status(404).json({ error: 'Assessment not found' });
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/:id/sections — Get sections
router.get('/:id/sections', async (req, res, next) => {
  try {
    await assessmentService.resumeAssessment(req.params.id);
    const data = assessmentService.getSections(req.params.id);
    if (!data) return res.status(404).json({ error: 'Assessment not found' });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/sections/:idx — Save manual edit
router.put('/:id/sections/:idx', async (req, res, next) => {
  try {
    const index = parseInt(req.params.idx as string, 10);
    const { html } = req.body;
    if (!html) return res.status(400).json({ error: 'html is required' });

    const section = assessmentService.updateSection(req.params.id, index, html);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/sections/:idx/approve — Approve section
router.put('/:id/sections/:idx/approve', async (req, res, next) => {
  try {
    const index = parseInt(req.params.idx as string, 10);
    const section = assessmentService.approveSection(req.params.id, index);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/sections/:idx/reset — Reset section
router.put('/:id/sections/:idx/reset', async (req, res, next) => {
  try {
    const index = parseInt(req.params.idx as string, 10);
    const section = assessmentService.resetSection(req.params.id, index);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// POST /api/assessment/:id/sections/:idx/ai-update — Request AI update for section
router.post(
  '/:id/sections/:idx/ai-update',
  upload.array('evidence_files', 10),
  async (req, res, next) => {
    try {
      const id = req.params.id as string;
      const index = parseInt(req.params.idx as string, 10);
      const { instruction } = req.body;
      const evidenceFiles = (req.files as Express.Multer.File[]) || [];

      if (!instruction) return res.status(400).json({ error: 'instruction is required' });

      const sections = assessmentService.getSections(id);
      if (!sections || index >= sections.sections.length) {
        return res.status(404).json({ error: 'Section not found' });
      }

      const currentSection = sections.sections[index];

      // Build AI update prompt
      let prompt = `You are editing a section of a financial assessment report. Here is the current section HTML:\n\n${currentSection.html}\n\n`;
      prompt += `User instruction: ${instruction}\n\n`;
      prompt += 'Return the updated section HTML. Only return the HTML content, no markdown fences.';

      // Upload evidence files if any
      const uploadedUris: string[] = [];
      for (const file of evidenceFiles) {
        try {
          // Write buffer to temp file for upload
          const os = await import('os');
          const fsMod = await import('fs');
          const pathMod = await import('path');
          const tempPath = pathMod.join(os.tmpdir(), `${Date.now()}-${file.originalname}`);
          fsMod.writeFileSync(tempPath, file.buffer);
          const uri = await geminiClient.uploadFile(tempPath);
          uploadedUris.push(uri);
          fsMod.rmSync(tempPath, { force: true });
        } catch (err) {
          logger.warn(`Failed to upload evidence file: ${(err as Error).message}`);
        }
      }

      const updatedHtml = await geminiClient.generateContent(prompt, uploadedUris.length > 0 ? uploadedUris : undefined, {
        temperature: 0.2,
        maxOutputTokens: 16384,
      });

      // Cleanup uploaded files
      if (uploadedUris.length > 0) {
        await geminiClient.cleanupFiles(uploadedUris);
      }

      // Store as proposal
      const cleanHtml = updatedHtml.replace(/```html\s*/g, '').replace(/```\s*/g, '').trim();
      assessmentService.setAiProposal(id, index, cleanHtml);

      res.json({ proposedHtml: cleanHtml });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/assessment/:id/sections/:idx/accept-ai — Accept AI proposal
router.put('/:id/sections/:idx/accept-ai', async (req, res, next) => {
  try {
    const index = parseInt(req.params.idx as string, 10);
    const section = assessmentService.acceptAiProposal(req.params.id, index);
    if (!section) return res.status(404).json({ error: 'No AI proposal found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/approve-all — Approve all sections
router.put('/:id/approve-all', async (req, res, next) => {
  try {
    const sections = assessmentService.approveAll(req.params.id);
    if (!sections) return res.status(404).json({ error: 'Assessment not found' });
    res.json({ sections });
  } catch (err) {
    next(err);
  }
});

// POST /api/assessment/:id/finalize — Finalize and archive
router.post('/:id/finalize', async (req, res, next) => {
  try {
    const filename = await assessmentService.finalize(req.params.id);
    res.json({ filename });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/assessment/:id — Delete assessment
router.delete('/:id', async (req, res, next) => {
  try {
    await assessmentService.deleteAssessment(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/past — List past assessments
router.get('/past', async (_req, res, next) => {
  try {
    const assessments = await assessmentService.listPastAssessments();
    res.json(assessments);
  } catch (err) {
    next(err);
  }
});

export default router;
