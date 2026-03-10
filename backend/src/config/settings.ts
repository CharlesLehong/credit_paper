import dotenv from 'dotenv';
dotenv.config();

export const settings = {
  // Database
  mssql: {
    host: process.env.MSSQL_HOST || 'localhost',
    port: parseInt(process.env.MSSQL_PORT || '1433', 10),
    username: process.env.MSSQL_USERNAME || 'sa',
    password: process.env.MSSQL_PASSWORD || '',
    database: process.env.MSSQL_DATABASE || 'cyte_credit_paper',
  },

  // Azure Storage
  azureStorageConnectionString: process.env.AZURE_STORAGE_CONNECTION_STRING || '',

  // AI / Processing
  googleApiKey: process.env.GOOGLE_API_KEY || '',
  llamaParseApiKey: process.env.LLAMAPARSE_API_KEY || '',
  firecrawlApiKey: process.env.FIRECRAWL_API_KEY || '',

  // App
  port: parseInt(process.env.PORT || '8000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Models
  defaultModel: process.env.DEFAULT_MODEL || 'gemini-2.5-flash',
  thinkingModel: process.env.THINKING_MODEL || 'gemini-2.5-flash',

  // Processing constants
  geminiUploadRetries: 3,
  geminiUploadTimeout: 300_000, // 300s
  sseHeartbeatInterval: 15_000, // 15s

  // Storage containers
  containers: {
    assessmentFiles: 'assessment-files',
    reports: 'reports',
    examples: 'examples',
  },
} as const;
