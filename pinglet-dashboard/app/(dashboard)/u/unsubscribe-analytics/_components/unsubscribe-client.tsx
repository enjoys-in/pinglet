"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { SectionCard, ChartCard } from "@/components/dashboard/section-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { StatRowSkeleton, TableSkeleton, ChartSkeleton } from "@/components/dashboard/skeletons"
import { UserMinus, ChevronLeft, ChevronRight, TrendingDown, PieChart as PieChartIcon, ListX, MessageSquareText, CalendarRange } from "lucide-react"
import { API } from "@/lib/api/handler"
import { cn } from "@/lib/utils"
import { getCachedProjects } from "../../_lib/cache"
import { PieChart, Pie, Cell, Area, AreaChart, XAxis, YAxis, CartesianGrid } from "recharts"

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
]

const trendConfig = {
  count: { label: "Unsubscribes", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig

interface Project {
  id: number
  unique_id: string
  name: string
}

interface UnsubReason {
  reason: string
  count: number
  [key: string]: string | number
}

// Mirrors pinglet-api UnsubscribeLogEntity
interface UnsubLog {
  id: string
  project_id: string
  endpoint: string
  reason: string | null
  feedback: string | null
  user_agent?: string | null
  created_at: string
}

// Raw rows from GET /unsubscribe-analytics/summary: one row per (project_id, reason)
interface SummaryRow {
  project_id: string
  total: number | string
  top_reason: string | null
}

interface ProjectSummary {
  project_id: string
  name: string
  total: number
  top_reason: string
}

function aggregateSummary(rows: unknown, nameByUniqueId: Map<string, string>): ProjectSummary[] {
  if (!Array.isArray(rows)) return []
  const byProject = new Map<string, { total: number; topReason: string; topCount: number }>()
  for (const row of rows as SummaryRow[]) {
    if (!row?.project_id) continue
    const count = Number(row.total) || 0
    const entry = byProject.get(row.project_id) ?? { total: 0, topReason: "", topCount: -1 }
    entry.total += count
    if (count > entry.topCount) {
      entry.topCount = count
      entry.topReason = row.top_reason || "not_specified"
    }
    byProject.set(row.project_id, entry)
  }
  return Array.from(byProject.entries())
    .map(([project_id, e]) => ({
      project_id,
      name: nameByUniqueId.get(project_id) ?? project_id,
      total: e.total,
      top_reason: e.topReason,
    }))
    .sort((a, b) => b.total - a.total)
}

const formatReason = (reason: string | null | undefined) =>
  !reason || reason === "not_specified" ? "Not specified" : reason.replace(/_/g, " ")

export function UnsubscribeClient({ projects: serverProjects, summary }: { projects: Project[]; summary: any }) {
  const [projects, setProjects] = useState<Project[]>(Array.isArray(serverProjects) ? serverProjects : [])
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [reasons, setReasons] = useState<UnsubReason[]>([])
  const [trend, setTrend] = useState<any[]>([])
  const [logs, setLogs] = useState<UnsubLog[]>([])
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const limit = 50

  // Fall back to the IndexedDB projects cache when the server-side fetch returned nothing.
  useEffect(() => {
    if (projects.length > 0) return
    getCachedProjects().then((rows) => {
      if (rows.length > 0) setProjects(rows.map((r) => ({ id: r.id, unique_id: r.unique_id, name: r.name })))
    })
  }, [projects.length])

  const projectSummaries = useMemo(
    () => aggregateSummary(summary, new Map(projects.map((p) => [p.unique_id, p.name]))),
    [summary, projects],
  )

  const fetchData = useCallback(async (projectId: string, page: number) => {
    if (!projectId) return
    setLoading(true)
    try {
      const [reasonsRes, trendRes, logsRes] = await Promise.allSettled([
        API.getUnsubscribeReasons(projectId),
        API.getUnsubscribeTrend(projectId, 30),
        API.getUnsubscribeLogs(projectId, limit, page),
      ])
      // Raw COUNT(*) values come back from Postgres as strings — coerce them.
      if (reasonsRes.status === "fulfilled") {
        const rows = reasonsRes.value.data?.result
        setReasons(Array.isArray(rows) ? rows.map((r: any) => ({ ...r, reason: r.reason, count: Number(r.count) || 0 })) : [])
      }
      if (trendRes.status === "fulfilled") {
        const rows = trendRes.value.data?.result
        setTrend(Array.isArray(rows) ? rows.map((r: any) => ({
          ...r,
          date: r.date ? new Date(r.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "",
          count: Number(r.count) || 0,
        })) : [])
      }
      if (logsRes.status === "fulfilled") {
        const rows = logsRes.value.data?.result
        setLogs(Array.isArray(rows) ? rows : [])
      }
    } catch {
      setReasons([])
      setTrend([])
      setLogs([])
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

  const totalUnsubscribes = reasons.reduce((acc, r) => acc + (Number(r.count) || 0), 0)
  const last30Days = trend.reduce((acc, r) => acc + (Number(r.count) || 0), 0)
  const topReason = reasons.reduce<UnsubReason | null>((top, r) => (!top || r.count > top.count ? r : top), null)
  const withFeedback = logs.filter((l) => l.feedback).length
  const selectedName = projects.find((p) => p.unique_id === selectedProject)?.name

  const reasonConfig = useMemo(() => {
    const cfg: ChartConfig = {}
    reasons.forEach((r, i) => {
      cfg[r.reason] = { label: formatReason(r.reason), color: COLORS[i % COLORS.length] }
    })
    return cfg
  }, [reasons])

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Audience"
        title="Unsubscribe analytics"
        description="Understand why subscribers opt out of your notifications, per project."
        actions={
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-full sm:w-[240px]" aria-label="Select project">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent align="end">
              {projects.map((p) => (
                <SelectItem key={p.unique_id} value={p.unique_id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {/* Per-project summary: click to select */}
      {projectSummaries.length > 0 && (
        <section aria-label="Unsubscribes by project" className="space-y-3">
          <div className="eyebrow">By project</div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {projectSummaries.map((s) => {
              const active = selectedProject === s.project_id
              return (
                <button
                  key={s.project_id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedProject(s.project_id)}
                  className={cn(
                    "panel-interactive flex items-center gap-3 p-4 text-left",
                    active && "border-primary/60 ring-1 ring-primary/30",
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                    <UserMinus className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{s.name}</span>
                    <span className="block truncate text-xs capitalize text-muted-foreground">Top: {formatReason(s.top_reason)}</span>
                  </span>
                  <span className="numeric font-display text-xl font-semibold">{s.total.toLocaleString()}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {loading ? (
        <>
          <StatRowSkeleton />
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
          <TableSkeleton columns={4} toolbar={false} />
        </>
      ) : selectedProject ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total unsubscribes" value={totalUnsubscribes.toLocaleString()} icon={UserMinus} tone="destructive" hint={selectedName} />
            <StatCard label="Last 30 days" value={last30Days.toLocaleString()} icon={CalendarRange} tone="warning" hint="Daily trend total" />
            <StatCard
              label="Top reason"
              value={<span className="block truncate text-xl capitalize">{topReason ? formatReason(topReason.reason) : "—"}</span>}
              icon={PieChartIcon}
              tone="info"
              hint={topReason && totalUnsubscribes > 0 ? `${((topReason.count / totalUnsubscribes) * 100).toFixed(0)}% of unsubscribes` : "No reasons yet"}
            />
            <StatCard label="With feedback" value={withFeedback.toLocaleString()} icon={MessageSquareText} tone="neutral" hint="On this page of logs" />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            {/* Reason breakdown */}
            <ChartCard
              icon={PieChartIcon}
              title="Reason breakdown"
              description={`${totalUnsubscribes.toLocaleString()} total unsubscribes`}
            >
              {reasons.length === 0 ? (
                <EmptyState compact icon={PieChartIcon} title="No reasons yet" description="Reasons appear when subscribers opt out through the unsubscribe prompt." />
              ) : (
                <div className="flex flex-col items-center gap-6 sm:flex-row">
                  <ChartContainer config={reasonConfig} className="aspect-square h-[200px] w-[200px] shrink-0">
                    <PieChart>
                      <ChartTooltip content={<ChartTooltipContent nameKey="reason" hideLabel />} />
                      <Pie data={reasons} dataKey="count" nameKey="reason" cx="50%" cy="50%" outerRadius={88} innerRadius={56} paddingAngle={2} strokeWidth={0}>
                        {reasons.map((_, index) => (
                          <Cell key={index} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                  <ul className="w-full flex-1 space-y-2.5">
                    {reasons.map((r, i) => (
                      <li key={r.reason} className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: COLORS[i % COLORS.length] }} aria-hidden />
                          <span className="truncate capitalize text-muted-foreground">{formatReason(r.reason)}</span>
                        </span>
                        <span className="numeric flex items-center gap-2 font-medium">
                          {r.count.toLocaleString()}
                          <span className="w-10 text-right text-xs text-muted-foreground">
                            {totalUnsubscribes > 0 ? `${((r.count / totalUnsubscribes) * 100).toFixed(0)}%` : "—"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </ChartCard>

            {/* Trend */}
            <ChartCard icon={TrendingDown} title="30-day trend" description="Daily unsubscribe count">
              {trend.length === 0 ? (
                <EmptyState compact icon={TrendingDown} title="No trend data yet" description="Daily counts appear once subscribers start opting out." />
              ) : (
                <ChartContainer config={trendConfig} className="aspect-auto h-[220px] w-full">
                  <AreaChart accessibilityLayer data={trend} margin={{ left: 0, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="unsub-trend-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-count)" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="var(--color-count)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                    <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                    <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                    <Area type="monotone" dataKey="count" stroke="var(--color-count)" strokeWidth={2} fill="url(#unsub-trend-fill)" dot={false} />
                  </AreaChart>
                </ChartContainer>
              )}
            </ChartCard>
          </div>

          {/* Logs table */}
          <SectionCard
            icon={ListX}
            title="Unsubscribe logs"
            description="Individual unsubscribe events, newest first"
            flush
            footer={
              logs.length > 0 ? (
                <div className="flex items-center justify-between">
                  <p className="numeric text-xs text-muted-foreground">Showing {offset + 1}–{offset + logs.length}</p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0"
                      aria-label="Previous page"
                      disabled={offset === 0}
                      onClick={() => handlePageChange(Math.max(0, offset - limit))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0"
                      aria-label="Next page"
                      disabled={logs.length < limit}
                      onClick={() => handlePageChange(offset + limit)}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ) : undefined
            }
          >
            {logs.length === 0 ? (
              <EmptyState compact icon={UserMinus} title="No unsubscribe logs found" description="Nobody has unsubscribed from this project yet." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Endpoint</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Feedback</TableHead>
                    <TableHead className="pr-5 text-right">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="max-w-[260px] truncate pl-5 font-mono text-xs" title={log.endpoint}>{log.endpoint || "—"}</TableCell>
                      <TableCell>
                        <Badge variant="muted" className="capitalize">{formatReason(log.reason)}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate text-xs text-muted-foreground" title={log.feedback ?? undefined}>{log.feedback || "—"}</TableCell>
                      <TableCell className="numeric whitespace-nowrap pr-5 text-right text-xs text-muted-foreground">
                        {new Date(log.created_at).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCard>
        </>
      ) : (
        <EmptyState
          icon={UserMinus}
          title={projects.length === 0 ? "No projects yet" : "Select a project"}
          description={
            projects.length === 0
              ? "Create a project and start collecting subscribers to see unsubscribe analytics."
              : "Pick a project above to see why its subscribers opt out."
          }
        />
      )}
    </div>
  )
}
