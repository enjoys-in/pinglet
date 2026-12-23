"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { AlertTriangle, Bell, CalendarClock, Loader2, Monitor, Plus, RefreshCw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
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
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { EmptyState } from "@/components/dashboard/empty-state"
import { useToast } from "@/hooks/use-toast"
import { API } from "@/lib/api/handler"
import type { ScheduledNotification } from "@/lib/interfaces/notifications.interface"

const TYPE_LABELS: Record<string, string> = {
  "-1": "Browser push",
  "0": "In-page",
  "1": "Template",
  "2": "Glass",
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}

/** "in 3 h", "in 2 d" — coarse, relative to now. */
function relativeFromNow(iso: string) {
  const ms = new Date(iso).getTime() - Date.now()
  if (!Number.isFinite(ms)) return ""
  if (ms <= 60_000) return "any moment"
  const min = Math.round(ms / 60_000)
  if (min < 60) return `in ${min} min`
  const h = Math.round(min / 60)
  if (h < 48) return `in ${h} h`
  return `in ${Math.round(h / 24)} d`
}

function errorMessage(err: any, fallback: string) {
  return err?.response?.data?.message || err?.message || fallback
}

/** Pending scheduled sends with cancel (GET / DELETE /api/v1/scheduled-notifications). */
export function ScheduledNotifications() {
  const { toast } = useToast()
  const [items, setItems] = useState<ScheduledNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [target, setTarget] = useState<ScheduledNotification | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const load = useCallback(async (signal?: { cancelled: boolean }) => {
    try {
      const { data } = await API.getScheduledNotifications()
      if (!data?.success) throw new Error(data?.message || "Failed to load scheduled notifications")
      if (!signal?.cancelled) {
        setItems(Array.isArray(data.result) ? data.result : [])
        setError(null)
      }
    } catch (e: any) {
      if (!signal?.cancelled) setError(errorMessage(e, "Failed to load scheduled notifications"))
    } finally {
      if (!signal?.cancelled) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    const signal = { cancelled: false }
    load(signal)
    return () => {
      signal.cancelled = true
    }
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((i) => i.title.toLowerCase().includes(q) || i.projectName.toLowerCase().includes(q))
  }, [items, search])

  const refresh = () => {
    setRefreshing(true)
    load()
  }

  const confirmCancel = async () => {
    if (!target) return
    setCancelling(true)
    try {
      const { data } = await API.cancelScheduledNotification(target.id)
      if (!data?.success) throw new Error(data?.message || "Failed to cancel")
      setItems((prev) => prev.filter((i) => i.id !== target.id))
      toast({ title: "Scheduled notification cancelled", description: target.title })
      setTarget(null)
    } catch (e: any) {
      const status = e?.response?.status
      toast({
        title: status === 409 ? "Already being sent" : "Couldn't cancel",
        description: errorMessage(e, "Failed to cancel"),
        variant: "destructive",
      })
      // 404 / 409: the job is gone or running — drop it from the list.
      if (status === 404 || status === 409) {
        setItems((prev) => prev.filter((i) => i.id !== target.id))
        setTarget(null)
      }
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="panel overflow-hidden">
      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by title or project…"
        filters={
          <Button variant="outline" size="sm" className="h-8" onClick={refresh} disabled={refreshing || loading}>
            <RefreshCw className={refreshing ? "mr-1.5 h-3.5 w-3.5 animate-spin" : "mr-1.5 h-3.5 w-3.5"} />
            Refresh
          </Button>
        }
        count={loading || error ? undefined : filtered.length}
        countLabel="scheduled"
      />

      {loading ? (
        <div className="divide-y">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-6 px-4 py-3.5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="ml-auto h-4 w-36" />
              <Skeleton className="h-8 w-20" />
            </div>
          ))}
        </div>
      ) : error ? (
        <EmptyState compact icon={AlertTriangle} title="Couldn't load scheduled notifications" description={error} className="py-12" />
      ) : filtered.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarClock}
          title={items.length === 0 ? "Nothing scheduled" : "No matches"}
          description={
            items.length === 0
              ? "Turn on “Schedule for later” when composing a notification to send it at a set time."
              : "No scheduled notifications match your search."
          }
          className="py-12"
          action={
            items.length === 0 ? (
              <Button size="sm" asChild>
                <Link href="/u/notifications/create">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  New notification
                </Link>
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setSearch("")}>
                Clear search
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Delivery</TableHead>
                <TableHead>Send at</TableHead>
                <TableHead className="w-28 text-right"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="max-w-[320px]">
                    <p className="truncate font-medium">{item.title}</p>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.projectName}</TableCell>
                  <TableCell>
                    <Badge variant="muted" className="gap-1">
                      {item.type === "-1" ? <Bell className="h-3 w-3" /> : <Monitor className="h-3 w-3" />}
                      {TYPE_LABELS[item.type] ?? `Type ${item.type}`}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <p className="numeric text-sm">{formatWhen(item.scheduleAt)}</p>
                    <p className="text-xs text-muted-foreground">{relativeFromNow(item.scheduleAt)}</p>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setTarget(item)}>
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <AlertDialog open={!!target} onOpenChange={(open) => { if (!open && !cancelling) setTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this scheduled notification?</AlertDialogTitle>
            <AlertDialogDescription>
              {target ? (
                <>
                  &ldquo;{target.title}&rdquo; for {target.projectName} won&apos;t be sent on {formatWhen(target.scheduleAt)}. This can&apos;t be undone.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                confirmCancel()
              }}
              disabled={cancelling}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {cancelling ? "Cancelling..." : "Cancel notification"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
