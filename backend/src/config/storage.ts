import { BlobServiceClient } from '@azure/storage-blob';
import { settings } from './settings';

let blob_service_client: BlobServiceClient | null = null;

export function get_blob_service_client(): BlobServiceClient {
  if (!blob_service_client) {
    if (!settings.azure_storage_connection_string) {
      throw new Error('AZURE_STORAGE_CONNECTION_STRING is not configured');
    }
    blob_service_client = BlobServiceClient.fromConnectionString(
      settings.azure_storage_connection_string
    );
  }
  return blob_service_client;
}

export async function ensure_containers(): Promise<void> {
  const client = get_blob_service_client();
  for (const container of Object.values(settings.containers)) {
    const container_client = client.getContainerClient(container);
    await container_client.createIfNotExists();
  }
}
