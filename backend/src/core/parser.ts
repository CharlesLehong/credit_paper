import * as fs from 'fs';
import * as path from 'path';
import { settings } from '../config/settings';
import logger from '../utils/logging';

/**
 * Parse a document (PDF or Excel) to Markdown using LlamaParse.
 */
export async function parse_document(file_path: string): Promise<string> {
  if (!settings.llama_parse_api_key) {
    throw new Error('LLAMAPARSE_API_KEY is not configured');
  }

  const ext = path.extname(file_path).toLowerCase();
  logger.info(`Parsing ${path.basename(file_path)} with LlamaParse`);

  const { LlamaParseReader } = await import('llamaindex');
  const reader = new LlamaParseReader({
    apiKey: settings.llama_parse_api_key,
    resultType: 'markdown',
  });

  const documents = await reader.loadData(file_path);

  if (!documents || documents.length === 0) {
    throw new Error(`LlamaParse returned no content for ${path.basename(file_path)}`);
  }

  const markdown = documents.map((doc) => doc.text).join('\n\n---\n\n');
  logger.info(`Parsed ${path.basename(file_path)}: ${markdown.length} characters`);

  return markdown;
}

/**
 * Parse multiple documents and return combined markdown.
 */
export async function parse_documents(
  file_paths: string[]
): Promise<{ filename: string; markdown: string }[]> {
  const results: { filename: string; markdown: string }[] = [];

  for (const file_path of file_paths) {
    try {
      const markdown = await parse_document(file_path);
      results.push({ filename: path.basename(file_path), markdown });
    } catch (err) {
      logger.error(`Failed to parse ${file_path}: ${(err as Error).message}`);
      results.push({ filename: path.basename(file_path), markdown: `[Parse error: ${(err as Error).message}]` });
    }
  }

  return results;
}
