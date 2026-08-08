import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";

import { APP_CONFIG, AppConfig } from "./config/app-config";
import { DATABASE } from "./infrastructure/database-token";
import { createDatabase, Database } from "./infrastructure/db";
import { getSecrets } from "./infrastructure/secrets";
import { DrizzleTransactionRepository } from "./infrastructure/drizzle-transaction.repository";
import { SqsEvaluationQueue } from "./infrastructure/sqs-evaluation.queue";
import {
  TRANSACTION_REPOSITORY,
} from "./domain/ports/transaction-repository";
import { EVALUATION_QUEUE } from "./domain/ports/evaluation-queue";
import { TransactionService } from "./application/transaction.service";
import { TransactionsController } from "./presentation/transactions.controller";
import { CasesController } from "./presentation/cases.controller";
import { HealthController, ReadyController } from "./presentation/health.controller";

@Module({
  imports: [ConfigModule.forRoot()],
  controllers: [TransactionsController, CasesController, HealthController, ReadyController],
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
          sqsQueueUrl: config.get<string>("SQS_QUEUE_URL") ?? "",
        };
      },
    },
    {
      provide: DATABASE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): Database => createDatabase(config).db,
    },
    { provide: TRANSACTION_REPOSITORY, useClass: DrizzleTransactionRepository },
    { provide: EVALUATION_QUEUE, useClass: SqsEvaluationQueue },
    TransactionService,
  ],
})
export class AppModule {}
