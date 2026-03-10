import { get_blob_service_client } from '../config/storage';
import { settings } from '../config/settings';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import logger from '../utils/logging';

export class StorageService {
  private get_container_client(container: string) {
    return get_blob_service_client().getContainerClient(container);
  }

  async upload_file(
    container: string,
    blob_name: string,
    data: Buffer | string,
    content_type?: string
  ): Promise<string> {
    const container_client = this.get_container_client(container);
    const block_blob_client = container_client.getBlockBlobClient(blob_name);
    const buffer = typeof data === 'string' ? Buffer.from(data, 'utf-8') : data;
    await block_blob_client.upload(buffer, buffer.length, {
      blobHTTPHeaders: content_type ? { blobContentType: content_type } : undefined,
    });
    logger.info(`Uploaded ${blob_name} to ${container}`);
    return blob_name;
  }

  async upload_file_from_path(
    container: string,
    blob_name: string,
    file_path: string,
    content_type?: string
  ): Promise<string> {
    const container_client = this.get_container_client(container);
    const block_blob_client = container_client.getBlockBlobClient(blob_name);
    await block_blob_client.uploadFile(file_path, {
      blobHTTPHeaders: content_type ? { blobContentType: content_type } : undefined,
    });
    logger.info(`Uploaded ${file_path} as ${blob_name} to ${container}`);
    return blob_name;
  }

  async download_file(container: string, blob_name: string): Promise<Buffer> {
    const container_client = this.get_container_client(container);
    const block_blob_client = container_client.getBlockBlobClient(blob_name);
    const response = await block_blob_client.download(0);
    const chunks: Buffer[] = [];
    for await (const chunk of response.readableStreamBody as NodeJS.ReadableStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async download_to_temp_file(container: string, blob_name: string): Promise<string> {
    const ext = path.extname(blob_name);
    const temp_path = path.join(os.tmpdir(), `${uuidv4()}${ext}`);
    const container_client = this.get_container_client(container);
    const block_blob_client = container_client.getBlockBlobClient(blob_name);
    await block_blob_client.downloadToFile(temp_path);
    return temp_path;
  }

  async delete_file(container: string, blob_name: string): Promise<void> {
    const container_client = this.get_container_client(container);
    const block_blob_client = container_client.getBlockBlobClient(blob_name);
    await block_blob_client.deleteIfExists();
    logger.info(`Deleted ${blob_name} from ${container}`);
  }

  async delete_files(container: string, prefix: string): Promise<void> {
    const container_client = this.get_container_client(container);
    for await (const blob of container_client.listBlobsFlat({ prefix })) {
      await container_client.getBlockBlobClient(blob.name).deleteIfExists();
    }
    logger.info(`Deleted blobs with prefix ${prefix} from ${container}`);
  }

  async list_files(container: string, prefix?: string): Promise<string[]> {
    const container_client = this.get_container_client(container);
    const files: string[] = [];
    for await (const blob of container_client.listBlobsFlat({ prefix })) {
      files.push(blob.name);
    }
    return files;
  }

  cleanup_temp_file(temp_path: string): void {
    fs.rm(temp_path, { force: true }, (err) => {
      if (err) logger.warn(`Failed to cleanup temp file ${temp_path}: ${err.message}`);
    });
  }
}

export const storage_service = new StorageService();
