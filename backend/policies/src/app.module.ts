import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";

import { APP_CONFIG, AppConfig } from "./config/app-config";
import { DATABASE } from "./infrastructure/database-token";
import { createDatabase, Database } from "./infrastructure/db";
import { getSecrets } from "./infrastructure/secrets";
import { DrizzlePolicyRepository } from "./infrastructure/drizzle-policy.repository";
import { POLICY_REPOSITORY } from "./domain/ports/policy-repository";
import { PolicyService } from "./application/policy.service";
import { PoliciesController } from "./presentation/policies.controller";

@Module({
  imports: [ConfigModule.forRoot()],
  controllers: [PoliciesController],
  providers: [
    {
      provide: APP_CONFIG,
      inject: [ConfigService],
      useFactory: async (config: ConfigService): Promise<AppConfig> => {
        const secrets = await getSecrets();
        return {
          dbHost: config.get<string>("DB_HOST") ?? "",
          dbPort: Number(config.get<string>("DB_PORT") ?? "5432"),
          dbName: config.get<string>("DB_NAME") ?? "",
          dbUser: config.get<string>("DB_USER") ?? "",
          dbPassword: secrets.db_password,
        };
      },
    },
    {
      provide: DATABASE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): Database => createDatabase(config).db,
    },
    { provide: POLICY_REPOSITORY, useClass: DrizzlePolicyRepository },
    PolicyService,
  ],
})
export class AppModule {}
