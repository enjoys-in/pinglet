import type React from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

type BadgeVariant = "success" | "muted" | "destructive" | "warning" | "info" | "soft"

const STATUS_MAP: Record<string, BadgeVariant> = {
  active: "success",
  enabled: "success",
  live: "success",
  online: "success",
  published: "success",
  sent: "success",
  delivered: "success",
  success: "success",
  verified: "success",
  completed: "success",
  ok: "success",
  paused: "muted",
  draft: "muted",
  inactive: "muted",
  disabled: "muted",
  archived: "muted",
  offline: "muted",
  ended: "muted",
  pending: "warning",
  scheduled: "info",
  queued: "info",
  processing: "info",
  running: "info",
  failing: "destructive",
  failed: "destructive",
  error: "destructive",
  blocked: "destructive",
  expired: "destructive",
}

interface StatusBadgeProps {
  status?: string | null
  /** Override the label shown (defaults to the capitalised status). */
  label?: React.ReactNode
  /** Force a variant instead of deriving it from the status. */
  variant?: BadgeVariant
  /** Show a leading status dot. */
  dot?: boolean
  className?: string
}

const DOT: Record<BadgeVariant, string> = {
  success: "bg-success",
  muted: "bg-muted-foreground/60",
  destructive: "bg-destructive",
  warning: "bg-warning",
  info: "bg-info",
  soft: "bg-primary",
}

/** Maps a free-form status string to a consistent Badge variant. */
export function StatusBadge({ status, label, variant, dot = true, className }: StatusBadgeProps) {
  const key = String(status ?? "").toLowerCase()
  const v = variant ?? STATUS_MAP[key] ?? "muted"
  const text = label ?? (key ? key.charAt(0).toUpperCase() + key.slice(1) : "Unknown")
  return (
    <Badge variant={v} className={cn("whitespace-nowrap", className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOT[v])} aria-hidden />}
      {text}
    </Badge>
  )
}

/** Convenience for boolean active flags. */
export function ActiveBadge({ active, className }: { active: boolean; className?: string }) {
  return <StatusBadge status={active ? "active" : "inactive"} className={className} />
}
