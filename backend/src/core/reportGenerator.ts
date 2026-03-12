import * as gemini_client from './geminiClient';
import { UsageMetadata } from './geminiClient';
import { build_report_prompt, PromptData } from './promptBuilder';
import { push_log } from '../services/logManager';
import logger from '../utils/logging';

export interface GenerateReportOptions {
  task_id: string;
  financial_data_paths: string[];
  example_file_paths?: string[];
  instructions: PromptData;
  synthesis_prompt?: PromptData;
  diagnostics_prompt?: PromptData;
  business_description?: string;
  model?: string;
  audit_feedback?: string;
}

export interface GenerateReportResult {
  html: string;
  usage_metadata: UsageMetadata | null;
}

/**
 * Generate a full HTML report using Gemini with few-shot examples.
 * Uploads financial data files, constructs prompt, and streams progress via SSE.
 */
export async function generate_report(options: GenerateReportOptions): Promise<GenerateReportResult> {
  const {
    task_id,
    financial_data_paths,
    example_file_paths = [],
    instructions,
    business_description,
    model,
    audit_feedback,
  } = options;

  const all_uploaded: gemini_client.UploadedFile[] = [];

  try {
    // Stage 1: Upload files to Gemini
    push_log(task_id, 'stage', JSON.stringify({ stage: 'upload', status: 'running' }));

    const uploaded_examples: gemini_client.UploadedFile[] = [];
    const uploaded_data: gemini_client.UploadedFile[] = [];

    if (example_file_paths.length > 0) {
      push_log(task_id, 'log', 'Uploading example reference files to Gemini...');
      for (const file_path of example_file_paths) {
        const uploaded = await gemini_client.upload_file(file_path);
        uploaded_examples.push(uploaded);
        all_uploaded.push(uploaded);
        push_log(task_id, 'log', `Uploaded example: ${file_path} (${uploaded.mime_type})`);
      }
    }

    push_log(task_id, 'log', 'Uploading financial data files to Gemini...');
    for (const file_path of financial_data_paths) {
      const uploaded = await gemini_client.upload_file(file_path);
      uploaded_data.push(uploaded);
      all_uploaded.push(uploaded);
      push_log(task_id, 'log', `Uploaded: ${file_path} (${uploaded.mime_type})`);
    }

    push_log(task_id, 'stage', JSON.stringify({ stage: 'upload', status: 'complete' }));

    // Stage 2: Build prompt
    push_log(task_id, 'stage', JSON.stringify({ stage: 'prompt', status: 'running' }));
    push_log(task_id, 'log', 'Building report generation prompt...');

    const prompt = build_report_prompt(
      instructions,
      '[Financial data uploaded as files below]',
      business_description || '',
      false // examples are handled via separate parts now
    );

    push_log(task_id, 'log', `Prompt assembled: ${prompt.length} characters`);
    push_log(task_id, 'stage', JSON.stringify({ stage: 'prompt', status: 'complete' }));

    // Stage 3: Generate report — build parts with clear labels
    push_log(task_id, 'stage', JSON.stringify({ stage: 'generate', status: 'running' }));
    push_log(task_id, 'log', 'Generating report with Gemini...');

    const parts: any[] = [];

    // Example files first, clearly labelled
    if (uploaded_examples.length > 0) {
      parts.push({ text: '## Reference Examples\nThe following files are REFERENCE EXAMPLES only. They show the expected report format and style for a DIFFERENT company. Do NOT use their company name, data, or content in your output.' });
      for (const file of uploaded_examples) {
        parts.push({ fileData: { fileUri: file.uri, mimeType: file.mime_type } });
      }
      parts.push({ text: '## End of Reference Examples\n\nThe files below are the ACTUAL input data for the company you must generate the report for.' });
    }

    // Actual financial data files
    for (const file of uploaded_data) {
      parts.push({ fileData: { fileUri: file.uri, mimeType: file.mime_type } });
    }

    // Prompt text — append audit feedback if provided
    let final_prompt = prompt;
    if (audit_feedback) {
      final_prompt += `\n\n## Previous Audit Feedback\nThe following is an audit review of a previous version of this report.\nAddress ALL issues identified below in your regenerated report:\n\n${audit_feedback}\n\n## Your Task\nRegenerate the report, addressing all audit feedback above.`;
    }
    parts.push({ text: final_prompt });

    const result = await gemini_client.generate_content_parts(parts, {
      model,
      temperature: 0.3,
      max_output_tokens: 65536,
    });

    push_log(task_id, 'log', `Report generated: ${result.text.length} characters`);
    push_log(task_id, 'stage', JSON.stringify({ stage: 'generate', status: 'complete' }));

    // Extract HTML from response (strip markdown code fences if present)
    const cleaned_html = extract_html(result.text);

    return { html: cleaned_html, usage_metadata: result.usage_metadata };
  } finally {
    // Always cleanup uploaded files
    if (all_uploaded.length > 0) {
      push_log(task_id, 'log', 'Cleaning up uploaded files...');
      await gemini_client.cleanup_files(all_uploaded.map(f => f.uri));
    }
  }
}

/**
 * Extract HTML content from Gemini response, stripping markdown code fences.
 */
function extract_html(text: string): string {
  // Remove ```html ... ``` wrapping if present
  const html_match = text.match(/```html\s*([\s\S]*?)\s*```/);
  if (html_match) {
    return html_match[1].trim();
  }

  // Remove generic ``` wrapping
  const generic_match = text.match(/```\s*([\s\S]*?)\s*```/);
  if (generic_match && generic_match[1].trim().startsWith('<')) {
    return generic_match[1].trim();
  }

  return text.trim();
}
