import { Inject, Injectable, Logger } from "@nestjs/common";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

import { APP_CONFIG, AppConfig } from "../config/app-config";
import { EvaluationQueue } from "../domain/ports/evaluation-queue";

@Injectable()
export class SqsEvaluationQueue implements EvaluationQueue {
  private readonly logger = new Logger(SqsEvaluationQueue.name);
  private client: SQSClient | null = null;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  private getClient(): SQSClient | null {
    if (!this.config.sqsQueueUrl) return null;
    if (!this.client) {
      this.client = new SQSClient({ region: process.env.AWS_REGION ?? "us-east-1" });
    }
    return this.client;
  }

  async enqueue(transactionId: string): Promise<void> {
    const client = this.getClient();
    if (!client) {
      this.logger.warn("SQS_QUEUE_URL not configured; skipping enqueue");
      return;
    }
    await client.send(
      new SendMessageCommand({
        QueueUrl: this.config.sqsQueueUrl,
        MessageBody: JSON.stringify({ transaction_id: transactionId }),
      }),
    );
  }
}
