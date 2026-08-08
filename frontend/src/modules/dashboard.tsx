import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeftRight, Shield, AlertTriangle, CheckCircle } from "lucide-react"
import { api } from "@/lib/api"

interface Stats {
  transactionsTotal: number
  policiesCount: number
  flagged: number
  approved: number
}

const initialStats: Stats = {
  transactionsTotal: 0,
  policiesCount: 0,
  flagged: 0,
  approved: 0,
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats>(initialStats)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.cases.list({ limit: "200", offset: "0" }),
      api.policies.list(),
    ])
      .then(([casesRes, polRes]) => {
        const items = casesRes.items
        setStats({
          transactionsTotal: casesRes.total,
          policiesCount: polRes.policies.length,
          flagged: items.filter(
            (c) =>
              c.status === "PENDING_HUMAN" ||
              c.decision === "BLOCK" ||
              c.decision === "CHALLENGE" ||
              c.decision === "ESCALATE_TO_HUMAN",
          ).length,
          approved: items.filter((c) => c.decision === "APPROVE").length,
        })
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const cards = [
    { label: "Transactions Total", value: stats.transactionsTotal, icon: ArrowLeftRight },
    { label: "Active Policies", value: stats.policiesCount, icon: Shield },
    { label: "Flagged", value: stats.flagged, icon: AlertTriangle },
    { label: "Approved", value: stats.approved, icon: CheckCircle },
  ]

  return (
    <div className="space-y-6">
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {cards.map((s) => {
            const Icon = s.icon
            return (
              <Card key={s.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {s.label}
                  </CardTitle>
                  <Icon className="h-5 w-5 text-slate-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{s.value}</div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
