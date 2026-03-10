import { Router } from 'express';
import multer from 'multer';
import { assessment_service } from '../services/assessmentService';
import { stream_sse } from '../services/logManager';
import * as gemini_client from '../core/geminiClient';
import { push_log, create_log_queue } from '../services/logManager';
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
      const ratio_file = files['ratio_file']?.[0];
      const pdf_files = files['pdf_files'] || [];

      if (!ratio_file) {
        return res.status(400).json({ error: 'ratio_file is required' });
      }

      const config = {
        company_name: req.body.company_name || req.body.companyName || 'Unknown Company',
        report_name: req.body.report_name || req.body.reportName || '',
        model_choice: req.body.model_choice || req.body.modelChoice,
        prompt_set: req.body.prompt_set || req.body.promptSet,
        website_url: req.body.website_url || req.body.websiteUrl,
      };

      const id = await assessment_service.start_assessment(ratio_file, pdf_files, config);
      res.status(201).json({ id });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/assessment/:id/logs — SSE log stream
router.get('/:id/logs', (req, res) => {
  stream_sse(req.params.id, res);
});

// GET /api/assessment/:id/status — Assessment status
router.get('/:id/status', async (req, res, next) => {
  try {
    // Try to resume from DB if not in memory
    await assessment_service.resume_assessment(req.params.id);
    const status = assessment_service.get_status(req.params.id);
    if (!status) return res.status(404).json({ error: 'Assessment not found' });
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/:id/sections — Get sections
router.get('/:id/sections', async (req, res, next) => {
  try {
    await assessment_service.resume_assessment(req.params.id);
    const data = assessment_service.get_sections(req.params.id);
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

    const section = assessment_service.update_section(req.params.id, index, html);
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
    const section = assessment_service.approve_section(req.params.id, index);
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
    const section = assessment_service.reset_section(req.params.id, index);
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
      const evidence_files = (req.files as Express.Multer.File[]) || [];

      if (!instruction) return res.status(400).json({ error: 'instruction is required' });

      const sections = assessment_service.get_sections(id);
      if (!sections || index >= sections.sections.length) {
        return res.status(404).json({ error: 'Section not found' });
      }

      const current_section = sections.sections[index];

      // Build AI update prompt
      let prompt = `You are editing a section of a financial assessment report. Here is the current section HTML:\n\n${current_section.html}\n\n`;
      prompt += `User instruction: ${instruction}\n\n`;
      prompt += 'Return the updated section HTML. Only return the HTML content, no markdown fences.';

      // Upload evidence files if any
      const uploaded_files: gemini_client.UploadedFile[] = [];
      for (const file of evidence_files) {
        try {
          // Write buffer to temp file for upload
          const os = await import('os');
          const fs_mod = await import('fs');
          const path_mod = await import('path');
          const temp_path = path_mod.join(os.tmpdir(), `${Date.now()}-${file.originalname}`);
          fs_mod.writeFileSync(temp_path, file.buffer);
          const uploaded = await gemini_client.upload_file(temp_path);
          uploaded_files.push(uploaded);
          fs_mod.rmSync(temp_path, { force: true });
        } catch (err) {
          logger.warn(`Failed to upload evidence file: ${(err as Error).message}`);
        }
      }

      const updated_html = await gemini_client.generate_content(prompt, uploaded_files.length > 0 ? uploaded_files : undefined, {
        temperature: 0.2,
        max_output_tokens: 16384,
      });

      // Cleanup uploaded files
      if (uploaded_files.length > 0) {
        await gemini_client.cleanup_files(uploaded_files.map(f => f.uri));
      }

      // Store as proposal
      const clean_html = updated_html.replace(/```html\s*/g, '').replace(/```\s*/g, '').trim();
      assessment_service.set_ai_proposal(id, index, clean_html);

      res.json({ proposedHtml: clean_html });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/assessment/:id/sections/:idx/accept-ai — Accept AI proposal
router.put('/:id/sections/:idx/accept-ai', async (req, res, next) => {
  try {
    const index = parseInt(req.params.idx as string, 10);
    const section = assessment_service.accept_ai_proposal(req.params.id, index);
    if (!section) return res.status(404).json({ error: 'No AI proposal found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/approve-all — Approve all sections
router.put('/:id/approve-all', async (req, res, next) => {
  try {
    const sections = assessment_service.approve_all(req.params.id);
    if (!sections) return res.status(404).json({ error: 'Assessment not found' });
    res.json({ sections });
  } catch (err) {
    next(err);
  }
});

// POST /api/assessment/:id/finalize — Finalize and archive
router.post('/:id/finalize', async (req, res, next) => {
  try {
    const filename = await assessment_service.finalize(req.params.id);
    res.json({ filename });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/assessment/:id — Delete assessment
router.delete('/:id', async (req, res, next) => {
  try {
    await assessment_service.delete_assessment(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/past — List past assessments
router.get('/past', async (_req, res, next) => {
  try {
    const assessments = await assessment_service.list_past_assessments();
    res.json(assessments);
  } catch (err) {
    next(err);
  }
});

export default router;
