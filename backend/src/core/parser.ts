import * as fs from 'fs';
import * as path from 'path';
import { settings } from '../config/settings';
import logger from '../utils/logging';

/**
 * Parse a document (PDF or Excel) to Markdown using LlamaParse.
 */
export async function parseDocument(filePath: string): Promise<string> {
  if (!settings.llamaParseApiKey) {
    throw new Error('LLAMAPARSE_API_KEY is not configured');
  }

  const ext = path.extname(filePath).toLowerCase();
  logger.info(`Parsing ${path.basename(filePath)} with LlamaParse`);

  const { LlamaParseReader } = await import('llamaindex');
  const reader = new LlamaParseReader({
    apiKey: settings.llamaParseApiKey,
    resultType: 'markdown',
  });

  const documents = await reader.loadData(filePath);

  if (!documents || documents.length === 0) {
    throw new Error(`LlamaParse returned no content for ${path.basename(filePath)}`);
  }

  const markdown = documents.map((doc) => doc.text).join('\n\n---\n\n');
  logger.info(`Parsed ${path.basename(filePath)}: ${markdown.length} characters`);

  return markdown;
}

/**
 * Parse multiple documents and return combined markdown.
 */
export async function parseDocuments(
  filePaths: string[]
): Promise<{ filename: string; markdown: string }[]> {
  const results: { filename: string; markdown: string }[] = [];

  for (const filePath of filePaths) {
    try {
      const markdown = await parseDocument(filePath);
      results.push({ filename: path.basename(filePath), markdown });
    } catch (err) {
      logger.error(`Failed to parse ${filePath}: ${(err as Error).message}`);
      results.push({ filename: path.basename(filePath), markdown: `[Parse error: ${(err as Error).message}]` });
    }
  }

  return results;
}
