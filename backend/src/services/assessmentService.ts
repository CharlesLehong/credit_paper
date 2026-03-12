import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { get_connection } from '../config/database';
import { Assessment, AssessmentAudit, AssessmentFile, AssessmentSection, AssessmentSectionVersion, SectionChat, SectionChatMessage } from '../entities/assessment';
import { Pipeline } from '../entities/pipeline';
import { audit_report } from '../core/auditor';
import { ReportSection, parse_report_html } from '../core/reportSections';
import { generate_report } from '../core/reportGenerator';
import { load_pipeline_files } from '../core/promptBuilder';
import { parse_document } from '../core/parser';
import { prompt_service } from './promptService';
import { storage_service } from './storageService';
import { create_log_queue, push_log, destroy_log_queue } from './logManager';
import { settings } from '../config/settings';
import logger from '../utils/logging';

// In-memory cache for active assessments
interface CachedSection {
  id: string;
  sort_order: number;
  title: string;
  content: string;
  original_content: string;
  section_status_id: number;
  active_version_id: string | null;
}

interface CachedFile {
  id: string;
  file_type_id: number;
  filename: string;
  storage_path: string;
  size_bytes: number;
}

const active_assessments = new Map<string, {
  status_id: number;
  sections: CachedSection[];
  pending_ai_proposals: Record<string, string>; // keyed by section UUID
  model_choice: string;
  report_name: string;
  prompt_set: string;
  pipeline_id: string | null;
  files: CachedFile[];
}>();

