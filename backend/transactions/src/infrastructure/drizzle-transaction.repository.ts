import { Inject, Injectable } from "@nestjs/common";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { randomUUID } from "crypto";

import { Database } from "./db";
import {
  agentErrors,
  cases,
  customerBehaviors,
  decisions,
  humanResolutions,
  merchantBlacklist,
  signals,
  transactions,
} from "./schema";
import {
  Case,
  CaseCreated,
  CaseDetail,
  CaseSummary,
  CustomerBehavior,
  Decision,
  HumanResolution,
  Signal,
  Transaction,
} from "../domain/transaction";
import {
  CaseListFilters,
  CreateTransactionRecord,
  ResolveCaseInput,
  TransactionFilters,
  TransactionRepository,
} from "../domain/ports/transaction-repository";
import { DATABASE } from "./database-token";

@Injectable()
export class DrizzleTransactionRepository implements TransactionRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  // --- Transacciones ---

  async list(filters: TransactionFilters): Promise<{
    total: number;
    items: Transaction[];
  }> {
    const conditions = [];
    if (filters.status) conditions.push(eq(cases.status, filters.status));
    if (filters.customer_id)
      conditions.push(eq(transactions.customer_id, filters.customer_id));

    const where = conditions.length ? and(...conditions) : undefined;

    const rows = await this.database
      .select({ t: transactions, s: cases.status })
      .from(transactions)
      .leftJoin(cases, eq(cases.transaction_id, transactions.transaction_id))
      .where(where)
      .orderBy(desc(transactions.timestamp))
      .offset((filters.page - 1) * filters.limit)
      .limit(filters.limit);

    const totalResult = await this.database
      .select({ count: count() })
      .from(transactions)
      .leftJoin(cases, eq(cases.transaction_id, transactions.transaction_id))
      .where(where);

    return {
      total: Number(totalResult[0]?.count ?? 0),
      items: rows.map((row) => mapTransaction(row.t, row.s ?? null)),
    };
  }

  async findById(transactionId: string): Promise<Transaction | null> {
    const rows = await this.database
      .select({ t: transactions, s: cases.status })
      .from(transactions)
      .leftJoin(cases, eq(cases.transaction_id, transactions.transaction_id))
      .where(eq(transactions.transaction_id, transactionId))
      .limit(1);
    return rows.length ? mapTransaction(rows[0].t, rows[0].s ?? null) : null;
  }

  async findCustomerBehavior(customerId: string): Promise<CustomerBehavior | null> {
    const rows = await this.database
      .select()
      .from(customerBehaviors)
      .where(eq(customerBehaviors.customer_id, customerId))
      .limit(1);
    return rows.length ? mapCustomerBehavior(rows[0]) : null;
  }

  async create(input: CreateTransactionRecord): Promise<Transaction> {
    const rows = await this.database
      .insert(transactions)
      .values(transactionValues(input))
      .returning();
    return mapTransaction(rows[0], null);
  }

  // --- Casos (W0 / W3 / lectura) ---

  async findCaseByTransactionId(transactionId: string): Promise<Case | null> {
    const rows = await this.database
      .select()
      .from(cases)
      .where(eq(cases.transaction_id, transactionId))
      .limit(1);
    return rows.length ? mapCase(rows[0]) : null;
  }

  async createCase(input: CreateTransactionRecord): Promise<CaseCreated> {
    const caseId = randomUUID();
    await this.database.transaction(async (tx) => {
      await tx.insert(transactions).values(transactionValues(input));
      await tx.insert(cases).values({
        case_id: caseId,
        transaction_id: input.transaction_id,
        status: "RECEIVED",
      });
    });

    const row = await this.database
      .select()
      .from(cases)
      .where(eq(cases.case_id, caseId))
      .limit(1);
    return mapCaseCreated(row[0]);
  }

  async listCases(
    filters: CaseListFilters,
  ): Promise<{ total: number; items: CaseSummary[] }> {
    const where = filters.status ? eq(cases.status, filters.status) : undefined;

    const rows = await this.database
      .select({
        c: cases,
        amount: transactions.amount,
        customer_id: transactions.customer_id,
        decision: decisions.decision,
        confidence: decisions.confidence,
      })
      .from(cases)
      .innerJoin(transactions, eq(transactions.transaction_id, cases.transaction_id))
      .leftJoin(decisions, eq(decisions.case_id, cases.case_id))
      .where(where)
      .orderBy(asc(cases.created_at))
      .offset(filters.offset)
      .limit(filters.limit);

    const totalResult = await this.database
      .select({ count: count() })
      .from(cases)
      .where(where);

    return {
      total: Number(totalResult[0]?.count ?? 0),
      items: rows.map(mapCaseSummary),
    };
  }

  async getCaseDetail(caseId: string): Promise<CaseDetail | null> {
    const caseRows = await this.database
      .select()
      .from(cases)
      .where(eq(cases.case_id, caseId))
      .limit(1);
    if (!caseRows.length) return null;
    const caseRow = caseRows[0];

    const txRows = await this.database
      .select()
      .from(transactions)
      .where(eq(transactions.transaction_id, caseRow.transaction_id))
      .limit(1);
    const transaction = txRows.length ? mapTransaction(txRows[0], caseRow.status) : null;
    if (!transaction) return null;

    const decisionRows = await this.database
      .select()
      .from(decisions)
      .where(eq(decisions.case_id, caseId))
      .limit(1);

    let decision: Decision | null = null;
    if (decisionRows.length) {
      const [signalRows, errorRows] = await Promise.all([
        this.database
          .select()
          .from(signals)
          .where(eq(signals.case_id, caseId))
          .orderBy(asc(signals.id)),
        this.database
          .select()
          .from(agentErrors)
          .where(eq(agentErrors.case_id, caseId))
          .orderBy(asc(agentErrors.id)),
      ]);
      decision = mapDecision(decisionRows[0], signalRows, errorRows);
    }

    const resolutionRows = await this.database
      .select()
      .from(humanResolutions)
      .where(eq(humanResolutions.case_id, caseId))
      .limit(1);

    return {
      case_id: String(caseRow.case_id),
      status: caseRow.status as Case["status"],
      transaction,
      customer: mapSnapshot(caseRow.customer_snapshot),
      decision,
      human_resolution: resolutionRows.length
        ? mapHumanResolution(resolutionRows[0])
        : null,
      created_at: toIso(caseRow.created_at),
      updated_at: toIso(caseRow.updated_at),
    };
  }

  async resolveCase(
    caseId: string,
    input: ResolveCaseInput,
  ): Promise<CaseDetail | null> {
    const caseRows = await this.database
      .select()
      .from(cases)
      .where(eq(cases.case_id, caseId))
      .limit(1);
    if (!caseRows.length) return null;

    if (caseRows[0].status !== "PENDING_HUMAN") {
      throw new CaseNotPendingError(caseId);
    }

    const txRows = await this.database
      .select()
      .from(transactions)
      .where(eq(transactions.transaction_id, caseRows[0].transaction_id))
      .limit(1);
    if (!txRows.length) return null;

    await this.database.transaction(async (tx) => {
      await tx
        .insert(humanResolutions)
        .values({
          case_id: caseId,
          action: input.action,
          analyst_id: input.analyst_id,
          notes: input.notes,
        })
        .onConflictDoUpdate({
          target: humanResolutions.case_id,
          set: {
            action: input.action,
            analyst_id: input.analyst_id,
            notes: input.notes,
          },
        });
      if (input.action === "BLOCK") {
        await tx
          .insert(merchantBlacklist)
          .values({
            merchant_id: txRows[0].merchant_id,
            active: true,
            reason: input.notes ?? "Blocked by analyst",
            added_by: input.analyst_id,
          })
          .onConflictDoUpdate({
            target: merchantBlacklist.merchant_id,
            set: {
              active: true,
              reason: input.notes ?? "Blocked by analyst",
              added_by: input.analyst_id,
            },
          });
      }
      await tx
        .update(cases)
        .set({ status: "RESOLVED" })
        .where(eq(cases.case_id, caseId));
    });

    return this.getCaseDetail(caseId);
  }
}

