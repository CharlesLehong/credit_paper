import { v4 as uuidv4 } from 'uuid';
import { getConnection } from '../config/database';
import { Assessment } from '../entities/Assessment';
import { Report } from '../entities/Report';
import { ReportSection, parseReportHtml, reassembleReport, approveAllSections } from '../core/reportSections';
import { generateReport, GenerateReportOptions } from '../core/reportGenerator';
import { promptService } from './promptService';
import { storageService } from './storageService';
import { createLogQueue, pushLog, destroyLogQueue } from './logManager';
import { settings } from '../config/settings';
import logger from '../utils/logging';

// In-memory state for active assessments
const activeAssessments = new Map<string, {
  phase: string;
  headHtml: string;
  sections: ReportSection[];
  pendingAiProposals: Record<number, string>;
  chatHistories: Record<number, any[]>;
  modelChoice: string;
  reportName: string;
  companyName: string;
  promptSet: string;
  inputFiles: string[];
}>();

export class AssessmentService {
  /**
   * Start a new assessment: upload files, generate report, parse into sections.
   */
  async startAssessment(
    ratioFile: Express.Multer.File,
    pdfFiles: Express.Multer.File[],
    config: {
      companyName: string;
      reportName: string;
      modelChoice?: string;
      promptSet?: string;
      websiteUrl?: string;
    }
  ): Promise<string> {
    const id = uuidv4();
    const taskId = id;

    // Initialize in-memory state
    activeAssessments.set(id, {
      phase: 'generating',
      headHtml: '',
      sections: [],
      pendingAiProposals: {},
      chatHistories: {},
      modelChoice: config.modelChoice || settings.defaultModel,
      reportName: config.reportName || config.companyName,
      companyName: config.companyName,
      promptSet: config.promptSet || '',
      inputFiles: [],
    });

    // Create log queue for SSE streaming
    createLogQueue(taskId);

    // Persist initial DB record
    try {
      const repo = getConnection().getRepository(Assessment);
      await repo.save(
        repo.create({
          id,
          phase: 'generating',
          modelChoice: config.modelChoice || settings.defaultModel,
          companyName: config.companyName,
          reportName: config.reportName,
          promptSet: config.promptSet || '',
        })
      );
    } catch (err) {
      logger.warn(`DB save failed: ${(err as Error).message}`);
    }

    // Run generation in background
    this.runGeneration(id, taskId, ratioFile, pdfFiles, config).catch((err) => {
      logger.error(`Generation failed for ${id}: ${err.message}`);
      pushLog(taskId, 'error', err.message);
      const state = activeAssessments.get(id);
      if (state) state.phase = 'error';
    });

    return id;
  }

  private async runGeneration(
    id: string,
    taskId: string,
    ratioFile: Express.Multer.File,
    pdfFiles: Express.Multer.File[],
    config: any
  ): Promise<void> {
    const state = activeAssessments.get(id)!;

    try {
      // Upload input files to Azure Storage
      pushLog(taskId, 'log', 'Storing input files...');
      const inputFiles: string[] = [];

      const ratioPath = `${id}/${ratioFile.originalname}`;
      await storageService.uploadFile(
        settings.containers.assessmentFiles,
        ratioPath,
        ratioFile.buffer
      );
      inputFiles.push(ratioPath);

      for (const pdf of pdfFiles) {
        const pdfPath = `${id}/${pdf.originalname}`;
        await storageService.uploadFile(
          settings.containers.assessmentFiles,
          pdfPath,
          pdf.buffer
        );
        inputFiles.push(pdfPath);
      }

      state.inputFiles = inputFiles;

      // Download files to temp for processing
      const tempPaths: string[] = [];
      for (const storagePath of inputFiles) {
        const tempPath = await storageService.downloadToTempFile(
          settings.containers.assessmentFiles,
          storagePath
        );
        tempPaths.push(tempPath);
      }

      // Get prompt data
      let instructions;
      try {
        const promptSetSlug = config.promptSet || (await promptService.getDefaultPromptSet())?.slug;
        if (promptSetSlug) {
          instructions = await promptService.getPromptData(promptSetSlug, 'report_instructions');
        }
      } catch {
        logger.warn('Could not load prompt data, using empty instructions');
      }

      if (!instructions) {
        instructions = { metadata: {}, sections: { default: 'Generate a financial condition assessment report.' } };
      }

      // Generate report
      const reportHtml = await generateReport({
        taskId,
        financialDataPaths: tempPaths,
        instructions,
        businessDescription: '',
        model: state.modelChoice,
      });

      // Parse into sections
      const { headHtml, sections } = parseReportHtml(reportHtml);
      state.headHtml = headHtml;
      state.sections = sections;
      state.phase = 'review';

      // Update DB
      try {
        const repo = getConnection().getRepository(Assessment);
        await repo.update(id, {
          phase: 'review',
          headHtml,
          sections: sections as any,
          generatedAt: new Date(),
        });
      } catch (err) {
        logger.warn(`DB update failed: ${(err as Error).message}`);
      }

      pushLog(taskId, 'log', `Report generated with ${sections.length} sections`);
      pushLog(taskId, 'complete', JSON.stringify({ sectionCount: sections.length }));

      // Cleanup temp files
      for (const tempPath of tempPaths) {
        storageService.cleanupTempFile(tempPath);
      }
    } catch (err) {
      state.phase = 'error';
      throw err;
    }
  }

