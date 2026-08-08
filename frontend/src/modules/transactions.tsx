import { useCallback, useEffect, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { DataTable } from "@/components/data-table"
import { TableFilters } from "@/components/table-filters"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { createColumnHelper } from "@tanstack/react-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { Transaction, TransactionFilters } from "@/types"
import { api, type CustomerBehaviorDTO, type TransactionDTO } from "@/lib/api"

const TERMINAL_DETAIL_STATUSES = ["DECIDED", "PENDING_HUMAN", "FAILED", "RESOLVED"]

const helper = createColumnHelper<Transaction>()

const emptyFilters: TransactionFilters = { status: "", customer_id: "", page: 1, limit: 50 }

const STATUS_VARIANTS: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
  RECEIVED: "secondary",
  ANALYZING: "outline",
  DECIDED: "default",
  PENDING_HUMAN: "destructive",
  RESOLVED: "default",
  FAILED: "destructive",
}

function statusBadge(status: string | null) {
  return <Badge variant={STATUS_VARIANTS[status || ""] || "outline"}>{status || "-"}</Badge>
}

function formatAmount(amount: string | null) {
  if (!amount) return "-"
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(amount))
}

interface DetailPanelProps {
  transaction: TransactionDTO
  customer: CustomerBehaviorDTO | null
  onClose: () => void
  onEvaluate: (id: string) => void
  evaluating: boolean
  polling: boolean
}

