import { Router } from 'express';
import multer from 'multer';
import { assessment_service } from '../services/assessmentService';
import { stream_sse, get_assessment_logs } from '../services/logManager';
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

// GET /api/assessment/:id/logs/history — Persisted log history
router.get('/:id/logs/history', async (req, res, next) => {
  try {
    const logs = await get_assessment_logs(req.params.id);
    res.json(logs);
  } catch (err) {
    next(err);
  }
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

// PUT /api/assessment/:id/sections/:sectionId — Save manual edit
router.put('/:id/sections/:sectionId', async (req, res, next) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'content is required' });

    const section = await assessment_service.update_section(req.params.id, req.params.sectionId, content);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/sections/:sectionId/approve — Approve section
router.put('/:id/sections/:sectionId/approve', async (req, res, next) => {
  try {
    const section = await assessment_service.approve_section(req.params.id, req.params.sectionId);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/sections/:sectionId/reset — Reset section
router.put('/:id/sections/:sectionId/reset', async (req, res, next) => {
  try {
    const section = await assessment_service.reset_section(req.params.id, req.params.sectionId);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/:id/sections/:sectionId/chat — Get chat messages for a section
router.get('/:id/sections/:sectionId/chat', async (req, res, next) => {
  try {
    await assessment_service.resume_assessment(req.params.id);
    const active_only = req.query.all !== 'true';
    const chats = await assessment_service.get_section_chats(req.params.sectionId, active_only);

    if (active_only) {
      // Return flat message list from the active chat
      const active_chat = chats.find(c => c.is_active);
      const messages = active_chat
        ? (active_chat.messages || []).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
        : [];
      res.json({ messages });
    } else {
      res.json({ chats });
    }
  } catch (err) {
    next(err);
  }
});

// POST /api/assessment/:id/sections/:sectionId/ai-update — Request AI update for section
router.post(
  '/:id/sections/:sectionId/ai-update',
  upload.array('evidence_files', 10),
  async (req, res, next) => {
    try {
      const id = req.params.id as string;
      const section_id = req.params.sectionId as string;
      const { instruction } = req.body;
      const evidence_files = (req.files as Express.Multer.File[]) || [];

      if (!instruction) return res.status(400).json({ error: 'instruction is required' });

      const sections_data = assessment_service.get_sections(id);
      if (!sections_data) return res.status(404).json({ error: 'Assessment not found' });

      const current_section = sections_data.sections.find(s => s.id === section_id);
      if (!current_section) return res.status(404).json({ error: 'Section not found' });

      // Get or create active chat, save user message
      const chat = await assessment_service.get_or_create_active_chat(section_id);
      await assessment_service.save_chat_message(chat.id, 1, instruction);

      // Load full chat history
      const history = await assessment_service.get_chat_messages(chat.id);

      // Build system instruction
      const system_instruction = `You are editing a section of a financial assessment report. The current section content is:\n\n${current_section.content}\n\nReturn updated section content only, no markdown fences.`;

      // Upload evidence files if any
      const uploaded_files: gemini_client.UploadedFile[] = [];
      for (const file of evidence_files) {
        try {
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

      // Build multi-turn contents array from chat history
      const contents: Array<{ role: 'user' | 'model'; parts: any[] }> = [];
      for (const msg of history) {
        const role = msg.chat_role_id === 1 ? 'user' : 'model';
        const parts: any[] = [{ text: msg.content }];
        contents.push({ role: role as 'user' | 'model', parts });
      }

      // Attach uploaded files to the last user message
      if (uploaded_files.length > 0 && contents.length > 0) {
        const last_user = contents[contents.length - 1];
        for (const file of uploaded_files) {
          last_user.parts.unshift({ fileData: { fileUri: file.uri, mimeType: file.mime_type } });
        }
      }

      const result = await gemini_client.generate_content_multi_turn(contents, {
        temperature: 0.2,
        max_output_tokens: 16384,
        system_instruction,
      });

      // Cleanup uploaded files
      if (uploaded_files.length > 0) {
        await gemini_client.cleanup_files(uploaded_files.map(f => f.uri));
      }

      // Store as proposal
      const clean_content = result.text.replace(/```html\s*/g, '').replace(/```\s*/g, '').trim();
      const version_id = await assessment_service.set_ai_proposal(id, section_id, clean_content);

      // Save model message with version link and token usage
      const model_message = await assessment_service.save_chat_message(
        chat.id, 2, clean_content, version_id, result.usage_metadata
      );

      // Load updated messages for response
      const updated_messages = await assessment_service.get_chat_messages(chat.id);

      res.json({ proposedContent: clean_content, versionId: version_id, messages: updated_messages });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/assessment/:id/sections/:sectionId/accept-ai — Accept AI proposal
router.put('/:id/sections/:sectionId/accept-ai', async (req, res, next) => {
  try {
    const section = await assessment_service.accept_ai_proposal(req.params.id, req.params.sectionId);
    if (!section) return res.status(404).json({ error: 'No AI proposal found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/approve-all — Approve all sections
router.put('/:id/approve-all', async (req, res, next) => {
  try {
    const sections = await assessment_service.approve_all(req.params.id);
    if (!sections) return res.status(404).json({ error: 'Assessment not found' });
    res.json({ sections });
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/:id/sections/:sectionId/versions — List versions for a section
router.get('/:id/sections/:sectionId/versions', async (req, res, next) => {
  try {
    await assessment_service.resume_assessment(req.params.id);
    const versions = await assessment_service.list_section_versions(req.params.id, req.params.sectionId);
    if (!versions) return res.status(404).json({ error: 'Section not found' });
    res.json({ versions });
  } catch (err) {
    next(err);
  }
});

// PUT /api/assessment/:id/sections/:sectionId/versions/:versionId/activate — Switch active version
router.put('/:id/sections/:sectionId/versions/:versionId/activate', async (req, res, next) => {
  try {
    await assessment_service.resume_assessment(req.params.id);
    const section = await assessment_service.set_active_version(
      req.params.id,
      req.params.sectionId,
      req.params.versionId
    );
    if (!section) return res.status(404).json({ error: 'Version not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

// POST /api/assessment/:id/publish — Publish assessment
router.post('/:id/publish', async (req, res, next) => {
  try {
    await assessment_service.publish(req.params.id);
    res.json({ status: 'published' });
  } catch (err) {
    next(err);
  }
});

// GET /api/assessment/:id/report/download — Generate and download report from sections
router.get('/:id/report/download', async (req, res, next) => {
  try {
    await assessment_service.resume_assessment(req.params.id);
    const result = await assessment_service.generate_download_html(req.params.id);
    if (!result) return res.status(404).json({ error: 'Assessment not found or has no sections' });

    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Content-Type', 'text/html');
    res.send(result.html);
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
