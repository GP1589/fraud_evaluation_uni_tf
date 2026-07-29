import { Badge } from "@/components/ui/badge"
import { DataTable } from "@/components/data-table"
import { mockPolicies, policyColumns } from "@/data/mock-policies"
import { createColumnHelper } from "@tanstack/react-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { Policy } from "@/types"

const helper = createColumnHelper<Policy>()

function activeBadge(active: boolean) {
  return active
    ? <Badge variant="default" className="bg-green-600">Active</Badge>
    : <Badge variant="secondary">Inactive</Badge>
}

function severityBadge(severity: string) {
  const variants: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
    CRITICAL: "destructive",
    HIGH: "destructive",
    MEDIUM: "secondary",
    LOW: "default",
  }
  return <Badge variant={variants[severity] || "outline"}>{severity}</Badge>
}

const columnDefs: ColumnDef<Policy>[] = policyColumns.map((col) => {
  const base = helper.accessor(col.accessorKey as keyof Policy, {
    id: col.id,
    header: col.header,
  })
  if (col.id === "active") {
    return helper.accessor("active", {
      id: "active",
      header: "Active",
      cell: ({ getValue }) => activeBadge(getValue()),
    })
  }
  if (col.id === "severity") {
    return helper.accessor("severity", {
      id: "severity",
      header: "Severity",
      cell: ({ getValue }) => severityBadge(getValue()),
    })
  }
  return base
})

export function Policies() {
  return (
    <DataTable
      columns={columnDefs}
      data={mockPolicies}
      searchKey="name"
    />
  )
}
