import { useCallback, useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DataTable } from "@/components/data-table"
import { createColumnHelper } from "@tanstack/react-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { Policy } from "@/types"
import { api, type PolicyDTO } from "@/lib/api"

const helper = createColumnHelper<Policy>()

interface PolicyForm {
  policy_id: string
  rule: string
  version: string
}

const emptyForm: PolicyForm = { policy_id: "", rule: "", version: "2025.1" }

export function Policies() {
  const [data, setData] = useState<PolicyDTO[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<PolicyDTO | null>(null)
  const [form, setForm] = useState<PolicyForm>(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await api.policies.list()
      setData(res.policies)
    } catch (e) {
      alert("Error: " + e)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setShowForm(true)
  }

  function openEdit(policy: PolicyDTO) {
    setEditing(policy)
    setForm({ policy_id: policy.policy_id, rule: policy.rule || "", version: policy.version || "" })
    setShowForm(true)
  }

  async function handleSubmit() {
    setSubmitting(true)
    try {
      if (editing) {
        await api.policies.update(editing.policy_id, {
          rule: form.rule,
          version: form.version,
        })
      } else {
        await api.policies.create(form)
      }
      setShowForm(false)
      setEditing(null)
      setForm(emptyForm)
      await load()
    } catch (e) {
      alert("Error: " + e)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(policy: PolicyDTO) {
    if (!window.confirm(`Delete policy ${policy.policy_id}?`)) return
    setDeleting(policy.policy_id)
    try {
      await api.policies.delete(policy.policy_id)
      await load()
    } catch (e) {
      alert("Error: " + e)
    } finally {
      setDeleting(null)
    }
  }

  const columns: ColumnDef<Policy>[] = [
    helper.accessor("policy_id", { id: "policy_id", header: "ID" }),
    helper.accessor("rule", { id: "rule", header: "Rule" }),
    helper.accessor("version", {
      id: "version",
      header: "Version",
      cell: ({ getValue }) => <Badge variant="outline">{getValue() || "-"}</Badge>,
    }),
    helper.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => openEdit(row.original)}>
            Edit
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={deleting === row.original.policy_id}
            onClick={() => handleDelete(row.original)}
          >
            {deleting === row.original.policy_id ? "Deleting..." : "Delete"}
          </Button>
        </div>
      ),
    }),
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Fraud Policies</h2>
        <Button onClick={() => (showForm ? setShowForm(false) : openCreate())}>
          {showForm ? "Cancel" : "Add Policy"}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editing ? `Edit Policy ${editing.policy_id}` : "New Policy"}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1">
                <Label>Policy ID</Label>
                <Input
                  value={form.policy_id}
                  disabled={!!editing}
                  onChange={(e) => setForm({ ...form, policy_id: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Rule</Label>
                <Input
                  value={form.rule}
                  onChange={(e) => setForm({ ...form, rule: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Version</Label>
                <Input
                  value={form.version}
                  onChange={(e) => setForm({ ...form, version: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Saving..." : editing ? "Update" : "Create"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={data} searchKey="policy_id" />
    </div>
  )
}
