import * as fs from 'fs';
import * as path from 'path';
import { settings } from '../config/settings';
import logger from '../utils/logging';

let ai: any = null;
let GoogleGenAIClass: any = null;

async function loadGenAI(): Promise<void> {
  if (!GoogleGenAIClass) {
    const mod = await import('@google/genai');
    GoogleGenAIClass = mod.GoogleGenAI;
  }
}

async function getAI(): Promise<any> {
  if (!ai) {
    if (!settings.googleApiKey) {
      throw new Error('GOOGLE_API_KEY is not configured');
    }
    await loadGenAI();
    ai = new GoogleGenAIClass({ apiKey: settings.googleApiKey });
  }
  return ai;
}

/**
 * Upload a file to Gemini's file API with retries.
 * Returns the file URI for use in generateContent.
 */
export async function uploadFile(
  filePath: string,
  mimeType?: string
): Promise<string> {
  const client = await getAI();
  const detectedMime = mimeType || detectMimeType(filePath);
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= settings.geminiUploadRetries; attempt++) {
    try {
      logger.info(`Uploading ${path.basename(filePath)} to Gemini (attempt ${attempt})`);
      const response = await client.files.upload({
        file: filePath,
        config: { mimeType: detectedMime },
      });

      if (!response.uri) {
        throw new Error('Upload succeeded but no URI returned');
      }

      // Poll until file is ACTIVE
      const uri = response.uri;
      const name = response.name!;
      const startTime = Date.now();
      while (Date.now() - startTime < settings.geminiUploadTimeout) {
        const fileInfo = await client.files.get({ name });
        if (fileInfo.state === 'ACTIVE') {
          logger.info(`File ${path.basename(filePath)} is ACTIVE: ${uri}`);
          return uri;
        }
        if (fileInfo.state === 'FAILED') {
          throw new Error(`File processing failed for ${path.basename(filePath)}`);
        }
        await sleep(2000);
      }
      throw new Error(`Timeout waiting for file ${path.basename(filePath)} to become ACTIVE`);
    } catch (err) {
      lastError = err as Error;
      logger.warn(`Upload attempt ${attempt} failed: ${lastError.message}`);
      if (attempt < settings.geminiUploadRetries) {
        await sleep(2000 * attempt);
      }
    }
  }

  throw lastError || new Error('Upload failed after all retries');
}

/**
 * Generate content using Gemini.
 */
export async function generateContent(
  prompt: string,
  fileUris?: string[],
  options?: {
    model?: string;
    temperature?: number;
    maxOutputTokens?: number;
    systemInstruction?: string;
  }
): Promise<string> {
  const client = await getAI();
  const modelName = options?.model || settings.defaultModel;

  const parts: any[] = [];

  // Add file references
  if (fileUris) {
    for (const uri of fileUris) {
      parts.push({ fileData: { fileUri: uri, mimeType: 'application/octet-stream' } });
    }
  }

  // Add text prompt
  parts.push({ text: prompt });

  const config: any = {};
  if (options?.temperature !== undefined) config.temperature = options.temperature;
  if (options?.maxOutputTokens) config.maxOutputTokens = options.maxOutputTokens;
  if (options?.systemInstruction) config.systemInstruction = options.systemInstruction;

  logger.info(`Generating content with ${modelName}`);
  const response = await client.models.generateContent({
    model: modelName,
    contents: [{ role: 'user', parts }],
    config,
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  return text;
}

/**
 * Delete a previously uploaded file from Gemini.
 */
export async function deleteFile(fileUri: string): Promise<void> {
  try {
    const client = await getAI();
    // Extract file name from URI
    const match = fileUri.match(/files\/(.+)/);
    if (match) {
      await client.files.delete({ name: `files/${match[1]}` });
      logger.debug(`Deleted Gemini file: ${fileUri}`);
    }
  } catch (err) {
    logger.warn(`Failed to delete Gemini file ${fileUri}: ${(err as Error).message}`);
  }
}

/**
 * Cleanup multiple uploaded files.
 */
export async function cleanupFiles(fileUris: string[]): Promise<void> {
  await Promise.allSettled(fileUris.map((uri) => deleteFile(uri)));
}

function detectMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.xls': 'application/vnd.ms-excel',
    '.xlsm': 'application/vnd.ms-excel.sheet.macroEnabled.12',
    '.csv': 'text/csv',
    '.md': 'text/markdown',
    '.txt': 'text/plain',
    '.html': 'text/html',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
  };
  return mimeMap[ext] || 'application/octet-stream';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
