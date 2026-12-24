"use client"
import { useLayoutEffect, useState } from "react"

import { Plus, Edit, Trash2, MoreHorizontal, RefreshCcw, CopyCheck, LayoutGrid, Clock, Blocks } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { StatusBadge } from "@/components/dashboard/status-badge"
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
import { useToast } from "@/hooks/use-toast"
import { API } from "@/lib/api/handler"

import moment from 'moment';
import { useLoadingStore } from "@/store/loading.store"
import { signal } from "@/lib/requestController"
import { isCancel } from "axios"
import { db } from "@/lib/db"
import { getCachedWidgets, refreshWidgetsCache } from "../_lib/cache"
import Link from "next/link"
import { __config } from "@/constants/config"
import { AllWidgetResponse, Widget } from "@/lib/interfaces/widget.interface"



export default function WidgetsPage() {
  const [widgets, setWidgets] = useState<Widget[]>([])

  const [deleteWidgetId, setDeleteWidgeteId] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const { startLoading, stopLoading, isLoading } = useLoadingStore()
  const { toast } = useToast()



  const handleDelete = async (id: number) => {
    try {
      startLoading()
      const { data } = await API.deleteWidget(id.toString())
      if (!data.success) {
        throw new Error(data.message)
      }
      setWidgets((prev) => prev.filter((w) => w.id !== id))
      setDeleteWidgeteId(null)
      db.deleteItem("widgets", id)
      toast({
        title: "Widget deleted",
        description: "Widget has been deleted successfully.",
      })
    } catch (error: any) {
      if (isCancel(error)) {
        return toast({
          title: "User cancelled request",
          description: "Request cancelled. Please try again.",
          variant: "destructive",
        })
      }
      toast({
        title: "Error",
        description: error.message,
      })
    } finally {
      stopLoading()
    }
  }


  const refreshWidgets = () => {
    refreshWidgetsCache().then((rows) => {
      if (rows) setWidgets(rows)
    })
  }
  const fetchWidgets = async () => {
    // Cache-first (malformed rows from older builds are skipped), then refresh from the API.
    const items = await getCachedWidgets()
    if (items.length > 0) {
      setWidgets(items as AllWidgetResponse)
    }
    refreshWidgets()
  }

  const handleCopyScript = (widgetId: string) => {
    navigator.clipboard.writeText(`<script src="${__config.APP.BASE_URL}/api/v1/load-widget-v1/${widgetId}"></script>`)
    toast({
      title: "Script copied",
      description: "Widget embed script has been copied to clipboard.",
    })
  }
  useLayoutEffect(() => {
    fetchWidgets()
  }, [])

  const q = search.trim().toLowerCase()
  const visibleWidgets = q
    ? widgets.filter(
        (w) =>
          (w.data?.text || "").toLowerCase().includes(q) ||
          String(w.widget_id || "").toLowerCase().includes(q),
      )
    : widgets

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Engage"
        title="Widgets"
        description="Manage on-site notification widgets and embed them with a single script tag."
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              onClick={refreshWidgets}
              disabled={isLoading}
              aria-label="Refresh widgets"
            >
              <RefreshCcw className="h-4 w-4" />
            </Button>
            <Button variant="outline" asChild>
              <Link href="widgets/prebuilt">
                <Blocks className="mr-2 h-4 w-4" />
                Prebuilt widgets
              </Link>
            </Button>
            <Button asChild>
              <Link href="widgets/create">
                <Plus className="mr-2 h-4 w-4" />
                Create widget
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total widgets" value={widgets.length} icon={LayoutGrid} tone="primary" />
        <StatCard
          label="Active widgets"
          value={widgets.filter((w) => w.is_active).length}
          icon={Blocks}
          tone="success"
          hint={`${widgets.filter((w) => !w.is_active).length} inactive`}
        />
        <StatCard
          label="Last created"
          value={
            <span className="text-xl">
              {widgets.length > 0 ? moment(widgets[widgets.length - 1].created_at).fromNow() : "—"}
            </span>
          }
          icon={Clock}
          tone="info"
        />
      </div>

      {widgets.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="No widgets yet"
          description="Create your first widget to start displaying notifications on your website."
          action={
            <div className="flex gap-2">
              <Button variant="outline" asChild>
                <Link href="widgets/prebuilt">
                  <Blocks className="mr-2 h-4 w-4" />
                  Browse prebuilt
                </Link>
              </Button>
              <Button asChild>
                <Link href="widgets/create">
                  <Plus className="mr-2 h-4 w-4" />
                  Create widget
                </Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="panel overflow-hidden">
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search widgets…"
            count={visibleWidgets.length}
            countLabel={visibleWidgets.length === 1 ? "widget" : "widgets"}
          />
          {visibleWidgets.length === 0 ? (
            <EmptyState
              compact
              icon={LayoutGrid}
              title="No matching widgets"
              description="Try a different search term."
              action={
                <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 bg-surface/50 p-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleWidgets.map((widget) => (
                <article key={widget.id} className="panel-interactive group flex flex-col">
                  <div className="flex items-start justify-between gap-3 p-4 pb-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="truncate text-sm font-semibold">{widget.data?.text || "Untitled widget"}</h3>
                      <p className="truncate font-mono text-xs text-muted-foreground">{widget.widget_id}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <StatusBadge status={widget.is_active ? "active" : "inactive"} />
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Widget actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleCopyScript(widget.widget_id)}>
                            <CopyCheck className="mr-2 h-4 w-4" />
                            Copy script URL
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/u/widgets/${widget.widget_id}`}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteWidgeteId(widget.id as number)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col px-4 pb-4">
                    {widget.data?.description && (
                      <p className="mb-3 line-clamp-2 text-[13px] text-muted-foreground">{widget.data.description}</p>
                    )}
                    {widget.data?.imageUrl && (
                      <div className="mb-3 overflow-hidden rounded-lg border bg-muted">
                        <img src={widget.data.imageUrl} alt="" className="h-32 w-full object-cover" />
                      </div>
                    )}
                    {widget.config && (
                      <div className="mb-3 flex flex-wrap gap-1">
                        <Badge variant="muted" className="font-mono text-[10px]">
                          {widget.config.position}
                        </Badge>
                        {widget.config.autoDismiss && (
                          <Badge variant="muted" className="font-mono text-[10px]">
                            dismiss: {widget.config.autoDismissSeconds}s
                          </Badge>
                        )}
                        {widget.config.autoShow && (
                          <Badge variant="muted" className="font-mono text-[10px]">
                            {widget.config.autoShowDelaySeconds > 0
                              ? `show: ${widget.config.autoShowDelaySeconds}s delay`
                              : "auto show"}
                          </Badge>
                        )}
                        {widget.config.animation !== "none" && (
                          <Badge variant="muted" className="font-mono text-[10px]">
                            {widget.config.animation}
                          </Badge>
                        )}
                      </div>
                    )}
                    <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span>Created {moment(widget.created_at).fromNow()}</span>
                      <span>Updated {moment(widget.updated_at).fromNow()}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      <AlertDialog open={deleteWidgetId !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Widget</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the widget and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteWidgeteId(null)
              signal("/api/v1/widget", "DELETE")
            }}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteWidgetId && handleDelete(deleteWidgetId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              autoFocus
              disabled={deleteWidgetId === null || isLoading}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
