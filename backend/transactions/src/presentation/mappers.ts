import {
  CaseDetail,
  CaseSummary,
  CustomerBehavior,
  Decision,
  HumanResolution,
  Signal,
  Transaction,
} from "../domain/transaction";

// La serialización ya ocurre en el dominio (montos como string, ISO UTC,
// enums por valor); estos mappers solo tipan la frontera.

export interface TransactionResponse {
  transaction_id: string;
  customer_id: string;
  amount: string;
  currency: string;
  country: string;
  channel: string;
  device_id: string;
  timestamp: string;
  merchant_id: string;
  status: string | null;
}

export interface CustomerBehaviorResponse {
  customer_id: string;
  usual_amount_avg: string;
  usual_hour_start: number;
  usual_hour_end: number;
  usual_countries: string[] | null;
  usual_devices: string[] | null;
  usual_channel: string;
  account_creation_date: string;
  last_profile_update: string;
  daily_limit: string;
  currency: string;
  timezone: string;
  segment: string;
}

export interface SignalResponse {
  code: string;
  description: string;
  severity: string;
}

export interface DecisionResponse {
  decision: string;
  risk_score: number | null;
  confidence: number;
  base_confidence: number | null;
  confidence_rationale: string | null;
  scoring_version: string | null;
  signals: SignalResponse[];
  citations_internal: unknown[];
  citations_external: unknown[];
  debate: { pro_fraud_argument: string; pro_customer_argument: string };
  agent_route: string[];
  degraded_agents: string[];
  explanation_customer: string;
  explanation_audit: string;
  decided_at: string | null;
}

export interface HumanResolutionResponse {
  action: string;
  analyst_id: string;
  notes: string | null;
  resolved_at: string;
}

export interface CaseSummaryResponse {
  case_id: string;
  status: string;
  decision: string | null;
  confidence: number | null;
  amount: string;
  customer_id: string;
  created_at: string;
}

export interface CaseDetailResponse {
  case_id: string;
  status: string;
  transaction: TransactionResponse;
  customer: CustomerBehaviorResponse | null;
  decision: DecisionResponse | null;
  human_resolution: HumanResolutionResponse | null;
  created_at: string;
  updated_at: string;
}

export interface CaseCreatedResponse {
  case_id: string;
  status: string;
  created_at: string;
}

export function toTransactionResponse(tx: Transaction): TransactionResponse {
  return { ...tx };
}

export function toCustomerBehaviorResponse(
  customer: CustomerBehavior,
): CustomerBehaviorResponse {
  return { ...customer };
}

export function toCaseSummaryResponse(c: CaseSummary): CaseSummaryResponse {
  return { ...c };
}

export function toCaseDetailResponse(c: CaseDetail): CaseDetailResponse {
  return {
    case_id: c.case_id,
    status: c.status,
    transaction: toTransactionResponse(c.transaction),
    customer: c.customer ? toCustomerBehaviorResponse(c.customer) : null,
    decision: c.decision ? toDecisionResponse(c.decision) : null,
    human_resolution: c.human_resolution
      ? toHumanResolutionResponse(c.human_resolution)
      : null,
    created_at: c.created_at,
    updated_at: c.updated_at,
  };
}

export function toDecisionResponse(d: Decision): DecisionResponse {
  return {
    decision: d.decision,
    risk_score: d.risk_score,
    confidence: d.confidence,
    base_confidence: d.base_confidence,
    confidence_rationale: d.confidence_rationale,
    scoring_version: d.scoring_version,
    signals: d.signals.map(toSignalResponse),
    citations_internal: d.citations_internal,
    citations_external: d.citations_external,
    debate: d.debate,
    agent_route: d.agent_route,
    degraded_agents: d.degraded_agents,
    explanation_customer: d.explanation_customer,
    explanation_audit: d.explanation_audit,
    decided_at: d.decided_at,
  };
}

export function toSignalResponse(s: Signal): SignalResponse {
  return { ...s };
}

export function toHumanResolutionResponse(
  h: HumanResolution,
): HumanResolutionResponse {
  return { ...h };
}

export function toCaseCreatedResponse(c: {
  case_id: string;
  status: string;
  created_at: string;
}): CaseCreatedResponse {
  return { ...c };
}
