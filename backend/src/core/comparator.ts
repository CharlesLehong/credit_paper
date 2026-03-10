import * as gemini_client from './geminiClient';
import { build_comparison_prompt } from './promptBuilder';
import { push_log } from '../services/logManager';
import logger from '../utils/logging';

export interface ComparisonResult {
  html_report: string;
  similarities: string[];
  differences: string[];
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
    similarities: [],
    differences: [],
  };
}

function extract_html(text: string): string {
  const match = text.match(/```html\s*([\s\S]*?)\s*```/);
  return match ? match[1].trim() : text.trim();
}
