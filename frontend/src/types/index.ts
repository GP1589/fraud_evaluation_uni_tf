export interface Transaction {
  id: string
  customerId: string
  amount: number
  currency: string
  country: string
  channel: "WEB" | "MOBILE"
  deviceId: string
  timestamp: string
  merchantId: string
  riskScore: number
  status: "APPROVED" | "PENDING" | "BLOCKED" | "FLAGGED"
  decision: "AGENTIC" | "HUMAN_REVIEWED" | "HUMAN_OVERRIDE" | "PENDING_REVIEW"
}

export interface Policy {
  id: string
  name: string
  description: string
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  category: string
  active: boolean
  createdAt: string
  updatedAt: string
  hitCount: number
}

export interface TransactionFilters {
  dateFrom: string
  dateTo: string
  status: string
  decision: string
}
