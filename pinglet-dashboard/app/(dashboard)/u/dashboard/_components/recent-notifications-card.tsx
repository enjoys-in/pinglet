"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { AlertCircle, Bell, BellRing, RefreshCw } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SectionCard } from "@/components/dashboard/section-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { cn } from "@/lib/utils"
import { API } from "@/lib/api/handler"
import type { RecentNotification } from "@/lib/interfaces/notifications.interface"

const TYPE_LABELS: Record<string, string> = {
  "0": "In-page",
  "1": "Template",
  "2": "Glass",
  "-1": "Browser push",
}

export function notificationTypeLabel(type: string | null | undefined) {
  return TYPE_LABELS[String(type ?? "0")] ?? `Type ${type}`
}

function relativeTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return formatDistanceToNow(date, { addSuffix: true })
}

interface RecentNotificationsCardProps {
  /** Server-fetched rows; when omitted the card fetches on mount. */
  initialItems?: RecentNotification[] | null
  /** Project unique_id to filter by (project detail page). */
  projectUniqueId?: string
  limit?: number
  className?: string
  /** Hide the project name column, e.g. when already scoped to a project. */
  hideProject?: boolean
}

export function RecentNotificationsCard({
  initialItems,
  projectUniqueId,
  limit = 10,
  className,
  hideProject = false,
}: RecentNotificationsCardProps) {
  const [items, setItems] = useState<RecentNotification[]>(Array.isArray(initialItems) ? initialItems : [])
  const [loading, setLoading] = useState(!Array.isArray(initialItems))
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await API.getRecentNotifications(limit, projectUniqueId)
      if (!data.success) throw new Error(data.message)
      setItems(Array.isArray(data.result) ? data.result : [])
    } catch (e: any) {
      setError(e?.message || "Failed to load notifications")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (Array.isArray(initialItems)) return
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectUniqueId, limit])

  return (
    <SectionCard
      className={cn("min-w-0", className)}
      icon={Bell}
      title="Recent notifications"
      description={`Last ${limit} sent${projectUniqueId ? " for this project" : " across your projects"}`}
      actions={
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={load} disabled={loading} aria-label="Refresh recent notifications">
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
        </Button>
      }
      flush
    >
      {loading && items.length === 0 ? (
        <ul className="divide-y" aria-busy="true" aria-label="Loading notifications">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-start gap-3 px-5 py-3">
              <Skeleton className="mt-0.5 h-7 w-7 rounded-md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              <Skeleton className="h-3 w-12" />
            </li>
          ))}
        </ul>
      ) : error && items.length === 0 ? (
        <EmptyState
          compact
          icon={AlertCircle}
          title="Couldn't load notifications"
          description={error}
          action={
            <Button variant="outline" size="sm" onClick={load}>
              Try again
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          icon={Bell}
          title="No notifications sent yet"
          description="Notifications you send will appear here in real time."
        />
      ) : (
        <ul className="divide-y">
          {items.map((n) => {
            const isPush = String(n.type) === "-1"
            return (
              <li key={n.id} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-muted/40">
                <span
                  className={cn(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                    isPush ? "bg-info/10 text-info" : "bg-primary/10 text-primary",
                  )}
                  aria-hidden
                >
                  {isPush ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={n.title}>{n.title || "Untitled"}</p>
                  {n.body && <p className="truncate text-xs text-muted-foreground" title={n.body}>{n.body}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Badge variant="muted" className="px-1.5 py-0 text-[10px]">
                      {notificationTypeLabel(n.type)}
                    </Badge>
                    {!hideProject && (
                      <Link
                        href={`/u/projects/${n.project_db_id}`}
                        className="max-w-[180px] truncate text-[11px] text-muted-foreground hover:text-primary hover:underline"
                      >
                        {n.project_name}
                      </Link>
                    )}
                  </div>
                </div>
                <time
                  className="numeric whitespace-nowrap text-[11px] text-muted-foreground"
                  dateTime={n.created_at}
                  title={new Date(n.created_at).toLocaleString()}
                >
                  {relativeTime(n.created_at)}
                </time>
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}
