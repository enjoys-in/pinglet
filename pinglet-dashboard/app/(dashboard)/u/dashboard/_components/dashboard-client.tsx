"use client"

import { useState, useEffect, useId } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { XAxis, YAxis, CartesianGrid, LineChart, Line, Area, AreaChart } from "recharts"
import {
  Bell,
  Users,
  Globe,
  TrendingUp,
  TrendingDown,
  MapPin,
  Monitor,
  Activity,
  FolderOpen,
  XCircle,
  MousePointerClick,
  Plus,
  Check,
  ArrowRight,
  Code2,
  Send,
  BarChart3,
  UserPlus,
  Rocket,
} from "lucide-react"
import { type LucideIcon } from "lucide-react"
import { fillTimeBuckets } from "@/lib/helper"
import { API } from "@/lib/api/handler"
import type { RecentNotification } from "@/lib/interfaces/notifications.interface"
import { useAuthStore } from "@/store/auth.store"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { ChartCard, SectionCard } from "@/components/dashboard/section-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { cn } from "@/lib/utils"
import { RecentNotificationsCard } from "./recent-notifications-card"
import { purgeMalformedCacheRows } from "../../_lib/cache"

interface StatConfig {
  key: string
  title: string
  icon: LucideIcon
  format?: (v: number) => string
  tone?: "primary" | "success" | "warning" | "info" | "destructive" | "neutral"
  /** Lower is better: flips delta colors. */
  invert?: boolean
}

/** Headline KPIs (top row). */
const primaryStats: StatConfig[] = [
  { key: "notifications_sent", title: "Notifications sent", icon: Bell, format: (v) => v.toLocaleString(), tone: "primary" },
  { key: "subscribed_users", title: "Subscribed users", icon: Users, format: (v) => v.toLocaleString(), tone: "info" },
  { key: "click_rate", title: "Click rate", icon: MousePointerClick, format: (v) => v + "%", tone: "success" },
  { key: "total_requests", title: "Total requests", icon: Activity, format: (v) => Number(v).toLocaleString(), tone: "neutral" },
]

/** Secondary metrics (compact strip). */
const secondaryStats: StatConfig[] = [
  { key: "drop_rate", title: "Drop rate", icon: TrendingDown, format: (v) => v + "%", invert: true },
  { key: "closed", title: "Closed", icon: XCircle, invert: true },
  { key: "failed", title: "Failed", icon: Bell, invert: true },
  { key: "total_websites", title: "Websites", icon: Globe },
  { key: "total_projects", title: "Projects", icon: FolderOpen },
]

interface Subscriber {
  id: string
  deviceType: string
  country: string
  browser: string
  notificationsSent: number
  createdOn: string
  updatedOn?: string
  subscribedTime?: string
}

interface DashboardData {
  stats: Record<string, any> | null
  notificationChart: Array<{ name: string; sent: number; failed: number }>
  ratesChart: Array<{ name: string; clickRate: number; dropRate: number }>
  subscribers: Subscriber[]
  recentNotifications?: RecentNotification[] | null
}

/** "+12.5%" / "-3%" / "0%" → number, or null when unparsable. */
function parseChange(change: unknown): number | null {
  const num = parseFloat(String(change ?? "").replace(/[^\d.-]/g, ""))
  return Number.isFinite(num) ? num : null
}

const notificationChartConfig = {
  sent: { label: "Sent", color: "hsl(var(--chart-1))" },
  failed: { label: "Failed", color: "hsl(var(--chart-5))" },
} satisfies ChartConfig

const ratesChartConfig = {
  clickRate: { label: "Click rate", color: "hsl(var(--chart-3))" },
  dropRate: { label: "Drop rate", color: "hsl(var(--chart-4))" },
} satisfies ChartConfig