  getStatus(id: string): { phase: string; sectionCount: number; approvedCount: number } | null {
    const state = activeAssessments.get(id);
    if (!state) return null;

    return {
      phase: state.phase,
      sectionCount: state.sections.length,
      approvedCount: state.sections.filter((s) => s.status === 'approved').length,
    };
  }

  getSections(id: string): { headHtml: string; sections: ReportSection[] } | null {
    const state = activeAssessments.get(id);
    if (!state) return null;
    return { headHtml: state.headHtml, sections: state.sections };
  }

  updateSection(id: string, index: number, html: string): ReportSection | null {
    const state = activeAssessments.get(id);
    if (!state || index < 0 || index >= state.sections.length) return null;

    state.sections[index] = { ...state.sections[index], html, status: 'edited' };
    return state.sections[index];
  }

  approveSection(id: string, index: number): ReportSection | null {
    const state = activeAssessments.get(id);
    if (!state || index < 0 || index >= state.sections.length) return null;

    state.sections[index] = { ...state.sections[index], status: 'approved' };
    return state.sections[index];
  }

  resetSection(id: string, index: number): ReportSection | null {
    const state = activeAssessments.get(id);
    if (!state || index < 0 || index >= state.sections.length) return null;

    const section = state.sections[index];
    state.sections[index] = { ...section, html: section.originalHtml, status: 'pending' };
    return state.sections[index];
  }

  setAiProposal(id: string, index: number, proposedHtml: string): void {
    const state = activeAssessments.get(id);
    if (state) {
      state.pendingAiProposals[index] = proposedHtml;
    }
  }

  getAiProposal(id: string, index: number): string | null {
    const state = activeAssessments.get(id);
    return state?.pendingAiProposals[index] ?? null;
  }

  acceptAiProposal(id: string, index: number): ReportSection | null {
    const state = activeAssessments.get(id);
    if (!state) return null;

    const proposed = state.pendingAiProposals[index];
    if (!proposed) return null;

    state.sections[index] = { ...state.sections[index], html: proposed, status: 'edited' };
    delete state.pendingAiProposals[index];
    return state.sections[index];
  }

  approveAll(id: string): ReportSection[] | null {
    const state = activeAssessments.get(id);
    if (!state) return null;

    state.sections = approveAllSections(state.sections);
    return state.sections;
  }

  async finalize(id: string): Promise<string> {
    const state = activeAssessments.get(id);
    if (!state) throw new Error('Assessment not found');

    const finalHtml = reassembleReport(state.headHtml, state.sections);
    const filename = `${state.reportName || id}.html`;

    // Upload to reports storage
    await storageService.uploadFile(
      settings.containers.reports,
      filename,
      finalHtml,
      'text/html'
    );

    // Save report record
    try {
      const repo = getConnection().getRepository(Report);
      await repo.save(
        repo.create({
          filename,
          companyName: state.companyName,
          storagePath: filename,
          sizeBytes: Buffer.byteLength(finalHtml, 'utf-8'),
          reportType: 'assessment',
        })
      );
    } catch (err) {
      logger.warn(`DB report save failed: ${(err as Error).message}`);
    }

    // Update assessment state
    state.phase = 'complete';
    try {
      const repo = getConnection().getRepository(Assessment);
      await repo.update(id, {
        phase: 'complete',
        reportFilename: filename,
        sections: state.sections as any,
        changes: {} as any,
        finalizedAt: new Date(),
      });
    } catch (err) {
      logger.warn(`DB assessment update failed: ${(err as Error).message}`);
    }

    // Cleanup
    destroyLogQueue(id);

    return filename;
  }

  async deleteAssessment(id: string): Promise<void> {
    activeAssessments.delete(id);
    destroyLogQueue(id);

    try {
      await storageService.deleteFiles(settings.containers.assessmentFiles, `${id}/`);
      await getConnection().getRepository(Assessment).delete(id);
    } catch (err) {
      logger.warn(`Cleanup failed for assessment ${id}: ${(err as Error).message}`);
    }
  }

  async listPastAssessments(): Promise<Assessment[]> {
    try {
      const repo = getConnection().getRepository(Assessment);
      return repo.find({ order: { createdAt: 'DESC' } });
    } catch {
      return [];
    }
  }

  /**
   * Resume an assessment from DB into memory.
   */
  async resumeAssessment(id: string): Promise<boolean> {
    if (activeAssessments.has(id)) return true;

    try {
      const repo = getConnection().getRepository(Assessment);
      const assessment = await repo.findOne({ where: { id } });
      if (!assessment) return false;

      activeAssessments.set(id, {
        phase: assessment.phase,
        headHtml: assessment.headHtml || '',
        sections: assessment.sections || [],
        pendingAiProposals: assessment.pendingAiProposals || {},
        chatHistories: assessment.chatHistories || {},
        modelChoice: assessment.modelChoice || settings.defaultModel,
        reportName: assessment.reportName || '',
        companyName: assessment.companyName || '',
        promptSet: assessment.promptSet || '',
        inputFiles: assessment.inputFiles || [],
      });

      return true;
    } catch {
      return false;
    }
  }
}

export const assessmentService = new AssessmentService();
