import type { TransactionFilters } from "@/types"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { RotateCcw } from "lucide-react"

interface TableFiltersProps {
  filters: TransactionFilters
  onChange: (filters: TransactionFilters) => void
}

const statuses = [
  "RECEIVED",
  "ANALYZING",
  "DECIDED",
  "PENDING_HUMAN",
  "RESOLVED",
  "FAILED",
] as const

export function TableFilters({ filters, onChange }: TableFiltersProps) {
  const update = (field: keyof TransactionFilters, value: string | number) => {
    onChange({ ...filters, [field]: value })
  }

  const clear = () => {
    onChange({ status: "", customer_id: "", page: 1, limit: 50 })
  }

  const hasFilters = filters.status || filters.customer_id

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Customer</label>
        <Input
          value={filters.customer_id}
          onChange={(e) => update("customer_id", e.target.value)}
          placeholder="CUST-001"
          className="h-8 w-40"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Status</label>
        <select
          value={filters.status}
          onChange={(e) => update("status", e.target.value)}
          className="flex h-8 w-44 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">All Statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={clear} className="h-8">
          <RotateCcw className="mr-1 h-3 w-3" />
          Clear
        </Button>
      )}
    </div>
  )
}
