"use client"

import { use, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { Activity, AlertCircle, Bell, ChevronLeft, ExternalLink, MousePointerClick, Send, XCircle, Ban, Inbox, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { SectionCard } from "@/components/dashboard/section-card"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyList } from "@/components/dashboard/property-list"
import { CopyButton } from "@/components/dashboard/copy-field"
import { DetailSkeleton } from "@/components/dashboard/skeletons"
import { API } from "@/lib/api/handler"
import type { NotificationAggregate, NotificationLogRow } from "@/lib/interfaces/notifications.interface"
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface"
import { getCachedProjects, refreshProjectsCache } from "../../_lib/cache"
import { RecentNotificationsCard, notificationTypeLabel } from "../../dashboard/_components/recent-notifications-card"

const pct = (part: number, whole: number) => (whole > 0 ? ((part / whole) * 100).toFixed(1) + "%" : "—")

function logTime(log: NotificationLogRow) {
  const ms = log.triggered_at && /^\d+$/.test(log.triggered_at) ? Number(log.triggered_at) : NaN
  const d = Number.isFinite(ms) ? new Date(ms) : new Date(log.created_at)
  return Number.isNaN(d.getTime()) ? null : d
}

type EventVariant = "success" | "info" | "destructive" | "warning" | "muted"
const EVENT_VARIANTS: Record<string, EventVariant> = {
  "notification.sent": "success",
  "notification.delivered": "success",
  "notification.clicked": "info",
  "notification.failed": "destructive",
  "notification.dropped": "warning",
}
const eventVariant = (event: string): EventVariant => EVENT_VARIANTS[event] ?? "muted"

type StatTone = "primary" | "success" | "warning" | "info" | "destructive" | "neutral"

export default function NotificationDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [notification, setNotification] = useState<NotificationAggregate | null>(null)
  const [project, setProject] = useState<AllProjectsResponse | null>(null)
  const [logs, setLogs] = useState<NotificationLogRow[]>([])
  const [loading, setLoading] = useState(true)
  const [logsLoading, setLogsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const { data } = await API.getMyNotification(id)
        if (!data.success || !data.result) throw new Error(data.message || "Notification not found")
        const n = data.result as NotificationAggregate
        if (cancelled) return
        setNotification(n)

        const findProject = (rows: AllProjectsResponse[] | null) => rows?.find((p) => p.unique_id === n.project_id) ?? null
        const cached = findProject(await getCachedProjects())
        if (!cancelled && cached) setProject(cached)
        const fresh = findProject(await refreshProjectsCache())
        if (!cancelled && fresh) setProject(fresh)

        setLogsLoading(true)
        try {
          const { data: logData } = await API.getMyNotificationsLogs(n.project_id)
          const rows = Array.isArray(logData?.result) ? logData.result : []
          // Defensive: keep only this project's logs even if the API ignored the filter.
          if (!cancelled) setLogs(rows.filter((l) => !l.project_id || l.project_id === n.project_id).slice(0, 100))
        } catch {
          if (!cancelled) setLogs([])
        } finally {
          if (!cancelled) setLogsLoading(false)
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.response?.data?.message || e?.message || "Failed to load notification")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [id])

  const eventCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const l of logs) counts[l.event] = (counts[l.event] ?? 0) + 1
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [logs])

  if (loading) {
    return <DetailSkeleton />
  }

  if (error || !notification) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          icon={AlertCircle}
          title="Notification not found"
          description={error ?? "This notification doesn't exist or couldn't be loaded."}
          className="w-full max-w-md"
          action={
            <Button asChild variant="outline">
              <Link href="/u/notifications">Back to notifications</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const n = notification
  const metrics: Array<{ label: string; value: number; icon: typeof Bell; tone: StatTone; sub?: string; invert?: boolean }> = [
    { label: "Requests", value: n.total_request, icon: Bell, tone: "primary" },
    { label: "Sent", value: n.total_sent, icon: Send, tone: "success", sub: pct(n.total_sent, n.total_request) + " of requests" },
    { label: "Clicked", value: n.total_clicked, icon: MousePointerClick, tone: "info", sub: pct(n.total_clicked, n.total_sent) + " click rate" },
    { label: "Failed", value: n.total_failed, icon: XCircle, tone: "destructive", sub: pct(n.total_failed, n.total_request) + " of requests" },
    { label: "Closed", value: n.total_closed, icon: Ban, tone: "warning" },
    { label: "Dropped", value: n.total_dropped, icon: Inbox, tone: "neutral" },
  ]

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="space-y-4">
        <Link href="/u/notifications" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ChevronLeft className="h-4 w-4" />
          Notifications
        </Link>
        <PageHeader
          eyebrow="Notification stats"
          title={
            <span className="flex items-center gap-3">
              <span className="truncate">{project?.name ?? "Project notifications"}</span>
              <StatusBadge status={n.is_active ? "active" : "inactive"} className="font-sans" />
            </span>
          }
          description={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {project?.website_domain && <span className="font-mono text-xs">{project.website_domain}</span>}
              {project?.website_domain && <span aria-hidden>·</span>}
              <span className="inline-flex items-center gap-1 font-mono text-xs">
                {n.project_id}
                <CopyButton value={n.project_id} label="Copy project ID" className="h-6 w-6" />
              </span>
            </span>
          }
          actions={
            <>
              {project && (
                <Button asChild variant="outline">
                  <Link href={`/u/projects/${project.id}`}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open project
                  </Link>
                </Button>
              )}
              <Button asChild>
                <Link href="/u/notifications/create">
                  <Plus className="mr-2 h-4 w-4" />
                  Send notification
                </Link>
              </Button>
            </>
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {metrics.map((m) => (
          <StatCard key={m.label} label={m.label} value={(m.value ?? 0).toLocaleString()} icon={m.icon} tone={m.tone} hint={m.sub} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <SectionCard title="Properties" description={`Totals tracked since ${new Date(n.created_at).toLocaleDateString()}`}>
          <PropertyList
            items={[
              { label: "Project ID", value: n.project_id, mono: true },
              { label: "Subscribers", value: <span className="numeric">{project ? (Number(project.subscriptions) || 0).toLocaleString() : "—"}</span> },
              { label: "Delivered", value: <span className="numeric">{(n.total_delivered ?? 0).toLocaleString()}</span> },
              { label: "Queued", value: <span className="numeric">{(n.total_queued ?? 0).toLocaleString()}</span> },
              { label: "Dismissed", value: <span className="numeric">{(n.total_dismissed ?? 0).toLocaleString()}</span> },
              { label: "Created", value: new Date(n.created_at).toLocaleString() },
              { label: "Last updated", value: n.updated_at ? formatDistanceToNow(new Date(n.updated_at), { addSuffix: true }) : "—" },
            ]}
          />
          {eventCounts.length > 0 && (
            <div className="mt-5 border-t pt-4">
              <p className="eyebrow mb-2">Recent events (last {logs.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {eventCounts.map(([event, count]) => (
                  <Badge key={event} variant={eventVariant(event)}>
                    {event.replace("notification.", "")}
                    <span className="numeric opacity-80">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        <RecentNotificationsCard projectUniqueId={n.project_id} hideProject />
      </div>

      <SectionCard title="Event log" description="Latest lifecycle events for this project" icon={Activity} flush>
        {logsLoading ? (
          <div className="divide-y">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-6 px-5 py-3">
                <Skeleton className="h-5 w-32 rounded-full" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="ml-auto h-4 w-20" />
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState compact icon={Activity} title="No events recorded yet" description="Events appear here once notifications are sent." className="py-10" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Notification ID</TableHead>
                  <TableHead className="text-right">When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const when = logTime(log)
                  return (
                    <TableRow key={log.id}>
                      <TableCell>
                        <Badge variant={eventVariant(log.event)} className="font-mono text-[11px]">{log.event}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{log.type != null ? notificationTypeLabel(log.type) : "—"}</TableCell>
                      <TableCell className="max-w-[240px] truncate font-mono text-xs text-muted-foreground" title={log.notification_id ?? undefined}>
                        {log.notification_id ?? "—"}
                      </TableCell>
                      <TableCell className="numeric whitespace-nowrap text-right text-xs text-muted-foreground" title={when?.toLocaleString()}>
                        {when ? formatDistanceToNow(when, { addSuffix: true }) : "—"}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}
