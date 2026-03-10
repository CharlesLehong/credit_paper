import { createConnection, Connection } from 'typeorm';
import { settings } from './settings';
import { Assessment } from '../entities/Assessment';
import { PromptSet } from '../entities/PromptSet';
import { Prompt } from '../entities/Prompt';
import { PromptVersion } from '../entities/PromptVersion';
import { Example } from '../entities/Example';
import { ExampleFile } from '../entities/ExampleFile';
import { Report } from '../entities/Report';

let connection: Connection | null = null;

export async function initDatabase(): Promise<Connection> {
  if (connection) return connection;

  connection = await createConnection({
    type: 'mssql',
    host: settings.mssql.host,
    port: settings.mssql.port,
    username: settings.mssql.username,
    password: settings.mssql.password,
    database: settings.mssql.database,
    entities: [Assessment, PromptSet, Prompt, PromptVersion, Example, ExampleFile, Report],
    synchronize: settings.nodeEnv === 'development',
    logging: settings.nodeEnv === 'development',
    options: {
      encrypt: false,
    } as any,
    extra: {
      trustServerCertificate: true,
    },
  });

  return connection;
}

export function getConnection(): Connection {
  if (!connection) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return connection;
}
