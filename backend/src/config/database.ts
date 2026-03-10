import { createConnection, Connection } from "typeorm";
import { settings } from "./settings";
import { Assessment } from "../entities/Assessment";
import { PromptSet } from "../entities/PromptSet";
import { Prompt } from "../entities/Prompt";
import { PromptVersion } from "../entities/PromptVersion";
import { Example } from "../entities/Example";
import { ExampleFile } from "../entities/ExampleFile";
import { Report } from "../entities/Report";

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
        entities: [Assessment, PromptSet, Prompt, PromptVersion, Example, ExampleFile, Report],
        synchronize: settings.node_env === "development",
        logging: settings.node_env === "development",
        options: {
            encrypt: false,
        } as any,
        extra: {
            trustServerCertificate: true,
        },
    });

    return connection;
}

export function get_connection(): Connection {
    if (!connection) {
        throw new Error("Database not initialized. Call init_database() first.");
    }
    return connection;
}
