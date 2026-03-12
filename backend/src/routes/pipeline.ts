import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { create_log_queue, push_log, destroy_log_queue, stream_sse } from '../services/logManager';
import { parse_document } from '../core/parser';
import { generate_report } from '../core/reportGenerator';
import { load_pipeline_files } from '../core/promptBuilder';
import { audit_report } from '../core/auditor';
import { compare_reports } from '../core/comparator';
import { generate_business_description } from '../core/businessDesc';
import { prompt_service } from '../services/promptService';
import { storage_service } from '../services/storageService';
import { settings } from '../config/settings';
import { get_connection } from '../config/database';
import { Pipeline } from '../entities/pipeline';
import logger from '../utils/logging';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

/**
 * @swagger
 * /pipeline/run:
 *   post:
 *     tags: [Pipeline]
 *     summary: Run multi-stage processing pipeline
 *     description: |
 *       Starts an asynchronous pipeline with selected stages. Returns immediately with a task ID.
 *       Monitor progress via the SSE logs endpoint.
 *
 *       Core stages (parse, business_desc, generate) always run.
 *       Optional stages: `audit`, `compare`
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [stages]
 *             properties:
 *               stages:
 *                 type: string
 *                 description: JSON array of stage names
 *                 example: '["parse","generate","audit"]'
 *               input_files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Input files (Excel/PDF, max 20)
 *               human_report:
 *                 type: string
 *                 format: binary
 *                 description: Human report HTML for comparison stage
 *               company_name:
 *                 type: string
 *               website_url:
 *                 type: string
 *               model:
 *                 type: string
 *               prompt_set:
 *                 type: string
 *                 format: uuid
 *               pipeline_id:
 *                 type: string
 *                 format: uuid
 *                 description: Optional saved pipeline config ID to load defaults from
 *     responses:
 *       202:
 *         description: Pipeline started
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 taskId:
 *                   type: string
 *                   format: uuid
 */
