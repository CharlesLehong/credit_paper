import { Router } from 'express';
import multer from 'multer';
import { assessment_service } from '../services/assessmentService';
import { stream_sse, get_assessment_logs } from '../services/logManager';
import * as gemini_client from '../core/geminiClient';
import { push_log, create_log_queue } from '../services/logManager';
import { get_connection } from '../config/database';
import { AssessmentAudit, AssessmentComparison } from '../entities/assessment';
import { Pipeline } from '../entities/pipeline';
import { compare_reports_with_pdf } from '../core/comparator';
import { storage_service } from '../services/storageService';
import { settings } from '../config/settings';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import logger from '../utils/logging';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

/**
 * @swagger
 * /assessment/start:
 *   post:
 *     tags: [Assessment]
 *     summary: Start a new assessment
 *     description: Upload financial files and start report generation in the background.
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [ratio_file]
 *             properties:
 *               ratio_file:
 *                 type: string
 *                 format: binary
 *                 description: Excel financial ratio file
 *               pdf_files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Audited financial statement PDFs (max 20)
 *               report_name:
 *                 type: string
 *               model_choice:
 *                 type: string
 *               prompt_set:
 *                 type: string
 *                 format: uuid
 *               website_url:
 *                 type: string
 *               pipeline_id:
 *                 type: string
 *                 format: uuid
 *                 description: Optional pipeline config ID — resolves model_choice and prompt_set
 *     responses:
 *       201:
 *         description: Assessment created, generation started
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   format: uuid
 *       400:
 *         description: Missing ratio_file
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

      // Load pipeline config if provided
      let pipeline_defaults: Pipeline | undefined;
      const pipeline_id = req.body.pipeline_id || req.body.pipelineId;
      if (pipeline_id) {
        const repo = get_connection().getRepository(Pipeline);
        const found = await repo.findOne({ where: { id: pipeline_id } });
        if (found) pipeline_defaults = found;
      }

      const config = {
        report_name: req.body.report_name || req.body.reportName || '',
        model_choice: req.body.model_choice || req.body.modelChoice || pipeline_defaults?.model,
        prompt_set: req.body.prompt_set || req.body.promptSet || pipeline_defaults?.prompt_set_id,
        website_url: req.body.website_url || req.body.websiteUrl,
        pipeline_id: pipeline_id || pipeline_defaults?.id,
      };

      const id = await assessment_service.start_assessment(ratio_file, pdf_files, config);
      res.status(201).json({ id });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /assessment/{id}/logs:
 *   get:
 *     tags: [Assessment]
 *     summary: Real-time log stream (SSE)
 *     description: Server-Sent Events stream for assessment generation progress.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: SSE event stream
 *         content:
 *           text/event-stream:
 *             schema:
 *               type: string
 */
router.get('/:id/logs', (req, res) => {
  stream_sse(req.params.id, res);
});

/**
 * @swagger
 * /assessment/{id}/logs/history:
 *   get:
 *     tags: [Assessment]
 *     summary: Get persisted log history
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Array of log entries
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/AssessmentLog'
 */
