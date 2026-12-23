import Link from "next/link"
import { ArrowRight, Bell, Clock, GitBranch, Globe, Zap, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Container, Section, SectionHeading } from "./layout-primitives"

/* Canvas coordinates live in a 1000 x 420 space; nodes are anchored at their left-middle point. */
const W = 1000
const H = 420
const NODE_W = 190

interface FlowNode {
  id: string
  x: number
  y: number
  icon: LucideIcon
  kind: string
  detail: string
  accent?: boolean
}

const nodes: FlowNode[] = [
  { id: "trigger", x: 30, y: 210, icon: Zap, kind: "Event trigger", detail: "cart.abandoned", accent: true },
  { id: "delay", x: 270, y: 210, icon: Clock, kind: "Delay", detail: "30 min" },
  { id: "cond", x: 510, y: 210, icon: GitBranch, kind: "Presence check", detail: "subscriber online?" },
  { id: "toast", x: 780, y: 102, icon: Bell, kind: "Notification", detail: "in-app toast" },
  { id: "push", x: 780, y: 318, icon: Globe, kind: "Notification", detail: "browser push" },
]

const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))

const edges: { from: string; to: string; label?: string; live?: boolean }[] = [
  { from: "trigger", to: "delay", live: true },
  { from: "delay", to: "cond", live: true },
  { from: "cond", to: "toast", label: "yes", live: true },
  { from: "cond", to: "push", label: "no" },
]

function edgePath(from: FlowNode, to: FlowNode) {
  const x1 = from.x + NODE_W
  const y1 = from.y
  const x2 = to.x
  const y2 = to.y
  const mid = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`
}

const capabilities = [
  "15 node types: triggers, conditions, delays, A/B splits, webhooks, rate limits and more",
  "Loop detection and duplicate-trigger warnings before you publish",
  "Keyboard shortcuts, undo, and copy-paste on the canvas",
  "Export and import any flow as JSON",
]

function FlowCanvas() {
  return (
    <div className="overflow-x-auto rounded-2xl border bg-card shadow-md" role="img" aria-label="Example flow: when a cart is abandoned, wait 30 minutes, then send an in-app toast if the subscriber is online or a browser push if not.">
      <div className="flex h-10 min-w-[680px] items-center justify-between border-b bg-surface px-4">
        <span className="font-mono text-[11px] text-muted-foreground">flows / abandoned-cart</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-foreground">
          <span className="live-dot" aria-hidden="true" />
          Active
        </span>
      </div>
      <div
        className="relative min-w-[680px] bg-[radial-gradient(hsl(var(--border))_1px,transparent_1px)] bg-[size:18px_18px]"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
          {edges.map((e) => (
            <g key={`${e.from}-${e.to}`}>
              <path
                d={edgePath(byId[e.from], byId[e.to])}
                fill="none"
                stroke={e.live ? "hsl(var(--primary))" : "hsl(var(--border))"}
                strokeWidth={2}
                strokeDasharray={e.live ? "6 6" : undefined}
                style={e.live ? { animation: "flow-dash 0.9s linear infinite" } : undefined}
              />
            </g>
          ))}
        </svg>
        {edges
          .filter((e) => e.label)
          .map((e) => {
            const from = byId[e.from]
            const to = byId[e.to]
            const x = (from.x + NODE_W + to.x) / 2
            const y = (from.y + to.y) / 2
            return (
              <span
                key={e.label}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 rounded border bg-card px-1.5 py-0.5 font-mono text-[10px]",
                  e.live ? "text-primary" : "text-muted-foreground",
                )}
                style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
              >
                {e.label}
              </span>
            )
          })}
        {nodes.map((n) => (
          <div
            key={n.id}
            className={cn(
              "absolute -translate-y-1/2 rounded-xl border bg-card p-3 shadow-sm",
              n.accent && "border-primary/40 ring-4 ring-primary/10",
            )}
            style={{ left: `${(n.x / W) * 100}%`, top: `${(n.y / H) * 100}%`, width: `${(NODE_W / W) * 100}%` }}
          >
            <div className="flex items-center gap-2">
              <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", n.accent ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/70")}>
                <n.icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="truncate text-xs font-semibold">{n.kind}</span>
            </div>
            <p className="mt-2 truncate font-mono text-[11px] text-muted-foreground">{n.detail}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function FlowShowcase() {
  return (
    <Section id="flows" divided aria-labelledby="flows-title">
      <Container className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div>
          <SectionHeading
            id="flows-title"
            eyebrow="Flow builder"
            title="Design notification journeys on a canvas"
            description="Chain events, delays, conditions and channels visually. Pinglet runs the flow the moment the trigger fires."
            className="mb-8 md:mb-8"
          />
          <ul className="space-y-3">
            {capabilities.map((c) => (
              <li key={c} className="flex gap-3 text-sm text-muted-foreground">
                <span aria-hidden="true" className="mt-2 h-px w-3 shrink-0 bg-primary" />
                {c}
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" className="mt-8 rounded-lg">
            <Link href="/auth/register">
              Build your first flow
              <ArrowRight />
            </Link>
          </Button>
        </div>
        <FlowCanvas />
      </Container>
    </Section>
  )
}
