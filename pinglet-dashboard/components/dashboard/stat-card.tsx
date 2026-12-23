import type React from "react"
import type { LucideIcon } from "lucide-react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

type Tone = "primary" | "success" | "warning" | "info" | "destructive" | "neutral"

const toneClasses: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/10 text-info",
  destructive: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
}

interface StatCardProps {
  label: string
  value: React.ReactNode
  icon?: LucideIcon
  tone?: Tone
  /** Secondary line under the value. */
  hint?: React.ReactNode
  /** Percent change; positive renders as up/green, negative as down/red. */
  delta?: number | null
  /** Set when a lower number is better (e.g. failures), to flip delta colors. */
  invertDelta?: boolean
  loading?: boolean
  className?: string
}

/** KPI tile: label, big tabular number, optional icon, delta and hint. */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
  hint,
  delta,
  invertDelta,
  loading,
  className,
}: StatCardProps) {
  const hasDelta = typeof delta === "number" && Number.isFinite(delta)
  const good = hasDelta && (invertDelta ? delta! <= 0 : delta! >= 0)
  return (
    <div className={cn("panel flex flex-col gap-3 p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", toneClasses[tone])}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      {loading ? (
        <div className="h-8 w-24 animate-pulse rounded-md bg-muted" />
      ) : (
        <div className="numeric font-display text-[28px] font-semibold leading-none tracking-tight">{value}</div>
      )}
      {(hasDelta || hint) && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {hasDelta && (
            <span
              className={cn(
                "numeric inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-medium",
                good ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
              )}
            >
              {delta! >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(delta!).toFixed(1)}%
            </span>
          )}
          {hint && <span className="truncate">{hint}</span>}
        </div>
      )}
    </div>
  )
}
