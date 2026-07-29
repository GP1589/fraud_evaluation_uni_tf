import type { TransactionFilters } from "@/types"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { RotateCcw } from "lucide-react"

interface TableFiltersProps {
  filters: TransactionFilters
  onChange: (filters: TransactionFilters) => void
}

const statuses = ["APPROVED", "PENDING", "BLOCKED", "FLAGGED"] as const
const decisions = [
  { value: "AGENTIC", label: "Agentic" },
  { value: "HUMAN_REVIEWED", label: "Human Reviewed" },
  { value: "HUMAN_OVERRIDE", label: "Human Override" },
  { value: "PENDING_REVIEW", label: "Pending Review" },
] as const

export function TableFilters({ filters, onChange }: TableFiltersProps) {
  const update = (field: keyof TransactionFilters, value: string) => {
    onChange({ ...filters, [field]: value })
  }

  const clear = () => {
    onChange({ dateFrom: "", dateTo: "", status: "", decision: "" })
  }

  const hasFilters = filters.dateFrom || filters.dateTo || filters.status || filters.decision

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Date From</label>
        <Input
          type="date"
          value={filters.dateFrom}
          onChange={(e) => update("dateFrom", e.target.value)}
          className="h-8 w-40"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Date To</label>
        <Input
          type="date"
          value={filters.dateTo}
          onChange={(e) => update("dateTo", e.target.value)}
          className="h-8 w-40"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Status</label>
        <select
          value={filters.status}
          onChange={(e) => update("status", e.target.value)}
          className="flex h-8 w-36 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">All Statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Decision</label>
        <select
          value={filters.decision}
          onChange={(e) => update("decision", e.target.value)}
          className="flex h-8 w-40 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">All Decisions</option>
          {decisions.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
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
