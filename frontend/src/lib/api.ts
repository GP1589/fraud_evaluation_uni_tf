const API_BASE = import.meta.env.VITE_API_URL || "/api/v1"

async function request<T>(path: string, opts?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...opts?.headers },
    ...opts,
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`${res.status} ${res.statusText}: ${body}`)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

export interface TransactionDTO {
  transaction_id: string
  customer_id: string
  amount: string
  currency: string
  country: string
  channel: string
  device_id: string
  timestamp: string
  merchant_id: string
  status: string | null
}

export interface CustomerBehaviorDTO {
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

export interface SignalDTO {
  code: string
  description: string
  severity: string
}

export interface DecisionDTO {
  decision: string
  risk_score: number | null
  confidence: number
  base_confidence: number | null
  confidence_rationale: string | null
  scoring_version: string | null
  signals: SignalDTO[]
  citations_internal: unknown[]
  citations_external: unknown[]
  debate: { pro_fraud_argument: string; pro_customer_argument: string }
  agent_route: string[]
  degraded_agents: string[]
  explanation_customer: string
  explanation_audit: string
  decided_at: string | null
}

export interface HumanResolutionDTO {
  action: string
  analyst_id: string
  notes: string | null
  resolved_at: string
}

export interface CaseSummaryDTO {
  case_id: string
  status: string
  decision: string | null
  confidence: number | null
  amount: string
  customer_id: string
  created_at: string
}

export interface CaseDetailDTO {
  case_id: string
  status: string
  transaction: TransactionDTO
  customer: CustomerBehaviorDTO | null
  decision: DecisionDTO | null
  human_resolution: HumanResolutionDTO | null
  created_at: string
  updated_at: string
}

export interface PolicyDTO {
  id?: string
  policy_id: string
  rule: string | null
  version: string | null
  created_at?: string | null
}

export interface TransactionListResponse {
  total: number
  page: number
  limit: number
  items: TransactionDTO[]
}

export interface CaseListResponse {
  total: number
  limit: number
  offset: number
  items: CaseSummaryDTO[]
}

export const api = {
  transactions: {
    list(params?: Record<string, string>) {
      const qs = params ? "?" + new URLSearchParams(params) : ""
      return request<TransactionListResponse>(`/transactions${qs}`)
    },
    get(id: string) {
      return request<{ transaction: TransactionDTO; customer: CustomerBehaviorDTO | null }>(
        `/transactions/${id}`
      )
    },
    evaluate(id: string) {
      return request<{ message: string }>(`/transactions/${id}/evaluate`, { method: "POST" })
    },
  },
  cases: {
    create(body: Record<string, unknown>) {
      return request<{ case_id: string; status: string; created_at: string; created: boolean }>(
        "/cases",
        { method: "POST", body: JSON.stringify(body) }
      )
    },
    list(params?: Record<string, string>) {
      const qs = params ? "?" + new URLSearchParams(params) : ""
      return request<CaseListResponse>(`/cases${qs}`)
    },
    get(id: string) {
      return request<CaseDetailDTO>(`/cases/${id}`)
    },
    resolve(id: string, body: { action: string; analyst_id: string; notes?: string | null }) {
      return request<CaseDetailDTO>(`/cases/${id}/resolution`, {
        method: "POST",
        body: JSON.stringify(body),
      })
    },
    reEvaluate(id: string) {
      return request<{ message: string }>(`/cases/${id}/evaluate`, { method: "POST" })
    },
  },
  policies: {
    list() {
      return request<{ policies: PolicyDTO[] }>("/policies")
    },
    get(id: string) {
      return request<{ policy: PolicyDTO }>(`/policies/${id}`)
    },
    create(body: { policy_id: string; rule: string; version: string }) {
      return request<{ policy: PolicyDTO }>("/policies", {
        method: "POST",
        body: JSON.stringify(body),
      })
    },
    update(id: string, body: { rule?: string; version?: string }) {
      return request<{ policy: PolicyDTO }>(`/policies/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      })
    },
    delete(id: string) {
      return request<void>(`/policies/${id}`, { method: "DELETE" })
    },
  },
}
