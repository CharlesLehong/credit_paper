import * as geminiClient from './geminiClient';
import { buildReportPrompt, PromptData } from './promptBuilder';
import { pushLog } from '../services/logManager';
import logger from '../utils/logging';

export interface GenerateReportOptions {
  taskId: string;
  financialDataPaths: string[];
  instructions: PromptData;
  synthesisPrompt?: PromptData;
  diagnosticsPrompt?: PromptData;
  businessDescription?: string;
  fewShotExamples?: { input: string; output: string }[];
  model?: string;
}

/**
 * Generate a full HTML report using Gemini with few-shot examples.
 * Uploads financial data files, constructs prompt, and streams progress via SSE.
 */
export async function generateReport(options: GenerateReportOptions): Promise<string> {
  const {
    taskId,
    financialDataPaths,
    instructions,
    businessDescription,
    fewShotExamples,
    model,
  } = options;

  const uploadedUris: string[] = [];

  try {
    // Stage 1: Upload files to Gemini
    pushLog(taskId, 'stage', JSON.stringify({ stage: 'upload', status: 'running' }));
    pushLog(taskId, 'log', 'Uploading financial data files to Gemini...');

    for (const filePath of financialDataPaths) {
      const uri = await geminiClient.uploadFile(filePath);
      uploadedUris.push(uri);
      pushLog(taskId, 'log', `Uploaded: ${filePath}`);
    }

    pushLog(taskId, 'stage', JSON.stringify({ stage: 'upload', status: 'complete' }));

    // Stage 2: Build prompt
    pushLog(taskId, 'stage', JSON.stringify({ stage: 'prompt', status: 'running' }));
    pushLog(taskId, 'log', 'Building report generation prompt...');

    // Read financial data as text for prompt context
    const financialDataText = uploadedUris.length > 0
      ? '[Financial data uploaded as files to Gemini]'
      : '[No financial data files]';

    const prompt = buildReportPrompt(
      instructions,
      financialDataText,
      businessDescription || '',
      fewShotExamples
    );

    pushLog(taskId, 'log', `Prompt assembled: ${prompt.length} characters`);
    pushLog(taskId, 'stage', JSON.stringify({ stage: 'prompt', status: 'complete' }));

    // Stage 3: Generate report
    pushLog(taskId, 'stage', JSON.stringify({ stage: 'generate', status: 'running' }));
    pushLog(taskId, 'log', 'Generating report with Gemini...');

    const reportHtml = await geminiClient.generateContent(prompt, uploadedUris, {
      model,
      temperature: 0.3,
      maxOutputTokens: 65536,
    });

    pushLog(taskId, 'log', `Report generated: ${reportHtml.length} characters`);
    pushLog(taskId, 'stage', JSON.stringify({ stage: 'generate', status: 'complete' }));

    // Extract HTML from response (strip markdown code fences if present)
    const cleanedHtml = extractHtml(reportHtml);

    return cleanedHtml;
  } finally {
    // Always cleanup uploaded files
    if (uploadedUris.length > 0) {
      pushLog(taskId, 'log', 'Cleaning up uploaded files...');
      await geminiClient.cleanupFiles(uploadedUris);
    }
  }
}

/**
 * Extract HTML content from Gemini response, stripping markdown code fences.
 */
function extractHtml(text: string): string {
  // Remove ```html ... ``` wrapping if present
  const htmlMatch = text.match(/```html\s*([\s\S]*?)\s*```/);
  if (htmlMatch) {
    return htmlMatch[1].trim();
  }

  // Remove generic ``` wrapping
  const genericMatch = text.match(/```\s*([\s\S]*?)\s*```/);
  if (genericMatch && genericMatch[1].trim().startsWith('<')) {
    return genericMatch[1].trim();
  }

  return text.trim();
}
