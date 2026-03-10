import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { get_connection } from '../config/database';
import { Assessment } from '../entities/Assessment';
import { Report } from '../entities/Report';
import { ReportSection, parse_report_html, reassemble_report, approve_all_sections } from '../core/reportSections';
import { generate_report, GenerateReportOptions } from '../core/reportGenerator';
import { parse_document } from '../core/parser';
import { prompt_service } from './promptService';
import { storage_service } from './storageService';
import { create_log_queue, push_log, destroy_log_queue } from './logManager';
import { settings } from '../config/settings';
import logger from '../utils/logging';

// In-memory state for active assessments
const active_assessments = new Map<string, {
  phase: string;
  head_html: string;
  sections: ReportSection[];
  pending_ai_proposals: Record<number, string>;
  chat_histories: Record<number, any[]>;
  model_choice: string;
  report_name: string;
  company_name: string;
  prompt_set: string;
  input_files: string[];
}>();

export class AssessmentService {
  /**
   * Start a new assessment: upload files, generate report, parse into sections.
   */
  async start_assessment(
    ratio_file: Express.Multer.File,
    pdf_files: Express.Multer.File[],
    config: {
      company_name: string;
      report_name: string;
      model_choice?: string;
      prompt_set?: string;
      website_url?: string;
    }
  ): Promise<string> {
    const id = uuidv4();
    const task_id = id;

    // Initialize in-memory state
    active_assessments.set(id, {
      phase: 'generating',
      head_html: '',
      sections: [],
      pending_ai_proposals: {},
      chat_histories: {},
      model_choice: config.model_choice || settings.default_model,
      report_name: config.report_name || config.company_name,
      company_name: config.company_name,
      prompt_set: config.prompt_set || '',
      input_files: [],
    });

    // Create log queue for SSE streaming
    create_log_queue(task_id);

    // Persist initial DB record
    try {
      const repo = get_connection().getRepository(Assessment);
      await repo.save(
        repo.create({
          id,
          phase: 'generating',
          model_choice: config.model_choice || settings.default_model,
          company_name: config.company_name,
          report_name: config.report_name,
          prompt_set: config.prompt_set || '',
        })
      );
    } catch (err) {
      logger.warn(`DB save failed: ${(err as Error).message}`);
    }

    // Run generation in background
    this.run_generation(id, task_id, ratio_file, pdf_files, config).catch((err) => {
      logger.error(`Generation failed for ${id}: ${err.message}`);
      push_log(task_id, 'error', err.message);
      const state = active_assessments.get(id);
      if (state) state.phase = 'error';
    });

    return id;
  }

