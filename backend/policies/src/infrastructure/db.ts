import { Pool } from "pg";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";

import * as schema from "./schema";
import { AppConfig } from "../config/app-config";

export type Database = NodePgDatabase<typeof schema>;

export function createDatabase(config: AppConfig): { pool: Pool; db: Database } {
  const isLocal = ["localhost", "127.0.0.1", "0.0.0.0"].includes(config.dbHost);
  const pool = new Pool({
    host: config.dbHost,
    port: config.dbPort,
    database: config.dbName,
    user: config.dbUser,
    password: config.dbPassword,
    max: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
  const db = drizzle(pool, { schema });
  return { pool, db };
}
