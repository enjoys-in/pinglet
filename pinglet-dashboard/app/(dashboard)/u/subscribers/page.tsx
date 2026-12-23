"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Users,
  HelpCircle,
  Globe,
  Layers,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { TableSkeleton } from "@/components/dashboard/skeletons"
import { API } from "@/lib/api/handler"
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface"
import type { SubscriberListResponse, SubscriberRow } from "@/lib/interfaces/subscriber.interface"
import { cn } from "@/lib/utils"
import { getCachedProjects, refreshProjectsCache } from "../_lib/cache"

const PAGE_SIZE = 25
const ALL = "__all__"

function DeviceIcon({ type }: { type: string }) {
  const cls = "h-3.5 w-3.5"
  switch (type) {
    case "Mobile":
      return <Smartphone className={cls} />
    case "Tablet":
      return <Tablet className={cls} />
    case "Desktop":
      return <Monitor className={cls} />
    default:
      return <HelpCircle className={cls} />
  }
}

function formatDate(val: string | null | undefined) {
  if (!val) return "—"
  const d = new Date(val)
  return isNaN(d.getTime())
    ? "—"
    : d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

export default function SubscribersPage() {
  const [projects, setProjects] = useState<AllProjectsResponse[]>([])
  const [projectId, setProjectId] = useState<string>(ALL)
  const [data, setData] = useState<SubscriberListResponse | null>(null)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Projects for the filter: cached rows first, then a fresh GET /projects.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const cached = await getCachedProjects()
      if (!cancelled && cached.length) setProjects(cached)
      const fresh = await refreshProjectsCache()
      if (!cancelled && fresh) setProjects(fresh)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const load = useCallback(async (pid: string, nextOffset: number) => {
    setLoading(true)
    setError(null)
    try {
      const { data: res } = await API.getSubscribers({
        projectId: pid === ALL ? undefined : pid,
        limit: PAGE_SIZE,
        offset: nextOffset,
      })
      if (!res.success || !res.result) throw new Error(res.message || "Failed to load subscribers")
      setData(res.result)
      setOffset(nextOffset)
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load subscribers")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(projectId, 0)
  }, [projectId, load])

  const projectName = useMemo(() => {
    const map = new Map(projects.map((p) => [p.unique_id, p]))
    return (id: string) => map.get(id)
  }, [projects])

  const countFor = (id: string) => data?.counts.find((c) => c.project_id === id)?.count ?? 0
  const allTotal = data?.counts.reduce((sum, c) => sum + c.count, 0) ?? 0
  const items: SubscriberRow[] = data?.items ?? []
  const total = data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const mobileShare = items.length
    ? Math.round((items.filter((s) => s.device_type === "Mobile" || s.device_type === "Tablet").length / items.length) * 100)
    : null
  const topBrowser = useMemo(() => {
    const tally = new Map<string, number>()
    for (const s of items) tally.set(s.browser, (tally.get(s.browser) ?? 0) + 1)
    let best: [string, number] | null = null
    for (const entry of tally) if (!best || entry[1] > best[1]) best = entry
    return best?.[0] ?? null
  }, [items])

  const filterSelect = (
    <Select value={projectId} onValueChange={setProjectId}>
      <SelectTrigger className="h-8 w-[240px]" aria-label="Filter by project">
        <SelectValue placeholder="All projects" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>
          <span className="flex items-center gap-2">
            All projects
            {data && <span className="numeric text-xs text-muted-foreground">{allTotal.toLocaleString()}</span>}
          </span>
        </SelectItem>
        {projects.map((p) => (
          <SelectItem key={p.id} value={p.unique_id}>
            <span className="flex items-center gap-2">
              <span className={cn("size-2 rounded-full", p.is_active ? "bg-live" : "bg-muted-foreground/50")} />
              {p.name}
              {data && <span className="numeric text-xs text-muted-foreground">{countFor(p.unique_id).toLocaleString()}</span>}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Engage"
        title="Subscribers"
        description="Browsers and devices that opted in to push notifications from your projects."
        actions={
          <Button variant="outline" size="icon" onClick={() => load(projectId, offset)} disabled={loading} aria-label="Refresh subscribers">
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total subscribers"
          value={allTotal.toLocaleString()}
          icon={Users}
          tone="primary"
          hint="Across all projects"
          loading={loading && !data}
        />
        <StatCard
          label={projectId === ALL ? "Projects with subscribers" : "In this project"}
          value={(projectId === ALL ? (data?.counts.filter((c) => c.count > 0).length ?? 0) : total).toLocaleString()}
          icon={Layers}
          tone="info"
          hint={projectId === ALL ? `${projects.length} projects` : projectName(projectId)?.name}
          loading={loading && !data}
        />
        <StatCard
          label="Mobile & tablet"
          value={mobileShare === null ? "—" : `${mobileShare}%`}
          icon={Smartphone}
          tone="success"
          hint="Of subscribers on this page"
          loading={loading && !data}
        />
        <StatCard
          label="Top browser"
          value={topBrowser ?? "—"}
          icon={Globe}
          tone="neutral"
          hint="Of subscribers on this page"
          loading={loading && !data}
        />
      </div>

      <div className="panel overflow-hidden">
        <DataToolbar
          filters={filterSelect}
          count={loading && !data ? undefined : total}
          countLabel={total === 1 ? "subscriber" : "subscribers"}
        />

        {loading && !data ? (
          <TableSkeleton columns={5} rows={8} toolbar={false} />
        ) : error ? (
          <EmptyState
            compact
            className="py-12"
            icon={AlertTriangle}
            title="Couldn't load subscribers"
            description={error}
            action={<Button size="sm" variant="outline" onClick={() => load(projectId, offset)}>Retry</Button>}
          />
        ) : items.length === 0 ? (
          projects.length === 0 && projectId === ALL ? (
            <EmptyState
              compact
              className="py-12"
              icon={FolderOpen}
              title="No projects yet"
              description="Create a project and install the SDK on your site to start collecting subscribers."
              action={
                <Button size="sm" asChild>
                  <Link href="/u/projects/create">Create project</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              className="py-12"
              icon={Users}
              title="No subscribers yet"
              description={
                projectId === ALL
                  ? "Visitors appear here once they allow push notifications on a site running the Pinglet SDK."
                  : "Nobody has subscribed to this project yet."
              }
            />
          )
        ) : (
          <>
            <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
              <TooltipProvider>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Browser</TableHead>
                      <TableHead>Device</TableHead>
                      {projectId === ALL && <TableHead className="hidden md:table-cell">Project</TableHead>}
                      <TableHead>Subscribed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((s) => {
                      const project = projectName(s.project_id)
                      return (
                        <TableRow key={s.id}>
                          <TableCell>
                            <div className="min-w-0 space-y-0.5">
                              <code className="block max-w-[280px] truncate font-mono text-xs" title={s.endpoint}>{s.endpoint || "—"}</code>
                              <span className="text-[11px] text-muted-foreground">{s.push_service}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {s.user_agent ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="cursor-default text-sm">{s.browser}</span>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-sm break-words font-mono text-[11px]">{s.user_agent}</TooltipContent>
                              </Tooltip>
                            ) : (
                              <span className="text-sm">{s.browser}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-sm">
                              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                <DeviceIcon type={s.device_type} />
                              </span>
                              <span>{s.device_type}</span>
                              {s.os !== "Unknown" && <Badge variant="muted" className="text-[10px]">{s.os}</Badge>}
                            </div>
                          </TableCell>
                          {projectId === ALL && (
                            <TableCell className="hidden md:table-cell">
                              <div className="min-w-0">
                                <p className="truncate text-sm">{project?.name || "—"}</p>
                                <p className="truncate font-mono text-xs text-muted-foreground">{project?.website_domain || s.project_id}</p>
                              </div>
                            </TableCell>
                          )}
                          <TableCell className="numeric whitespace-nowrap text-xs text-muted-foreground">{formatDate(s.subscribed_at)}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TooltipProvider>
            </div>
            <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
              <span className="numeric text-xs text-muted-foreground">
                Page {Math.floor(offset / PAGE_SIZE) + 1} of {pageCount}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  disabled={offset === 0 || loading}
                  onClick={() => load(projectId, Math.max(0, offset - PAGE_SIZE))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  disabled={offset + PAGE_SIZE >= total || loading}
                  onClick={() => load(projectId, offset + PAGE_SIZE)}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
