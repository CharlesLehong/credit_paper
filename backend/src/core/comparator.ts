import * as geminiClient from './geminiClient';
import { buildComparisonPrompt } from './promptBuilder';
import { pushLog } from '../services/logManager';
import logger from '../utils/logging';

export interface ComparisonResult {
  htmlReport: string;
  similarities: string[];
  differences: string[];
}

/**
 * Compare a human-written report against an LLM-generated report.
 */
export async function compareReports(
  taskId: string,
  humanReport: string,
  llmReport: string,
  model?: string
): Promise<ComparisonResult> {
  pushLog(taskId, 'stage', JSON.stringify({ stage: 'compare', status: 'running' }));
  pushLog(taskId, 'log', 'Starting report comparison...');

  const prompt = buildComparisonPrompt(humanReport, llmReport);

  const response = await geminiClient.generateContent(prompt, undefined, {
    model,
    temperature: 0.2,
    maxOutputTokens: 32768,
  });

  pushLog(taskId, 'log', 'Comparison complete');
  pushLog(taskId, 'stage', JSON.stringify({ stage: 'compare', status: 'complete' }));

  const htmlReport = extractHtml(response);

  return {
    htmlReport,
    similarities: [],
    differences: [],
  };
}

function extractHtml(text: string): string {
  const match = text.match(/```html\s*([\s\S]*?)\s*```/);
  return match ? match[1].trim() : text.trim();
}