router.get('/:id/logs/history', async (req, res, next) => {
  try {
    const logs = await get_assessment_logs(req.params.id);
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/status:
 *   get:
 *     tags: [Assessment]
 *     summary: Get assessment status
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Assessment status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AssessmentStatus'
 *       404:
 *         description: Assessment not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}/sections:
 *   get:
 *     tags: [Assessment Sections]
 *     summary: Get all sections for an assessment
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Assessment sections
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sections:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/AssessmentSection'
 *       404:
 *         description: Assessment not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}:
 *   put:
 *     tags: [Assessment Sections]
 *     summary: Save a manual edit to a section
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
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
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *                 description: Updated HTML content
 *     responses:
 *       200:
 *         description: Updated section
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AssessmentSection'
 *       400:
 *         description: Content is required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Section not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/approve:
 *   put:
 *     tags: [Assessment Sections]
 *     summary: Approve a section
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Approved section
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AssessmentSection'
 *       404:
 *         description: Section not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id/sections/:sectionId/approve', async (req, res, next) => {
  try {
    const section = await assessment_service.approve_section(req.params.id, req.params.sectionId);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/reset:
 *   put:
 *     tags: [Assessment Sections]
 *     summary: Reset section to initial generated content
 *     description: Resets content to original and deactivates any active chat conversation.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Reset section
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AssessmentSection'
 *       404:
 *         description: Section not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id/sections/:sectionId/reset', async (req, res, next) => {
  try {
    const section = await assessment_service.reset_section(req.params.id, req.params.sectionId);
    if (!section) return res.status(404).json({ error: 'Section not found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/chat:
 *   get:
 *     tags: [Assessment Sections]
 *     summary: Get chat messages for a section
 *     description: Returns messages from the active chat by default. Pass `all=true` to include historical chats.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: all
 *         schema:
 *           type: string
 *           enum: ['true']
 *         description: Set to "true" to include historical (deactivated) chats
 *     responses:
 *       200:
 *         description: Chat messages (active mode) or all chats (all mode)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 messages:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SectionChatMessage'
 */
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

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/ai-update:
 *   post:
 *     tags: [Assessment Sections]
 *     summary: Request AI update for a section
 *     description: |
 *       Sends an instruction to Gemini to revise the section content.
 *       Uses multi-turn conversation — all prior messages in the active chat are included
 *       for context. Creates an AI Proposal version that can be accepted or rejected.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [instruction]
 *             properties:
 *               instruction:
 *                 type: string
 *                 description: User instruction for the AI
 *               evidence_files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Supporting evidence files (max 10)
 *     responses:
 *       200:
 *         description: AI proposal with conversation history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 proposedContent:
 *                   type: string
 *                   description: Proposed HTML content from AI
 *                 versionId:
 *                   type: string
 *                   format: uuid
 *                   description: ID of the created AI Proposal version
 *                 messages:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SectionChatMessage'
 *                   description: Full conversation history
 *       400:
 *         description: Instruction is required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Assessment or section not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/accept-ai:
 *   put:
 *     tags: [Assessment Sections]
 *     summary: Accept an AI proposal
 *     description: Applies the pending AI proposal as the section's current content.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Updated section
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AssessmentSection'
 *       404:
 *         description: No AI proposal found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id/sections/:sectionId/accept-ai', async (req, res, next) => {
  try {
    const section = await assessment_service.accept_ai_proposal(req.params.id, req.params.sectionId);
    if (!section) return res.status(404).json({ error: 'No AI proposal found' });
    res.json(section);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/approve-all:
 *   put:
 *     tags: [Assessment]
 *     summary: Approve all sections at once
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: All sections approved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sections:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/AssessmentSection'
 *       404:
 *         description: Assessment not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id/approve-all', async (req, res, next) => {
  try {
    const sections = await assessment_service.approve_all(req.params.id);
    if (!sections) return res.status(404).json({ error: 'Assessment not found' });
    res.json({ sections });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/versions:
 *   get:
 *     tags: [Assessment Sections]
 *     summary: List all versions for a section
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Section versions
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 versions:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/AssessmentSectionVersion'
 *       404:
 *         description: Section not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}/sections/{sectionId}/versions/{versionId}/activate:
 *   put:
 *     tags: [Assessment Sections]
 *     summary: Switch to a specific version
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: sectionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: versionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Section with activated version
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AssessmentSection'
 *       404:
 *         description: Version not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}/publish:
 *   post:
 *     tags: [Assessment]
 *     summary: Publish an assessment
 *     description: Marks the assessment as published and finalizes it.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Published
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatusResponse'
 */
router.post('/:id/publish', async (req, res, next) => {
  try {
    await assessment_service.publish(req.params.id);
    res.json({ status: 'published' });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/report/download:
 *   get:
 *     tags: [Assessment]
 *     summary: Download assessment report as HTML
 *     description: Generates HTML from current sections and returns as a file download.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: HTML report file
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       404:
 *         description: Assessment not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /assessment/{id}:
 *   delete:
 *     tags: [Assessment]
 *     summary: Delete an assessment
 *     description: Removes the assessment, its files from Azure Storage, and all DB records.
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
/**
 * @swagger
 * /assessment/{id}/regenerate:
 *   post:
 *     tags: [Assessment]
 *     summary: Regenerate report using audit feedback
 *     description: |
 *       Re-generates the assessment report by injecting the latest audit feedback into the prompt.
 *       Deletes existing sections and creates new ones with version type "Regenerated".
 *       If the pipeline has audit enabled, a new audit runs automatically after regeneration.
 *       Returns a taskId for SSE log streaming.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Regeneration started
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 taskId:
 *                   type: string
 *                   format: uuid
 *       404:
 *         description: No audit found for this assessment
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/:id/regenerate', async (req, res, next) => {
  try {
    const id = await assessment_service.regenerate_with_audit(req.params.id);
    res.json({ taskId: id });
  } catch (err: any) {
    if (err.status === 404) return res.status(404).json({ error: err.message });
    next(err);
  }
});

/**
 * @swagger
 * /assessment/{id}/compare:
 *   post:
 *     tags: [Assessment]
 *     summary: Compare assessment with a human-written PDF report
 *     description: Uploads a human report PDF, compares it against the LLM-generated report via Gemini, and persists the result.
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [human_report]
 *             properties:
 *               human_report:
 *                 type: string
 *                 format: binary
 *                 description: Human-written report PDF
 *               model:
 *                 type: string
 *     responses:
 *       200:
 *         description: Comparison result
 *       400:
 *         description: Missing or invalid file
 */
router.post(
  '/:id/compare',
  upload.single('human_report'),
  async (req, res, next) => {
    let temp_path: string | null = null;
    try {
      const id = req.params.id as string;
      const file = req.file;

      if (!file) return res.status(400).json({ error: 'human_report file is required' });
      if (!file.originalname.toLowerCase().endsWith('.pdf')) {
        return res.status(400).json({ error: 'Only PDF files are accepted' });
      }

      // Resume assessment and get LLM report HTML
      await assessment_service.resume_assessment(id);
      const result = await assessment_service.generate_download_html(id);
      if (!result) return res.status(404).json({ error: 'Assessment not found or has no sections' });

      // Upload PDF to Azure Blob
      const blob_path = `${id}/comparisons/${file.originalname}`;
      await storage_service.upload_file(
        settings.containers.assessment_files,
        blob_path,
        file.buffer,
        'application/pdf'
      );

      // Write PDF buffer to temp file for Gemini upload
      temp_path = path.join(os.tmpdir(), `${Date.now()}-${file.originalname}`);
      fs.writeFileSync(temp_path, file.buffer);

      // Compare
      const model = req.body.model || undefined;
      const comparison = await compare_reports_with_pdf(id, temp_path, result.html, model);

      // Persist
      const repo = get_connection().getRepository(AssessmentComparison);
      const entity = repo.create({
        assessment_id: id,
        content: comparison.html_report,
        human_report_path: blob_path,
        human_report_filename: file.originalname,
        input_tokens: comparison.input_tokens,
        output_tokens: comparison.output_tokens,
      });
      await repo.save(entity);

      res.json({
        content: comparison.html_report,
        humanReportFilename: file.originalname,
        inputTokens: comparison.input_tokens,
        outputTokens: comparison.output_tokens,
        createdAt: entity.created_at,
      });
    } catch (err) {
      next(err);
    } finally {
      if (temp_path) {
        fs.rm(temp_path, { force: true }, () => {});
      }
    }
  }
);

/**
 * @swagger
 * /assessment/{id}/comparison:
 *   get:
 *     tags: [Assessment]
 *     summary: Get latest comparison result
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Comparison result
 *       404:
 *         description: No comparison found
 */
router.get('/:id/comparison', async (req, res, next) => {
  try {
    const comparison = await get_connection().getRepository(AssessmentComparison).findOne({
      where: { assessment_id: req.params.id },
      order: { created_at: 'DESC' },
    });
    if (!comparison) return res.status(404).json({ error: 'No comparison found for this assessment' });
    res.json({
      content: comparison.content,
      humanReportFilename: comparison.human_report_filename,
      inputTokens: comparison.input_tokens,
      outputTokens: comparison.output_tokens,
      createdAt: comparison.created_at,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/audit', async (req, res, next) => {
  try {
    const audit = await get_connection().getRepository(AssessmentAudit).findOne({
      where: { assessment_id: req.params.id },
      order: { created_at: 'DESC' },
    });
    if (!audit) return res.status(404).json({ error: 'No audit found for this assessment' });
    res.json({
      content: audit.content,
      inputTokens: audit.input_tokens,
      outputTokens: audit.output_tokens,
      createdAt: audit.created_at,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await assessment_service.delete_assessment(req.params.id);
    res.json({ status: 'deleted' });
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /assessment/past:
 *   get:
 *     tags: [Assessment]
 *     summary: List all past assessments
 *     responses:
 *       200:
 *         description: Array of assessments with files
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Assessment'
 */
router.get('/past', async (_req, res, next) => {
  try {
    const assessments = await assessment_service.list_past_assessments();
    res.json(assessments);
  } catch (err) {
    next(err);
  }
});

export default router;
