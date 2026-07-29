import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { type LucideIcon } from "lucide-react"

export interface SidebarModule {
  id: string
  label: string
  icon: LucideIcon
  path: string
  badge?: number
}

interface SidebarProps {
  modules: SidebarModule[]
  activeModule?: string
  onModuleChange?: (moduleId: string) => void
}

export function Sidebar({
  modules,
  activeModule,
  onModuleChange,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-56 flex-col border-r bg-white text-slate-700">
      <div className="flex h-14 items-center border-b border-slate-200 px-4">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            FD
          </div>
          <span className="text-sm font-semibold text-slate-800">Fraud Detection</span>
        </div>
      </div>

      <ScrollArea className="flex-1 px-3 py-3">
        <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Navigation
        </p>
        <nav className="flex flex-col gap-1">
          {modules.map((mod) => {
            const Icon = mod.icon
            const isActive = activeModule === mod.id

            return (
              <Tooltip key={mod.id}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    className={cn(
                      "w-full justify-start gap-3 text-sm",
                      isActive
                        ? "bg-accent text-accent-foreground font-medium"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
                    )}
                    onClick={() => onModuleChange?.(mod.id)}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{mod.label}</span>
                    {mod.badge && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground px-1">
                        {mod.badge}
                      </span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">{mod.label}</TooltipContent>
              </Tooltip>
            )
          })}
        </nav>
      </ScrollArea>
    </aside>
  )
}