  private async run_generation(
    id: string,
    task_id: string,
    ratio_file: Express.Multer.File,
    pdf_files: Express.Multer.File[],
    config: any
  ): Promise<void> {
    const state = active_assessments.get(id)!;

    try {
      // Upload input files to Azure Storage
      push_log(task_id, 'log', 'Storing input files...');
      const input_files: string[] = [];

      const ratio_path = `${id}/${ratio_file.originalname}`;
      await storage_service.upload_file(
        settings.containers.assessment_files,
        ratio_path,
        ratio_file.buffer
      );
      input_files.push(ratio_path);

      for (const pdf of pdf_files) {
        const pdf_path = `${id}/${pdf.originalname}`;
        await storage_service.upload_file(
          settings.containers.assessment_files,
          pdf_path,
          pdf.buffer
        );
        input_files.push(pdf_path);
      }

      state.input_files = input_files;

      // Download files to temp for processing
      const temp_paths: string[] = [];
      for (const storage_path of input_files) {
        const temp_path = await storage_service.download_to_temp_file(
          settings.containers.assessment_files,
          storage_path
        );
        temp_paths.push(temp_path);
      }

      // Stage 1: Parse Excel files to Markdown (Gemini doesn't accept Excel)
      const excel_exts = ['.xlsx', '.xlsm', '.xls'];
      const processed_paths: string[] = [];

      for (const temp_path of temp_paths) {
        const ext = path.extname(temp_path).toLowerCase();
        if (excel_exts.includes(ext)) {
          push_log(task_id, 'stage', 'Parsing Excel file to Markdown...');
          push_log(task_id, 'log', `Parsing ${path.basename(temp_path)}...`);
          try {
            const markdown = await parse_document(temp_path);
            // Write markdown to a temp .md file
            const md_path = temp_path.replace(/\.[^.]+$/, '.md');
            const fs = await import('fs');
            fs.writeFileSync(md_path, markdown, 'utf-8');
            processed_paths.push(md_path);
            push_log(task_id, 'log', `Parsed Excel → ${path.basename(md_path)} (${markdown.length} chars)`);
          } catch (err) {
            push_log(task_id, 'log', `Warning: Excel parse failed: ${(err as Error).message}. Skipping file.`);
          }
        } else {
          // PDFs and other supported files pass through directly
          processed_paths.push(temp_path);
        }
      }

      if (processed_paths.length === 0) {
        throw new Error('No processable files after parsing stage');
      }

      // Get prompt data
      let instructions;
      try {
        const prompt_set_slug = config.prompt_set || (await prompt_service.get_default_prompt_set())?.slug;
        if (prompt_set_slug) {
          instructions = await prompt_service.get_prompt_data(prompt_set_slug, 'report_instructions');
        }
      } catch {
        logger.warn('Could not load prompt data, using empty instructions');
      }

      if (!instructions) {
        instructions = { metadata: {}, sections: { default: 'Generate a financial condition assessment report.' } };
      }

      // Generate report
      const report_html = await generate_report({
        task_id,
        financial_data_paths: processed_paths,
        instructions,
        business_description: '',
        model: state.model_choice,
      });

      // Parse into sections
      const { head_html, sections } = parse_report_html(report_html);
      state.head_html = head_html;
      state.sections = sections;
      state.phase = 'review';

      // Update DB
      try {
        const repo = get_connection().getRepository(Assessment);
        await repo.update(id, {
          phase: 'review',
          head_html,
          sections: sections as any,
          generated_at: new Date(),
        });
      } catch (err) {
        logger.warn(`DB update failed: ${(err as Error).message}`);
      }

      push_log(task_id, 'log', `Report generated with ${sections.length} sections`);
      push_log(task_id, 'complete', JSON.stringify({ sectionCount: sections.length }));

      // Cleanup temp files (originals + any generated .md files)
      const all_temp_files = new Set([...temp_paths, ...processed_paths]);
      for (const temp_path of all_temp_files) {
        storage_service.cleanup_temp_file(temp_path);
      }
    } catch (err) {
      state.phase = 'error';
      throw err;
    }
  }

  get_status(id: string): { phase: string; section_count: number; approved_count: number } | null {
    const state = active_assessments.get(id);
    if (!state) return null;

    return {
      phase: state.phase,
      section_count: state.sections.length,
      approved_count: state.sections.filter((s) => s.status === 'approved').length,
    };
  }

  get_sections(id: string): { head_html: string; sections: ReportSection[] } | null {
    const state = active_assessments.get(id);
    if (!state) return null;
    return { head_html: state.head_html, sections: state.sections };
  }

  update_section(id: string, index: number, html: string): ReportSection | null {
    const state = active_assessments.get(id);
    if (!state || index < 0 || index >= state.sections.length) return null;

    state.sections[index] = { ...state.sections[index], html, status: 'edited' };
    return state.sections[index];
  }

  approve_section(id: string, index: number): ReportSection | null {
    const state = active_assessments.get(id);
    if (!state || index < 0 || index >= state.sections.length) return null;

    state.sections[index] = { ...state.sections[index], status: 'approved' };
    return state.sections[index];
  }

