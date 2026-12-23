import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section } from "@/components/marketing/layout-primitives"
import { cn } from "@/lib/utils"

export const metadata: Metadata = createPageMetadata({
  title: "System Status",
  description:
    "Live operational status and uptime metrics for Pinglet API, SSE real-time streams, dashboard, and web push delivery powered by enjoys.in.",
  path: "/status",
  keywords: ["Pinglet status", "uptime", "SSE status", "push service status"],
})

type Status = "operational" | "degraded" | "outage"

const services: { name: string; status: Status; uptime: string }[] = [
  { name: "API", status: "operational", uptime: "99.99%" },
  { name: "SSE Real-time", status: "operational", uptime: "99.98%" },
  { name: "Dashboard", status: "operational", uptime: "99.99%" },
  { name: "Push Service", status: "operational", uptime: "99.97%" },
  { name: "CDN / Static Assets", status: "operational", uptime: "100%" },
  { name: "Webhook Delivery", status: "operational", uptime: "99.95%" },
]

const STATUS_STYLE: Record<Status, { label: string; text: string; dot: string }> = {
  operational: { label: "Operational", text: "text-foreground/80", dot: "bg-success" },
  degraded: { label: "Degraded", text: "text-foreground", dot: "bg-warning" },
  outage: { label: "Outage", text: "text-foreground", dot: "bg-destructive" },
}

export default function StatusPage() {
  const allOk = services.every((s) => s.status === "operational")
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Status"
        title="System Status"
        description="Current status of Pinglet services."
        actions={
          <span
            className={cn(
              "inline-flex items-center gap-2.5 rounded-lg border px-4 py-2 text-sm font-medium",
              allOk ? "border-success/30 bg-success/10 text-foreground" : "border-warning/30 bg-warning/10 text-foreground",
            )}
          >
            {allOk ? <span className="live-dot" aria-hidden="true" /> : <span className="size-2 rounded-full bg-warning" aria-hidden="true" />}
            {allOk ? "All systems operational" : "Some systems are degraded"}
          </span>
        }
      />

      <Section aria-label="Services">
        <Container className="max-w-3xl">
          <ul className="panel divide-y">
            {services.map((service) => {
              const style = STATUS_STYLE[service.status]
              return (
                <li key={service.name} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="flex items-center gap-3">
                    {service.status === "operational" ? (
                      <span className="live-dot" aria-hidden="true" />
                    ) : (
                      <span className={cn("size-2 rounded-full", style.dot)} aria-hidden="true" />
                    )}
                    <span className="text-sm font-medium">{service.name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="numeric hidden font-mono text-xs text-muted-foreground sm:inline">{service.uptime} uptime</span>
                    <span className={cn("text-xs font-medium", style.text)}>{style.label}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </Container>
      </Section>
    </main>
  )
}
