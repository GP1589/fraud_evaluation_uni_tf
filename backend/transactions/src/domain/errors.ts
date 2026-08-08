export class TransactionNotFoundError extends Error {
  constructor(transactionId: string) {
    super(`Transaction ${transactionId} not found`);
    this.name = "TransactionNotFoundError";
  }
}

export class TransactionAlreadyExistsError extends Error {
  constructor(transactionId: string) {
    super(`Transaction ${transactionId} already exists`);
    this.name = "TransactionAlreadyExistsError";
  }
}