export class CaseNotPendingError extends Error {
  constructor(caseId: string) {
    super(`Case ${caseId} is not pending human review`);
  }
}

// --- Mappers ---

function transactionValues(input: CreateTransactionRecord) {
  return {
    transaction_id: input.transaction_id,
    customer_id: input.customer_id,
    amount: input.amount,
    currency: input.currency,
    country: input.country,
    // El motor persiste el NOMBRE del miembro del enum (WEB/MOBILE); la
    // frontera JSON expone el valor (web/mobile). Contrato §2.2.
    channel: input.channel.toUpperCase(),
    device_id: input.device_id,
    timestamp: input.timestamp,
    merchant_id: input.merchant_id,
  };
}

function mapTransaction(
  row: typeof transactions.$inferSelect,
  status: string | null,
): Transaction {
  return {
    transaction_id: row.transaction_id,
    customer_id: row.customer_id,
    amount: String(row.amount),
    currency: row.currency,
    country: row.country,
    channel: row.channel.toLowerCase(),
    device_id: row.device_id,
    timestamp: toIso(row.timestamp),
    merchant_id: row.merchant_id,
    status,
  };
}

function mapCustomerBehavior(
  row: typeof customerBehaviors.$inferSelect,
): CustomerBehavior {
  return {
    customer_id: row.customer_id,
    usual_amount_avg: String(row.usual_amount_avg),
    usual_hour_start: row.usual_hour_start,
    usual_hour_end: row.usual_hour_end,
    usual_countries: row.usual_countries,
    usual_devices: row.usual_devices,
    usual_channel: row.usual_channel,
    account_creation_date: row.account_creation_date
      ? new Date(row.account_creation_date).toISOString().slice(0, 10)
      : "",
    last_profile_update: toIso(row.last_profile_update),
    daily_limit: String(row.daily_limit),
    currency: row.currency,
    timezone: row.timezone,
    segment: row.segment,
  };
}