function ChartLegendRow({ config }: { config: ChartConfig }) {
  return (
    <div className="flex items-center gap-4">
      {Object.entries(config).map(([key, item]) => (
        <span key={key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-[3px]" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  )
}

function greetingFor(date: Date) {
  const h = date.getHours()
  if (h < 12) return "Good morning"
  if (h < 18) return "Good afternoon"
  return "Good evening"
}

export default function DashboardClient({ initialData }: { initialData: DashboardData }) {
  const { stats, notificationChart: rawNotifChart, ratesChart: rawRatesChart, recentNotifications } = initialData
  const subscribers = Array.isArray(initialData.subscribers) ? initialData.subscribers : []
  const totalSubscribers = Number(stats?.subscribed_users ?? subscribers.length) || 0
  const user = useAuthStore((s) => s.user)
  const gid = useId().replace(/:/g, "")

  const [onlineCount, setOnlineCount] = useState<number | null>(null)
  // Computed after mount so server and client markup match.
  const [greeting, setGreeting] = useState("Welcome back")

  useEffect(() => { setGreeting(greetingFor(new Date())) }, [])

  // One-time cleanup of partial rows that older builds wrote into the IndexedDB caches.
  useEffect(() => { purgeMalformedCacheRows() }, [])

  useEffect(() => {
    let mounted = true
    const fetchPresence = async () => {
      try {
        const res = await API.getPresenceAll()
        if (mounted) {
          const data = res.data?.result
          const total = Array.isArray(data)
            ? data.reduce((sum: number, p: any) => sum + (Number(p.online) || 0), 0)
            : (data?.total_online ?? null)
          setOnlineCount(total)
        }
      } catch {}
    }
    fetchPresence()
    const interval = setInterval(fetchPresence, 30000)
    return () => { mounted = false; clearInterval(interval) }
  }, [])

  // Fill missing time buckets for weekly charts
  const notificationChart = fillTimeBuckets(Array.isArray(rawNotifChart) ? rawNotifChart : [], "weekly", "name")
  const ratesChart = fillTimeBuckets(Array.isArray(rawRatesChart) ? rawRatesChart : [], "weekly", "name")
  const hasNotificationData = notificationChart.some((d) => Number(d.sent) > 0 || Number(d.failed) > 0)
  const hasRatesData = ratesChart.some((d) => Number(d.clickRate) > 0 || Number(d.dropRate) > 0)
  const weekSent = notificationChart.reduce((sum, d) => sum + (Number(d.sent) || 0), 0)

  const toStat = (cfg: StatConfig) => {
    const value = stats?.[cfg.key] ?? 0
    const change = stats?.[cfg.key + "_change"] ?? "0%"
    return {
      ...cfg,
      value: cfg.format ? cfg.format(value) : String(value),
      delta: stats ? parseChange(change) : null,
    }
  }
  const primary = primaryStats.map(toStat)
  const secondary = secondaryStats.map(toStat)

  // Getting started: derived from the stats this page already loads.
  const showOnboarding = !!stats && Number(stats.total_projects ?? 0) === 0
  const checklist = [
    {
      done: Number(stats?.total_websites ?? 0) > 0,
      title: "Add your website",
      description: "Register the domain where notifications will appear.",
      href: "/u/websites",
      cta: "Add website",
      icon: Globe,
    },
    {
      done: Number(stats?.total_projects ?? 0) > 0,
      title: "Create a project",
      description: "A project connects a website to Pinglet and holds its settings.",
      href: "/u/projects/create",
      cta: "Create project",
      icon: FolderOpen,
    },
    {
      done: totalSubscribers > 0,
      title: "Install the SDK",
      description: "Paste the snippet from your project page into your site.",
      href: "/docs",
      cta: "Read the docs",
      icon: Code2,
    },
    {
      done: Number(stats?.notifications_sent ?? 0) > 0,
      title: "Send your first notification",
      description: "Compose an in-page or push notification and preview it live.",
      href: "/u/notifications/create",
      cta: "Compose",
      icon: Send,
    },
  ]
  const doneCount = checklist.filter((c) => c.done).length
  const firstName = user?.first_name?.trim()

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Overview"
        title={firstName ? `${greeting}, ${firstName}` : greeting}
        description="Delivery, engagement and audience across all of your projects."
        actions={
          <>
            <div
              className="flex h-9 items-center gap-2.5 rounded-lg border bg-card px-3 shadow-xs"
              role="status"
              aria-live="polite"
              aria-label={onlineCount === null ? "Live visitors loading" : `${onlineCount} visitors online now`}
            >
              {onlineCount !== null ? <span className="live-dot" aria-hidden /> : <span className="h-2 w-2 rounded-full bg-muted-foreground/40" aria-hidden />}
              <span className="numeric text-sm font-semibold">{onlineCount === null ? "—" : onlineCount.toLocaleString()}</span>
              <span className="text-xs text-muted-foreground">online now</span>
            </div>
            <Button asChild>
              <Link href="/u/notifications/create">
                <Plus className="h-4 w-4" />
                New notification
              </Link>
            </Button>
          </>
        }
      />

      {showOnboarding && (
        <section className="panel overflow-hidden" aria-labelledby="getting-started-title">
          <div className="flex flex-col gap-3 border-b bg-primary-soft/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Rocket className="h-4 w-4" />
              </span>
              <div>
                <h2 id="getting-started-title" className="text-[15px] font-semibold tracking-tight">Get started with Pinglet</h2>
                <p className="text-[13px] text-muted-foreground">Four steps to your first real-time notification.</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="numeric text-xs font-medium text-muted-foreground">{doneCount} of {checklist.length} done</span>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
              </div>
            </div>
          </div>
          <ol className="grid divide-y md:grid-cols-2 md:divide-y-0 xl:grid-cols-4 xl:divide-x">
            {checklist.map((step, i) => (
              <li key={step.title} className={cn("flex flex-col gap-3 p-5", i >= 2 && "md:border-t xl:border-t-0", i % 2 === 1 && "md:border-l xl:border-l-0")}>
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold",
                      step.done ? "border-success bg-success text-success-foreground" : "bg-card text-muted-foreground",
                    )}
                    aria-hidden
                  >
                    {step.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <span className={cn("text-sm font-medium", step.done && "text-muted-foreground line-through decoration-muted-foreground/40")}>
                    {step.title}
                  </span>
                  <span className="sr-only">{step.done ? "(completed)" : "(to do)"}</span>
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">{step.description}</p>
                {!step.done && (
                  <Button asChild variant="outline" size="sm" className="mt-auto w-fit">
                    <Link href={step.href}>
                      <step.icon className="h-3.5 w-3.5" />
                      {step.cta}
                    </Link>
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {primary.map((stat) => (
          <StatCard
            key={stat.key}
            label={stat.title}
            value={stat.value}
            icon={stat.icon}
            tone={stat.tone}
            delta={stat.delta}
            invertDelta={stat.invert}
            hint="vs last month"
          />
        ))}
      </div>

      {/* Secondary metrics strip */}
      <div className="panel grid grid-cols-2 gap-px overflow-hidden bg-border sm:grid-cols-3 lg:grid-cols-5">
        {secondary.map((stat, i) => {
          const good = stat.delta === null ? null : stat.invert ? stat.delta <= 0 : stat.delta >= 0
          return (
            <div key={stat.key} className={cn("flex items-center gap-3 bg-card px-4 py-3", i === secondary.length - 1 && "col-span-2 lg:col-span-1")}>
              <stat.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">{stat.title}</div>
                <div className="flex items-baseline gap-2">
                  <span className="numeric text-base font-semibold">{stat.value}</span>
                  {stat.delta !== null && stat.delta !== 0 && (
                    <span className={cn("numeric text-[11px] font-medium", good ? "text-success" : "text-destructive")}>
                      {stat.delta > 0 ? "+" : ""}
                      {stat.delta}%
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          icon={BarChart3}
          title="Notifications overview"
          description={hasNotificationData ? `${weekSent.toLocaleString()} sent this week · sent vs failed` : "Sent vs failed this week"}
          actions={
            <>
              {hasNotificationData && <ChartLegendRow config={notificationChartConfig} />}
              <Badge variant="muted">Weekly</Badge>
            </>
          }
        >
          {hasNotificationData ? (
            <ChartContainer config={notificationChartConfig} className="aspect-auto h-[260px] w-full">
              <AreaChart accessibilityLayer data={notificationChart} margin={{ left: 0, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id={`${gid}-sent`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-sent)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--color-sent)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id={`${gid}-failed`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-failed)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--color-failed)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} tickMargin={8} width={36} allowDecimals={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                <Area type="monotone" dataKey="sent" stroke="var(--color-sent)" strokeWidth={2} fill={`url(#${gid}-sent)`} />
                <Area type="monotone" dataKey="failed" stroke="var(--color-failed)" strokeWidth={2} fill={`url(#${gid}-failed)`} />
              </AreaChart>
            </ChartContainer>
          ) : (
            <div className="flex h-[260px] items-center justify-center">
              <EmptyState
                compact
                icon={BarChart3}
                title="No notifications this week"
                description="Sent and failed deliveries will chart here once you start sending."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/u/notifications/create">Send a notification</Link>
                  </Button>
                }
              />
            </div>
          )}
        </ChartCard>

        <ChartCard
          icon={TrendingUp}
          title="Click & drop rate"
          description="Engagement trend this week"
          actions={<Badge variant="muted">Weekly</Badge>}
        >
          {hasRatesData ? (
            <>
              <ChartContainer config={ratesChartConfig} className="aspect-auto h-[232px] w-full">
                <LineChart accessibilityLayer data={ratesChart} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis tickLine={false} axisLine={false} tickMargin={8} width={32} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
                  <Line type="monotone" dataKey="clickRate" stroke="var(--color-clickRate)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="dropRate" stroke="var(--color-dropRate)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ChartContainer>
              <div className="mt-3 flex justify-center">
                <ChartLegendRow config={ratesChartConfig} />
              </div>
            </>
          ) : (
            <div className="flex h-[260px] items-center justify-center">
              <EmptyState compact icon={TrendingUp} title="No engagement yet" description="Click and drop rates appear after your first deliveries." />
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Subscribers table */}
        <SectionCard
          className="xl:col-span-2"
          icon={UserPlus}
          title="Recent subscribers"
          description={subscribers.length > 0 ? `Latest ${subscribers.length} of your notification subscribers` : "People who opted in to your notifications"}
          actions={<Badge variant="soft" className="numeric">{totalSubscribers.toLocaleString()} total</Badge>}
          flush
        >
          {subscribers.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Subscriber</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Browser</TableHead>
                  <TableHead className="text-right">Notifications</TableHead>
                  <TableHead className="pr-5">Subscribed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscribers.map((subscriber) => (
                  <TableRow key={subscriber.id}>
                    <TableCell className="max-w-[160px] truncate pl-5 font-mono text-xs" title={subscriber.id}>
                      {subscriber.id}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <Monitor className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                        {subscriber.deviceType || "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                        {subscriber.country || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">{subscriber.browser || "—"}</TableCell>
                    <TableCell className="numeric text-right text-xs font-medium">
                      {Number(subscriber.notificationsSent || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="numeric whitespace-nowrap pr-5 text-xs text-muted-foreground">{subscriber.createdOn}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              compact
              icon={Users}
              title="No subscribers yet"
              description="Install the SDK on your site and visitors who opt in will show up here."
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href="/u/projects">
                    View projects
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              }
            />
          )}
        </SectionCard>

        {/* Recent notifications */}
        <RecentNotificationsCard initialItems={recentNotifications ?? undefined} />
      </div>
    </div>
  )
}
