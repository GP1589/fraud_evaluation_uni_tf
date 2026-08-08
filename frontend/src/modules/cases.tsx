import { useCallback, useEffect, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { CaseStatus } from "@/types"
import { api, type CaseDetailDTO, type CaseSummaryDTO } from "@/lib/api"

const STATUSES: CaseStatus[] = [
  "RECEIVED",
  "ANALYZING",
  "DECIDED",
  "PENDING_HUMAN",
  "RESOLVED",
  "FAILED",
]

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

function severityBadge(severity: string) {
  const variant: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
    high: "destructive",
    medium: "outline",
    low: "secondary",
  }
  return <Badge variant={variant[severity] || "outline"}>{severity}</Badge>
}

function fmtDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : "-"
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}

function DecisionPanel({ detail }: { detail: CaseDetailDTO }) {
  const d = detail.decision
  if (!d) {
    return <p className="text-sm text-muted-foreground">Sin decisión todavía (en {detail.status}).</p>
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Field label="Decisión" value={statusBadge(d.decision)} />
        <Field label="Confianza" value={`${(d.confidence * 100).toFixed(1)}%`} />
        <Field label="Riesgo" value={d.risk_score != null ? d.risk_score.toFixed(2) : "-"} />
        <Field label="Base confianza" value={d.base_confidence != null ? d.base_confidence.toFixed(2) : "-"} />
      </div>
      {d.confidence_rationale && (
        <p className="text-sm text-muted-foreground">{d.confidence_rationale}</p>
      )}

      {d.degraded_agents.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">Agentes degradados</h4>
          <div className="flex flex-wrap gap-2">
            {d.degraded_agents.map((a) => (
              <Badge key={a} variant="destructive">{a}</Badge>
            ))}
          </div>
        </div>
      )}

      <div>
        <h4 className="mb-1 text-sm font-semibold">Señales</h4>
        {d.signals.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguna.</p>
        ) : (
          <div className="space-y-1">
            {d.signals.map((s) => (
              <div key={s.code} className="flex items-center gap-2 text-sm">
                <Badge variant="outline">{s.code}</Badge>
                {severityBadge(s.severity)}
                <span className="text-muted-foreground">{s.description}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <h4 className="mb-1 text-sm font-semibold">Citas internas (políticas)</h4>
          <p className="text-sm text-muted-foreground">
            {d.citations_internal.length === 0
              ? "Ninguna."
              : d.citations_internal.map((c) => (c as { policy_id?: string }).policy_id).join(", ")}
          </p>
        </div>
        <div>
          <h4 className="mb-1 text-sm font-semibold">Citas externas</h4>
          <p className="text-sm text-muted-foreground">
            {d.citations_external.length === 0 ? "Ninguna." : d.citations_external.length + " fuente(s)"}
          </p>
        </div>
      </div>

      <div>
        <h4 className="mb-1 text-sm font-semibold">Debate</h4>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <div className="rounded-md border p-2 text-sm">
            <strong>Pro fraude:</strong> {d.debate.pro_fraud_argument || "-"}
          </div>
          <div className="rounded-md border p-2 text-sm">
            <strong>Pro cliente:</strong> {d.debate.pro_customer_argument || "-"}
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-1 text-sm font-semibold">Explicación de auditoría</h4>
        <p className="text-sm text-muted-foreground">{d.explanation_audit || "-"}</p>
      </div>
    </div>
  )
}

export function Cases() {
  const [items, setItems] = useState<CaseSummaryDTO[]>([])
  const [total, setTotal] = useState(0)
  const [statusFilter, setStatusFilter] = useState<string>("PENDING_HUMAN")
  const [loading, setLoading] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<CaseDetailDTO | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [analystId, setAnalystId] = useState("analyst-1")
  const [notes, setNotes] = useState("")
  const [resolving, setResolving] = useState(false)
  const [polling, setPolling] = useState(false)
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = { limit: "50", offset: "0" }
      if (statusFilter) params.status = statusFilter
      const res = await api.cases.list(params)
      setItems(res.items)
      setTotal(res.total)
    } catch (e) {
      alert("Error: " + e)
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  const refreshDetail = useCallback(async (id: string) => {
    const res = await api.cases.get(id)
    setDetail(res)
    return res
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
    setPolling(false)
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      stopPolling()
      return
    }
    setDetailLoading(true)
    api.cases
      .get(selectedId)
      .then(setDetail)
      .catch((e) => alert("Error: " + e))
      .finally(() => setDetailLoading(false))
  }, [selectedId, stopPolling])

  useEffect(() => () => stopPolling(), [stopPolling])

  const openAndPoll = useCallback(
    async (id: string) => {
      setSelectedId(id)
      stopPolling()
      setPolling(true)
      pollTimerRef.current = setInterval(async () => {
        const res = await refreshDetail(id)
        if (res && ["DECIDED", "PENDING_HUMAN", "RESOLVED", "FAILED"].includes(res.status)) {
          stopPolling()
          load()
        }
      }, 5000)
    },
    [refreshDetail, stopPolling, load]
  )

  async function handleResolve(action: "APPROVE" | "REJECT" | "BLOCK" | "CHALLENGE") {
    if (!selectedId || !detail) return
    setResolving(true)
    try {
      const res = await api.cases.resolve(selectedId, {
        action,
        analyst_id: analystId,
        notes: notes || null,
      })
      setDetail(res)
      stopPolling()
      await load()
    } catch (e) {
      alert("Error: " + e)
    } finally {
      setResolving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Cases / HITL</h2>
        <div className="flex items-center gap-2">
          <select
            className="h-9 rounded-md border bg-transparent px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cola de casos ({total})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay casos con ese estado.</p>
          ) : (
            <div className="space-y-2">
              {items.map((c) => (
                <div
                  key={c.case_id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-mono">{c.case_id}</span>
                    {statusBadge(c.status)}
                    {c.decision && <Badge variant="secondary">{c.decision}</Badge>}
                    <span>amount {c.amount}</span>
                    <span className="text-muted-foreground">{c.customer_id}</span>
                    <span className="text-xs text-muted-foreground">{fmtDate(c.created_at)}</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openAndPoll(c.case_id)}>
                    {c.status === "PENDING_HUMAN" ? "Revisar" : "Ver"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) {
            stopPolling()
            setSelectedId(null)
          }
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
            <DialogContent className="max-w-3xl">
              <DialogHeader className="flex flex-row items-center justify-between space-y-0">
                <DialogTitle>Case {detail.case_id}</DialogTitle>
                <div className="flex items-center gap-2">
                  {polling && (
                    <span className="text-xs text-muted-foreground">auto-refresh 5s</span>
                  )}
                  <Button variant="outline" size="sm" onClick={() => refreshDetail(detail.case_id)}>
                    Refresh
                  </Button>
                </div>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <Field label="Status" value={statusBadge(detail.status)} />
                  <Field label="Transaction" value={detail.transaction.transaction_id} />
                  <Field label="Amount" value={detail.transaction.amount} />
                  <Field label="Timestamp" value={fmtDate(detail.transaction.timestamp)} />
                  <Field label="Customer" value={detail.transaction.customer_id} />
                  <Field label="Country" value={detail.transaction.country} />
                  <Field label="Channel" value={detail.transaction.channel} />
                  <Field label="Merchant" value={detail.transaction.merchant_id} />
                </div>

                <Separator />

                <div>
                  <h4 className="mb-2 text-sm font-semibold">Perfil del cliente</h4>
                  {detail.customer ? (
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                      <Field label="Promedio habitual" value={detail.customer.usual_amount_avg} />
                      <Field label="Moneda" value={detail.customer.currency} />
                      <Field label="Horario" value={`${detail.customer.usual_hour_start}-${detail.customer.usual_hour_end}`} />
                      <Field label="Países habituales" value={detail.customer.usual_countries?.join(", ") || "-"} />
                      <Field label="Dispositivos" value={detail.customer.usual_devices?.join(", ") || "-"} />
                      <Field label="Canal" value={detail.customer.usual_channel} />
                      <Field label="Segmento" value={detail.customer.segment} />
                      <Field label="Límite diario" value={detail.customer.daily_limit} />
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Cliente sin perfil previo.</p>
                  )}
                </div>

                <Separator />

                <div>
                  <h4 className="mb-2 text-sm font-semibold">Decisión</h4>
                  <DecisionPanel detail={detail} />
                </div>

                {detail.status === "PENDING_HUMAN" && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="mb-2 text-sm font-semibold">Resolución humana</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <Label>Analista</Label>
                          <Input value={analystId} onChange={(e) => setAnalystId(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <Label>Notas</Label>
                          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
                        </div>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Button
                          variant="default"
                          onClick={() => handleResolve("APPROVE")}
                          disabled={resolving || !analystId}
                        >
                          Aprobar
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => handleResolve("REJECT")}
                          disabled={resolving || !analystId}
                        >
                          Rechazar
                        </Button>
                        <Button
                          variant="default"
                          onClick={() => handleResolve("BLOCK")}
                          disabled={resolving || !analystId}
                        >
                          Ejecutar BLOCK
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleResolve("CHALLENGE")}
                          disabled={resolving || !analystId}
                        >
                          Ejecutar CHALLENGE
                        </Button>
                      </div>
                    </div>
                  </>
                )}

                {detail.human_resolution && (
                  <div>
                    <h4 className="mb-1 text-sm font-semibold">Resolución aplicada</h4>
                    <p className="text-sm text-muted-foreground">
                      {detail.human_resolution.action} · {detail.human_resolution.analyst_id} ·{" "}
                      {fmtDate(detail.human_resolution.resolved_at)}
                      {detail.human_resolution.notes ? ` · ${detail.human_resolution.notes}` : ""}
                    </p>
                  </div>
                )}
              </div>
            </DialogContent>
          )
        )}
      </Dialog>
    </div>
  )
}
