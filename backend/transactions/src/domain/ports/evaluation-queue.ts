export interface EvaluationQueue {
  enqueue(transactionId: string): Promise<void>;
}

export const EVALUATION_QUEUE = Symbol("EVALUATION_QUEUE");
