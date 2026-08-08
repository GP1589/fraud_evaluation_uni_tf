export type CaseStatus =
  | "RECEIVED"
  | "ANALYZING"
  | "DECIDED"
  | "PENDING_HUMAN"
  | "RESOLVED"
  | "FAILED"

export type DecisionType =
  | "APPROVE"
  | "CHALLENGE"
  | "BLOCK"
  | "ESCALATE_TO_HUMAN"

export interface Transaction {
  transaction_id: string
  customer_id: string
  amount: string
  currency: string
  country: string
  channel: string
  device_id: string
  timestamp: string
  merchant_id: string
  status: CaseStatus | string | null
}

export interface CustomerBehavior {
  customer_id: string
  usual_amount_avg: string
  usual_hour_start: number
  usual_hour_end: number
  usual_countries: string[] | null
  usual_devices: string[] | null
  usual_channel: string
  account_creation_date: string
  last_profile_update: string
  daily_limit: string
  currency: string
  timezone: string
  segment: string
}

export interface Signal {
  code: string
  description: string
  severity: string
}

export interface Decision {
  decision: DecisionType
  confidence: number
  risk_score: number | null
  base_confidence: number | null
  confidence_rationale: string | null
  scoring_version: string | null
  signals: Signal[]
  citations_internal: unknown[]
  citations_external: unknown[]
  debate: {
    pro_fraud_argument: string
    pro_customer_argument: string
  }
  agent_route: string[]
  degraded_agents: string[]
  explanation_customer: string
  explanation_audit: string
  decided_at: string | null
}

export interface HumanResolution {
  action: "APPROVE" | "REJECT" | "BLOCK" | "CHALLENGE"
  analyst_id: string
  notes: string | null
  resolved_at: string
}

export interface CaseSummary {
  case_id: string
  status: CaseStatus
  decision: DecisionType | null
  confidence: number | null
  amount: string
  customer_id: string
  created_at: string
}

export interface CaseDetail {
  case_id: string
  status: CaseStatus
  transaction: Transaction
  customer: CustomerBehavior | null
  decision: Decision | null
  human_resolution: HumanResolution | null
  created_at: string
  updated_at: string
}

export interface CaseCreated {
  case_id: string
  status: string
  created_at: string
  created: boolean
}

export interface Policy {
  id?: string
  policy_id: string
  rule: string | null
  version: string | null
  created_at?: string | null
}

export interface TransactionFilters {
  status: string
  customer_id: string
  page: number
  limit: number
}
