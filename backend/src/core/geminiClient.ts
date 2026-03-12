import * as fs from 'fs';
import * as path from 'path';
import { settings } from '../config/settings';
import logger from '../utils/logging';

let ai: any = null;
let google_gen_ai_class: any = null;

async function load_gen_ai(): Promise<void> {
  if (!google_gen_ai_class) {
    const mod = await import('@google/genai');
    google_gen_ai_class = mod.GoogleGenAI;
  }
}

async function get_ai(): Promise<any> {
  if (!ai) {
    if (!settings.google_api_key) {
      throw new Error('GOOGLE_API_KEY is not configured');
    }
    await load_gen_ai();
    ai = new google_gen_ai_class({ apiKey: settings.google_api_key });
  }
  return ai;
}

/**
 * Upload a file to Gemini's file API with retries.
 * Returns the file URI for use in generate_content.
 */
export interface UploadedFile {
  uri: string;
  mime_type: string;
}

export async function upload_file(
  file_path: string,
  mime_type?: string
): Promise<UploadedFile> {
  const client = await get_ai();
  const detected_mime = mime_type || detect_mime_type(file_path);
  let last_error: Error | null = null;

  for (let attempt = 1; attempt <= settings.gemini_upload_retries; attempt++) {
    try {
      logger.info(`Uploading ${path.basename(file_path)} to Gemini (attempt ${attempt}, mime: ${detected_mime})`);
      const response = await client.files.upload({
        file: file_path,
        config: { mimeType: detected_mime },
      });

      if (!response.uri) {
        throw new Error('Upload succeeded but no URI returned');
      }

      // Poll until file is ACTIVE
      const uri = response.uri;
      const name = response.name!;
      const start_time = Date.now();
      while (Date.now() - start_time < settings.gemini_upload_timeout) {
        const file_info = await client.files.get({ name });
        if (file_info.state === 'ACTIVE') {
          logger.info(`File ${path.basename(file_path)} is ACTIVE: ${uri}`);
          return { uri, mime_type: detected_mime };
        }
        if (file_info.state === 'FAILED') {
          throw new Error(`File processing failed for ${path.basename(file_path)}`);
        }
        await sleep(2000);
      }
      throw new Error(`Timeout waiting for file ${path.basename(file_path)} to become ACTIVE`);
    } catch (err) {
      last_error = err as Error;
      logger.warn(`Upload attempt ${attempt} failed: ${last_error.message}`);
      if (attempt < settings.gemini_upload_retries) {
        await sleep(2000 * attempt);
      }
    }
  }

  throw last_error || new Error('Upload failed after all retries');
}

export interface UsageMetadata {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface GenerateContentResult {
  text: string;
  usage_metadata: UsageMetadata | null;
}

/**
 * Generate content using Gemini.
 */
export async function generate_content(
  prompt: string,
  files?: UploadedFile[],
  options?: {
    model?: string;
    temperature?: number;
    max_output_tokens?: number;
    system_instruction?: string;
  }
): Promise<GenerateContentResult> {
  const client = await get_ai();
  const model_name = options?.model || settings.default_model;

  const parts: any[] = [];

  // Add file references with correct MIME types
  if (files) {
    for (const file of files) {
      parts.push({ fileData: { fileUri: file.uri, mimeType: file.mime_type } });
    }
  }

  // Add text prompt
  parts.push({ text: prompt });

  const config: any = {};
  if (options?.temperature !== undefined) config.temperature = options.temperature;
  if (options?.max_output_tokens) config.maxOutputTokens = options.max_output_tokens;
  if (options?.system_instruction) config.systemInstruction = options.system_instruction;

  logger.info(`Generating content with ${model_name}`);
  const response = await client.models.generateContent({
    model: model_name,
    contents: [{ role: 'user', parts }],
    config,
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  let usage_metadata: UsageMetadata | null = null;
  if (response.usageMetadata) {
    usage_metadata = {
      prompt_tokens: response.usageMetadata.promptTokenCount ?? 0,
      completion_tokens: response.usageMetadata.candidatesTokenCount ?? 0,
      total_tokens: response.usageMetadata.totalTokenCount ?? 0,
    };
  }

  return { text, usage_metadata };
}

/**
 * Generate content using Gemini with pre-built parts array.
 * Allows callers to interleave text and file parts with explicit labels.
 */
export async function generate_content_parts(
  parts: any[],
  options?: {
    model?: string;
    temperature?: number;
    max_output_tokens?: number;
    system_instruction?: string;
  }
): Promise<GenerateContentResult> {
  const client = await get_ai();
  const model_name = options?.model || settings.default_model;

  const config: any = {};
  if (options?.temperature !== undefined) config.temperature = options.temperature;
  if (options?.max_output_tokens) config.maxOutputTokens = options.max_output_tokens;
  if (options?.system_instruction) config.systemInstruction = options.system_instruction;

  logger.info(`Generating content (parts) with ${model_name}`);
  const response = await client.models.generateContent({
    model: model_name,
    contents: [{ role: 'user', parts }],
    config,
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  let usage_metadata: UsageMetadata | null = null;
  if (response.usageMetadata) {
    usage_metadata = {
      prompt_tokens: response.usageMetadata.promptTokenCount ?? 0,
      completion_tokens: response.usageMetadata.candidatesTokenCount ?? 0,
      total_tokens: response.usageMetadata.totalTokenCount ?? 0,
    };
  }

  return { text, usage_metadata };
}

/**
 * Generate content using Gemini with multi-turn conversation history.
 */
export async function generate_content_multi_turn(
  messages: Array<{ role: 'user' | 'model'; parts: any[] }>,
  options?: {
    model?: string;
    temperature?: number;
    max_output_tokens?: number;
    system_instruction?: string;
  }
): Promise<GenerateContentResult> {
  const client = await get_ai();
  const model_name = options?.model || settings.default_model;

  const config: any = {};
  if (options?.temperature !== undefined) config.temperature = options.temperature;
  if (options?.max_output_tokens) config.maxOutputTokens = options.max_output_tokens;
  if (options?.system_instruction) config.systemInstruction = options.system_instruction;

  logger.info(`Generating multi-turn content with ${model_name} (${messages.length} messages)`);
  const response = await client.models.generateContent({
    model: model_name,
    contents: messages,
    config,
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  let usage_metadata: UsageMetadata | null = null;
  if (response.usageMetadata) {
    usage_metadata = {
      prompt_tokens: response.usageMetadata.promptTokenCount ?? 0,
      completion_tokens: response.usageMetadata.candidatesTokenCount ?? 0,
      total_tokens: response.usageMetadata.totalTokenCount ?? 0,
    };
  }

  return { text, usage_metadata };
}

/**
 * Delete a previously uploaded file from Gemini.
 */
export async function delete_file(file_uri: string): Promise<void> {
  try {
    const client = await get_ai();
    // Extract file name from URI
    const match = file_uri.match(/files\/(.+)/);
    if (match) {
      await client.files.delete({ name: `files/${match[1]}` });
      logger.debug(`Deleted Gemini file: ${file_uri}`);
    }
  } catch (err) {
    logger.warn(`Failed to delete Gemini file ${file_uri}: ${(err as Error).message}`);
  }
}

/**
 * Cleanup multiple uploaded files.
 */
export async function cleanup_files(file_uris: string[]): Promise<void> {
  await Promise.allSettled(file_uris.map((uri) => delete_file(uri)));
}

function detect_mime_type(file_path: string): string {
  const ext = path.extname(file_path).toLowerCase();
  const mime_map: Record<string, string> = {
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
  return mime_map[ext] || 'application/octet-stream';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
