"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyList } from "@/components/dashboard/property-list"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Plus, Search, GitBranch, Play, Pause, MoreHorizontal,
  Eye, Edit, Trash2, Download, Zap, Copy, Loader2, Bell, History,
} from "lucide-react"
import Link from "next/link"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import type { FlowExport } from "@/components/workflow/notification-flow/types"
import JsonEditor from "@/components/workflow/notification-flow/json-editor"
import { API } from "@/lib/api/handler"
import { db } from "@/lib/db"
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface"
import { buildFlowEditorUrl, normalizeFlow, normalizeFlows, type FlowStats } from "../_lib/flows"
import { getCachedProjects, refreshProjectsCache } from "../_lib/cache"
import { FlowRunsTable } from "./_components/flow-runs"

function formatDate(val: string | undefined, style: 'short' | 'full' = 'short'): string {
  if (!val) return "—"
  const d = new Date(val)
  if (isNaN(d.getTime())) return "—"
  return style === 'full'
    ? d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function FlowsPage() {
  const [flows, setFlows] = useState<FlowExport[]>([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [viewTarget, setViewTarget] = useState<FlowExport | null>(null)
  const [newName, setNewName] = useState("")
  const [newDesc, setNewDesc] = useState("")
  const [newProject, setNewProject] = useState("")
  const [projects, setProjects] = useState<AllProjectsResponse[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [stats, setStats] = useState<FlowStats>({ totalFlows: 0, activeFlows: 0, eventTriggers: 0, notificationActions: 0 })
  const { toast } = useToast()
  const router = useRouter()

  // Fetch flows from API, cache in IDB
  const fetchFlows = useCallback(async () => {
    setLoading(true)
    try {
      const replaceCache = async (rows: FlowExport[]) => {
        try {
          const table = db.getRawDb().flows
          await table.clear()
          if (rows.length) await table.bulkPut(rows)
        } catch {}
      }
      const cached = normalizeFlows(await db.getAllItems("flows").catch(() => []))
      if (cached.length) {
        setFlows(cached)
        setLoading(false)
        // Refresh in background
        API.getFlows().then(({ data }) => {
          if (data.success && Array.isArray(data.result)) {
            const rows = normalizeFlows(data.result)
            setFlows(rows)
            replaceCache(rows)
          }
        }).catch(() => {})
        return
      }
      const { data } = await API.getFlows()
      if (data.success && Array.isArray(data.result)) {
        const rows = normalizeFlows(data.result)
        setFlows(rows)
        replaceCache(rows)
      }
    } catch {
      toast({ title: "Failed to load flows", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [toast])

  // Fetch stats from API
  const fetchStats = useCallback(async () => {
    try {
      const { data } = await API.getFlowStats()
      if (data.success && data.result) {
        const r = data.result
        setStats({
          totalFlows: Number(r.totalFlows) || 0,
          activeFlows: Number(r.activeFlows) || 0,
          eventTriggers: Number(r.eventTriggers ?? r.totalTriggers) || 0,
          notificationActions: Number(r.notificationActions ?? r.totalNotifications) || 0,
        })
      }
    } catch {
      // Stats are non-critical, compute locally as fallback
    }
  }, [])

  useEffect(() => { fetchFlows(); fetchStats() }, [fetchFlows, fetchStats])

  // Load projects from API, cache in IndexedDB
  const fetchProjects = useCallback(async () => {
    setProjectsLoading(true)
    try {
      const cached = await getCachedProjects()
      if (cached.length) setProjects(cached)
      const fresh = await refreshProjectsCache()
      if (fresh) setProjects(fresh)
    } finally {
      setProjectsLoading(false)
    }
  }, [])

  useEffect(() => { fetchProjects() }, [fetchProjects])

  const filtered = flows.filter(f =>
    (f.name || "").toLowerCase().includes(search.toLowerCase()) ||
    (f.description || "").toLowerCase().includes(search.toLowerCase()),
  )

  // Compute local stats as fallback
  const activeCount = stats.activeFlows || flows.filter(f => f.status === "active").length
  const triggerCount = stats.eventTriggers || flows.reduce((s, f) => s + (f.nodes?.filter(n => n.type === "event_trigger").length || 0), 0)
  const actionCount = stats.notificationActions || flows.reduce((s, f) => s + (f.nodes?.filter(n => n.type === "notification").length || 0), 0)

  // Create
  const handleCreate = async () => {
    if (!newName.trim() || !newProject) return
    setCreating(true)
    try {
      const payload = {
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        projectId: newProject,
        status: "draft",
        nodes: [],
        edges: [],
      }
      const { data } = await API.createFlow(payload)
      if (data.success && data.result) {
        const created = normalizeFlow(data.result)
        db.putItem("flows", created as any)
        setFlows(prev => [...prev, created])
        setCreateOpen(false)
        setNewName("")
        setNewDesc("")
        setNewProject("")
        toast({ title: "Flow created", description: `"${created.name}" is ready to edit.` })
        router.push(buildFlowEditorUrl(created.id, created.projectId || newProject))
      } else {
        throw new Error(data.message || "Create failed")
      }
    } catch (err: any) {
      toast({ title: "Failed to create flow", description: err?.message, variant: "destructive" })
    } finally {
      setCreating(false)
    }
  }

  // Delete
  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { data } = await API.deleteFlow(deleteTarget)
      if (data.success) {
        setFlows(prev => prev.filter(f => f.id !== deleteTarget))
        db.deleteItem("flows", deleteTarget)
        setDeleteTarget(null)
        toast({ title: "Flow deleted" })
        fetchStats()
      } else {
        throw new Error(data.message || "Delete failed")
      }
    } catch (err: any) {
      toast({ title: "Failed to delete flow", description: err?.message, variant: "destructive" })
    } finally {
      setDeleting(false)
    }
  }

  // Toggle status
  const toggleStatus = async (flow: FlowExport) => {
    const next = flow.status === "active" ? "paused" : "active"
    try {
      const { data } = await API.toggleFlowStatus(flow.id, next)
      if (data.success) {
        setFlows(prev => prev.map(f => f.id === flow.id ? { ...f, status: next } : f))
        db.putItem("flows", { ...flow, status: next } as any)
        toast({ title: `Flow ${next}` })
        fetchStats()
      }
    } catch {
      toast({ title: "Failed to update status", variant: "destructive" })
    }
  }

  // Duplicate
  const handleDuplicate = async (flow: FlowExport) => {
    if (!flow.projectId) {
      toast({ title: "Cannot duplicate", description: "This flow has no project.", variant: "destructive" })
      return
    }
    try {
      const payload = {
        name: `${flow.name} (Copy)`,
        description: flow.description,
        projectId: flow.projectId,
        status: "draft",
        nodes: flow.nodes || [],
        edges: flow.edges || [],
      }
      const { data } = await API.createFlow(payload)
      if (data.success && data.result) {
        const created = normalizeFlow(data.result)
        setFlows(prev => [...prev, created])
        db.putItem("flows", created as any)
        toast({ title: "Flow duplicated" })
        fetchStats()
      } else {
        throw new Error(data.message || "Duplicate failed")
      }
    } catch (err: any) {
      toast({ title: "Failed to duplicate flow", description: err?.message, variant: "destructive" })
    }
  }

  // Export
  const handleExport = (flow: FlowExport) => {
    const blob = new Blob([JSON.stringify(flow, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${flow.name.toLowerCase().replace(/\s+/g, "-")}-flow.json`
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: "Exported" })
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Automation"
        title="Notification flows"
        description="Build event-driven notification workflows visually."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Create flow
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total flows" value={(stats.totalFlows || flows.length).toLocaleString()} icon={GitBranch} hint={`${activeCount} active`} loading={loading} />
        <StatCard label="Event triggers" value={triggerCount.toLocaleString()} icon={Zap} tone="info" hint="Across all flows" loading={loading} />
        <StatCard label="Notification actions" value={actionCount.toLocaleString()} icon={Bell} tone="success" hint="Send steps in flows" loading={loading} />
        <StatCard label="Active flows" value={activeCount.toLocaleString()} icon={Play} tone="success" hint="Currently running" loading={loading} />
      </div>

      {/* Flows table */}
      <div className="panel overflow-hidden">
        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search flows…"
          count={loading ? undefined : filtered.length}
          countLabel={filtered.length === 1 ? "flow" : "flows"}
        />
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-72 max-w-full" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="hidden h-4 w-24 md:block" />
                <Skeleton className="h-8 w-8 rounded-lg" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          flows.length === 0 ? (
            <EmptyState
              compact
              className="py-14"
              icon={GitBranch}
              title="No flows yet"
              description="Create your first event-driven notification flow."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" /> Create flow
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              className="py-14"
              icon={Search}
              title="No matching flows"
              description="Try a different search term."
              action={<Button variant="outline" size="sm" onClick={() => setSearch("")}>Clear search</Button>}
            />
          )
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[240px]">Flow</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Project</TableHead>
                <TableHead className="hidden lg:table-cell">Steps</TableHead>
                <TableHead className="hidden sm:table-cell">Updated</TableHead>
                <TableHead className="w-[120px] text-right"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(flow => {
                const triggers = flow.nodes.filter(n => n.type === "event_trigger").length
                const notifs = flow.nodes.filter(n => n.type === "notification").length
                const project = projects.find(p => p.unique_id === flow.projectId)
                return (
                  <TableRow key={flow.id} className="group">
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => router.push(buildFlowEditorUrl(flow.id, flow.projectId))}
                        className="block max-w-[420px] text-left"
                      >
                        <span className="block truncate font-medium group-hover:text-primary">{flow.name}</span>
                        {flow.description && (
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{flow.description}</span>
                        )}
                      </button>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={flow.status || "draft"} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {flow.projectId ? (
                        <div className="min-w-0">
                          <p className="truncate text-sm">{project?.name || "—"}</p>
                          <p className="truncate font-mono text-xs text-muted-foreground">{project?.website_domain || flow.projectId}</p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="numeric flex items-center gap-3 text-xs text-muted-foreground">
                        <span title="Nodes"><span className="font-medium text-foreground">{flow.nodes.length}</span> nodes</span>
                        <span className="inline-flex items-center gap-1" title="Event triggers"><Zap className="h-3 w-3" />{triggers}</span>
                        <span className="inline-flex items-center gap-1" title="Notifications"><Bell className="h-3 w-3" />{notifs}</span>
                      </div>
                    </TableCell>
                    <TableCell className="numeric hidden whitespace-nowrap text-xs text-muted-foreground sm:table-cell">
                      {formatDate(flow.updatedAt || flow.updated_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="hidden h-8 text-xs sm:inline-flex"
                          onClick={() => router.push(buildFlowEditorUrl(flow.id, flow.projectId))}
                        >
                          <Edit className="mr-1.5 h-3.5 w-3.5" /> Open
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${flow.name}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onClick={() => setViewTarget(flow)}>
                              <Eye className="mr-2 h-4 w-4" /> View details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.push(buildFlowEditorUrl(flow.id, flow.projectId))}>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => router.push(`/u/flows/${flow.id}/runs`)}>
                              <History className="mr-2 h-4 w-4" /> Run history
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleStatus(flow)}>
                              {flow.status === "active" ? <Pause className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
                              {flow.status === "active" ? "Pause" : "Activate"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleDuplicate(flow)}>
                              <Copy className="mr-2 h-4 w-4" /> Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleExport(flow)}>
                              <Download className="mr-2 h-4 w-4" /> Export JSON
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteTarget(flow.id)}>
                              <Trash2 className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* ─── Create Dialog ─── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create new flow</DialogTitle>
            <DialogDescription>Name your flow and jump into the visual editor.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="flow-project">Project <span className="text-destructive">*</span></Label>
              <Select value={newProject} onValueChange={setNewProject}>
                <SelectTrigger id="flow-project">
                  <SelectValue placeholder={projectsLoading ? "Loading projects..." : "Select a project"} />
                </SelectTrigger>
                <SelectContent>
                  {projects.length === 0 && (
                    <div className="px-2 py-3 text-center text-sm text-muted-foreground">
                      {projectsLoading ? "Loading..." : "No projects found"}
                    </div>
                  )}
                  {projects.map(p => (
                    <SelectItem key={p.id} value={p.unique_id}>
                      <span className="flex items-center gap-2">
                        <span className={`size-2 rounded-full ${p.is_active ? "bg-live" : "bg-muted-foreground/50"}`} />
                        {p.name}
                        <span className="font-mono text-xs text-muted-foreground">{p.website_domain}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="flow-name">Flow name <span className="text-destructive">*</span></Label>
              <Input id="flow-name" value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Welcome Series" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="flow-desc">Description <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea id="flow-desc" value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="What does this flow do?" rows={2} />
            </div>
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button disabled={!newName.trim() || !newProject || creating} onClick={handleCreate}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {creating ? "Creating..." : "Create & Edit"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── View Detail Dialog ─── */}
      <Dialog open={!!viewTarget} onOpenChange={() => setViewTarget(null)}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{viewTarget?.name}</DialogTitle>
            <DialogDescription>{viewTarget?.description || "No description"}</DialogDescription>
          </DialogHeader>
          {viewTarget && (
            <div className="space-y-4">
              <PropertyList
                className="rounded-lg border px-4 py-3"
                items={[
                  { label: "Status", value: <StatusBadge status={viewTarget.status || "draft"} /> },
                  { label: "Project", value: projects.find(p => p.unique_id === viewTarget.projectId)?.name || viewTarget.projectId || "—" },
                  { label: "Nodes", value: <span className="numeric">{viewTarget.nodes.length}</span> },
                  { label: "Edges", value: <span className="numeric">{viewTarget.edges.length}</span> },
                  { label: "Created", value: formatDate(viewTarget.createdAt || viewTarget.created_at, 'full') },
                  { label: "Flow ID", value: viewTarget.id, mono: true },
                ]}
              />
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="eyebrow">Recent runs</p>
                  <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
                    <Link href={`/u/flows/${viewTarget.id}/runs`}>Full history</Link>
                  </Button>
                </div>
                <div className="rounded-lg border">
                  <FlowRunsTable flowId={viewTarget.id} flow={viewTarget} pageSize={5} compact />
                </div>
              </div>
              <div>
                <p className="eyebrow mb-1.5">Flow payload</p>
                <JsonEditor
                  value={JSON.stringify(viewTarget, null, 2)}
                  onChange={() => {}}
                  readOnly
                  height="h-60"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── Delete Confirm ─── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this flow?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

