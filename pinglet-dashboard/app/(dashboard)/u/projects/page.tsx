"use client"

import { useEffect, useMemo, useState } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  FolderOpen,
  Users,
  Bell,
  Eye,
  Edit,
  Trash2,
  BarChart3,
  RefreshCcw,
} from "lucide-react"
import Link from "next/link"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { db } from "@/lib/db"
import { API } from "@/lib/api/handler"
import { AllProjectsResponse } from "@/lib/interfaces/project.interface"
import { __config } from "@/constants/config"
import { isCancel } from "axios"
import { useLoadingStore } from "@/store/loading.store"
import { signal } from "@/lib/requestController"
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


/** Click-through rate as a percentage string; "0.0%" when nothing was sent. */
const clickRate = (clicked: number, sent: number) =>
  `${sent > 0 ? ((clicked / sent) * 100).toFixed(1) : "0.0"}%`

export default function ProjectsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [templateCategories, setTemplateCategories] = useState<{ name: string; slug: string }[]>([])
  const [deleteProjectId, setDeleteProjectId] = useState<number | null>(null)
  const { startLoading, stopLoading, isLoading } = useLoadingStore()
  const { toast } = useToast()

  const URL = __config.APP.BASE_URL
  const [projects, setProjects] = useState<AllProjectsResponse[]>([])

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesSearch =
        project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        project.website_domain.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesCategory = categoryFilter === "all" || project.category_slug === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [projects, searchQuery, categoryFilter])


  const refreshProjects = async () => {
    try {
      const { data } = await API.getAllProjects()
      if (!data.success) {
        throw new Error(data.message || "Failed to fetch projects")
      }
      await db.bulkPutItems("projects", data.result as any[])
      setProjects(data.result)
    } catch (error) { }
  }
  const fetchAllProjects = async () => {
    // Only trust full rows; older builds cached partial {id} stubs.
    const cached = (await db.getAllItems("projects")).filter(
      (p: any) => typeof p?.name === "string",
    ) as AllProjectsResponse[]
    if (cached.length > 0) {
      setProjects(cached)
      // Stale-while-revalidate: show cache instantly, then refresh counts.
      refreshProjects()
      return
    }
    refreshProjects()
  }
  const fetchTemplateCategories = async () => {
    try {
      const categories = await db.getAllItems("template_categories")
      setTemplateCategories(categories)
    } catch (error) {
      console.error("Failed to fetch categories", error)
    }
  }

  const handleDeleteProject = async (id: number) => {
    try {
      startLoading()
      const { data } = await API.deleteProject(id)
      if (!data.success) {
        throw new Error(data.message)
      }
      setProjects((prev) => prev.filter((p) => p.id !== id))
      setDeleteProjectId(null)
      db.deleteItem("projects", id)
      toast({
        title: "Project deleted",
        description: "Project has been deleted successfully.",
      })
    } catch (error: any) {
      if (isCancel(error)) {
        return toast({
          title: "Request cancelled",
          description: "Request cancelled. Please try again.",
          variant: "destructive",
        })
      }
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      stopLoading()
    }
  }

  useEffect(() => {
    fetchAllProjects()
    fetchTemplateCategories()
  }, [])
  // Test sends go through the JWT-protected POST /api/v1/project/:id/send
  // (the public /notifications/send endpoint now requires the project's secret key).
  const reportSendResult = async (send: () => Promise<{ data: { success: boolean; message: string } }>) => {
    try {
      const { data } = await send()
      if (!data?.success) throw new Error(data?.message || "Failed to send notification")
      toast({ title: "Test notification sent", description: data.message || "Check your subscribed browser." })
    } catch (error: any) {
      toast({
        title: "Failed to send notification",
        description: error?.response?.data?.message || error?.message || "Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleSendBrowserNotification = (projectId: string) =>
    reportSendResult(() => API.sendProjectNotification({
        "projectId": projectId,
        "variant": "default",
        "type": "-1",
        "data": {
          "title": "Hello From Pinglet12",
          "body": "This is Demo Version of Pinglet, New Design are upcoming!",
          "url": URL,
          "requireInteraction": true,
          "tag": "order-12345",
          "data": {
            "duration": 10000,
            "actionEvents": {
              "approve_order": {
                "eventName": "order_approved",
                "eventData": {
                  "orderId": "12345",
                  "customerId": "customer-456",
                  "amount": 99.99
                },
                "url": "/orders/12345/approve",
                "windowAction": "open"
              },
              "view_details": {
                "eventName": "order_viewed",
                "eventData": {
                  "orderId": "12345",
                  "source": "notification"
                },
                "windowAction": "focus"
              }
            },
            "closeEvent": {
              "eventName": "notification_dismissed",
              "eventData": {
                "notificationType": "order",
                "orderId": "12345"
              }
            }
          },
          "actions": [
            {
              "action": "approve_order",
              "title": "Approve"
            },
            {
              "action": "dismiss",
              "title": "Dismiss"
            }
          ]
        }
      }))

  const handleSendCustomNotification = (projectId: string) =>
    reportSendResult(() => API.sendProjectNotification({
      "projectId": projectId,
      "variant": "default",
      "type": "0",
      "body": {
        "title": "Hello From Pinglet",
        "description": "This is Demo Version of Pinglet, New Design are upcoming!",
        "url": URL,
        "media": {
          "type": "image",
          "src": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSsYKuOLDbICLfrUn-vlTWMEtQA3rMw3ihL5Q&s"
        },
        "icon": "🅿️",
        "buttons": [
          {
            "text": "Fix Now",
            "src": URL,
            "action": "link"
          },
          {
            "text": "Dismiss",
            "action": "close"
          }
        ]
      },
      "overrides": {
        "auto_dismiss": false
      }
    }))
  const totalSent = projects.reduce((sum, p) => sum + (Number(p?.sent_notifications) || 0), 0)
  const totalClicked = projects.reduce((sum, p) => sum + (Number(p?.total_clicked) || 0), 0)
  const totalSubscribers = projects.reduce((sum, p) => sum + (Number(p?.subscriptions) || 0), 0)
  const activeCount = projects.filter((p) => p.is_active).length
  const isFiltered = searchQuery.trim() !== "" || categoryFilter !== "all"

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Each project connects a website to Pinglet and groups its subscribers, notifications and analytics."
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              className="cursor-pointer"
              onClick={refreshProjects}
              disabled={isLoading}
              aria-label="Refresh projects"
              title="Refresh projects"
            >
              <RefreshCcw className="h-4 w-4" />
            </Button>
            <Button asChild>
              <Link href="/u/projects/create">
                <Plus className="mr-2 h-4 w-4" />
                New project
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total projects" value={projects.length} icon={FolderOpen} hint={`${activeCount} active`} />
        <StatCard
          label="Notifications sent"
          value={totalSent.toLocaleString()}
          icon={Bell}
          tone="info"
          hint="Across all projects"
        />
        <StatCard
          label="Subscribers"
          value={totalSubscribers.toLocaleString()}
          icon={Users}
          tone="success"
          hint="Unique subscribers"
        />
        <StatCard
          label="Avg. click rate"
          value={clickRate(totalClicked, totalSent)}
          icon={BarChart3}
          tone="warning"
          hint="Clicks / notifications sent"
        />
      </div>

      <div className="panel overflow-hidden">
        <DataToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by name or domain…"
          count={filteredProjects.length}
          countLabel={filteredProjects.length === 1 ? "project" : "projects"}
          filters={
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-8 w-full sm:w-[170px]" aria-label="Filter by category">
                <Filter className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {templateCategories.map((category) => (
                  <SelectItem key={category.slug} value={category.slug}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />

        {filteredProjects.length === 0 ? (
          isFiltered ? (
            <EmptyState
              compact
              icon={Search}
              title="No matching projects"
              description="Try a different search term or category."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("")
                    setCategoryFilter("all")
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              icon={FolderOpen}
              title="No projects yet"
              description="Create a project to get an SDK snippet for your website and start collecting subscribers."
              action={
                <Button asChild size="sm">
                  <Link href="/u/projects/create">
                    <Plus className="mr-2 h-4 w-4" />
                    New project
                  </Link>
                </Button>
              }
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Website</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Sent</TableHead>
                  <TableHead className="text-right">Subscribers</TableHead>
                  <TableHead className="text-right">Click rate</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProjects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Link href={`/u/projects/${project.id}`} className="group block min-w-0 space-y-0.5">
                        <div className="font-medium group-hover:text-primary">{project.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{project.unique_id}</div>
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm">{project?.category_name || <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{project?.website_domain}</TableCell>
                    <TableCell>
                      <StatusBadge status={project.is_active ? "active" : "paused"} />
                    </TableCell>
                    <TableCell className="numeric text-right font-medium">
                      {(Number(project?.sent_notifications) || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="numeric text-right font-medium">
                      {(Number(project?.subscriptions) || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="numeric text-right font-medium">
                      {clickRate(Number(project?.total_clicked) || 0, Number(project?.sent_notifications) || 0)}
                    </TableCell>
                    <TableCell className="numeric whitespace-nowrap text-sm text-muted-foreground">
                      {new Date(project.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${project.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem asChild>
                            <Link href={`/u/projects/${project.id}`}>
                              <Eye className="mr-2 h-4 w-4" />
                              View project
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/u/projects/${project.id}/update`}>
                              <Edit className="mr-2 h-4 w-4" />
                              Edit project
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleSendCustomNotification(project.unique_id)}>
                            <Bell className="mr-2 h-4 w-4" />
                            Send custom notification
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleSendBrowserNotification(project.unique_id)}>
                            <Bell className="mr-2 h-4 w-4" />
                            Send browser notification
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleteProjectId(project.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <AlertDialog open={deleteProjectId !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the project and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteProjectId(null)
              signal("/api/v1/projects", "DELETE")
            }}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteProjectId && handleDeleteProject(deleteProjectId)}
              className={buttonVariants({ variant: "destructive" })}
              autoFocus
              disabled={deleteProjectId === null || isLoading}
            >
              Delete project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
