import * as gemini_client from './geminiClient';
import { build_comparison_prompt } from './promptBuilder';
import { push_log } from '../services/logManager';
import logger from '../utils/logging';

export interface ComparisonResult {
  html_report: string;
  input_tokens: number | null;
  output_tokens: number | null;
}

/**
 * Compare a human-written report against an LLM-generated report.
 */
export async function compare_reports(
  task_id: string,
  human_report: string,
  llm_report: string,
  model?: string
): Promise<ComparisonResult> {
  push_log(task_id, 'stage', JSON.stringify({ stage: 'compare', status: 'running' }));
  push_log(task_id, 'log', 'Starting report comparison...');

  const prompt = build_comparison_prompt(human_report, llm_report);

  const result = await gemini_client.generate_content(prompt, undefined, {
    model,
    temperature: 0.2,
    max_output_tokens: 32768,
  });

  push_log(task_id, 'log', 'Comparison complete');
  push_log(task_id, 'stage', JSON.stringify({ stage: 'compare', status: 'complete' }));

  const html_report = extract_html(result.text);

  return {
    html_report,
    input_tokens: result.usage_metadata?.prompt_tokens ?? null,
    output_tokens: result.usage_metadata?.completion_tokens ?? null,
  };
}

/**
 * Compare a human-written PDF report against an LLM-generated HTML report.
 * Uploads the PDF directly to Gemini (native PDF support) — no LlamaParse needed.
 */
export async function compare_reports_with_pdf(
  task_id: string,
  human_pdf_path: string,
  llm_report_html: string,
  model?: string
): Promise<ComparisonResult> {
  push_log(task_id, 'log', 'Uploading human report PDF to Gemini...');

  const uploaded = await gemini_client.upload_file(human_pdf_path);

  try {
    push_log(task_id, 'log', 'Comparing reports...');

    const parts: any[] = [
      { text: '## Human Report (PDF)\nThe following PDF is the human-written report:' },
      { fileData: { fileUri: uploaded.uri, mimeType: uploaded.mime_type } },
      { text: `## LLM-Generated Report\n\n${llm_report_html}` },
      { text: '## Your Task\n\nCompare the two reports above. Identify differences in structure, content accuracy, tone, and completeness. Provide a detailed comparison report in HTML format.' },
    ];

    const result = await gemini_client.generate_content_parts(parts, {
      model,
      temperature: 0.2,
      max_output_tokens: 32768,
    });

    push_log(task_id, 'log', 'Comparison complete');

    const html_report = extract_html(result.text);

    return {
      html_report,
      input_tokens: result.usage_metadata?.prompt_tokens ?? null,
      output_tokens: result.usage_metadata?.completion_tokens ?? null,
    };
  } finally {
    await gemini_client.cleanup_files([uploaded.uri]);
  }
}

function extract_html(text: string): string {
  const match = text.match(/```html\s*([\s\S]*?)\s*```/);
  return match ? match[1].trim() : text.trim();
}
