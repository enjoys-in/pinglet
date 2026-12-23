"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, Search, Bell, Clock, XCircle, Eye, Send, MousePointerClick, MoreHorizontal, AlertTriangle, BarChart3, CalendarClock } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { cn } from "@/lib/utils"

import { API } from "@/lib/api/handler"
import { GetAllNotificationsResponse } from "@/lib/interfaces/notifications.interface"
import { getCachedProjects, refreshProjectsCache } from "../_lib/cache"
import { ScheduledNotifications } from "./_components/scheduled-notifications"

type PageTab = "projects" | "scheduled"

type StatusFilter = "all" | "active" | "inactive" | "with_failures" | "with_clicks" | "no_sends"

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All projects" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "with_failures", label: "With failures" },
  { value: "with_clicks", label: "With clicks" },
  { value: "no_sends", label: "Nothing sent yet" },
]

function matchesStatus(n: GetAllNotificationsResponse, filter: StatusFilter) {
  switch (filter) {
    case "active":
      return n.is_active
    case "inactive":
      return !n.is_active
    case "with_failures":
      return (n.total_failed ?? 0) > 0
    case "with_clicks":
      return (n.total_clicked ?? 0) > 0
    case "no_sends":
      return (n.total_sent ?? 0) === 0
    default:
      return true
  }
}

