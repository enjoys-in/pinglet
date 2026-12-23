"use client"

import { useState, useEffect, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Activity, Users, Clock, FileText, ChevronLeft, ChevronRight, X, BarChart3, FolderOpen } from "lucide-react"
import { API } from "@/lib/api/handler"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { SectionCard, ChartCard } from "@/components/dashboard/section-card"
import { CopyButton } from "@/components/dashboard/copy-field"
import { StatRowSkeleton, TableSkeleton, ChartSkeleton } from "@/components/dashboard/skeletons"

const topPagesChartConfig = {
  views: { label: "Views", color: "hsl(var(--chart-1))" },
  unique_visitors: { label: "Unique visitors", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig

function formatDuration(ms: number | null | undefined): string {
  return ms ? `${Math.round(Number(ms) / 1000)}s` : "—"
}

interface Project {
  id: number
  unique_id: string
  name: string
}

interface ActivityEvent {
  id: string
  project_id: string
  visitor_id: string
  event_type: string
  page_url: string | null
  page_title: string | null
  referrer: string | null
  duration_ms: number
  metadata: Record<string, any> | null
  user_agent: string | null
  ip_hash: string | null
  created_at: string
}

// Shapes returned by GET /activity/stats (visitor-activity.service raw queries — counts arrive as strings).
interface TopPage {
  page_url: string
  page_title?: string | null
  views: number | string
  unique_visitors: number | string
}

interface EventTypeCount {
  event_type: string
  count: number | string
}

interface ActivityStats {
  stats: EventTypeCount[]
  topPages: TopPage[]
  /** Average session_end duration in ms. */
  avgDuration: number
  /** Distinct visitors over the last 7 days. */
  uniqueVisitors: number
}

function sumEventCounts(stats: EventTypeCount[] | undefined): number {
  if (!Array.isArray(stats)) return 0
  return stats.reduce((sum, row) => sum + (Number(row?.count) || 0), 0)
}

export function ActivityClient({ projects }: { projects: Project[] }) {
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [stats, setStats] = useState<ActivityStats | null>(null)
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [totalEvents, setTotalEvents] = useState(0)
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const [selectedVisitor, setSelectedVisitor] = useState<string | null>(null)
  const [visitorEvents, setVisitorEvents] = useState<ActivityEvent[]>([])
  const [visitorLoading, setVisitorLoading] = useState(false)
  const limit = 50

  const fetchData = useCallback(async (projectId: string, page: number) => {
    if (!projectId) return
    setLoading(true)
    try {
      const [statsRes, eventsRes] = await Promise.allSettled([
        API.getActivityStats(projectId),
        API.getActivityEvents(projectId, limit, page),
      ])
      if (statsRes.status === "fulfilled") {
        const s = statsRes.value.data?.result as ActivityStats | undefined
        setStats(s ?? null)
        setTotalEvents(sumEventCounts(s?.stats))
      }
      if (eventsRes.status === "fulfilled") {
        // GET /activity/events returns a bare array of events
        const evData = eventsRes.value.data?.result
        setEvents(Array.isArray(evData) ? evData : Array.isArray(evData?.events) ? evData.events : [])
      }
    } catch {
      setStats(null)
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedProject) {
      setOffset(0)
      fetchData(selectedProject, 0)
    }
  }, [selectedProject, fetchData])

  const handlePageChange = (newOffset: number) => {
    setOffset(newOffset)
    fetchData(selectedProject, newOffset)
  }

  const handleVisitorClick = async (visitorId: string) => {
    setSelectedVisitor(visitorId)
    setVisitorLoading(true)
    try {
      const res = await API.getVisitorEvents(selectedProject, visitorId)
      const result = res.data?.result
      setVisitorEvents(Array.isArray(result) ? result : Array.isArray(result?.events) ? result.events : [])
    } catch {
      setVisitorEvents([])
    } finally {
      setVisitorLoading(false)
    }
  }


  const pageNumber = Math.floor(offset / limit) + 1
  const hasNext = !(events.length < limit || (totalEvents > 0 && offset + limit >= totalEvents))
  const noProjects = (projects ?? []).length === 0

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Insights"
        title="Activity"
        description="Page views, sessions and custom events tracked by the Pinglet SDK on your sites."
        actions={
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[220px]" aria-label="Select project">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {(projects ?? []).map((p) => (
                <SelectItem key={p.id} value={p.unique_id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {!selectedProject ? (
        <EmptyState
          icon={noProjects ? FolderOpen : Activity}
          title={noProjects ? "No projects yet" : "Select a project"}
          description={
            noProjects
              ? "Create a project and install the SDK to start collecting visitor activity."
              : "Choose a project above to see its visitor activity, top pages and event feed."
          }
        />
      ) : loading && !stats ? (
        <>
          <StatRowSkeleton />
          <ChartSkeleton />
          <TableSkeleton columns={6} />
        </>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total events" icon={Activity} tone="primary" value={totalEvents.toLocaleString()} hint="All tracked event types" />
            <StatCard label="Unique visitors" icon={Users} tone="success" value={stats?.uniqueVisitors?.toLocaleString() ?? 0} hint="Last 7 days" />
            <StatCard
              label="Avg session duration"
              icon={Clock}
              tone="warning"
              value={stats?.avgDuration ? `${Math.round(Number(stats.avgDuration) / 1000)}s` : "—"}
              hint="From session_end events"
            />
            <StatCard label="Top pages" icon={FileText} tone="info" value={stats?.topPages?.length ?? 0} hint="Distinct pages with views" />
          </div>

          {/* Top Pages Chart */}
          <ChartCard title="Top pages" description="Most visited pages by view count">
            {stats && (stats.topPages?.length ?? 0) > 0 ? (
              <ChartContainer config={topPagesChartConfig} className="aspect-auto h-[280px] w-full">
                <BarChart
                  data={stats.topPages.slice(0, 10).map((p) => ({
                    ...p,
                    views: Number(p.views) || 0,
                    unique_visitors: Number(p.unique_visitors) || 0,
                  }))}
                  layout="vertical"
                  margin={{ left: 8, right: 8 }}
                  barGap={2}
                >
                  <CartesianGrid horizontal={false} strokeOpacity={0.5} />
                  <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
                  <YAxis
                    dataKey="page_url"
                    type="category"
                    tickLine={false}
                    axisLine={false}
                    width={160}
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: string) => (v && v.length > 26 ? `${v.slice(0, 25)}…` : v)}
                  />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
                  <Bar dataKey="views" fill="var(--color-views)" radius={[0, 4, 4, 0]} maxBarSize={14} />
                  <Bar dataKey="unique_visitors" fill="var(--color-unique_visitors)" radius={[0, 4, 4, 0]} maxBarSize={14} />
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState compact icon={BarChart3} title="No page views yet" description="Top pages appear once visitors browse your site." />
            )}
          </ChartCard>

          {/* Visitor Detail Panel */}
          {selectedVisitor && (
            <SectionCard
              icon={Users}
              title={
                <span className="flex flex-wrap items-center gap-1.5">
                  Visitor
                  <code className="font-mono text-xs font-normal text-muted-foreground">{selectedVisitor}</code>
                  <CopyButton value={selectedVisitor} label="Copy visitor ID" className="h-6 w-6" />
                </span>
              }
              description="Event timeline for this visitor"
              actions={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setSelectedVisitor(null)}
                  aria-label="Close visitor timeline"
                >
                  <X className="h-4 w-4" />
                </Button>
              }
            >
              {visitorLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <Skeleton className="mt-1 h-2.5 w-2.5 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-1/3" />
                        <Skeleton className="h-3 w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : visitorEvents.length === 0 ? (
                <EmptyState compact icon={Activity} title="No events found" description="This visitor has no recorded events." />
              ) : (
                <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[5px] before:top-3 before:w-px before:bg-border">
                  {visitorEvents.map((e: any, i: number) => (
                    <li key={e.id || i} className="relative flex items-start gap-3 rounded-lg py-2 pr-2">
                      <span
                        className="relative z-[1] mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-card bg-primary"
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="muted" className="font-mono text-[10px]">{e.event_type}</Badge>
                          {e.duration_ms ? (
                            <span className="numeric text-xs text-muted-foreground">{Math.round(e.duration_ms / 1000)}s</span>
                          ) : null}
                        </div>
                        <p className="mt-1 truncate text-[13px] font-medium">{e.page_title || e.page_url}</p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">{e.page_url}</p>
                      </div>
                      <span className="numeric whitespace-nowrap pt-0.5 text-[11px] text-muted-foreground">
                        {e.created_at ? new Date(e.created_at).toLocaleTimeString() : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </SectionCard>
          )}

          {/* Events Table */}
          <div className="panel overflow-hidden">
            <div className="flex flex-col gap-1 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Recent events</h2>
                <p className="text-[13px] text-muted-foreground">Click a visitor ID to see their timeline.</p>
              </div>
              <span className="numeric text-xs text-muted-foreground">
                {(totalEvents || events.length).toLocaleString()} events
              </span>
            </div>
            {events.length > 0 ? (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Visitor</TableHead>
                      <TableHead>Page URL</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead className="text-right">Duration</TableHead>
                      <TableHead>Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className={loading ? "opacity-60 transition-opacity" : undefined}>
                    {events.map((event: any, i: number) => (
                      <TableRow key={event.id || i}>
                        <TableCell>
                          <Badge variant="muted" className="font-mono text-[10px]">{event.event_type}</Badge>
                        </TableCell>
                        <TableCell>
                          <button
                            onClick={() => handleVisitorClick(event.visitor_id)}
                            className="rounded font-mono text-xs text-primary hover:underline"
                            aria-label={`View timeline for visitor ${event.visitor_id}`}
                          >
                            {event.visitor_id?.slice(0, 8)}…
                          </button>
                        </TableCell>
                        <TableCell
                          className="max-w-[220px] truncate font-mono text-xs text-muted-foreground"
                          title={event.page_url ?? undefined}
                        >
                          {event.page_url}
                        </TableCell>
                        <TableCell className="max-w-[180px] truncate text-[13px]">{event.page_title || "—"}</TableCell>
                        <TableCell className="numeric text-right text-[13px]">{formatDuration(event.duration_ms)}</TableCell>
                        <TableCell className="numeric whitespace-nowrap text-xs text-muted-foreground">
                          {event.created_at ? new Date(event.created_at).toLocaleString() : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
                  <span className="numeric text-xs text-muted-foreground">Page {pageNumber}</span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={offset === 0}
                      onClick={() => handlePageChange(Math.max(0, offset - limit))}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!hasNext}
                      onClick={() => handlePageChange(offset + limit)}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                compact
                icon={Activity}
                title="No activity events yet"
                description="Events appear here as soon as the SDK reports them."
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