export class AssessmentService {
  /**
   * Start a new assessment: upload files, generate report, parse into sections.
   */
  async start_assessment(
    ratio_file: Express.Multer.File,
    pdf_files: Express.Multer.File[],
    config: {
      report_name: string;
      model_choice?: string;
      prompt_set?: string;
      website_url?: string;
      pipeline_id?: string;
    }
  ): Promise<string> {
    const id = uuidv4();
    const task_id = id;

    // Initialize in-memory state
    active_assessments.set(id, {
      status_id: 1, // Created
      sections: [],
      pending_ai_proposals: {},
      model_choice: config.model_choice || settings.default_model,
      report_name: config.report_name || 'Untitled',
      prompt_set: config.prompt_set || '',
      pipeline_id: config.pipeline_id || null,
      files: [],
    });

    // Create log queue for SSE streaming
    create_log_queue(task_id);

    // Persist initial DB record
    try {
      const repo = get_connection().getRepository(Assessment);
      await repo.save(
        repo.create({
          id,
          status_id: 1,
          model_choice: config.model_choice || settings.default_model,
          report_name: config.report_name,
          prompt_set: config.prompt_set || '',
          pipeline_id: config.pipeline_id || null,
          created_by: 'lehongcharles@gmail.com',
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
      if (state) state.status_id = 3; // Failed
      // Update DB status to Failed
      get_connection().getRepository(Assessment).update(id, { status_id: 3 }).catch(() => {});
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
    const generation_start = Date.now();

    try {
      // Upload input files to Azure Storage and persist as AssessmentFile records
      push_log(task_id, 'log', 'Storing input files...');
      const conn = get_connection();
      const file_repo = conn.getRepository(AssessmentFile);
      const cached_files: CachedFile[] = [];

      // Helper to upload and persist a file
      const persist_file = async (file: Express.Multer.File, file_type_id: number) => {
        const storage_path = `${id}/${file.originalname}`;
        await storage_service.upload_file(
          settings.containers.assessment_files,
          storage_path,
          file.buffer
        );
        const record = await file_repo.save(
          file_repo.create({
            assessment_id: id,
            file_type_id,
            filename: file.originalname,
            storage_path,
            size_bytes: file.size,
          })
        );
        cached_files.push({
          id: record.id,
          file_type_id,
          filename: file.originalname,
          storage_path,
          size_bytes: file.size,
        });
      };

      await persist_file(ratio_file, 1); // Financial Ratio
      for (const pdf of pdf_files) {
        await persist_file(pdf, 2); // Audited Financial Statement
      }

      state.files = cached_files;
      state.status_id = 2; // In-progress

      // Download files to temp for processing
      const temp_paths: string[] = [];
      for (const cf of cached_files) {
        const temp_path = await storage_service.download_to_temp_file(
          settings.containers.assessment_files,
          cf.storage_path
        );
        temp_paths.push(temp_path);
      }

      // Stage 1: Parse Excel files to Markdown (Gemini doesn't accept Excel)
      const excel_exts = ['.xlsx', '.xlsm', '.xls'];
      const processed_paths: string[] = [];
      let parsed_markdown = '';

      for (const temp_path of temp_paths) {
        const ext = path.extname(temp_path).toLowerCase();
        if (excel_exts.includes(ext)) {
          push_log(task_id, 'stage', 'Parsing Excel file to Markdown...');
          push_log(task_id, 'log', `Parsing ${path.basename(temp_path)}...`);
          try {
            const markdown = await parse_document(temp_path);
            parsed_markdown += markdown + '\n\n';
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

      // Load all Assessment-type prompts from the set
      let instructions;
      try {
        const prompt_set_id = config.prompt_set || (await prompt_service.get_default_prompt_set())?.id;
        if (prompt_set_id) {
          instructions = await prompt_service.get_prompts_by_type(prompt_set_id, 1); // 1 = Assessment
        }
      } catch {
        logger.warn('Could not load prompt data, using empty instructions');
      }

      if (!instructions) {
        instructions = { sections: { default: 'Generate a financial condition assessment report.' } };
      }

      // Load example files
      const example_paths = config.pipeline_id ? await load_pipeline_files(config.pipeline_id, 1) : [];
      if (example_paths.length > 0) {
        push_log(task_id, 'log', `Loaded ${example_paths.length} example file(s)`);
      }

      // Generate report
      const gen_result = await generate_report({
        task_id,
        financial_data_paths: processed_paths,
        example_file_paths: example_paths,
        instructions,
        business_description: '',
        model: state.model_choice,
      });

      // Cleanup example temp files after generation
      for (const p of example_paths) {
        storage_service.cleanup_temp_file(p);
      }

      const generation_time_ms = Date.now() - generation_start;

      // Parse into sections
      const { sections: parsed_sections } = parse_report_html(gen_result.html);

      // Save sections to DB and create initial versions
      const section_repo = conn.getRepository(AssessmentSection);
      const version_repo = conn.getRepository(AssessmentSectionVersion);
      const cached_sections: CachedSection[] = [];

      for (const parsed of parsed_sections) {
        const section_id = uuidv4();
        const version_id = uuidv4();

        // Create section first (version FK references section)
        await section_repo.save(
          section_repo.create({
            id: section_id,
            assessment_id: id,
            sort_order: parsed.index,
            title: parsed.title,
            content: parsed.html,
            original_content: parsed.html,
            section_status_id: 1, // Pending
            active_version_id: null,
          })
        );

        // Create initial version
        await version_repo.save(
          version_repo.create({
            id: version_id,
            section_id,
            title: parsed.title,
            content: parsed.html,
            version_type_id: 1, // Initial
          })
        );

        // Set active_version_id now that version exists
        await section_repo.update(section_id, { active_version_id: version_id });

        cached_sections.push({
          id: section_id,
          sort_order: parsed.index,
          title: parsed.title,
          content: parsed.html,
          original_content: parsed.html,
          section_status_id: 1,
          active_version_id: version_id,
        });
      }

      state.sections = cached_sections;
      state.status_id = 2; // In-progress (review phase)

      // Update DB
      try {
        await conn.getRepository(Assessment).update(id, {
          status_id: 2,
          generated_at: new Date(),
          generation_time_ms,
          prompt_tokens: gen_result.usage_metadata?.prompt_tokens ?? null,
          completion_tokens: gen_result.usage_metadata?.completion_tokens ?? null,
          total_tokens: gen_result.usage_metadata?.total_tokens ?? null,
        });
      } catch (err) {
        logger.warn(`DB update failed: ${(err as Error).message}`);
      }

      push_log(task_id, 'log', `Report generated with ${cached_sections.length} sections`);

      // Run audit if pipeline config has audit enabled
      if (config.pipeline_id) {
        try {
          const pipeline = await conn.getRepository(Pipeline).findOne({ where: { id: config.pipeline_id } });
          if (pipeline?.audit) {
            const prompt_set_id = config.prompt_set || (await prompt_service.get_default_prompt_set())?.id;
            if (prompt_set_id) {
              const audit_criteria = await prompt_service.get_prompts_by_type(prompt_set_id, 2); // 2 = Audit
              if (audit_criteria) {
                push_log(task_id, 'log', 'Running audit review...');
                const audit_result = await audit_report(task_id, gen_result.html, parsed_markdown, audit_criteria, state.model_choice);
                const audit_repo = conn.getRepository(AssessmentAudit);
                await audit_repo.save(audit_repo.create({
                  assessment_id: id,
                  content: audit_result.html_report,
                  input_tokens: audit_result.input_tokens,
                  output_tokens: audit_result.output_tokens,
                }));
                push_log(task_id, 'log', 'Audit complete');
              } else {
                push_log(task_id, 'log', 'Audit skipped: no audit prompts in prompt set');
              }
            }
          }
        } catch (err) {
          logger.warn(`Audit failed for assessment ${id}: ${(err as Error).message}`);
          push_log(task_id, 'log', `Warning: Audit failed: ${(err as Error).message}`);
        }
      }

      push_log(task_id, 'complete', JSON.stringify({ sectionCount: cached_sections.length }));

      // Cleanup temp files (originals + any generated .md files)
      const all_temp_files = new Set([...temp_paths, ...processed_paths]);
      for (const temp_path of all_temp_files) {
        storage_service.cleanup_temp_file(temp_path);
      }
    } catch (err) {
      state.status_id = 3; // Failed
      throw err;
    }
  }

  get_status(id: string): { status_id: number; status_name: string; section_count: number; approved_count: number } | null {
    const state = active_assessments.get(id);
    if (!state) return null;

    const STATUS_NAMES: Record<number, string> = {
      1: 'Created',
      2: 'In-progress',
      3: 'Failed',
      4: 'Complete',
      5: 'Published',
    };

    return {
      status_id: state.status_id,
      status_name: STATUS_NAMES[state.status_id] || 'Unknown',
      section_count: state.sections.length,
      approved_count: state.sections.filter((s) => s.section_status_id === 2).length,
    };
  }

  get_sections(id: string): { sections: CachedSection[] } | null {
    const state = active_assessments.get(id);
    if (!state) return null;
    return { sections: state.sections };
  }

  async update_section(id: string, section_id: string, content: string): Promise<CachedSection | null> {
    const state = active_assessments.get(id);
    if (!state) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    // Create Edit version
    const conn = get_connection();
    const version_repo = conn.getRepository(AssessmentSectionVersion);
    const version_id = uuidv4();

    await version_repo.save(
      version_repo.create({
        id: version_id,
        section_id,
        title: section.title,
        content,
        version_type_id: 2, // Edit
      })
    );

    // Update section
    section.content = content;
    section.section_status_id = 3; // Edited
    section.active_version_id = version_id;

    await conn.getRepository(AssessmentSection).update(section_id, {
      content,
      section_status_id: 3,
      active_version_id: version_id,
    });

    return section;
  }

  async approve_section(id: string, section_id: string): Promise<CachedSection | null> {
    const state = active_assessments.get(id);
    if (!state) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    section.section_status_id = 2; // Approved

    await get_connection().getRepository(AssessmentSection).update(section_id, {
      section_status_id: 2,
    });

    return section;
  }

  async reset_section(id: string, section_id: string): Promise<CachedSection | null> {
    const state = active_assessments.get(id);
    if (!state) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    // Find the Initial version
    const conn = get_connection();
    const initial_version = await conn.getRepository(AssessmentSectionVersion).findOne({
      where: { section_id, version_type_id: 1 },
    });

    section.content = section.original_content;
    section.section_status_id = 1; // Pending
    section.active_version_id = initial_version?.id ?? section.active_version_id;

    await conn.getRepository(AssessmentSection).update(section_id, {
      content: section.original_content,
      section_status_id: 1,
      active_version_id: section.active_version_id,
    });

    // Deactivate any active chat for this section
    await this.deactivate_chat(section_id);

    return section;
  }

  async set_ai_proposal(id: string, section_id: string, proposed_content: string): Promise<string | null> {
    const state = active_assessments.get(id);
    if (!state) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    // Create AI Proposal version
    const conn = get_connection();
    const version_repo = conn.getRepository(AssessmentSectionVersion);
    const version_id = uuidv4();

    await version_repo.save(
      version_repo.create({
        id: version_id,
        section_id,
        title: section.title,
        content: proposed_content,
        version_type_id: 3, // AI Proposal
      })
    );

    state.pending_ai_proposals[section_id] = proposed_content;
    return version_id;
  }

  get_ai_proposal(id: string, section_id: string): string | null {
    const state = active_assessments.get(id);
    return state?.pending_ai_proposals[section_id] ?? null;
  }

  async accept_ai_proposal(id: string, section_id: string): Promise<CachedSection | null> {
    const state = active_assessments.get(id);
    if (!state) return null;

    const proposed = state.pending_ai_proposals[section_id];
    if (!proposed) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    // Find the latest AI Proposal version for this section
    const conn = get_connection();
    const proposal_version = await conn.getRepository(AssessmentSectionVersion).findOne({
      where: { section_id, version_type_id: 3 },
      order: { created_at: 'DESC' },
    });

    section.content = proposed;
    section.section_status_id = 3; // Edited
    section.active_version_id = proposal_version?.id ?? section.active_version_id;
    delete state.pending_ai_proposals[section_id];

    await conn.getRepository(AssessmentSection).update(section_id, {
      content: proposed,
      section_status_id: 3,
      active_version_id: section.active_version_id,
    });

    return section;
  }

  async approve_all(id: string): Promise<CachedSection[] | null> {
    const state = active_assessments.get(id);
    if (!state) return null;

    const conn = get_connection();
    const section_repo = conn.getRepository(AssessmentSection);

    for (const section of state.sections) {
      section.section_status_id = 2; // Approved
      await section_repo.update(section.id, { section_status_id: 2 });
    }

    return state.sections;
  }

  async publish(id: string): Promise<void> {
    const state = active_assessments.get(id);
    if (!state) throw new Error('Assessment not found');

    state.status_id = 5;
    await get_connection().getRepository(Assessment).update(id, {
      status_id: 5,
      finalized_at: new Date(),
    });

    destroy_log_queue(id);
  }

  /**
   * Generate report HTML on-the-fly from assessment sections.
   */
  async generate_download_html(id: string): Promise<{ html: string; filename: string } | null> {
    let sections: { sort_order: number; content: string }[];

    const state = active_assessments.get(id);
    if (state) {
      sections = state.sections;
    } else {
      // Load from DB
      const conn = get_connection();
      const db_sections = await conn.getRepository(AssessmentSection).find({
        where: { assessment_id: id },
        order: { sort_order: 'ASC' },
      });
      if (db_sections.length === 0) return null;
      sections = db_sections;
    }

    const assessment = await get_connection().getRepository(Assessment).findOne({ where: { id } });
    if (!assessment) return null;

    const html = sections
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(s => s.content)
      .join('\n');

    const filename = `${assessment.report_name || id}.html`;
    return { html, filename };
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
      return repo.find({ relations: ['files'], order: { created_at: 'DESC' } });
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
      const conn = get_connection();
      const repo = conn.getRepository(Assessment);
      const assessment = await repo.findOne({ where: { id }, relations: ['sections', 'files'] });
      if (!assessment) return false;

      // Load sections ordered by sort_order
      const db_sections = (assessment.sections || []).sort((a, b) => a.sort_order - b.sort_order);

      // Check for pending AI proposals (versions with type 3 that aren't active)
      const pending_ai_proposals: Record<string, string> = {};
      const version_repo = conn.getRepository(AssessmentSectionVersion);
      for (const section of db_sections) {
        const proposal = await version_repo.findOne({
          where: { section_id: section.id, version_type_id: 3 },
          order: { created_at: 'DESC' },
        });
        if (proposal && proposal.id !== section.active_version_id) {
          pending_ai_proposals[section.id] = proposal.content;
        }
      }

      active_assessments.set(id, {
        status_id: assessment.status_id,
        sections: db_sections.map(s => ({
          id: s.id,
          sort_order: s.sort_order,
          title: s.title,
          content: s.content,
          original_content: s.original_content,
          section_status_id: s.section_status_id,
          active_version_id: s.active_version_id,
        })),
        pending_ai_proposals,
        model_choice: assessment.model_choice || settings.default_model,
        report_name: assessment.report_name || '',
        prompt_set: assessment.prompt_set || '',
        pipeline_id: assessment.pipeline_id || null,
        files: (assessment.files || []).map(f => ({
          id: f.id,
          file_type_id: f.file_type_id,
          filename: f.filename,
          storage_path: f.storage_path,
          size_bytes: f.size_bytes,
        })),
      });

      return true;
    } catch {
      return false;
    }
  }

  /**
   * List all versions for a section, marking which is active.
   */
  async list_section_versions(
    assessment_id: string,
    section_id: string
  ): Promise<{ id: string; title: string; content: string; version_type_id: number; created_at: Date; is_active: boolean }[] | null> {
    const state = active_assessments.get(assessment_id);
    if (!state) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    const conn = get_connection();
    const versions = await conn.getRepository(AssessmentSectionVersion).find({
      where: { section_id },
      order: { created_at: 'ASC' },
    });

    return versions.map(v => ({
      id: v.id,
      title: v.title,
      content: v.content,
      version_type_id: v.version_type_id,
      created_at: v.created_at,
      is_active: v.id === section.active_version_id,
    }));
  }

  /**
   * Switch to a specific version — update section content + active_version_id.
   */
  async set_active_version(
    assessment_id: string,
    section_id: string,
    version_id: string
  ): Promise<CachedSection | null> {
    const state = active_assessments.get(assessment_id);
    if (!state) return null;

    const section = state.sections.find(s => s.id === section_id);
    if (!section) return null;

    const conn = get_connection();
    const version = await conn.getRepository(AssessmentSectionVersion).findOne({
      where: { id: version_id, section_id },
    });
    if (!version) return null;

    section.content = version.content;
    section.active_version_id = version_id;

    await conn.getRepository(AssessmentSection).update(section_id, {
      content: version.content,
      active_version_id: version_id,
    });

    return section;
  }
  // ── Chat Methods ──

  async get_or_create_active_chat(section_id: string): Promise<SectionChat> {
    const conn = get_connection();
    const chat_repo = conn.getRepository(SectionChat);

    const active = await chat_repo.findOne({
      where: { section_id, is_active: true },
    });
    if (active) return active;

    const chat = chat_repo.create({ section_id, is_active: true });
    return chat_repo.save(chat);
  }

  async get_chat_messages(chat_id: string): Promise<SectionChatMessage[]> {
    const conn = get_connection();
    return conn.getRepository(SectionChatMessage).find({
      where: { chat_id },
      order: { created_at: 'ASC' },
    });
  }

  async get_section_chats(section_id: string, active_only: boolean = true): Promise<SectionChat[]> {
    const conn = get_connection();
    const where: any = { section_id };
    if (active_only) where.is_active = true;

    return conn.getRepository(SectionChat).find({
      where,
      relations: ['messages'],
      order: { created_at: 'DESC' },
    });
  }

  async save_chat_message(
    chat_id: string,
    chat_role_id: number,
    content: string,
    version_id?: string | null,
    token_usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number } | null
  ): Promise<SectionChatMessage> {
    const conn = get_connection();
    const repo = conn.getRepository(SectionChatMessage);
    const message = repo.create({
      chat_id,
      chat_role_id,
      content,
      version_id: version_id ?? null,
      prompt_tokens: token_usage?.prompt_tokens ?? null,
      completion_tokens: token_usage?.completion_tokens ?? null,
      total_tokens: token_usage?.total_tokens ?? null,
    });
    return repo.save(message);
  }

  /**
   * Regenerate the report using the latest audit feedback, then optionally re-audit.
   */
  async regenerate_with_audit(id: string): Promise<string> {
    await this.resume_assessment(id);

    const conn = get_connection();
    const audit = await conn.getRepository(AssessmentAudit).findOne({
      where: { assessment_id: id },
      order: { created_at: 'DESC' },
    });
    if (!audit) throw Object.assign(new Error('No audit found for this assessment'), { status: 404 });

    // Reset log queue for SSE streaming
    destroy_log_queue(id);
    create_log_queue(id);

    // Fire-and-forget regeneration
    this.run_regeneration(id, audit.content).catch((err) => {
      logger.error(`Regeneration failed for ${id}: ${err.message}`);
      push_log(id, 'error', err.message);
      const state = active_assessments.get(id);
      if (state) state.status_id = 3;
      conn.getRepository(Assessment).update(id, { status_id: 3 }).catch(() => {});
    });

    return id;
  }

  private async run_regeneration(id: string, audit_html: string): Promise<void> {
    const state = active_assessments.get(id)!;
    const generation_start = Date.now();

    try {
      state.status_id = 2; // In-progress
      push_log(id, 'stage', JSON.stringify({ stage: 'regenerate', status: 'running' }));
      push_log(id, 'log', 'Starting report regeneration with audit feedback...');

      // Download stored files from Azure Blob
      const temp_paths: string[] = [];
      for (const cf of state.files) {
        const temp_path = await storage_service.download_to_temp_file(
          settings.containers.assessment_files,
          cf.storage_path
        );
        temp_paths.push(temp_path);
      }

      // Parse Excel files to Markdown
      const excel_exts = ['.xlsx', '.xlsm', '.xls'];
      const processed_paths: string[] = [];
      let parsed_markdown = '';

      for (const temp_path of temp_paths) {
        const ext = path.extname(temp_path).toLowerCase();
        if (excel_exts.includes(ext)) {
          push_log(id, 'log', `Parsing ${path.basename(temp_path)}...`);
          try {
            const markdown = await parse_document(temp_path);
            parsed_markdown += markdown + '\n\n';
            const md_path = temp_path.replace(/\.[^.]+$/, '.md');
            const fs = await import('fs');
            fs.writeFileSync(md_path, markdown, 'utf-8');
            processed_paths.push(md_path);
          } catch (err) {
            push_log(id, 'log', `Warning: Excel parse failed: ${(err as Error).message}. Skipping file.`);
          }
        } else {
          processed_paths.push(temp_path);
        }
      }

      if (processed_paths.length === 0) {
        throw new Error('No processable files after parsing stage');
      }

      // Load prompt instructions
      let instructions;
      try {
        const prompt_set_id = state.prompt_set || (await prompt_service.get_default_prompt_set())?.id;
        if (prompt_set_id) {
          instructions = await prompt_service.get_prompts_by_type(prompt_set_id, 1);
        }
      } catch {
        logger.warn('Could not load prompt data, using empty instructions');
      }
      if (!instructions) {
        instructions = { sections: { default: 'Generate a financial condition assessment report.' } };
      }

      // Load example files if pipeline
      const example_paths = state.pipeline_id ? await load_pipeline_files(state.pipeline_id, 1) : [];
      if (example_paths.length > 0) {
        push_log(id, 'log', `Loaded ${example_paths.length} example file(s)`);
      }

      // Generate report with audit feedback
      const gen_result = await generate_report({
        task_id: id,
        financial_data_paths: processed_paths,
        example_file_paths: example_paths,
        instructions,
        business_description: '',
        model: state.model_choice,
        audit_feedback: audit_html,
      });

      // Cleanup example temp files
      for (const p of example_paths) {
        storage_service.cleanup_temp_file(p);
      }

      const generation_time_ms = Date.now() - generation_start;

      // Delete existing sections, versions, chats from DB
      const conn = get_connection();
      const old_section_ids = state.sections.map(s => s.id);
      if (old_section_ids.length > 0) {
        for (const section_id of old_section_ids) {
          // Delete chat messages and chats
          const chats = await conn.getRepository(SectionChat).find({ where: { section_id } });
          for (const chat of chats) {
            await conn.getRepository(SectionChatMessage).delete({ chat_id: chat.id });
          }
          await conn.getRepository(SectionChat).delete({ section_id });
          // Delete versions
          await conn.getRepository(AssessmentSectionVersion).delete({ section_id });
        }
        // Delete sections
        await conn.getRepository(AssessmentSection).delete(old_section_ids);
      }

      // Parse new HTML into sections
      const { sections: parsed_sections } = parse_report_html(gen_result.html);

      // Create new sections and versions
      const section_repo = conn.getRepository(AssessmentSection);
      const version_repo = conn.getRepository(AssessmentSectionVersion);
      const cached_sections: CachedSection[] = [];

      for (const parsed of parsed_sections) {
        const section_id = uuidv4();
        const version_id = uuidv4();

        await section_repo.save(
          section_repo.create({
            id: section_id,
            assessment_id: id,
            sort_order: parsed.index,
            title: parsed.title,
            content: parsed.html,
            original_content: parsed.html,
            section_status_id: 1,
            active_version_id: null,
          })
        );

        await version_repo.save(
          version_repo.create({
            id: version_id,
            section_id,
            title: parsed.title,
            content: parsed.html,
            version_type_id: 4, // Regenerated
          })
        );

        await section_repo.update(section_id, { active_version_id: version_id });

        cached_sections.push({
          id: section_id,
          sort_order: parsed.index,
          title: parsed.title,
          content: parsed.html,
          original_content: parsed.html,
          section_status_id: 1,
          active_version_id: version_id,
        });
      }

      // Update in-memory cache
      state.sections = cached_sections;
      state.pending_ai_proposals = {};
      state.status_id = 2;

      // Update DB
      try {
        await conn.getRepository(Assessment).update(id, {
          status_id: 2,
          generated_at: new Date(),
          generation_time_ms,
          prompt_tokens: gen_result.usage_metadata?.prompt_tokens ?? null,
          completion_tokens: gen_result.usage_metadata?.completion_tokens ?? null,
          total_tokens: gen_result.usage_metadata?.total_tokens ?? null,
        });
      } catch (err) {
        logger.warn(`DB update failed: ${(err as Error).message}`);
      }

      push_log(id, 'log', `Report regenerated with ${cached_sections.length} sections`);

      // Re-run audit if pipeline has audit enabled
      if (state.pipeline_id) {
        try {
          const pipeline = await conn.getRepository(Pipeline).findOne({ where: { id: state.pipeline_id } });
          if (pipeline?.audit) {
            const prompt_set_id = state.prompt_set || (await prompt_service.get_default_prompt_set())?.id;
            if (prompt_set_id) {
              const audit_criteria = await prompt_service.get_prompts_by_type(prompt_set_id, 2);
              if (audit_criteria) {
                push_log(id, 'log', 'Running audit review on regenerated report...');
                const audit_result = await audit_report(id, gen_result.html, parsed_markdown, audit_criteria, state.model_choice);
                const audit_repo = conn.getRepository(AssessmentAudit);
                await audit_repo.save(audit_repo.create({
                  assessment_id: id,
                  content: audit_result.html_report,
                  input_tokens: audit_result.input_tokens,
                  output_tokens: audit_result.output_tokens,
                }));
                push_log(id, 'log', 'Audit complete');
              }
            }
          }
        } catch (err) {
          logger.warn(`Audit failed for assessment ${id}: ${(err as Error).message}`);
          push_log(id, 'log', `Warning: Audit failed: ${(err as Error).message}`);
        }
      }

      push_log(id, 'complete', JSON.stringify({ sectionCount: cached_sections.length }));

      // Cleanup temp files
      const all_temp_files = new Set([...temp_paths, ...processed_paths]);
      for (const temp_path of all_temp_files) {
        storage_service.cleanup_temp_file(temp_path);
      }
    } catch (err) {
      state.status_id = 3;
      throw err;
    }
  }

  async deactivate_chat(section_id: string): Promise<void> {
    const conn = get_connection();
    await conn.getRepository(SectionChat).update(
      { section_id, is_active: true },
      { is_active: false }
    );
  }
}

export const assessment_service = new AssessmentService();
