import { Inject, Injectable } from "@nestjs/common";

import {
  CaseDetail,
  CaseSummary,
  CustomerBehavior,
  Transaction,
} from "../domain/transaction";
import {
  CreateTransactionRecord,
  CaseListFilters,
  ResolveCaseInput,
  TRANSACTION_REPOSITORY,
  TransactionFilters,
  TransactionRepository,
} from "../domain/ports/transaction-repository";
import {
  EVALUATION_QUEUE,
  EvaluationQueue,
} from "../domain/ports/evaluation-queue";
import { TransactionNotFoundError } from "../domain/errors";

export interface ListResult {
  total: number;
  page: number;
  limit: number;
  items: Transaction[];
}

export interface ListCasesResult {
  total: number;
  limit: number;
  offset: number;
  items: CaseSummary[];
}

export interface CreateCaseResult {
  case_id: string;
  status: string;
  created_at: string;
  created: boolean;
}

@Injectable()
export class TransactionService {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly repository: TransactionRepository,
    @Inject(EVALUATION_QUEUE) private readonly queue: EvaluationQueue,
  ) {}

  async list(filters: TransactionFilters): Promise<ListResult> {
    const { total, items } = await this.repository.list(filters);
    return { total, page: filters.page, limit: filters.limit, items };
  }

  async get(transactionId: string): Promise<{
    transaction: Transaction;
    customer: CustomerBehavior | null;
  }> {
    const transaction = await this.repository.findById(transactionId);
    if (!transaction) throw new TransactionNotFoundError(transactionId);

    const customer = transaction.customer_id
      ? await this.repository.findCustomerBehavior(transaction.customer_id)
      : null;
    return { transaction, customer };
  }

  // --- Casos (W0 / W3) ---

  async createCase(input: CreateTransactionRecord): Promise<CreateCaseResult> {
    const existing = await this.repository.findCaseByTransactionId(
      input.transaction_id,
    );
    if (existing) {
      return {
        case_id: existing.case_id,
        status: existing.status,
        created_at: existing.created_at,
        created: false,
      };
    }

    const created = await this.repository.createCase(input);
    await this.queue.enqueue(input.transaction_id);

    return {
      case_id: created.case_id,
      status: created.status,
      created_at: created.created_at,
      created: true,
    };
  }

  async listCases(filters: CaseListFilters): Promise<ListCasesResult> {
    const { total, items } = await this.repository.listCases(filters);
    return { total, limit: filters.limit, offset: filters.offset, items };
  }

  async getCaseDetail(caseId: string): Promise<CaseDetail> {
    const detail = await this.repository.getCaseDetail(caseId);
    if (!detail) throw new TransactionNotFoundError(caseId);
    return detail;
  }

  async resolveCase(caseId: string, input: ResolveCaseInput): Promise<CaseDetail> {
    const detail = await this.repository.resolveCase(caseId, input);
    if (!detail) throw new TransactionNotFoundError(caseId);
    return detail;
  }

  async reEvaluate(transactionId: string): Promise<{ message: string }> {
    const existing = await this.repository.findById(transactionId);
    if (!existing) throw new TransactionNotFoundError(transactionId);

    await this.queue.enqueue(transactionId);
    return { message: "Transaction queued for evaluation" };
  }

  async reEvaluateCase(caseId: string): Promise<{ message: string }> {
    const detail = await this.repository.getCaseDetail(caseId);
    if (!detail) throw new TransactionNotFoundError(caseId);

    await this.queue.enqueue(detail.transaction.transaction_id);
    return { message: "Case queued for re-evaluation" };
  }
}
