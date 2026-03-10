import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { createLogQueue, pushLog, destroyLogQueue, streamSSE } from '../services/logManager';
import { parseDocument } from '../core/parser';
import { generateReport } from '../core/reportGenerator';
import { auditReport } from '../core/auditor';
import { compareReports } from '../core/comparator';
import { htmlToJson } from '../core/converter';
import { generateBusinessDescription } from '../core/businessDesc';
import { promptService } from '../services/promptService';
import { storageService } from '../services/storageService';
import { settings } from '../config/settings';
import logger from '../utils/logging';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// POST /api/pipeline/run — Run selected pipeline stages
router.post(
  '/run',
  upload.fields([
    { name: 'input_files', maxCount: 20 },
    { name: 'human_report', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const taskId = uuidv4();
      const stages = JSON.parse(req.body.stages || '[]') as string[];
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const inputFiles = files['input_files'] || [];
      const humanReport = files['human_report']?.[0];

      createLogQueue(taskId);

      // Return task ID immediately, process in background
      res.status(202).json({ taskId });

      // Run pipeline stages sequentially in background
      (async () => {
        try {
          let parsedMarkdown = '';
          let businessDesc = '';
          let reportHtml = '';
          let auditHtml = '';

          // Stage 1: Parse
          if (stages.includes('parse') && inputFiles.length > 0) {
            pushLog(taskId, 'stage', JSON.stringify({ stage: 'parse', status: 'running' }));
            for (const file of inputFiles) {
              pushLog(taskId, 'log', `Parsing ${file.originalname}...`);
              // Write to temp file
              const fs = await import('fs');
              const os = await import('os');
              const path = await import('path');
              const tempPath = path.join(os.tmpdir(), `${uuidv4()}-${file.originalname}`);
              fs.writeFileSync(tempPath, file.buffer);

              const md = await parseDocument(tempPath);
              parsedMarkdown += `\n\n# ${file.originalname}\n\n${md}`;
              fs.rmSync(tempPath, { force: true });
              pushLog(taskId, 'log', `Parsed ${file.originalname}: ${md.length} chars`);
            }
            pushLog(taskId, 'stage', JSON.stringify({ stage: 'parse', status: 'complete' }));
          }

          // Stage 2: Business Description
          if (stages.includes('business_desc')) {
            const companyName = req.body.company_name || 'Unknown Company';
            const websiteUrl = req.body.website_url || '';
            businessDesc = await generateBusinessDescription(
              taskId, companyName, websiteUrl, req.body.model
            );
          }

          // Stage 3: Generate Report
          if (stages.includes('generate')) {
            const promptSet = req.body.prompt_set || (await promptService.getDefaultPromptSet())?.slug;
            let instructions;
            try {
              if (promptSet) {
                instructions = await promptService.getPromptData(promptSet, 'report_instructions');
              }
            } catch { /* use default */ }

            if (!instructions) {
              instructions = { metadata: {}, sections: { default: 'Generate a financial condition assessment report.' } };
            }

            reportHtml = await generateReport({
              taskId,
              financialDataPaths: [],
              instructions,
              businessDescription: businessDesc,
              model: req.body.model,
            });
          }

          // Stage 4: Audit
          if (stages.includes('audit') && reportHtml) {
            let auditCriteria;
            try {
              const promptSet = req.body.prompt_set || (await promptService.getDefaultPromptSet())?.slug;
              if (promptSet) {
                auditCriteria = await promptService.getPromptData(promptSet, 'audit_criteria');
              }
            } catch { /* use default */ }

            if (!auditCriteria) {
              auditCriteria = { metadata: {}, sections: { default: 'Audit the report for accuracy and completeness.' } };
            }

            const result = await auditReport(taskId, reportHtml, parsedMarkdown, auditCriteria, req.body.model);
            auditHtml = result.htmlReport;
          }

          // Stage 5: Compare
          if (stages.includes('compare') && reportHtml && humanReport) {
            const humanHtml = humanReport.buffer.toString('utf-8');
            await compareReports(taskId, humanHtml, reportHtml, req.body.model);
          }

          // Stage 6: Convert
          if (stages.includes('convert') && reportHtml) {
            pushLog(taskId, 'stage', JSON.stringify({ stage: 'convert', status: 'running' }));
            const json = htmlToJson(reportHtml);
            pushLog(taskId, 'log', `Converted to JSON: ${json.sections.length} sections`);
            pushLog(taskId, 'stage', JSON.stringify({ stage: 'convert', status: 'complete' }));
          }

          pushLog(taskId, 'complete', 'Pipeline finished');
        } catch (err) {
          pushLog(taskId, 'error', (err as Error).message);
          logger.error(`Pipeline error: ${(err as Error).message}`);
        } finally {
          setTimeout(() => destroyLogQueue(taskId), 60000);
        }
      })();
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/pipeline/:taskId/logs — SSE log stream for pipeline
router.get('/:taskId/logs', (req, res) => {
  streamSSE(req.params.taskId, res);
});

export default router;
