"use client"

import { useLayoutEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Plus, Edit, Trash2, MoreHorizontal, RefreshCcw, Globe, CheckCircle2, KeyRound, Tag, Search, Eye } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { DataToolbar } from "@/components/dashboard/data-toolbar"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { AllWebsitesResponse, sanitizeWebsite } from "@/lib/interfaces/website.interface"
import moment from 'moment';
import { useLoadingStore } from "@/store/loading.store"
import { signal } from "@/lib/requestController"
import { isCancel } from "axios"
import { db } from "@/lib/db"
import Link from "next/link"
import { refreshWebsitesCache } from "../_lib/cache"

const websiteSchema = z.object({
  name: z.string().min(1, "Website name is required"),
  domain: z
    .string()
    .min(1, "Domain is required")
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9](?:\.[a-zA-Z]{2,})+$/, "Please enter a valid domain format"),
  tags: z.string().optional(),
})

type WebsiteForm = z.infer<typeof websiteSchema>


export default function WebsitesPage() {
  const [websites, setWebsites] = useState<AllWebsitesResponse[]>([])
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [editingWebsite, setEditingWebsite] = useState<AllWebsitesResponse | null>(null)
  const [deleteWebsiteId, setDeleteWebsiteId] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const { startLoading, stopLoading, isLoading } = useLoadingStore()
  const { toast } = useToast()

  const form = useForm<WebsiteForm>({
    resolver: zodResolver(websiteSchema),
    defaultValues: {
      name: "",
      domain: "",
      tags: "",
    },
  })

  const onSubmit = async (data: WebsiteForm) => {
    try {
      if (isLoading) {
        return
      }
      startLoading()
      const tags = (data.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean)
      if (editingWebsite) {
        // Send only the edited fields — the backend passes the body straight to repo.update().
        const changes = { name: data.name, domain: data.domain, tags }
        const { data: response } = await API.updateWebsite(editingWebsite.id.toString(), changes)
        if (!response.success) {
          throw new Error(response.message)
        }
        const updatedWebsite = sanitizeWebsite({ ...editingWebsite, ...changes, updated_at: new Date().toISOString() })
        setWebsites((prev) =>
          prev.map((w) =>
            w.id === editingWebsite.id ? updatedWebsite : w,
          ),
        )
        db.putItem("websites", updatedWebsite as any)
        toast({
          title: "Website updated",
          description: "Website has been updated successfully.",
        })
        setEditingWebsite(null)
      } else {

        const newWebsite = {
          name: data.name,
          domain: data.domain,
          tags,
        }
        const { data: response } = await API.addNewWebsite(newWebsite)
        if (!response?.success) {
          throw new Error(response?.message || "Failed to add website")
        }
        // The create endpoint only returns the new id; reload the list for the full row.

        toast({
          title: "Website added",
          description: "Website has been added successfully.",
        })
        refreshWebsites()
        // window.location.href = "/websites/" + response.result
      }


      form.reset()
      setIsAddDialogOpen(false)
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
        description: error?.message || "Something went wrong. Please try again.",
        variant: "destructive",
      })
    } finally {
      stopLoading()
    }
  }

  const handleEdit = (website: AllWebsitesResponse) => {
    setEditingWebsite(website)
    form.setValue("name", website.name)
    form.setValue("domain", website.domain)
    form.setValue("tags", (website.tags ?? []).join(", "))
    setIsAddDialogOpen(true)
  }

  const handleDelete = async (id: number) => {
    try {
      startLoading()
      const { data } = await API.deleteWebsite(id.toString())
      if (!data.success) {
        throw new Error(data.message)
      }
      setWebsites((prev) => prev.filter((w) => w.id !== id))
      setDeleteWebsiteId(null)
      db.deleteItem("websites", id)
      toast({
        title: "Website deleted",
        description: "Website has been deleted successfully.",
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

  const resetForm = () => {
    form.reset()
    setEditingWebsite(null)
  }
  const refreshWebsites = () => {
    // Replaces the cache so deleted/renamed websites and private keys never linger.
    refreshWebsitesCache().then((rows) => {
      if (rows) setWebsites(rows)
    })
  }
  const fetchWebsites = async () => {
    // fecth from IDB
    const items = await db.getAllItems("websites")
    if (items.length > 0) {
      setWebsites((items as AllWebsitesResponse[]).filter((w) => w && typeof w.name === "string").map(sanitizeWebsite))
    }
    // Cache-first, then refresh from the API (also purges any cached private keys).
    refreshWebsites()
  }
  useLayoutEffect(() => {
    fetchWebsites()
  }, [])

  const query = searchQuery.trim().toLowerCase()
  const filteredWebsites = query
    ? websites.filter(
        (w) =>
          w.name?.toLowerCase().includes(query) ||
          w.domain?.toLowerCase().includes(query) ||
          (w.tags || []).some((t) => t.toLowerCase().includes(query)),
      )
    : websites
  const activeCount = websites.filter((w) => w.is_active).length
  const taggedCount = websites.filter((w) => (w.tags || []).length > 0).length
  const vapidCount = websites.filter((w) => w.pinglet_id?.publicKey).length

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Workspace"
        title="Websites"
        description="Domains where the Pinglet SDK runs. Each website gets its own VAPID key for browser push."
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              className="cursor-pointer"
              onClick={refreshWebsites}
              aria-label="Refresh websites"
              title="Refresh websites"
            >
              <RefreshCcw className="h-4 w-4" />
            </Button>
            <Button variant="default" className="cursor-pointer" onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add website
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total websites" value={websites.length} icon={Globe} />
        <StatCard label="Active" value={activeCount} icon={CheckCircle2} tone="success" hint={`${websites.length - activeCount} inactive`} />
        <StatCard label="Push-ready" value={vapidCount} icon={KeyRound} tone="info" hint="Have a VAPID public key" />
        <StatCard label="Tagged" value={taggedCount} icon={Tag} tone="neutral" hint="With at least one tag" />
      </div>

      <Dialog
        open={isAddDialogOpen}
        onOpenChange={(open) => {
          setIsAddDialogOpen(open)
          if (!open) resetForm()
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>{editingWebsite ? "Edit website" : "Add a website"}</DialogTitle>
            <DialogDescription>
              {editingWebsite
                ? "Update your website information below."
                : "Add a new website to start sending notifications."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Website name</FormLabel>
                    <FormControl>
                      <Input placeholder="My Awesome Website" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="domain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Domain</FormLabel>
                    <FormControl>
                      <Input placeholder="example.com" className="font-mono text-sm" {...field} />
                    </FormControl>
                    <FormDescription>
                      You can use formats like domain.com, sub.domain.com, or domain.com/path. You can configure the
                      website further after its creation.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Tags <span className="font-normal text-muted-foreground">(optional)</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="blog, personal, ecommerce" {...field} />
                    </FormControl>
                    <FormDescription>Separate tags with commas to categorize your website.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="cursor-pointer"
                  onClick={() => {
                    setIsAddDialogOpen(false)
                    resetForm()
                    signal("/api/v1/websites", "PUT")
                  }}
                >
                  Cancel
                </Button>
                <Button disabled={isLoading} className="cursor-pointer" type="submit">
                  {editingWebsite ? "Save changes" : "Add website"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <div className="panel overflow-hidden">
        <DataToolbar
          search={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search name, domain or tag…"
          count={filteredWebsites.length}
          countLabel={filteredWebsites.length === 1 ? "website" : "websites"}
        />
        {filteredWebsites.length === 0 ? (
          query ? (
            <EmptyState
              compact
              icon={Search}
              title="No matching websites"
              description="Try a different name, domain or tag."
              action={
                <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              icon={Globe}
              title="No websites yet"
              description="Add the domain where you'll install the Pinglet SDK."
              action={
                <Button size="sm" onClick={() => setIsAddDialogOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add website
                </Button>
              }
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Website</TableHead>
                  <TableHead>Domain</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWebsites.map((website) => (
                  <TableRow key={website.id}>
                    <TableCell>
                      <Link href={`/u/websites/${website.id}`} className="flex items-center gap-3 font-medium hover:text-primary">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground">
                          <Globe className="h-4 w-4" />
                        </span>
                        {website.name}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{website.domain}</TableCell>
                    <TableCell>
                      <StatusBadge status={website.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-[240px] flex-wrap gap-1">
                        {(website?.tags || []).length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          (website?.tags || []).map((tag) => (
                            <Badge key={tag} variant="muted">
                              {tag}
                            </Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{moment(website.created_at).fromNow()}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{moment(website.updated_at).fromNow()}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${website.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem asChild>
                            <Link href={`/u/websites/${website.id}`}>
                              <Eye className="mr-2 h-4 w-4" />
                              View
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(website)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteWebsiteId(website.id)}
                            className="text-destructive focus:text-destructive"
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

      <AlertDialog open={deleteWebsiteId !== null}  >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete website?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the website and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteWebsiteId(null)
              signal("/api/v1/websites", "DELETE")
            }}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteWebsiteId && handleDelete(deleteWebsiteId)}
              className={buttonVariants({ variant: "destructive" })}
              autoFocus
              disabled={deleteWebsiteId === null || isLoading}
            >
              Delete website
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
