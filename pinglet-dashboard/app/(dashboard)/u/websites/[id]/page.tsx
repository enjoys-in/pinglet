"use client"

import { use, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import moment from "moment"
import {
  AlertCircle,
  CalendarPlus,
  Check,
  ChevronLeft,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  FolderOpen,
  Globe,
  KeyRound,
  Plus,
  Users,
} from "lucide-react"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { SectionCard } from "@/components/dashboard/section-card"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { CopyField } from "@/components/dashboard/copy-field"
import { PropertyList } from "@/components/dashboard/property-list"
import { DetailSkeleton } from "@/components/dashboard/skeletons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import { db } from "@/lib/db"
import { __config } from "@/constants/config"
import { sanitizeWebsite, type AllWebsitesResponse } from "@/lib/interfaces/website.interface"
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface"
import { getCachedProjects, refreshProjectsCache, refreshWebsitesCache } from "../../_lib/cache"

function buildSnippet(website: AllWebsitesResponse, project: AllProjectsResponse) {
  // Only the PUBLIC key is ever rendered here.
  const publicKey = website.pinglet_id?.publicKey ?? ""
  return `<!-- Pinglet: ${project.name} -->
<script
  type="module"
  crossorigin="anonymous"
  src="${__config.CDN_URL}"
  data-endpoint="${__config.NOTIFICATIONS_API_URL}"
  data-configured-domain="${website.domain}"
  data-project-id="${project.unique_id}"
  data-pinglet-id="${publicKey}"
  data-load-templates="true"
></script>`
}

export default function WebsiteDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const websiteId = Number(id)
  const { toast } = useToast()

  const [website, setWebsite] = useState<AllWebsitesResponse | null>(null)
  const [projects, setProjects] = useState<AllProjectsResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const findWebsite = (rows: AllWebsitesResponse[] | null | undefined) =>
      (rows ?? []).find((w) => Number(w?.id) === websiteId) ?? null

    const load = async () => {
      // Cache-first
      const [cachedWebsites, cachedProjects] = await Promise.all([
        db.getAllItems("websites").catch(() => [] as AllWebsitesResponse[]),
        getCachedProjects(),
      ])
      const cachedWebsite = findWebsite(cachedWebsites as AllWebsitesResponse[])
      if (!cancelled && cachedWebsite) {
        setWebsite(sanitizeWebsite(cachedWebsite))
        setProjects(cachedProjects)
        setLoading(false)
      }

      // Then refresh from the API
      const [freshWebsites, freshProjects] = await Promise.all([refreshWebsitesCache(), refreshProjectsCache()])
      if (cancelled) return
      if (freshProjects) setProjects(freshProjects)
      else if (!cachedWebsite) setProjects(cachedProjects)
      const freshWebsite = freshWebsites ? findWebsite(freshWebsites) : cachedWebsite
      if (freshWebsite) {
        setWebsite(sanitizeWebsite(freshWebsite))
        setNotFound(false)
      } else {
        setWebsite(null)
        setNotFound(true)
      }
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [websiteId])

  const linkedProjects = useMemo(() => {
    if (!website) return []
    return projects.filter((p) =>
      (p.website_id != null && Number(p.website_id) === Number(website.id)) ||
      (!!p.website_domain && p.website_domain === website.domain),
    )
  }, [projects, website])

  const totalSubscribers = linkedProjects.reduce((sum, p) => sum + (Number(p.subscriptions) || 0), 0)

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000)
      toast({ title: "Copied to clipboard" })
    } catch {
      toast({ title: "Copy failed", description: "Your browser blocked clipboard access.", variant: "destructive" })
    }
  }

  if (loading) {
    return <DetailSkeleton />
  }

  if (notFound || !website) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          className="w-full max-w-md"
          icon={AlertCircle}
          title="Website not found"
          description="This website doesn't exist or couldn't be loaded."
          action={
            <Button asChild variant="outline">
              <Link href="/u/websites">Back to websites</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link href="/u/websites">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Websites
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-primary-soft text-primary">
            <Globe className="h-6 w-6" />
          </span>
          <div className="min-w-0 space-y-1.5">
            <div className="eyebrow">Website</div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="truncate font-display text-2xl font-semibold tracking-tight md:text-[28px]">{website.name}</h1>
              <StatusBadge status={website.is_active ? "active" : "inactive"} />
            </div>
            <a
              href={`https://${website.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-primary"
            >
              {website.domain}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild>
            <Link href="/u/projects/create">
              <Plus className="mr-2 h-4 w-4" />
              New project
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Linked projects" value={linkedProjects.length} icon={FolderOpen} />
        <StatCard label="Subscribers" value={totalSubscribers.toLocaleString()} icon={Users} tone="success" hint="Across linked projects" />
        <StatCard
          label="Created"
          value={<span className="text-xl">{moment(website.created_at).format("MMM D, YYYY")}</span>}
          icon={CalendarPlus}
          tone="neutral"
          hint={moment(website.created_at).fromNow()}
        />
        <StatCard
          label="Last updated"
          value={<span className="text-xl">{moment(website.updated_at).format("MMM D, YYYY")}</span>}
          icon={Clock}
          tone="neutral"
          hint={moment(website.updated_at).fromNow()}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <SectionCard
            title="Projects on this website"
            description="Each project has its own integration snippet"
            icon={FolderOpen}
            flush
          >
            {linkedProjects.length === 0 ? (
              <EmptyState
                compact
                icon={FolderOpen}
                title="No linked projects"
                description="No projects are linked to this website yet."
                action={
                  <Button asChild size="sm">
                    <Link href="/u/projects/create">
                      <Plus className="mr-2 h-4 w-4" />
                      New project
                    </Link>
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Subscribers</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="text-right">Snippet</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linkedProjects.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <Link href={`/u/projects/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link>
                          <p className="font-mono text-xs text-muted-foreground">{p.unique_id}</p>
                        </TableCell>
                        <TableCell className="text-sm">{p.category_name || <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell className="numeric text-right font-medium">{(Number(p.subscriptions) || 0).toLocaleString()}</TableCell>
                        <TableCell>
                          <StatusBadge status={p.is_active ? "active" : "inactive"} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{moment(p.created_at).fromNow()}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!website.pinglet_id?.publicKey}
                            onClick={() => copy(buildSnippet(website, p), `snippet-${p.id}`)}
                            aria-label={`Copy snippet for ${p.name}`}
                          >
                            {copied === `snippet-${p.id}` ? <Check className="mr-1.5 h-3.5 w-3.5 text-success" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                            Copy
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </SectionCard>

          {linkedProjects.length > 0 && website.pinglet_id?.publicKey && (
            <SectionCard
              title="Integration snippet"
              icon={Code2}
              description={
                <>
                  Paste before <code className="font-mono text-xs">&lt;/body&gt;</code> on {website.domain}. Shown for {linkedProjects[0].name}
                  {linkedProjects.length > 1 ? "; use the Copy buttons above for the other projects." : "."}
                </>
              }
            >
              <CopyField
                multiline
                value={buildSnippet(website, linkedProjects[0])}
                onCopied={() => toast({ title: "Copied to clipboard" })}
              />
            </SectionCard>
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <SectionCard title="Properties">
            <div className="space-y-4">
              <PropertyList
                items={[
                  { label: "Website ID", value: website.id, mono: true },
                  { label: "Domain", value: website.domain, mono: true },
                  { label: "Status", value: <StatusBadge status={website.is_active ? "active" : "inactive"} /> },
                  {
                    label: "Created",
                    value: <span className="numeric" title={new Date(website.created_at).toLocaleString()}>{moment(website.created_at).format("MMM D, YYYY")}</span>,
                  },
                  {
                    label: "Updated",
                    value: <span className="numeric" title={new Date(website.updated_at).toLocaleString()}>{moment(website.updated_at).format("MMM D, YYYY")}</span>,
                  },
                ]}
              />
              <div className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground">Tags</div>
                {website.tags?.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {website.tags.map((tag) => (
                      <Badge key={tag} variant="muted">{tag}</Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No tags</p>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Public key" description="VAPID public key used as data-pinglet-id." icon={KeyRound}>
            {website.pinglet_id?.publicKey ? (
              <CopyField
                value={website.pinglet_id.publicKey}
                onCopied={() => toast({ title: "Copied to clipboard" })}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Not available</p>
            )}
          </SectionCard>
        </aside>
      </div>
    </div>
  )
}
