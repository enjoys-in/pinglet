import type { ReactNode } from "react"
import { Check, Globe, Lock, ShieldCheck } from "lucide-react"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { Reveal } from "@/components/marketing/reveal"
import { cn } from "@/lib/utils"
import { features } from "./_data/features"

/* ---------- Vignettes: tiny, static UI that shows each feature at work. ---------- */

function TargetingVignette() {
  const rules = [
    { field: "country", op: "is", value: "IN" },
    { field: "visited", op: "≥ 2×", value: "/pricing" },
    { field: "plan", op: "is", value: "free" },
  ]
  return (
    <div className="rounded-lg border bg-surface p-4">
      <p className="eyebrow mb-3">Segment</p>
      <div className="flex flex-wrap items-center gap-2">
        {rules.map((r, i) => (
          <div key={r.field} className="flex items-center gap-2">
            {i > 0 && <span className="font-mono text-[10px] uppercase text-muted-foreground">and</span>}
            <span className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-1 font-mono text-[11px]">
              <span className="text-muted-foreground">{r.field}</span>
              <span className="text-muted-foreground/70">{r.op}</span>
              <span className="text-primary">{r.value}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
        <span className="text-muted-foreground">Matching subscribers</span>
        <span className="numeric font-mono font-medium">2,481</span>
      </div>
    </div>
  )
}

function DeliveryVignette() {
  const bars = [32, 41, 28, 36, 30, 44, 38, 26, 34, 39, 29, 35]
  return (
    <div className="rounded-lg border bg-surface p-4">
      <div className="flex items-baseline justify-between">
        <span className="numeric font-display text-3xl font-semibold tracking-tight">38<span className="text-base text-muted-foreground">ms</span></span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">p50 delivery</span>
      </div>
      <div className="mt-4 flex h-14 items-end gap-1">
        {bars.map((h, i) => (
          <div key={i} className={cn("flex-1 rounded-sm", i === bars.length - 1 ? "bg-primary" : "bg-primary/25")} style={{ height: `${h * 2}%` }} />
        ))}
      </div>
    </div>
  )
}

function AnalyticsVignette() {
  const rows = [
    { label: "Delivered", value: "12,940", pct: 100, tone: "bg-chart-1" },
    { label: "Opened", value: "7,118", pct: 55, tone: "bg-chart-2" },
    { label: "Clicked", value: "1,604", pct: 12.4, tone: "bg-chart-3" },
  ]
  return (
    <div className="space-y-3 rounded-lg border bg-surface p-4">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-muted-foreground">{r.label}</span>
            <span className="numeric font-mono">{r.value}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted">
            <div className={cn("h-full rounded-full", r.tone)} style={{ width: `${r.pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function SecurityVignette() {
  const checks = [
    { icon: Lock, label: "HTTPS only" },
    { icon: ShieldCheck, label: "SRI checksum verified" },
    { icon: Globe, label: "Domain allow-listed" },
  ]
  return (
    <ul className="space-y-2 rounded-lg border bg-surface p-4">
      {checks.map((c) => (
        <li key={c.label} className="flex items-center gap-2.5 text-xs">
          <c.icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span className="flex-1">{c.label}</span>
          <Check className="size-3.5 text-success" aria-label="Passed" />
        </li>
      ))}
    </ul>
  )
}

function IntegrationVignette() {
  return (
    <div className="overflow-hidden rounded-lg border bg-surface">
      <div className="flex items-center justify-between border-b px-4 py-2">
        <span className="font-mono text-[11px] text-muted-foreground">index.html</span>
        <span className="font-mono text-[10px] text-muted-foreground">2 tags · 0 build steps</span>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed">
        <code>
          <span className="text-muted-foreground">{"<script "}</span>
          <span className="text-foreground">src</span>
          <span className="text-muted-foreground">=</span>
          <span className="text-primary">&quot;…/sw.js&quot;</span>
          <span className="text-muted-foreground">{"></script>"}</span>
          {"\n"}
          <span className="text-muted-foreground">{"<script "}</span>
          <span className="text-foreground">src</span>
          <span className="text-muted-foreground">=</span>
          <span className="text-primary">&quot;…/pinglet-sse.js&quot;</span>
          {"\n  "}
          <span className="text-foreground">data-project-id</span>
          <span className="text-muted-foreground">=</span>
          <span className="text-primary">&quot;YOUR_PROJECT_ID&quot;</span>
          <span className="text-muted-foreground">{"></script>"}</span>
        </code>
      </pre>
    </div>
  )
}

function SupportVignette() {
  return (
    <div className="space-y-2 rounded-lg border bg-surface p-4 text-xs">
      <div className="max-w-[85%] rounded-lg rounded-bl-sm border bg-card px-3 py-2">How do I trigger a custom event from a button?</div>
      <div className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-primary px-3 py-2 text-primary-foreground">
        Use <span className="font-mono">action: &quot;event&quot;</span>. Here&apos;s the doc link 👇
      </div>
    </div>
  )
}

const vignettes: ReactNode[] = [
  <TargetingVignette key="t" />,
  <DeliveryVignette key="d" />,
  <AnalyticsVignette key="a" />,
  <IntegrationVignette key="i" />,
  <SecurityVignette key="s" />,
  <SupportVignette key="h" />,
]

// Data order: Targeting, Delivery, Analytics, Secure, Integration, Support.
// Bento order and column spans on a 6-column grid:
const layout = [
  { index: 0, span: "lg:col-span-4" },
  { index: 1, span: "lg:col-span-2" },
  { index: 2, span: "lg:col-span-2" },
  { index: 4, span: "lg:col-span-4" },
  { index: 3, span: "lg:col-span-3" },
  { index: 5, span: "lg:col-span-3" },
]
const vignetteFor = [0, 1, 2, 4, 3, 5] // features[index] -> vignettes[]

export default function FeaturesSection() {
  return (
    <Section id="features" aria-labelledby="features-title">
      <Container>
        <SectionHeading
          id="features-title"
          eyebrow="Features"
          title="Everything you need, nothing you don't"
          description="Simple but powerful tools to send, target, and track push notifications, built for startups."
        />

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
          {layout.map(({ index, span }, i) => {
            const f = features[index]
            const Icon = f.icon
            return (
              <Reveal key={f.title} delay={i * 0.05} className={cn("panel-interactive flex flex-col gap-6 p-6", span, (i === 0 || i === 5) && "md:col-span-2")}>
                <div>
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex size-7 items-center justify-center rounded-md bg-primary-soft text-primary">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <h3 className="text-[15px] font-semibold">{f.title}</h3>
                  </div>
                  <p className="max-w-[52ch] text-sm leading-relaxed text-muted-foreground">{f.description}</p>
                </div>
                <div className="mt-auto">{vignettes[vignetteFor[index]]}</div>
              </Reveal>
            )
          })}
        </div>
      </Container>
    </Section>
  )
}
