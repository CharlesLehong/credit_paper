import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export const settings = {
    // Database
    mssql: {
        dialect: "mssql",
        host: process.env.MSSQL_HOST || "localhost",
        port: parseInt(process.env.MSSQL_PORT || "1433", 10),
        username: process.env.MSSQL_USERNAME || "sa",
        password: process.env.MSSQL_PASSWORD || "",
        database: process.env.MSSQL_DATABASE || "cyte_credit_paper",
    },

    // Azure Storage
    azure_storage_connection_string: process.env.AZURE_STORAGE_CONNECTION_STRING || "",

    // AI / Processing
    google_api_key: process.env.GOOGLE_API_KEY || "",
    llama_parse_api_key: process.env.LLAMAPARSE_API_KEY || "",
    firecrawl_api_key: process.env.FIRECRAWL_API_KEY || "",

    // App
    port: parseInt(process.env.PORT || "8000", 10),
    node_env: process.env.NODE_ENV || "development",

    // Models
    default_model: process.env.DEFAULT_MODEL || "gemini-2.5-flash",
    thinking_model: process.env.THINKING_MODEL || "gemini-2.5-flash",

    // Processing constants
    gemini_upload_retries: 3,
    gemini_upload_timeout: 300_000, // 300s
    sse_heartbeat_interval: 15_000, // 15s

    // Storage containers
    containers: {
        assessment_files: "assessment-files",
        reports: "reports",
        pipeline_files: "pipeline-files",
    },
} as const;
