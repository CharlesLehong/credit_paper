import * as gemini_client from './geminiClient';
import { UsageMetadata } from './geminiClient';
import { build_report_prompt, PromptData } from './promptBuilder';
import { push_log } from '../services/logManager';
import logger from '../utils/logging';

export interface GenerateReportOptions {
  task_id: string;
  financial_data_paths: string[];
  instructions: PromptData;
  synthesis_prompt?: PromptData;
  diagnostics_prompt?: PromptData;
  business_description?: string;
  few_shot_examples?: { input: string; output: string }[];
  model?: string;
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
    instructions,
    business_description,
    few_shot_examples,
    model,
  } = options;

  const uploaded_files: gemini_client.UploadedFile[] = [];

  try {
    // Stage 1: Upload files to Gemini
    push_log(task_id, 'stage', JSON.stringify({ stage: 'upload', status: 'running' }));
    push_log(task_id, 'log', 'Uploading financial data files to Gemini...');

    for (const file_path of financial_data_paths) {
      const uploaded = await gemini_client.upload_file(file_path);
      uploaded_files.push(uploaded);
      push_log(task_id, 'log', `Uploaded: ${file_path} (${uploaded.mime_type})`);
    }

    push_log(task_id, 'stage', JSON.stringify({ stage: 'upload', status: 'complete' }));

    // Stage 2: Build prompt
    push_log(task_id, 'stage', JSON.stringify({ stage: 'prompt', status: 'running' }));
    push_log(task_id, 'log', 'Building report generation prompt...');

    // Read financial data as text for prompt context
    const financial_data_text = uploaded_files.length > 0
      ? '[Financial data uploaded as files to Gemini]'
      : '[No financial data files]';

    const prompt = build_report_prompt(
      instructions,
      financial_data_text,
      business_description || '',
      few_shot_examples
    );

    push_log(task_id, 'log', `Prompt assembled: ${prompt.length} characters`);
    push_log(task_id, 'stage', JSON.stringify({ stage: 'prompt', status: 'complete' }));

    // Stage 3: Generate report
    push_log(task_id, 'stage', JSON.stringify({ stage: 'generate', status: 'running' }));
    push_log(task_id, 'log', 'Generating report with Gemini...');

    const result = await gemini_client.generate_content(prompt, uploaded_files, {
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
    if (uploaded_files.length > 0) {
      push_log(task_id, 'log', 'Cleaning up uploaded files...');
      await gemini_client.cleanup_files(uploaded_files.map(f => f.uri));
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
