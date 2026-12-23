"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Hourglass, ListTree, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { TableSkeleton } from "@/components/dashboard/skeletons"
import { API } from "@/lib/api/handler"
import type { FlowExecution, FlowExecutionLogEntry } from "@/lib/interfaces/flow-execution.interface"
import type { FlowExport } from "@/components/workflow/notification-flow/types"
import { cn } from "@/lib/utils"

export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—"
  if (ms < 1000) return `${Math.round(ms)}ms`
  const s = ms / 1000
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${Math.round(s % 60)}s`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

function formatTime(val: string | null | undefined): string {
  if (!val) return "—"
  const d = new Date(val)
  return isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })
}

/** A RUNNING execution that already executed a delay node is parked on a delayed job. */
function isWaitingOnDelay(exec: FlowExecution): boolean {
  if (exec.status !== "running") return false
  return (exec.execution_log ?? []).some((l) => l.node_type === "delay")
}

function RunStatus({ exec }: { exec: FlowExecution }) {
  if (isWaitingOnDelay(exec)) {
    return <StatusBadge status="running" label="Waiting (delay)" variant="warning" />
  }
  return <StatusBadge status={exec.status} />
}

const nodeStatusVariant = (s: FlowExecutionLogEntry["status"]) =>
  s === "success" ? "success" : s === "error" ? "destructive" : "muted"

function NodeLog({ exec, nodeLabels }: { exec: FlowExecution; nodeLabels: Record<string, string> }) {
  const log = exec.execution_log ?? []
  return (
    <div className="space-y-3 bg-muted/30 px-4 py-4">
      {exec.error_message && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="break-words">{exec.error_message}</span>
        </div>
      )}
      {isWaitingOnDelay(exec) && (
        <div className="flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-[13px] text-muted-foreground">
          <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          This run is waiting on a delay step. It resumes automatically from a scheduled job and stays running until the rest of the flow finishes.
        </div>
      )}
      {log.length === 0 ? (
        <p className="text-sm text-muted-foreground">No node log was recorded for this run.</p>
      ) : (
        <ol className="space-y-1.5">
          {log.map((entry, i) => {
            const started = entry.started_at ? new Date(entry.started_at).getTime() : NaN
            const ended = entry.ended_at ? new Date(entry.ended_at).getTime() : NaN
            const took = Number.isFinite(started) && Number.isFinite(ended) ? ended - started : null
            return (
              <li key={`${entry.node_id}-${i}`} className="rounded-lg border bg-card px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="numeric w-6 text-xs text-muted-foreground">{i + 1}.</span>
                  <span className="text-sm font-medium">{nodeLabels[entry.node_id] || entry.node_id}</span>
                  <Badge variant="muted" className="font-mono text-[10px]">{entry.node_type}</Badge>
                  <StatusBadge status={entry.status} variant={nodeStatusVariant(entry.status)} />
                  <span className="numeric ml-auto text-xs text-muted-foreground">
                    {formatTime(entry.started_at)}{took !== null ? ` · ${formatDuration(took)}` : ""}
                  </span>
                </div>
                {entry.error && <p className="mt-1.5 break-words pl-8 text-xs text-destructive">{entry.error}</p>}
                {entry.output && Object.keys(entry.output).length > 0 && (
                  <pre className="mt-1.5 max-h-40 overflow-auto rounded-md bg-muted/60 p-2 pl-8 font-mono text-[11px] leading-relaxed text-muted-foreground">
                    {JSON.stringify(entry.output, null, 2)}
                  </pre>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {exec.trigger_payload && Object.keys(exec.trigger_payload).length > 0 && (
        <details className="rounded-lg border bg-card px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Trigger payload</summary>
          <pre className="mt-2 max-h-48 overflow-auto font-mono text-[11px] leading-relaxed text-muted-foreground">
            {JSON.stringify(exec.trigger_payload, null, 2)}
          </pre>
        </details>
      )}
    </div>
  )
}

interface FlowRunsTableProps {
  flowId: string
  /** Used to show node labels instead of raw node ids. */
  flow?: Pick<FlowExport, "nodes"> | null
  pageSize?: number
  /** Compact mode: no pagination controls (e.g. inside a dialog). */
  compact?: boolean
}

/** Execution history of a flow (GET /flows/:id/logs) with expandable per-node logs. */
export function FlowRunsTable({ flowId, flow, pageSize = 25, compact = false }: FlowRunsTableProps) {
  const [runs, setRuns] = useState<FlowExecution[]>([])
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  const nodeLabels: Record<string, string> = Object.fromEntries(
    (flow?.nodes ?? []).map((n) => [n.id, (n.data as any)?.label || n.type]),
  )

  const load = useCallback(async (nextOffset: number) => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await API.getFlowRuns(flowId, pageSize, nextOffset)
      if (!data.success) throw new Error(data.message || "Failed to load runs")
      setRuns(Array.isArray(data.result) ? data.result : [])
      setOffset(nextOffset)
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load runs")
      setRuns([])
    } finally {
      setLoading(false)
    }
  }, [flowId, pageSize])

  useEffect(() => {
    load(0)
  }, [load])

  // The endpoint returns a page without a total: a full page means there may be more.
  const hasNext = runs.length === pageSize
  const page = Math.floor(offset / pageSize) + 1

  return (
    <div className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
        <p className="text-[13px] text-muted-foreground">
          Newest first. <span className="font-medium text-foreground">Running</span> can mean the run is waiting on a delay step.
        </p>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => load(offset)} disabled={loading} aria-label="Refresh runs">
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </Button>
      </div>

      {loading && runs.length === 0 ? (
        <TableSkeleton columns={6} rows={compact ? 3 : 6} toolbar={false} />
      ) : error ? (
        <EmptyState compact icon={AlertTriangle} title="Couldn't load runs" description={error}
          action={<Button size="sm" variant="outline" onClick={() => load(offset)}>Retry</Button>} />
      ) : runs.length === 0 ? (
        <EmptyState
          compact
          className="py-10"
          icon={ListTree}
          title={offset > 0 ? "No more runs" : "No runs yet"}
          description={offset > 0 ? "You've reached the end of this flow's history." : "Runs appear here once an active flow is triggered by one of its events."}
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"><span className="sr-only">Expand</span></TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Started</TableHead>
                {!compact && <TableHead>Completed</TableHead>}
                <TableHead className="text-right">Duration</TableHead>
                <TableHead className="text-right">Nodes</TableHead>
                <TableHead className="text-right">Sent</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((exec) => {
                const open = expanded === exec.id
                return (
                  <Fragment key={exec.id}>
                    <TableRow
                      className="cursor-pointer"
                      onClick={() => setExpanded(open ? null : exec.id)}
                      aria-expanded={open}
                    >
                      <TableCell>
                        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
                      </TableCell>
                      <TableCell><RunStatus exec={exec} /></TableCell>
                      <TableCell>
                        <code className="font-mono text-xs">{exec.trigger_event || "—"}</code>
                      </TableCell>
                      <TableCell className="numeric whitespace-nowrap text-xs text-muted-foreground">{formatTime(exec.created_at)}</TableCell>
                      {!compact && (
                        <TableCell className="numeric whitespace-nowrap text-xs text-muted-foreground">
                          {exec.completed_at ? formatTime(exec.completed_at) : exec.status === "running" ? "In progress" : "—"}
                        </TableCell>
                      )}
                      <TableCell className="numeric text-right text-[13px]">
                        {exec.status === "running" && !exec.duration_ms ? "—" : formatDuration(exec.duration_ms)}
                      </TableCell>
                      <TableCell className="numeric text-right text-[13px]">{exec.nodes_executed ?? 0}</TableCell>
                      <TableCell className="numeric text-right text-[13px]">{exec.notifications_sent ?? 0}</TableCell>
                    </TableRow>
                    {open && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={compact ? 7 : 8} className="p-0">
                          <NodeLog exec={exec} nodeLabels={nodeLabels} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {!compact && (offset > 0 || hasNext) && (
        <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
          <span className="numeric text-xs text-muted-foreground">Page {page}</span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={offset === 0 || loading}
              onClick={() => load(Math.max(0, offset - pageSize))} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={!hasNext || loading}
              onClick={() => load(offset + pageSize)} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
