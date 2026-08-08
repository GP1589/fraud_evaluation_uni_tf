export interface AppConfig {
  dbHost: string;
  dbPort: number;
  dbName: string;
  dbUser: string;
  dbPassword: string;
}

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    dbHost: env.DB_HOST ?? "",
    dbPort: Number(env.DB_PORT ?? "5432"),
    dbName: env.DB_NAME ?? "",
    dbUser: env.DB_USER ?? "",
    dbPassword: env.DB_PASSWORD ?? "",
  };
}

export const APP_CONFIG = Symbol("APP_CONFIG");
