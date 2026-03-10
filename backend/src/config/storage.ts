import { BlobServiceClient } from '@azure/storage-blob';
import { settings } from './settings';

let blobServiceClient: BlobServiceClient | null = null;

export function getBlobServiceClient(): BlobServiceClient {
  if (!blobServiceClient) {
    if (!settings.azureStorageConnectionString) {
      throw new Error('AZURE_STORAGE_CONNECTION_STRING is not configured');
    }
    blobServiceClient = BlobServiceClient.fromConnectionString(
      settings.azureStorageConnectionString
    );
  }
  return blobServiceClient;
}

export async function ensureContainers(): Promise<void> {
  const client = getBlobServiceClient();
  for (const container of Object.values(settings.containers)) {
    const containerClient = client.getContainerClient(container);
    await containerClient.createIfNotExists();
  }
}
