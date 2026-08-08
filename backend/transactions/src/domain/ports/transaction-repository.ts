import {
  Case,
  CaseCreated,
  CaseDetail,
  CaseSummary,
  CustomerBehavior,
  HumanAction,
  Transaction,
} from "../transaction";

export interface TransactionFilters {
  status?: string;
  customer_id?: string;
  date_from?: Date;
  date_to?: Date;
  amount_min?: number;
  amount_max?: number;
  page: number;
  limit: number;
}

export interface CreateTransactionRecord {
  transaction_id: string;
  customer_id: string;
  amount: string;
  currency: string;
  country: string;
  channel: string;
  device_id: string;
  timestamp: Date;
  merchant_id: string;
}

export interface CaseListFilters {
  status?: string;
  limit: number;
  offset: number;
}

export interface ResolveCaseInput {
  action: HumanAction;
  analyst_id: string;
  notes: string | null;
}

export interface TransactionRepository {
  list(filters: TransactionFilters): Promise<{ total: number; items: Transaction[] }>;
  findById(transactionId: string): Promise<Transaction | null>;
  findCustomerBehavior(customerId: string): Promise<CustomerBehavior | null>;
  create(input: CreateTransactionRecord): Promise<Transaction>;
  findCaseByTransactionId(transactionId: string): Promise<Case | null>;
  createCase(input: CreateTransactionRecord): Promise<CaseCreated>;
  listCases(filters: CaseListFilters): Promise<{ total: number; items: CaseSummary[] }>;
  getCaseDetail(caseId: string): Promise<CaseDetail | null>;
  resolveCase(caseId: string, input: ResolveCaseInput): Promise<CaseDetail | null>;
}

export const TRANSACTION_REPOSITORY = Symbol("TRANSACTION_REPOSITORY");
