import * as geminiClient from './geminiClient';
import { buildAuditPrompt, PromptData } from './promptBuilder';
import { pushLog } from '../services/logManager';
import logger from '../utils/logging';

export interface AuditCategory {
  category: string;
  score: number;
  maxScore: number;
  comments: string;
}

export interface AuditResult {
  categories: AuditCategory[];
  overallScore: number;
  summary: string;
  htmlReport: string;
}

/**
 * Perform an LLM audit review of a generated report against 8 categories.
 */
export async function auditReport(
  taskId: string,
  reportHtml: string,
  financialData: string,
  auditCriteria: PromptData,
  model?: string
): Promise<AuditResult> {
  pushLog(taskId, 'stage', JSON.stringify({ stage: 'audit', status: 'running' }));
  pushLog(taskId, 'log', 'Starting audit review...');

  const prompt = buildAuditPrompt(auditCriteria, reportHtml, financialData);

  const response = await geminiClient.generateContent(prompt, undefined, {
    model,
    temperature: 0.2,
    maxOutputTokens: 32768,
  });

  pushLog(taskId, 'log', 'Audit review complete');
  pushLog(taskId, 'stage', JSON.stringify({ stage: 'audit', status: 'complete' }));

  // Parse audit response - expect HTML with structured categories
  return {
    categories: [],
    overallScore: 0,
    summary: 'Audit complete',
    htmlReport: extractHtml(response),
  };
}

function extractHtml(text: string): string {
  const match = text.match(/```html\s*([\s\S]*?)\s*```/);
  return match ? match[1].trim() : text.trim();
}
