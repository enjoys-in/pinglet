import type React from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  /** Compact variant for use inside cards/tables. */
  compact?: boolean
}

/** Consistent "nothing here yet" block with an optional call to action. */
export function EmptyState({ icon: Icon, title, description, action, className, compact }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-14",
        className,
      )}
    >
      {Icon && (
        <span className={cn("flex items-center justify-center rounded-xl bg-primary/10 text-primary", compact ? "h-9 w-9" : "h-11 w-11")}>
          <Icon className={compact ? "h-4 w-4" : "h-5 w-5"} />
        </span>
      )}
      <div className="space-y-1">
        <p className="text-sm font-semibold">{title}</p>
        {description && <p className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}
