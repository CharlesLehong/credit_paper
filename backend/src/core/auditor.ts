import * as gemini_client from './geminiClient';
import { build_audit_prompt, PromptData } from './promptBuilder';
import { push_log } from '../services/logManager';
import logger from '../utils/logging';

export interface AuditCategory {
  category: string;
  score: number;
  max_score: number;
  comments: string;
}

export interface AuditResult {
  categories: AuditCategory[];
  overall_score: number;
  summary: string;
  html_report: string;
  input_tokens: number | null;
  output_tokens: number | null;
}

/**
 * Perform an LLM audit review of a generated report against 8 categories.
 */
export async function audit_report(
  task_id: string,
  report_html: string,
  financial_data: string,
  audit_criteria: PromptData,
  model?: string
): Promise<AuditResult> {
  push_log(task_id, 'stage', JSON.stringify({ stage: 'audit', status: 'running' }));
  push_log(task_id, 'log', 'Starting audit review...');

  const prompt = build_audit_prompt(audit_criteria, report_html, financial_data);

  const result = await gemini_client.generate_content(prompt, undefined, {
    model,
    temperature: 0.2,
    max_output_tokens: 32768,
  });

  push_log(task_id, 'log', 'Audit review complete');
  push_log(task_id, 'stage', JSON.stringify({ stage: 'audit', status: 'complete' }));

  // Parse audit response - expect HTML with structured categories
  return {
    categories: [],
    overall_score: 0,
    summary: 'Audit complete',
    html_report: extract_html(result.text),
    input_tokens: result.usage_metadata?.prompt_tokens ?? null,
    output_tokens: result.usage_metadata?.completion_tokens ?? null,
  };
}

function extract_html(text: string): string {
  const match = text.match(/```html\s*([\s\S]*?)\s*```/);
  return match ? match[1].trim() : text.trim();
}
