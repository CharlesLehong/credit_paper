import { getBlobServiceClient } from '../config/storage';
import { settings } from '../config/settings';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import logger from '../utils/logging';

export class StorageService {
  private getContainerClient(container: string) {
    return getBlobServiceClient().getContainerClient(container);
  }

  async uploadFile(
    container: string,
    blobName: string,
    data: Buffer | string,
    contentType?: string
  ): Promise<string> {
    const containerClient = this.getContainerClient(container);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    const buffer = typeof data === 'string' ? Buffer.from(data, 'utf-8') : data;
    await blockBlobClient.upload(buffer, buffer.length, {
      blobHTTPHeaders: contentType ? { blobContentType: contentType } : undefined,
    });
    logger.info(`Uploaded ${blobName} to ${container}`);
    return blobName;
  }

  async uploadFileFromPath(
    container: string,
    blobName: string,
    filePath: string,
    contentType?: string
  ): Promise<string> {
    const containerClient = this.getContainerClient(container);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.uploadFile(filePath, {
      blobHTTPHeaders: contentType ? { blobContentType: contentType } : undefined,
    });
    logger.info(`Uploaded ${filePath} as ${blobName} to ${container}`);
    return blobName;
  }

  async downloadFile(container: string, blobName: string): Promise<Buffer> {
    const containerClient = this.getContainerClient(container);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    const response = await blockBlobClient.download(0);
    const chunks: Buffer[] = [];
    for await (const chunk of response.readableStreamBody as NodeJS.ReadableStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async downloadToTempFile(container: string, blobName: string): Promise<string> {
    const ext = path.extname(blobName);
    const tempPath = path.join(os.tmpdir(), `${uuidv4()}${ext}`);
    const containerClient = this.getContainerClient(container);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.downloadToFile(tempPath);
    return tempPath;
  }

  async deleteFile(container: string, blobName: string): Promise<void> {
    const containerClient = this.getContainerClient(container);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.deleteIfExists();
    logger.info(`Deleted ${blobName} from ${container}`);
  }

  async deleteFiles(container: string, prefix: string): Promise<void> {
    const containerClient = this.getContainerClient(container);
    for await (const blob of containerClient.listBlobsFlat({ prefix })) {
      await containerClient.getBlockBlobClient(blob.name).deleteIfExists();
    }
    logger.info(`Deleted blobs with prefix ${prefix} from ${container}`);
  }

  async listFiles(container: string, prefix?: string): Promise<string[]> {
    const containerClient = this.getContainerClient(container);
    const files: string[] = [];
    for await (const blob of containerClient.listBlobsFlat({ prefix })) {
      files.push(blob.name);
    }
    return files;
  }

  cleanupTempFile(tempPath: string): void {
    fs.rm(tempPath, { force: true }, (err) => {
      if (err) logger.warn(`Failed to cleanup temp file ${tempPath}: ${err.message}`);
    });
  }
}

export const storageService = new StorageService();
