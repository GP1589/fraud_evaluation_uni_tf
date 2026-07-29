import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { DataTable } from "@/components/data-table"
import { TableFilters } from "@/components/table-filters"
import { mockTransactions, transactionColumns } from "@/data/mock-transactions"
import { createColumnHelper } from "@tanstack/react-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { Transaction, TransactionFilters } from "@/types"

const helper = createColumnHelper<Transaction>()

const emptyFilters: TransactionFilters = {
  dateFrom: "",
  dateTo: "",
  status: "",
  decision: "",
}

function statusBadge(status: string) {
  const variants: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
    APPROVED: "default",
    PENDING: "secondary",
    BLOCKED: "destructive",
    FLAGGED: "outline",
  }
  return <Badge variant={variants[status] || "outline"}>{status}</Badge>
}

function riskScoreBadge(score: number) {
  const color = score >= 0.8 ? "destructive" : score >= 0.5 ? "secondary" : "default"
  return <Badge variant={color}>{(score * 100).toFixed(0)}%</Badge>
}

function decisionBadge(decision: string) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
    AGENTIC: { label: "Agentic", variant: "default" },
    HUMAN_REVIEWED: { label: "Human Reviewed", variant: "secondary" },
    HUMAN_OVERRIDE: { label: "Human Override", variant: "destructive" },
    PENDING_REVIEW: { label: "Pending Review", variant: "outline" },
  }
  const info = map[decision]
  return info ? <Badge variant={info.variant}>{info.label}</Badge> : <Badge>{decision}</Badge>
}

const columnDefs: ColumnDef<Transaction>[] = transactionColumns.map((col) => {
  const base = helper.accessor(col.accessorKey as keyof Transaction, {
    id: col.id,
    header: col.header,
  })
  if (col.id === "status") {
    return helper.accessor("status", {
      id: "status",
      header: "Status",
      cell: ({ getValue }) => statusBadge(getValue()),
    })
  }
  if (col.id === "riskScore") {
    return helper.accessor("riskScore", {
      id: "riskScore",
      header: "Risk Score",
      cell: ({ getValue }) => riskScoreBadge(getValue()),
    })
  }
  if (col.id === "amount") {
    return helper.accessor("amount", {
      id: "amount",
      header: "Amount",
      cell: ({ getValue }) => {
        const value = getValue()
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
        }).format(value)
      },
    })
  }
  if (col.id === "decision") {
    return helper.accessor("decision", {
      id: "decision",
      header: "Decision",
      cell: ({ getValue }) => decisionBadge(getValue()),
    })
  }
  return base
})

export function Transactions() {
  const [filters, setFilters] = useState<TransactionFilters>(emptyFilters)

  const filteredData = useMemo(() => {
    return mockTransactions.filter((tx) => {
      if (filters.dateFrom) {
        const d = tx.timestamp.split("T")[0]
        if (d < filters.dateFrom) return false
      }
      if (filters.dateTo) {
        const d = tx.timestamp.split("T")[0]
        if (d > filters.dateTo) return false
      }
      if (filters.status && tx.status !== filters.status) return false
      if (filters.decision && tx.decision !== filters.decision) return false
      return true
    })
  }, [filters])

  return (
    <div className="space-y-4">
      <TableFilters filters={filters} onChange={setFilters} />
      <DataTable
        columns={columnDefs}
        data={filteredData}
        searchKey="id"
      />
    </div>
  )
}
