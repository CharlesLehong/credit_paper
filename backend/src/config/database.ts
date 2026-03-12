import { createConnection, Connection } from "typeorm";
import { settings } from "./settings";
import { seed_lookup_tables } from "./seed_data";
import { Assessment, AssessmentAudit, AssessmentComparison, AssessmentFile, AssessmentFileType, AssessmentLog, AssessmentStatus, ChatRole, LogEventType, SectionChat, SectionChatMessage, SectionStatus, VersionType, AssessmentSection, AssessmentSectionVersion } from "../entities/assessment";
import { PromptSet, Prompt, PromptType, PromptSection, PromptVersion, PromptVersionSection } from "../entities/prompt";
import { Pipeline, PipelineFile, PipelineFileType } from "../entities/pipeline";

let connection: Connection | null = null;

export async function init_database(): Promise<Connection> {
    if (connection) return connection;

    console.log(settings);

    connection = await createConnection({
        type: "mssql",
        host: settings.mssql.host,
        port: settings.mssql.port,
        username: settings.mssql.username,
        password: settings.mssql.password,
        database: settings.mssql.database,
        entities: [
            Assessment,
            AssessmentAudit,
            AssessmentComparison,
            AssessmentFile,
            AssessmentFileType,
            AssessmentLog,
            AssessmentStatus,
            ChatRole,
            LogEventType,
            SectionChat,
            SectionChatMessage,
            SectionStatus,
            VersionType,
            AssessmentSection,
            AssessmentSectionVersion,
            PromptSet,
            Prompt,
            PromptType,
            PromptSection,
            PromptVersion,
            PromptVersionSection,
            Pipeline,
            PipelineFile,
            PipelineFileType,
        ],
        synchronize: settings.node_env === "development",
        logging: settings.node_env === "development",
        options: {
            encrypt: false,
        } as any,
        extra: {
            trustServerCertificate: true,
        },
    });

    await seed_lookup_tables(connection);

    return connection;
}

export function get_connection(): Connection {
    if (!connection) {
        throw new Error("Database not initialized. Call init_database() first.");
    }
    return connection;
}