  reset_section(id: string, index: number): ReportSection | null {
    const state = active_assessments.get(id);
    if (!state || index < 0 || index >= state.sections.length) return null;

    const section = state.sections[index];
    state.sections[index] = { ...section, html: section.original_html, status: 'pending' };
    return state.sections[index];
  }

  set_ai_proposal(id: string, index: number, proposed_html: string): void {
    const state = active_assessments.get(id);
    if (state) {
      state.pending_ai_proposals[index] = proposed_html;
    }
  }

  get_ai_proposal(id: string, index: number): string | null {
    const state = active_assessments.get(id);
    return state?.pending_ai_proposals[index] ?? null;
  }

  accept_ai_proposal(id: string, index: number): ReportSection | null {
    const state = active_assessments.get(id);
    if (!state) return null;

    const proposed = state.pending_ai_proposals[index];
    if (!proposed) return null;

    state.sections[index] = { ...state.sections[index], html: proposed, status: 'edited' };
    delete state.pending_ai_proposals[index];
    return state.sections[index];
  }

  approve_all(id: string): ReportSection[] | null {
    const state = active_assessments.get(id);
    if (!state) return null;

    state.sections = approve_all_sections(state.sections);
    return state.sections;
  }

  async finalize(id: string): Promise<string> {
    const state = active_assessments.get(id);
    if (!state) throw new Error('Assessment not found');

    const final_html = reassemble_report(state.head_html, state.sections);
    const filename = `${state.report_name || id}.html`;

    // Upload to reports storage
    await storage_service.upload_file(
      settings.containers.reports,
      filename,
      final_html,
      'text/html'
    );

    // Save report record
    try {
      const repo = get_connection().getRepository(Report);
      await repo.save(
        repo.create({
          filename,
          company_name: state.company_name,
          storage_path: filename,
          size_bytes: Buffer.byteLength(final_html, 'utf-8'),
          report_type: 'assessment',
        })
      );
    } catch (err) {
      logger.warn(`DB report save failed: ${(err as Error).message}`);
    }

    // Update assessment state
    state.phase = 'complete';
    try {
      const repo = get_connection().getRepository(Assessment);
      await repo.update(id, {
        phase: 'complete',
        report_filename: filename,
        sections: state.sections as any,
        changes: {} as any,
        finalized_at: new Date(),
      });
    } catch (err) {
      logger.warn(`DB assessment update failed: ${(err as Error).message}`);
    }

    // Cleanup
    destroy_log_queue(id);

    return filename;
  }

  async delete_assessment(id: string): Promise<void> {
    active_assessments.delete(id);
    destroy_log_queue(id);

    try {
      await storage_service.delete_files(settings.containers.assessment_files, `${id}/`);
      await get_connection().getRepository(Assessment).delete(id);
    } catch (err) {
      logger.warn(`Cleanup failed for assessment ${id}: ${(err as Error).message}`);
    }
  }

  async list_past_assessments(): Promise<Assessment[]> {
    try {
      const repo = get_connection().getRepository(Assessment);
      return repo.find({ order: { created_at: 'DESC' } });
    } catch {
      return [];
    }
  }

  /**
   * Resume an assessment from DB into memory.
   */
  async resume_assessment(id: string): Promise<boolean> {
    if (active_assessments.has(id)) return true;

    try {
      const repo = get_connection().getRepository(Assessment);
      const assessment = await repo.findOne({ where: { id } });
      if (!assessment) return false;

      active_assessments.set(id, {
        phase: assessment.phase,
        head_html: assessment.head_html || '',
        sections: assessment.sections || [],
        pending_ai_proposals: assessment.pending_ai_proposals || {},
        chat_histories: assessment.chat_histories || {},
        model_choice: assessment.model_choice || settings.default_model,
        report_name: assessment.report_name || '',
        company_name: assessment.company_name || '',
        prompt_set: assessment.prompt_set || '',
        input_files: assessment.input_files || [],
      });

      return true;
    } catch {
      return false;
    }
  }
}

export const assessment_service = new AssessmentService();
