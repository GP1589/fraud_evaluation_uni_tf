import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeftRight, Shield, AlertTriangle, CheckCircle } from "lucide-react"

const stats = [
  { label: "Transactions Today", value: "1,247", icon: ArrowLeftRight },
  { label: "Active Policies", value: "8", icon: Shield },
  { label: "Flagged", value: "23", icon: AlertTriangle },
  { label: "Approved", value: "1,204", icon: CheckCircle },
]

export function Dashboard() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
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
    </div>
  )
}
