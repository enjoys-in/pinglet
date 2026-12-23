"use client"

import { useState, useEffect, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Video, Trash2, Play, ChevronLeft, ChevronRight, MoreHorizontal, FolderOpen } from "lucide-react"
import { API } from "@/lib/api/handler"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/dashboard/page-header"
import { EmptyState } from "@/components/dashboard/empty-state"
import { TableSkeleton } from "@/components/dashboard/skeletons"
import type { SessionRecordingRow } from "@/lib/interfaces/session-recording.interface"

interface Project {
  id: number
  unique_id: string
  name: string
}

export function SessionsClient({ projects }: { projects: Project[] }) {
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [recordings, setRecordings] = useState<SessionRecordingRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const limit = 20
  const router = useRouter()

  const fetchRecordings = useCallback(async (projectId: string, page: number) => {
    if (!projectId) return
    setLoading(true)
    try {
      const res = await API.getSessionRecordings(projectId, limit, page)
      const result = res.data?.result
      setRecordings(result?.recordings ?? [])
      setTotal(result?.total ?? 0)
    } catch {
      setRecordings([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedProject) {
      setOffset(0)
      fetchRecordings(selectedProject, 0)
    }
  }, [selectedProject, fetchRecordings])

  const handleDelete = async (id: string) => {
    try {
      await API.deleteSession(id)
      setRecordings(prev => prev.filter(r => r.id !== id))
      setTotal(prev => prev - 1)
    } catch { /* ignore */ }
  }

  const handlePageChange = (newOffset: number) => {
    setOffset(newOffset)
    fetchRecordings(selectedProject, newOffset)
  }

  const projectList = projects ?? []
  const pageCount = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Insights"
        title="Session recordings"
        description="Replay real visitor sessions to see how people use your site."
        actions={
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[220px]" aria-label="Select project">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {projectList.map((p) => (
                <SelectItem key={p.id} value={p.unique_id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {!selectedProject ? (
        <EmptyState
          icon={projectList.length === 0 ? FolderOpen : Video}
          title={projectList.length === 0 ? "No projects yet" : "Select a project"}
          description={
            projectList.length === 0
              ? "Create a project and install the SDK to start recording sessions."
              : "Choose a project above to browse its recorded sessions."
          }
        />
      ) : loading ? (
        <TableSkeleton columns={6} rows={8} />
      ) : (
        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Recordings</h2>
              <p className="text-[13px] text-muted-foreground">One row per visitor session, newest first</p>
            </div>
            <span className="numeric text-xs text-muted-foreground">{total.toLocaleString()} total</span>
          </div>
          {recordings.length > 0 ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Visitor</TableHead>
                    <TableHead>Page URL</TableHead>
                    <TableHead className="text-right">Duration</TableHead>
                    <TableHead className="text-right">Events</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">Chunks</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead className="w-[120px] text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recordings.map((rec) => (
                    <TableRow key={rec.id}>
                      <TableCell className="font-mono text-xs">{rec.visitor_id?.slice(0, 12)}…</TableCell>
                      <TableCell className="max-w-[240px] truncate font-mono text-xs text-muted-foreground" title={rec.page_url ?? undefined}>
                        {rec.page_url}
                      </TableCell>
                      <TableCell className="numeric text-right text-[13px]">
                        {rec.duration_ms ? `${Math.round(rec.duration_ms / 1000)}s` : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="muted" className="numeric">{rec.event_count ?? "—"}</Badge>
                      </TableCell>
                      <TableCell className="numeric hidden text-right text-[13px] text-muted-foreground lg:table-cell">
                        {rec.session_id ? rec.chunk_count : "—"}
                      </TableCell>
                      <TableCell className="numeric whitespace-nowrap text-xs text-muted-foreground">
                        {rec.created_at ? new Date(rec.created_at).toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={() => router.push(`/u/sessions/${rec.id}`)}
                          >
                            <Play className="h-3 w-3" />
                            Replay
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Recording actions">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => router.push(`/u/sessions/${rec.id}`)}>
                                <Play className="mr-2 h-4 w-4" />
                                Watch replay
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeleteId(rec.id)}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
                <span className="numeric text-xs text-muted-foreground">
                  Page {Math.floor(offset / limit) + 1} of {pageCount}
                </span>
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
                    disabled={offset + limit >= total}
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
              icon={Video}
              title="No recordings yet"
              description="Recordings appear here once session recording runs on this project's site."
            />
          )}
        </div>
      )}

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete recording?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteId) handleDelete(deleteId)
                setDeleteId(null)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