function mapCase(row: typeof cases.$inferSelect): Case {
  return {
    case_id: String(row.case_id),
    transaction_id: row.transaction_id,
    status: row.status as Case["status"],
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

function mapCaseCreated(row: typeof cases.$inferSelect): CaseCreated {
  return {
    case_id: String(row.case_id),
    status: row.status as Case["status"],
    created_at: toIso(row.created_at),
  };
}

function mapCaseSummary(row: {
  c: typeof cases.$inferSelect;
  amount: string;
  customer_id: string;
  decision: string | null;
  confidence: string | null;
}): CaseSummary {
  return {
    case_id: String(row.c.case_id),
    status: row.c.status as Case["status"],
    decision: row.decision as CaseSummary["decision"],
    confidence: row.confidence !== null ? Number(row.confidence) : null,
    amount: String(row.amount),
    customer_id: row.customer_id,
    created_at: toIso(row.c.created_at),
  };
}

function mapDecision(
  row: typeof decisions.$inferSelect,
  signalRows: (typeof signals.$inferSelect)[],
  errorRows: (typeof agentErrors.$inferSelect)[],
): Decision {
  return {
    decision: row.decision as Decision["decision"],
    confidence: Number(row.confidence),
    risk_score: row.risk_score !== null ? Number(row.risk_score) : null,
    base_confidence:
      row.base_confidence !== null ? Number(row.base_confidence) : null,
    confidence_rationale: row.confidence_rationale,
    scoring_version: row.scoring_version,
    citations_internal: (row.citations_internal as unknown[]) || [],
    citations_external: (row.citations_external as unknown[]) || [],
    debate: {
      pro_fraud_argument: row.debate_pro_fraud,
      pro_customer_argument: row.debate_pro_customer,
    },
    agent_route: row.agent_route,
    degraded_agents: errorRows.map((e) => e.agent),
    explanation_customer: row.explanation_customer,
    explanation_audit: row.explanation_audit,
    decided_at: toIso(row.decided_at),
    signals: signalRows.map(
      (s): Signal => ({
        code: s.code,
        description: s.description,
        // El motor persiste el nombre del miembro (MEDIUM); la frontera
        // expone el valor (medium). Contrato §2.2.
        severity: s.severity.toLowerCase(),
      }),
    ),
  };
}

function mapHumanResolution(
  row: typeof humanResolutions.$inferSelect,
): HumanResolution {
  return {
    action: row.action as HumanResolution["action"],
    analyst_id: row.analyst_id,
    notes: row.notes,
    resolved_at: toIso(row.resolved_at),
  };
}

function mapSnapshot(
  snapshot: unknown,
): CustomerBehavior | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  const s = snapshot as Record<string, unknown>;
  return {
    customer_id: String(s.customer_id ?? ""),
    usual_amount_avg: String(s.usual_amount_avg ?? ""),
    usual_hour_start: Number(s.usual_hour_start ?? 0),
    usual_hour_end: Number(s.usual_hour_end ?? 0),
    usual_countries: Array.isArray(s.usual_countries)
      ? s.usual_countries.map(String)
      : null,
    usual_devices: Array.isArray(s.usual_devices)
      ? s.usual_devices.map(String)
      : null,
    usual_channel: String(s.usual_channel ?? ""),
    account_creation_date: String(s.account_creation_date ?? ""),
    last_profile_update: String(s.last_profile_update ?? ""),
    daily_limit: String(s.daily_limit ?? ""),
    currency: String(s.currency ?? ""),
    timezone: String(s.timezone ?? ""),
    segment: String(s.segment ?? ""),
  };
}

function toIso(value: Date | string | null | undefined): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString();
  return value;
}