router.post(
  '/run',
  upload.fields([
    { name: 'input_files', maxCount: 20 },
    { name: 'human_report', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const task_id = uuidv4();
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const input_files = files['input_files'] || [];
      const human_report = files['human_report']?.[0];

      // Load saved pipeline config if pipeline_id provided
      let pipeline_defaults: Pipeline | undefined;
      if (req.body.pipeline_id) {
        const repo = get_connection().getRepository(Pipeline);
        const found = await repo.findOne({ where: { id: req.body.pipeline_id } });
        if (found) pipeline_defaults = found;
      }

      // Merge: form fields override pipeline defaults
      const stages = JSON.parse(req.body.stages || '[]') as string[];
      if (pipeline_defaults) {
        if (!stages.includes('audit') && pipeline_defaults.audit) stages.push('audit');
        if (!stages.includes('compare') && pipeline_defaults.compare) stages.push('compare');
      }

      // Resolve model and prompt_set with pipeline defaults as fallback
      req.body.model = req.body.model || pipeline_defaults?.model;
      req.body.prompt_set = req.body.prompt_set || pipeline_defaults?.prompt_set_id;

      create_log_queue(task_id);

      // Return task ID immediately, process in background
      res.status(202).json({ taskId: task_id });

      // Run pipeline in background
      (async () => {
        const temp_files: string[] = [];
        try {
          const fs = await import('fs');
          const os = await import('os');
          const path = await import('path');
          let parsed_markdown = '';
          let report_html = '';

          // ── Stage 1: Parse (always runs) ──
          push_log(task_id, 'stage', JSON.stringify({ stage: 'parse', status: 'running' }));
          const processed_paths: string[] = [];
          const excel_exts = ['.xlsx', '.xlsm', '.xls'];

          for (const file of input_files) {
            const temp_path = path.join(os.tmpdir(), `${uuidv4()}-${file.originalname}`);
            fs.writeFileSync(temp_path, file.buffer);
            temp_files.push(temp_path);

            const ext = path.extname(file.originalname).toLowerCase();
            if (excel_exts.includes(ext)) {
              push_log(task_id, 'log', `Parsing ${file.originalname}...`);
              const md = await parse_document(temp_path);
              const md_path = temp_path.replace(/\.[^.]+$/, '.md');
              fs.writeFileSync(md_path, md, 'utf-8');
              processed_paths.push(md_path);
              temp_files.push(md_path);
              parsed_markdown += `\n\n# ${file.originalname}\n\n${md}`;
              push_log(task_id, 'log', `Parsed ${file.originalname}: ${md.length} chars`);
            } else {
              processed_paths.push(temp_path);
              push_log(task_id, 'log', `Added ${file.originalname}`);
            }
          }

          if (processed_paths.length === 0) {
            throw new Error('No processable files after parsing stage');
          }
          push_log(task_id, 'stage', JSON.stringify({ stage: 'parse', status: 'complete' }));

          // ── Stage 2: Business Description (always runs) ──
          let business_desc = '';
          const company_name = req.body.company_name || '';
          const website_url = req.body.website_url || '';
          if (company_name || website_url) {
            business_desc = await generate_business_description(
              task_id, company_name || 'Unknown Company', website_url, req.body.model
            );
          } else {
            push_log(task_id, 'log', 'No company info provided, skipping business description');
          }

          // ── Stage 3: Generate Report (always runs) ──
          const prompt_set = req.body.prompt_set || (await prompt_service.get_default_prompt_set())?.id;
          let instructions;
          try {
            if (prompt_set) {
              instructions = await prompt_service.get_prompts_by_type(prompt_set, 1); // 1 = Assessment
            }
          } catch { /* use default */ }

          if (!instructions) {
            instructions = { sections: { default: 'Generate a financial condition assessment report.' } };
          }

          // Load example files from pipeline
          const pipeline_id = pipeline_defaults?.id;
          const example_paths = pipeline_id ? await load_pipeline_files(pipeline_id, 1) : [];
          if (example_paths.length > 0) {
            push_log(task_id, 'log', `Loaded ${example_paths.length} example file(s) from pipeline`);
            temp_files.push(...example_paths);
          }

          const all_file_paths = [...processed_paths, ...example_paths];

          const gen_result = await generate_report({
            task_id,
            financial_data_paths: all_file_paths,
            instructions,
            business_description: business_desc,
            has_examples: example_paths.length > 0,
            model: req.body.model,
          });
          report_html = gen_result.html;

          // ── Stage 4: Audit (optional) ──
          if (stages.includes('audit') && report_html) {
            let audit_criteria;
            try {
              if (prompt_set) {
                audit_criteria = await prompt_service.get_prompts_by_type(prompt_set, 2); // 2 = Audit
              }
            } catch { /* use default */ }

            if (!audit_criteria) {
              audit_criteria = { sections: { default: 'Audit the report for accuracy and completeness.' } };
            }

            await audit_report(task_id, report_html, parsed_markdown, audit_criteria, req.body.model);
          }

          // ── Stage 5: Compare (optional) ──
          if (stages.includes('compare') && report_html && human_report) {
            const human_html = human_report.buffer.toString('utf-8');
            await compare_reports(task_id, human_html, report_html, req.body.model);
          }

          push_log(task_id, 'complete', 'Pipeline finished');
        } catch (err) {
          push_log(task_id, 'error', (err as Error).message);
          logger.error(`Pipeline error: ${(err as Error).message}`);
        } finally {
          for (const p of temp_files) {
            storage_service.cleanup_temp_file(p);
          }
          setTimeout(() => destroy_log_queue(task_id), 60000);
        }
      })();
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /pipeline/{taskId}/logs:
 *   get:
 *     tags: [Pipeline]
 *     summary: Real-time pipeline log stream (SSE)
 *     parameters:
 *       - in: path
 *         name: taskId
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
router.get('/:taskId/logs', (req, res) => {
  stream_sse(req.params.taskId, res);
});

export default router;
