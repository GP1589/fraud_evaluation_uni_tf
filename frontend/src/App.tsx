import { useState } from "react"
import { MainLayout } from "@/components/main-layout"
import { Dashboard } from "@/modules/dashboard"
import { Transactions } from "@/modules/transactions"
import { Cases } from "@/modules/cases"
import { Policies } from "@/modules/policies"
import type { SidebarModule } from "@/components/sidebar"
import { LayoutDashboard, ArrowLeftRight, Shield, ClipboardList } from "lucide-react"

const defaultModules: SidebarModule[] = [
  { id: "dashboard",    label: "Dashboard",    icon: LayoutDashboard, path: "/" },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight, path: "/transactions" },
  { id: "cases",        label: "Cases / HITL", icon: ClipboardList,  path: "/cases" },
  { id: "policies",     label: "Policies",     icon: Shield,         path: "/policies" },
]

function App() {
  const [activeModule, setActiveModule] = useState("cases")

  const renderContent = () => {
    switch (activeModule) {
      case "dashboard":
        return <Dashboard />
      case "transactions":
        return <Transactions />
      case "cases":
        return <Cases />
      case "policies":
        return <Policies />
      default:
        return <Cases />
    }
  }

  return (
    <MainLayout
      modules={defaultModules}
      activeModule={activeModule}
      onModuleChange={setActiveModule}
    >
      {renderContent()}
    </MainLayout>
  )
}

export default App
