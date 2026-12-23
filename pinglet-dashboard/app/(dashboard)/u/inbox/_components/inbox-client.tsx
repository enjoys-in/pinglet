"use client"

import { useState, useEffect, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Inbox, ChevronLeft, ChevronRight, Mail, MailOpen, Trash2, CheckCheck, MoreHorizontal, Search, SearchX } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { API } from "@/lib/api/handler"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Skeleton } from "@/components/ui/skeleton"


interface Project {
  id: number
  unique_id: string
  name: string
}

interface InboxItem {
  id: string
  title: string
  body: string
  is_read: boolean
  created_at: string
  notification_id?: string
}

export function InboxClient({ projects }: { projects: Project[] }) {
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [subscriberId, setSubscriberId] = useState<string>("")
  const [items, setItems] = useState<InboxItem[]>([])
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [searched, setSearched] = useState(false)
  const limit = 30

  // The backend Number()s subscriberId, so only digits are meaningful. Empty = all subscribers.
  const trimmedSubscriber = subscriberId.trim()
  const subscriberInvalid = trimmedSubscriber !== "" && !/^\d+$/.test(trimmedSubscriber)

  const fetchInbox = useCallback(async (projectId: string, subId: string, page: number) => {
    if (!projectId) return
    setLoading(true)
    try {
      const res = await API.getInbox(projectId, subId, limit, page)
      // GET /inbox returns { items, unreadCount }
      const result = res.data?.result
      const list = Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : []
      setItems(list)
      setUnreadTotal(typeof result?.unreadCount === "number" ? result.unreadCount : list.filter((i: InboxItem) => !i.is_read).length)
    } catch {
      setItems([])
      setUnreadTotal(0)
    } finally {
      setLoading(false)
      setSearched(true)
    }
  }, [])

  const handleSearch = () => {
    if (selectedProject && !subscriberInvalid) {
      setOffset(0)
      fetchInbox(selectedProject, trimmedSubscriber, 0)
    }
  }

  const handlePageChange = (newOffset: number) => {
    setOffset(newOffset)
    fetchInbox(selectedProject, trimmedSubscriber, newOffset)
  }

  const handleMarkRead = async (id: string) => {
    try {
      await API.markInboxRead(id)
      setItems(prev => prev.map(item => item.id === id ? { ...item, is_read: true } : item))
      setUnreadTotal(prev => Math.max(0, prev - 1))
    } catch {}
  }

  const handleMarkAllRead = async () => {
    if (!selectedProject || subscriberInvalid) return
    try {
      await API.markAllInboxRead(selectedProject, trimmedSubscriber)
      setItems(prev => prev.map(item => ({ ...item, is_read: true })))
      setUnreadTotal(0)
    } catch {}
  }

  const handleDelete = async (id: string) => {
    try {
      await API.deleteInboxItem(id)
      const removed = items.find(item => item.id === id)
      if (removed && !removed.is_read) setUnreadTotal(u => Math.max(0, u - 1))
      setItems(prev => prev.filter(item => item.id !== id))
    } catch {}
  }

  const unreadCount = unreadTotal

  const [deleteId, setDeleteId] = useState<string | null>(null)
  const readCount = items.filter((i) => i.is_read).length

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Engagement"
        title="Inbox"
        description="In-app notifications delivered to your subscribers' inboxes."
        actions={
          items.length > 0 && unreadCount > 0 ? (
            <Button variant="outline" onClick={handleMarkAllRead}>
              <CheckCheck className="mr-1.5 h-4 w-4" />
              Mark all read
            </Button>
          ) : undefined
        }
      />

      {searched && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Loaded items" icon={Inbox} tone="primary" value={items.length.toLocaleString()} hint="On this page" />
          <StatCard label="Unread" icon={Mail} tone="warning" value={unreadCount.toLocaleString()} hint="Across the inbox" />
          <StatCard label="Read" icon={MailOpen} tone="success" value={readCount.toLocaleString()} hint="On this page" />
          <StatCard
            label="Subscriber"
            icon={Search}
            tone="neutral"
            value={<span className="font-mono text-xl">{trimmedSubscriber || "All"}</span>}
            hint={trimmedSubscriber ? "Filtered by subscriber ID" : "Every subscriber"}
          />
        </div>
      )}

      <div className="panel overflow-hidden">
        {/* Toolbar / filters */}
        <form
          className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-start"
          onSubmit={(e) => {
            e.preventDefault()
            handleSearch()
          }}
        >
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="h-8 w-full sm:w-[220px]" aria-label="Select project">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {(projects ?? []).map((p) => (
                <SelectItem key={p.unique_id} value={p.unique_id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="w-full sm:w-[260px]">
            <label htmlFor="inbox-subscriber-id" className="sr-only">Subscriber ID</label>
            <Input
              id="inbox-subscriber-id"
              placeholder="Subscriber ID (optional, numeric)"
              value={subscriberId}
              inputMode="numeric"
              onChange={(e) => setSubscriberId(e.target.value)}
              aria-invalid={subscriberInvalid}
              aria-describedby={subscriberInvalid ? "inbox-subscriber-error" : undefined}
              className={cn("h-8 font-mono text-xs", subscriberInvalid && "border-destructive")}
            />
            {subscriberInvalid && (
              <p id="inbox-subscriber-error" className="mt-1 text-xs font-medium text-destructive">
                Subscriber ID must be a number
              </p>
            )}
          </div>
          <Button type="submit" size="sm" disabled={!selectedProject || subscriberInvalid}>
            <Search className="mr-1.5 h-3.5 w-3.5" />
            Search
          </Button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground sm:ml-auto sm:h-8">
            {unreadCount > 0 && <Badge variant="soft" className="numeric">{unreadCount} unread</Badge>}
            {searched && <span className="numeric">{items.length} items loaded</span>}
          </div>
        </form>

        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-4 w-1/4" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-28" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          searched ? (
            <EmptyState
              compact
              icon={SearchX}
              title="No inbox items found"
              description="Nothing has been delivered to this inbox yet, or the subscriber ID doesn't match."
            />
          ) : (
            <EmptyState
              compact
              icon={Inbox}
              title="Search an inbox"
              description="Select a project (optionally a subscriber ID) and search."
            />
          )
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <span className="sr-only">Status</span>
                  </TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Body</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="w-[90px] text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id} className={cn(!item.is_read && "bg-primary-soft/50")}>
                    <TableCell>
                      {item.is_read ? (
                        <MailOpen className="h-3.5 w-3.5 text-muted-foreground" aria-label="Read" />
                      ) : (
                        <span className="relative flex">
                          <Mail className="h-3.5 w-3.5 text-primary" aria-label="Unread" />
                        </span>
                      )}
                    </TableCell>
                    <TableCell className={cn("text-[13px]", item.is_read ? "font-normal" : "font-semibold")}>{item.title}</TableCell>
                    <TableCell className="max-w-[340px] truncate text-[13px] text-muted-foreground" title={item.body}>
                      {item.body}
                    </TableCell>
                    <TableCell className="numeric whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(item.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!item.is_read && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => handleMarkRead(item.id)}
                            aria-label="Mark as read"
                            title="Mark as read"
                          >
                            <MailOpen className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Inbox item actions">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem disabled={item.is_read} onClick={() => handleMarkRead(item.id)}>
                              <MailOpen className="mr-2 h-4 w-4" />
                              Mark as read
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setDeleteId(item.id)}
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

            {/* Pagination */}
            <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
              <p className="numeric text-xs text-muted-foreground">
                Showing {offset + 1}–{offset + items.length}
              </p>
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
                  disabled={items.length < limit}
                  onClick={() => handlePageChange(offset + limit)}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete inbox item?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this notification from the subscriber&apos;s inbox.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteId) handleDelete(deleteId)
                setDeleteId(null)
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
