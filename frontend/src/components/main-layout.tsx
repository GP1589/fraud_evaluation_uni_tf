import type { ReactNode } from "react"
import { Sidebar, type SidebarModule } from "@/components/sidebar"

interface MainLayoutProps {
  modules?: SidebarModule[]
  activeModule?: string
  onModuleChange?: (moduleId: string) => void
  children: ReactNode
}

export function MainLayout({
  modules = [],
  activeModule,
  onModuleChange,
  children,
}: MainLayoutProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        modules={modules}
        activeModule={activeModule}
        onModuleChange={onModuleChange}
      />
      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center px-6 bg-primary text-primary-foreground">
          <h1 className="text-lg font-semibold capitalize">
            {activeModule || "Dashboard"}
          </h1>
        </header>
        <div className="flex-1 overflow-auto bg-slate-100 p-6">
          {children}
        </div>
      </main>
    </div>
  )
}