/** Click-through rate = clicked / sent. */
function clickRate(clicked: number, sent: number) {
  return sent > 0 ? ((clicked / sent) * 100).toFixed(1) + "%" : "—"
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<GetAllNotificationsResponse[]>([])
  const [subscribersByProject, setSubscribersByProject] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [tab, setTab] = useState<PageTab>("projects")

  // ?tab=scheduled (e.g. after scheduling from the composer). Read on mount instead of
  // useSearchParams so the page needs no Suspense boundary.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "scheduled") setTab("scheduled")
  }, [])

  const changeTab = (value: string) => {
    const next: PageTab = value === "scheduled" ? "scheduled" : "projects"
    setTab(next)
    const url = new URL(window.location.href)
    if (next === "scheduled") url.searchParams.set("tab", "scheduled")
    else url.searchParams.delete("tab")
    window.history.replaceState(window.history.state, "", url.toString())
  }

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const { data } = await API.getMyNotifications()
        if (!data.success) throw new Error(data.message || "Failed to fetch notifications")
        if (!cancelled) setNotifications(Array.isArray(data.result) ? data.result : [])
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Failed to fetch notifications")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    // Subscriber counts come from the projects list (`subscriptions`).
    const loadSubscribers = async () => {
      const toMap = (rows: { unique_id: string; subscriptions: number | string }[]) =>
        Object.fromEntries(rows.map((r) => [r.unique_id, Number(r.subscriptions) || 0]))
      const cached = await getCachedProjects()
      if (!cancelled && cached.length) setSubscribersByProject(toMap(cached))
      const fresh = await refreshProjectsCache()
      if (!cancelled && fresh) setSubscribersByProject(toMap(fresh))
    }
    load()
    loadSubscribers()
    return () => { cancelled = true }
  }, [])

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return notifications.filter((n) => {
      const matchesSearch =
        !q ||
        (n.project?.name ?? "").toLowerCase().includes(q) ||
        (n.project?.website?.domain ?? "").toLowerCase().includes(q)
      return matchesSearch && matchesStatus(n, statusFilter)
    })
  }, [notifications, searchQuery, statusFilter])

  const totals = useMemo(() => notifications.reduce(
    (acc, n) => ({
      sent: acc.sent + (n.total_sent ?? 0),
      request: acc.request + (n.total_request ?? 0),
      clicked: acc.clicked + (n.total_clicked ?? 0),
      failed: acc.failed + (n.total_failed ?? 0),
    }),
    { sent: 0, request: 0, clicked: 0, failed: 0 },
  ), [notifications])

  const failRate = totals.sent + totals.failed > 0 ? (totals.failed / (totals.sent + totals.failed)) * 100 : 0

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Messaging"
        title="Notifications"
        description="Delivery stats per project, and send new notifications."
        actions={
          <Button asChild>
            <Link href="/u/notifications/create">
              <Plus className="mr-2 h-4 w-4" />
              New notification
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total sent" value={totals.sent.toLocaleString()} icon={Send} tone="primary" hint="Across all projects" loading={loading} />
        <StatCard label="Total requests" value={totals.request.toLocaleString()} icon={Clock} tone="info" hint="Across all projects" loading={loading} />
        <StatCard
          label="Click rate"
          value={clickRate(totals.clicked, totals.sent)}
          icon={MousePointerClick}
          tone="success"
          hint={`${totals.clicked.toLocaleString()} clicks`}
          loading={loading}
        />
        <StatCard
          label="Failed"
          value={totals.failed.toLocaleString()}
          icon={XCircle}
          tone={totals.failed > 0 ? "destructive" : "neutral"}
          hint={totals.sent + totals.failed > 0 ? `${failRate.toFixed(1)}% of attempts` : "Across all projects"}
          loading={loading}
        />
      </div>

      <Tabs value={tab} onValueChange={changeTab} className="w-full">
        <TabsList>
          <TabsTrigger value="projects" className="gap-2">
            <BarChart3 className="h-4 w-4" /> By project
          </TabsTrigger>
          <TabsTrigger value="scheduled" className="gap-2">
            <CalendarClock className="h-4 w-4" /> Scheduled
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scheduled" className="mt-4">
          <ScheduledNotifications />
        </TabsContent>

        <TabsContent value="projects" className="mt-4">
          <div className="panel overflow-hidden">
            <DataToolbar
              search={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search by project or domain…"
              filters={
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                  <SelectTrigger className="h-8 w-full sm:w-[180px]" aria-label="Filter notifications">
                    <SelectValue placeholder="Filter" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_FILTERS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
              count={loading || error ? undefined : filteredNotifications.length}
              countLabel={filteredNotifications.length === 1 ? "project" : "projects"}
            />

            {loading ? (
              <div className="divide-y">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-6 px-4 py-3.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="ml-auto h-4 w-16" />
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <EmptyState compact icon={AlertTriangle} title="Couldn't load notifications" description={error} className="py-12" />
            ) : filteredNotifications.length === 0 ? (
              notifications.length === 0 ? (
                <EmptyState
                  compact
                  icon={Bell}
                  title="No notifications yet"
                  description="Send your first notification to start collecting delivery stats."
                  className="py-12"
                  action={
                    <Button size="sm" asChild>
                      <Link href="/u/notifications/create">
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        New notification
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  compact
                  icon={Search}
                  title="No matches"
                  description="No notifications match your filters."
                  className="py-12"
                  action={
                    <Button size="sm" variant="outline" onClick={() => { setSearchQuery(""); setStatusFilter("all") }}>
                      Clear filters
                    </Button>
                  }
                />
              )
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Website</TableHead>
                      <TableHead className="text-right">Requests</TableHead>
                      <TableHead className="text-right">Sent</TableHead>
                      <TableHead className="text-right">Clicked</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Closed</TableHead>
                      <TableHead className="text-right">Dropped</TableHead>
                      <TableHead className="text-right">Subscribers</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredNotifications.map((notification) => {
                      const subscribers = notification.project?.unique_id != null
                        ? subscribersByProject[notification.project.unique_id]
                        : undefined
                      const failed = notification.total_failed ?? 0
                      return (
                        <TableRow key={notification.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Link href={`/u/notifications/${notification.id}`} className="font-medium hover:text-primary hover:underline underline-offset-4">
                                {notification.project?.name ?? "—"}
                              </Link>
                              {!notification.is_active && <StatusBadge status="inactive" />}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{notification.project?.website?.domain ?? "—"}</TableCell>
                          <TableCell className="numeric text-right">{(notification.total_request ?? 0).toLocaleString()}</TableCell>
                          <TableCell className="numeric text-right font-medium">{(notification.total_sent ?? 0).toLocaleString()}</TableCell>
                          <TableCell className="numeric text-right">
                            <span>{(notification.total_clicked ?? 0).toLocaleString()}</span>
                            {(notification.total_sent ?? 0) > 0 && (
                              <div className="text-xs text-muted-foreground">
                                {clickRate(notification.total_clicked ?? 0, notification.total_sent ?? 0)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className={cn("numeric text-right", failed > 0 && "text-destructive")}>{failed.toLocaleString()}</TableCell>
                          <TableCell className="numeric text-right text-muted-foreground">{(notification.total_closed ?? 0).toLocaleString()}</TableCell>
                          <TableCell className="numeric text-right text-muted-foreground">{(notification.total_dropped ?? 0).toLocaleString()}</TableCell>
                          <TableCell className="numeric text-right">
                            {subscribers === undefined ? "—" : subscribers.toLocaleString()}
                          </TableCell>
                          <TableCell className="numeric whitespace-nowrap text-sm text-muted-foreground">
                            {new Date(notification.created_at).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${notification.project?.name ?? "notification"}`}>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <Link href={`/u/notifications/${notification.id}`}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View details
                                  </Link>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