function DetailPanel({ transaction, customer, onClose, onEvaluate, evaluating, polling }: DetailPanelProps) {
  return (
    <DialogContent className="max-w-3xl">
      <DialogHeader>
        <DialogTitle>Transaction {transaction.transaction_id}</DialogTitle>
        <div className="flex items-center gap-2">
          {polling && (
            <span className="text-xs text-muted-foreground">auto-refresh 5s</span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEvaluate(transaction.transaction_id)}
            disabled={evaluating || polling}
          >
            {evaluating ? "Evaluating..." : "Evaluate"}
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Customer</p>
            <p className="font-medium">{transaction.customer_id || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Amount</p>
            <p className="font-medium">{transaction.amount}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Status</p>
            {statusBadge(transaction.status)}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Timestamp</p>
            <p className="font-medium">{transaction.timestamp || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Country</p>
            <p className="font-medium">{transaction.country || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Channel</p>
            <p className="font-medium">{transaction.channel || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Merchant</p>
            <p className="font-medium">{transaction.merchant_id || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Currency</p>
            <p className="font-medium">{transaction.currency || "-"}</p>
          </div>
        </div>

        <Separator />

        <div>
          <h4 className="mb-2 text-sm font-semibold">Customer Behavior Profile</h4>
          {customer ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Usual Amount Avg</p>
                <p className="font-medium">{customer.usual_amount_avg || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Usual Channel</p>
                <p className="font-medium">{customer.usual_channel || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Usual Countries</p>
                <p className="font-medium">{customer.usual_countries?.join(", ") || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Usual Devices</p>
                <p className="font-medium">{customer.usual_devices?.join(", ") || "-"}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No customer behavior profile found.</p>
          )}
        </div>
      </div>
    </DialogContent>
  )
}

const emptyForm = {
  transaction_id: "",
  customer_id: "",
  amount: "",
  currency: "USD",
  country: "",
  channel: "web",
  device_id: "",
  timestamp: "",
  merchant_id: "",
}

export function Transactions() {
  const [data, setData] = useState<TransactionDTO[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(50)
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState<TransactionFilters>(emptyFilters)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [submitting, setSubmitting] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<{ transaction: TransactionDTO; customer: CustomerBehaviorDTO | null } | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [evaluating, setEvaluating] = useState<string | null>(null)
  const [detailPolling, setDetailPolling] = useState(false)
  const [listPolling, setListPolling] = useState(false)
  const detailPollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const listPollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true)
    try {
      const params: Record<string, string> = { page: String(page), limit: String(limit) }
      if (filters.status) params.status = filters.status
      if (filters.customer_id) params.customer_id = filters.customer_id
      const res = await api.transactions.list(params)
      setData(res.items)
      setTotal(res.total)
    } catch (e) {
      if (!opts?.silent) alert("Error: " + e)
    } finally {
      if (!opts?.silent) setLoading(false)
    }
  }, [filters, page, limit])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    setDetailLoading(true)
    api.transactions
      .get(selectedId)
      .then(setDetail)
      .catch((e) => alert("Error: " + e))
      .finally(() => setDetailLoading(false))
  }, [selectedId])

  const stopDetailPolling = useCallback(() => {
    if (detailPollTimerRef.current) {
      clearInterval(detailPollTimerRef.current)
      detailPollTimerRef.current = null
    }
    setDetailPolling(false)
  }, [])

  const stopListPolling = useCallback(() => {
    if (listPollTimerRef.current) {
      clearInterval(listPollTimerRef.current)
      listPollTimerRef.current = null
    }
    setListPolling(false)
  }, [])

  const hasAnalyzing = data.some((t) => t.status === "ANALYZING")

  useEffect(() => {
    if (hasAnalyzing) {
      if (!listPollTimerRef.current) {
        setListPolling(true)
        listPollTimerRef.current = setInterval(() => {
          load({ silent: true })
        }, 25000)
      }
    } else {
      stopListPolling()
    }
  }, [hasAnalyzing, load, stopListPolling])

  useEffect(() => () => {
    stopDetailPolling()
    stopListPolling()
  }, [stopDetailPolling, stopListPolling])

  async function handleEvaluate(id: string) {
    setEvaluating(id)
    setData((prev) =>
      prev.map((t) => (t.transaction_id === id ? { ...t, status: "ANALYZING" } : t))
    )
    try {
      await api.transactions.evaluate(id)
      if (selectedId === id && detail) {
        stopDetailPolling()
        setDetailPolling(true)
        detailPollTimerRef.current = setInterval(async () => {
          try {
            const res = await api.transactions.get(id)
            setDetail(res)
            if (TERMINAL_DETAIL_STATUSES.includes(res.transaction.status || "")) {
              stopDetailPolling()
              load({ silent: true })
            }
          } catch (e) {
            stopDetailPolling()
            alert("Error: " + e)
          }
        }, 5000)
      }
    } catch (e) {
      alert("Error: " + e)
      await load({ silent: true })
    } finally {
      setEvaluating(null)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit))

  async function handleCreate() {
    setSubmitting(true)
    try {
      const res = await api.cases.create({
        ...form,
        currency: form.currency.toUpperCase(),
        country: form.country.toUpperCase(),
      })
      alert(
        res.created
          ? `Case created (202): ${res.case_id}`
          : `Case already existed (200): ${res.case_id}`,
      )
      setShowForm(false)
      setForm(emptyForm)
      await load()
    } catch (e) {
      alert("Error: " + e)
    } finally {
      setSubmitting(false)
    }
  }

  const columns: ColumnDef<Transaction>[] = [
    helper.accessor("transaction_id", { id: "transaction_id", header: "ID" }),
    helper.accessor("customer_id", { id: "customer_id", header: "Customer" }),
    helper.accessor("amount", {
      id: "amount",
      header: "Amount",
      cell: ({ getValue }) => formatAmount(getValue()),
    }),
    helper.accessor("currency", { id: "currency", header: "Currency" }),
    helper.accessor("country", { id: "country", header: "Country" }),
    helper.accessor("channel", { id: "channel", header: "Channel" }),
    helper.accessor("merchant_id", { id: "merchant_id", header: "Merchant" }),
    helper.accessor("status", {
      id: "status",
      header: "Status",
      cell: ({ getValue }) => statusBadge(getValue()),
    }),
    helper.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleEvaluate(row.original.transaction_id)}
            disabled={evaluating === row.original.transaction_id || row.original.status === "ANALYZING"}
          >
            Evaluate
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedId(row.original.transaction_id)}
          >
            View
          </Button>
        </div>
      ),
    }),
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Transactions</h2>
        <div className="flex items-center gap-2">
          {listPolling && (
            <span className="text-xs text-muted-foreground">auto-refresh 25s</span>
          )}
          <Button onClick={() => setShowForm(!showForm)}>
            {showForm ? "Cancel" : "New Transaction"}
          </Button>
        </div>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Submit Transaction for Evaluation (creates a case)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>transaction_id</Label>
                <Input value={form.transaction_id} onChange={(e) => setForm({ ...form, transaction_id: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>customer_id</Label>
                <Input value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>amount (decimal)</Label>
                <Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>currency</Label>
                <Input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>country</Label>
                <Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>channel</Label>
                <select
                  value={form.channel}
                  onChange={(e) => setForm({ ...form, channel: e.target.value })}
                  className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                >
                  <option value="web">web</option>
                  <option value="mobile">mobile</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>device_id</Label>
                <Input value={form.device_id} onChange={(e) => setForm({ ...form, device_id: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>timestamp (ISO)</Label>
                <Input value={form.timestamp} onChange={(e) => setForm({ ...form, timestamp: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>merchant_id</Label>
                <Input value={form.merchant_id} onChange={(e) => setForm({ ...form, merchant_id: e.target.value })} />
              </div>
            </div>
            <Button className="mt-4" onClick={handleCreate} disabled={submitting}>
              {submitting ? "Submitting..." : "Create Case"}
            </Button>
          </CardContent>
        </Card>
      )}

      <TableFilters filters={filters} onChange={setFilters} />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : (
        <DataTable columns={columns} data={data} searchKey="transaction_id" showPagination={false} />
      )}

      <div className="flex items-center justify-between space-x-2">
        <div className="text-sm text-muted-foreground">
          Page {page} of {totalPages} ({total} total)
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
            Next
          </Button>
        </div>
      </div>

      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
      >
        {detailLoading ? (
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Loading detail...</DialogTitle>
            </DialogHeader>
          </DialogContent>
        ) : (
          detail && (
            <DetailPanel
              transaction={detail.transaction}
              customer={detail.customer}
              onClose={() => setSelectedId(null)}
              onEvaluate={handleEvaluate}
              evaluating={evaluating === detail.transaction.transaction_id}
              polling={detailPolling}
            />
          )
        )}
      </Dialog>
    </div>
  )
}
