"use client"

import { useCallback, useEffect, useState } from "react"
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Plus,
  Search,
  Webhook,
  Zap,
  CheckCircle,
  XCircle,
  MoreHorizontal,
  Eye,
  Trash2,
  TestTube,
  MessageSquare,
  Send,
  Pencil,
} from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"
import { eventTriggers } from "./data"
import { API } from "@/lib/api/handler"
import { WebhookResponse } from "@/lib/interfaces/webhook.interface"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"


const getStatusBadge = (status: boolean) =>
  status ? <StatusBadge status="active" /> : <StatusBadge status="paused" />

const getTriggerTypeIcon = (type: string) => {
  switch (type) {
    case "telegram":
      return <Send className="h-3.5 w-3.5" />
    case "discord":
      return <MessageSquare className="h-3.5 w-3.5" />
    default:
      return <Webhook className="h-3.5 w-3.5" />
  }
}

export default function WebhooksPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [webhooks, setWebhooks] = useState<Array<WebhookResponse>>([])

  const [testingWebhookId, setTestingWebhookId] = useState<number | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()



  const filteredWebhooks = webhooks.filter(
    (webhook) =>
      webhook?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      webhook?.description?.toLowerCase().includes(searchQuery.toLowerCase()),
  )


  const handleDelete = async (webhookId: number) => {
    try {
      const { data } = await API.deleteWebhook(webhookId)
      if (!data.success) {
        throw new Error(data.message)
      }
      setWebhooks((prev) => prev.filter((w) => w.id !== webhookId))
      toast({
        title: "Webhook deleted",
        description: "The webhook has been removed successfully.",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete webhook. Please try again.",
        variant: "destructive",
      })
    }
  }

  /** Optimistic active/paused toggle via PUT /webhook/:id { is_active }. */
  const handleToggleActive = async (webhook: WebhookResponse, next: boolean) => {
    setTogglingId(webhook.id)
    setWebhooks((prev) => prev.map((w) => (w.id === webhook.id ? { ...w, is_active: next } : w)))
    try {
      const { data } = await API.updateWebhook(webhook.id, { is_active: next })
      if (!data.success) throw new Error(data.message)
      toast({ title: next ? "Webhook resumed" : "Webhook paused", description: `“${webhook.name}” ${next ? "will receive events again" : "won't receive events until resumed"}.` })
    } catch (error: any) {
      setWebhooks((prev) => prev.map((w) => (w.id === webhook.id ? { ...w, is_active: !next } : w)))
      toast({
        title: "Couldn't update webhook",
        description: error?.response?.data?.message || error?.message || "Please try again.",
        variant: "destructive",
      })
    } finally {
      setTogglingId(null)
    }
  }

  const handleTest = async (webhook: WebhookResponse) => {
    setTestingWebhookId(webhook.id)
    try {
      const { data } = await API.testWebhook(webhook.id)
      if (!data.success) throw new Error(data.message)
      toast({
        title: "Test webhook dispatched",
        description: "A test event was queued. Check your endpoint; delivery stats update once it runs.",
      })
    } catch (error: any) {
      toast({
        title: "Test failed",
        description: error?.message || "Webhook test failed. Please check your configuration.",
        variant: "destructive",
      })
    } finally {
      setTestingWebhookId(null)
    }
  }

  const totalTriggers = webhooks.reduce((sum, w) => sum + (Number(w.triggers ?? (w.success_count ?? 0) + (w.failure_count ?? 0)) || 0), 0)
  const triggeredWebhooks = webhooks.filter((w) => (w.triggers ?? 0) > 0)
  const avgSuccessRate = triggeredWebhooks.length
    ? triggeredWebhooks.reduce((sum, w) => sum + (Number(w.success_rate) || 0), 0) / triggeredWebhooks.length
    : null
  const failingWebhooks = webhooks.filter((w) => (w.failure_count ?? 0) > 0).length
  const fetchAllWebhooks = useCallback(async () => {
    try {
      const { data } = await API.getAllWebhooks()
      if (!data.success) {
        toast({
          title: "Error",
          description: "Failed to fetch webhooks. Please try again.",
          variant: "destructive",
        })
        return
      }
      setWebhooks(Array.isArray(data.result) ? data.result : [])
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch webhooks. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    fetchAllWebhooks()
  }, [])

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Integrations"
        title="Webhooks"
        description="Forward notification and subscriber events to external services."
        actions={
          <Button asChild>
            <Link href="/u/webhooks/create">
              <Plus className="mr-2 h-4 w-4" />
              Add webhook
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total webhooks"
          value={webhooks.length}
          icon={Webhook}
          tone="primary"
          hint={`${webhooks.filter((w) => w.is_active).length} active`}
          loading={loading}
        />
        <StatCard label="Total triggers" value={totalTriggers.toLocaleString()} icon={Zap} tone="info" hint="All time deliveries" loading={loading} />
        <StatCard
          label="Avg success rate"
          value={avgSuccessRate === null ? "—" : `${avgSuccessRate.toFixed(1)}%`}
          icon={CheckCircle}
          tone="success"
          hint="Across all webhooks"
          loading={loading}
        />
        <StatCard
          label="Failing webhooks"
          value={failingWebhooks}
          icon={XCircle}
          tone={failingWebhooks > 0 ? "destructive" : "neutral"}
          hint="With at least one failed delivery"
          loading={loading}
        />
      </div>

      <div className="panel overflow-hidden">
        <DataToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search webhooks…"
          count={loading ? undefined : filteredWebhooks.length}
          countLabel={filteredWebhooks.length === 1 ? "webhook" : "webhooks"}
        />

        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-6 px-4 py-3.5">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="ml-auto h-4 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        ) : filteredWebhooks.length === 0 ? (
          webhooks.length === 0 ? (
            <EmptyState
              compact
              icon={Webhook}
              title="No webhooks yet"
              description="Add a webhook to forward events to Slack, Discord, Telegram or any HTTP endpoint."
              className="py-12"
              action={
                <Button size="sm" asChild>
                  <Link href="/u/webhooks/create">
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Add webhook
                  </Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              icon={Search}
              title="No matches"
              description="No webhooks match your search."
              className="py-12"
              action={
                <Button size="sm" variant="outline" onClick={() => setSearchQuery("")}>
                  Clear search
                </Button>
              }
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Webhook</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Triggers</TableHead>
                  <TableHead className="text-right">Success rate</TableHead>
                  <TableHead>Last triggered</TableHead>
                  <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWebhooks.map((webhook) => {
                  const events = webhook.triggers_on ?? []
                  const failing = (webhook.failure_count ?? 0) > 0
                  return (
                    <TableRow key={webhook.id}>
                      <TableCell>
                        <div className="min-w-0 space-y-0.5">
                          <Link href={`/u/webhooks/${webhook.id}`} className="font-medium hover:text-primary hover:underline underline-offset-4">
                            {webhook.name}
                          </Link>
                          {webhook.description && (
                            <div className="line-clamp-1 max-w-xs text-xs text-muted-foreground">{webhook.description}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button type="button" className="rounded-full focus-visible:outline-none">
                                <Badge variant="outline" className="numeric cursor-default">
                                  {events.length} event{events.length !== 1 ? "s" : ""}
                                </Badge>
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="w-64">
                              {eventTriggers
                                .filter((trigger) => events.includes(trigger.value as any))
                                .map((trigger) => trigger.label)
                                .join(", ") || "No events"}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-muted-foreground">
                            {getTriggerTypeIcon(webhook.type)}
                          </span>
                          <span className="capitalize">{webhook.type}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={webhook.is_active}
                            disabled={togglingId === webhook.id}
                            onCheckedChange={(v) => handleToggleActive(webhook, v)}
                            aria-label={`${webhook.is_active ? "Pause" : "Resume"} ${webhook.name}`}
                          />
                          {getStatusBadge(webhook.is_active)}
                        </div>
                      </TableCell>
                      <TableCell className="numeric text-right">{(webhook.triggers ?? 0).toLocaleString()}</TableCell>
                      <TableCell className={cn("numeric text-right", failing && "text-destructive")}>
                        {webhook.triggers ? `${webhook.success_rate ?? 0}%` : "—"}
                      </TableCell>
                      <TableCell className="numeric whitespace-nowrap text-sm text-muted-foreground">
                        {webhook.last_triggered_at ? new Date(webhook.last_triggered_at).toLocaleString() : "Never"}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${webhook.name}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/u/webhooks/${webhook.id}`}>
                                <Eye className="mr-2 h-4 w-4" />
                                View details
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/u/webhooks/${webhook.id}/edit`}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleTest(webhook)} disabled={testingWebhookId === webhook.id}>
                              <TestTube className="mr-2 h-4 w-4" />
                              {testingWebhookId === webhook.id ? "Testing..." : "Test webhook"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete “{webhook.name}”?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete the webhook and all
                                    associated data.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDelete(webhook.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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
    </div>
  )
}
