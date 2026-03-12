import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { get_connection } from '../config/database';
import { PipelineFile } from '../entities/pipeline';
import logger from '../utils/logging';

export interface PromptData {
  sections: Record<string, string>;
}

/**
 * Assemble a full prompt string from prompt sections.
 * Sections are concatenated in order, separated by double newlines.
 */
export function assemble_prompt(prompt_data: PromptData): string {
  const parts: string[] = [];

  for (const [key, content] of Object.entries(prompt_data.sections)) {
    if (content && content.trim()) {
      parts.push(content.trim());
    }
  }

  const assembled = parts.join('\n\n');
  logger.debug(`Assembled prompt: ${assembled.length} characters from ${Object.keys(prompt_data.sections).length} sections`);
  return assembled;
}

/**
 * Build the full report generation prompt.
 * When example files are uploaded alongside financial data, includes a reference note.
 */
export function build_report_prompt(
  instructions: PromptData,
  financial_data: string,
  business_description: string,
  has_examples: boolean = false
): string {
  const parts: string[] = [];

  // System instructions
  parts.push(assemble_prompt(instructions));

  // Reference examples note (files are uploaded separately to Gemini)
  if (has_examples) {
    parts.push('\n## Reference Examples\n');
    parts.push('Example reports and their source financial data have been uploaded as reference files.');
    parts.push('Use these as guidance for the expected report format and style.');
  }

  // Actual input
  parts.push('\n## Financial Data\n');
  parts.push(financial_data);

  if (business_description) {
    parts.push('\n## Business Description\n');
    parts.push(business_description);
  }

  parts.push('\n## Your Task\n');
  parts.push('Generate the Financial Condition Assessment Report based on the above data and instructions.');

  return parts.join('\n\n');
}

/**
 * Build the audit prompt.
 */
export function build_audit_prompt(
  audit_criteria: PromptData,
  report_html: string,
  financial_data: string
): string {
  const parts: string[] = [];

  parts.push(assemble_prompt(audit_criteria));
  parts.push('\n## Report to Audit\n');
  parts.push(report_html);
  parts.push('\n## Source Financial Data\n');
  parts.push(financial_data);
  parts.push('\n## Your Task\n');
  parts.push('Audit the above report against the criteria and provide your assessment for each category.');

  return parts.join('\n\n');
}

/**
 * Build the comparison prompt.
 */
export function build_comparison_prompt(
  human_report: string,
  llm_report: string
): string {
  return `## Human Report\n\n${human_report}\n\n## LLM Report\n\n${llm_report}\n\n## Your Task\n\nCompare the two reports above. Identify differences in structure, content accuracy, tone, and completeness. Provide a detailed comparison report in HTML format.`;
}

/**
 * Load pipeline files from DB to temp files.
 * Returns array of temp file paths (both .md and .pdf files).
 */
export async function load_pipeline_files(pipeline_id: string, file_type_id?: number): Promise<string[]> {
  try {
    const repo = get_connection().getRepository(PipelineFile);
    const where: any = { pipeline_id };
    if (file_type_id !== undefined) where.file_type_id = file_type_id;
    const files = await repo.find({ where });

    if (files.length === 0) return [];

    const temp_paths: string[] = [];

    for (const file of files) {
      try {
        const ext = path.extname(file.filename);
        const temp_path = path.join(os.tmpdir(), `${uuidv4()}${ext}`);
        fs.writeFileSync(temp_path, file.file_data);
        temp_paths.push(temp_path);
      } catch (err) {
        logger.warn(`Failed to write pipeline file ${file.filename} to temp: ${(err as Error).message}`);
      }
    }

    return temp_paths;
  } catch (err) {
    logger.warn(`Failed to load pipeline files: ${(err as Error).message}`);
    return [];
  }
}
