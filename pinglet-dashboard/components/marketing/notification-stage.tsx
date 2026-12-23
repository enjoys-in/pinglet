"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion"
import { Bell, CheckCircle2, CreditCard, Lock, MessageSquare, Package, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { PingletGlyph } from "./brand-mark"

type Kind = "toast" | "push" | "glass" | "template"

interface MockNotification {
  kind: Kind
  icon: LucideIcon
  title: string
  body: string
  action?: string
  event: string
}

/** Illustrative notifications only: they describe the product, not real customers. */
const FEED: MockNotification[] = [
  { kind: "toast", icon: Package, title: "Order #4829 has shipped", body: "Arriving Thursday. Track it any time.", action: "Track", event: "notification.delivered" },
  { kind: "push", icon: Bell, title: "Your weekly report is ready", body: "3 new insights on subscriber engagement", event: "push.delivered" },
  { kind: "glass", icon: MessageSquare, title: "New comment on your project", body: "\u201CLooks great, ship it!\u201D", action: "Reply", event: "notification.clicked" },
  { kind: "toast", icon: CheckCircle2, title: "Campaign delivered", body: "1,247 users reached, 72.4% open rate", event: "flow.completed" },
  { kind: "template", icon: CreditCard, title: "Payment received", body: "$99.00, receipt sent by email", action: "View", event: "template.rendered" },
]

const KIND_LABEL: Record<Kind, string> = {
  toast: "toast",
  push: "browser push",
  glass: "glass",
  template: "template",
}

const VISIBLE = 3
const INTERVAL = 2800
const BASE_MS = (14 * 3600 + 2 * 60 + 7) * 1000

interface Item {
  id: number
  n: MockNotification
}

function formatTime(id: number) {
  // Deterministic clock so server and client render the same markup.
  const ms = BASE_MS + id * INTERVAL + ((id * 137) % 400)
  const h = Math.floor(ms / 3_600_000) % 24
  const m = Math.floor(ms / 60_000) % 60
  const s = Math.floor(ms / 1000) % 60
  const r = ms % 1000
  const pad = (v: number, l = 2) => String(v).padStart(l, "0")
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(r, 3)}`
}

function latency(id: number) {
  return 24 + ((id * 29) % 23)
}

function itemsUpTo(tick: number, count: number): Item[] {
  const out: Item[] = []
  for (let id = tick; id > tick - count && id >= 0; id--) out.push({ id, n: FEED[id % FEED.length] })
  return out
}

function NotificationCard({ n, compact }: { n: MockNotification; compact?: boolean }) {
  const Icon = n.icon
  if (n.kind === "push") {
    return (
      <div className="rounded-xl border bg-popover p-3 shadow-md">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span className="flex size-4 items-center justify-center rounded bg-primary text-primary-foreground">
            <PingletGlyph className="size-2.5" />
          </span>
          <span className="font-medium">your-app.com</span>
          <span aria-hidden="true">·</span>
          <span>now</span>
        </div>
        <p className="text-[13px] font-semibold leading-snug">{n.title}</p>
        {!compact && <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>}
      </div>
    )
  }
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 shadow-md",
        n.kind === "glass" ? "bg-card/75 backdrop-blur-md" : "bg-card",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          n.kind === "template" ? "bg-success/10 text-success" : "bg-primary-soft text-primary",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold leading-snug">{n.title}</p>
        {!compact && <p className="mt-0.5 truncate text-xs text-muted-foreground">{n.body}</p>}
      </div>
      {n.action && !compact && (
        <span className="mt-0.5 shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium text-foreground/80">{n.action}</span>
      )}
    </div>
  )
}

interface NotificationStageProps {
  className?: string
  /** Smaller frame without the floating ticker overlap (used on auth pages). */
  compact?: boolean
}

/**
 * Animated product mock: a browser frame receiving notifications in real time,
 * paired with a live event ticker. Pure DOM/CSS, pauses when off-screen, and
 * renders a static frame when reduced motion is requested.
 */
export function NotificationStage({ className, compact }: NotificationStageProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: "0px 0px -10% 0px" })
  const reduce = useReducedMotion()
  const [tick, setTick] = useState(VISIBLE - 1)

  useEffect(() => {
    if (reduce || !inView) return
    const id = setInterval(() => {
      if (document.visibilityState === "visible") setTick((t) => t + 1)
    }, INTERVAL)
    return () => clearInterval(id)
  }, [reduce, inView])

  const cards = itemsUpTo(tick, VISIBLE)
  const events = itemsUpTo(tick, compact ? 3 : 4)

  return (
    <div ref={ref} className={cn("relative", className)} aria-hidden="true">
      {/* Browser frame */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-lg">
        <div className="flex h-10 items-center gap-3 border-b bg-surface px-4">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div className="mx-auto flex h-6 w-full max-w-[260px] items-center justify-center gap-1.5 rounded-md border bg-background px-3 font-mono text-[11px] text-muted-foreground">
            <Lock className="size-3" />
            your-app.com/dashboard
          </div>
          <div className="relative">
            <Bell className="size-4 text-muted-foreground" />
            <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-primary" />
          </div>
        </div>

        <div className={cn("relative grid grid-cols-[96px_1fr] gap-4 p-4", compact ? "h-[300px]" : "h-[360px] sm:h-[380px]")}>
          {/* Skeleton page */}
          <div className="space-y-2.5">
            <div className="h-2.5 w-14 rounded-full bg-muted" />
            {[70, 56, 64, 48, 60].map((w, i) => (
              <div key={i} className={cn("h-2 rounded-full", i === 1 ? "bg-primary/25" : "bg-muted")} style={{ width: w }} />
            ))}
          </div>
          <div className="space-y-3">
            <div className="h-3 w-40 rounded-full bg-muted" />
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-lg border bg-surface" />
              ))}
            </div>
            <div className="h-28 rounded-lg border bg-surface p-3">
              <div className="flex h-full items-end gap-1.5">
                {[40, 65, 50, 80, 60, 90, 70, 85, 55, 75].map((h, i) => (
                  <div key={i} className="flex-1 rounded-sm bg-primary/15" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <div className="h-2 w-3/4 rounded-full bg-muted" />
            <div className="h-2 w-1/2 rounded-full bg-muted" />
          </div>

          {/* Toast region */}
          <div className={cn("absolute right-3 top-3 flex flex-col gap-2", compact ? "w-[min(260px,calc(100%-24px))]" : "w-[min(300px,calc(100%-24px))]")}>
            <AnimatePresence initial={false} mode="popLayout">
              {cards.map((item) => (
                <motion.div
                  key={item.id}
                  layout={!reduce}
                  initial={{ opacity: 0, x: 24, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                >
                  <NotificationCard n={item.n} compact={compact} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Live event ticker */}
      <div
        className={cn(
          "rounded-xl border bg-popover/95 shadow-lg backdrop-blur",
          compact ? "mt-4" : "mt-4 sm:absolute sm:-bottom-10 sm:-left-8 sm:mt-0 sm:w-[340px]",
        )}
      >
        <div className="flex items-center justify-between border-b px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="live-dot" />
            Live event stream
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">sse</span>
        </div>
        <ul className="divide-y overflow-hidden">
          <AnimatePresence initial={false} mode="popLayout">
            {events.map((item) => (
              <motion.li
                key={item.id}
                layout={!reduce}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="numeric grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3.5 py-2 font-mono text-[11px]"
              >
                <span className="text-muted-foreground">{formatTime(item.id)}</span>
                <span className="truncate text-foreground/90">
                  {item.n.event}
                  <span className="ml-1.5 text-muted-foreground">{KIND_LABEL[item.n.kind]}</span>
                </span>
                <span className="text-foreground/70 dark:text-success">{latency(item.id)}ms</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  )
}
