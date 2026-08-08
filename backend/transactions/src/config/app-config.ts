export interface AppConfig {
  dbHost: string;
  dbPort: number;
  dbName: string;
  dbUser: string;
  dbPassword: string;
  sqsQueueUrl: string;
}

export const APP_CONFIG = Symbol("APP_CONFIG");
