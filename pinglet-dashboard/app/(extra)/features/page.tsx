import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, BarChart3, Bell, Code2, Globe, Layers, Palette, Shield, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { FlowShowcase } from "@/components/marketing/flow-showcase"
import { CtaBand } from "@/components/marketing/cta-band"
import { Reveal } from "@/components/marketing/reveal"

export const metadata: Metadata = createPageMetadata({
  title: "Features",
  description:
    "Explore Pinglet features: browser push, in-app toast, glassmorphism overlays, custom HTML templates, visual flow builder, webhooks, and analytics.",
  path: "/features",
  keywords: [
    "Pinglet features",
    "glassmorphism notifications",
    "browser push service",
    "notification flow builder",
  ],
})

const features = [
  {
    icon: Bell,
    title: "4 Notification Types",
    description: "Browser push, in-app toast, glassmorphism cards, and custom HTML templates — one API for all.",
  },
  {
    icon: Zap,
    title: "Real-time SSE Delivery",
    description: "Instant delivery via Server-Sent Events. No polling, no WebSockets setup. Just works.",
  },
  {
    icon: Palette,
    title: "Fully Customizable",
    description: "Override position, theme, sounds, branding, progress bars, animations, and more per notification.",
  },
  {
    icon: Code2,
    title: "Simple Integration",
    description: "Two script tags and you're live. No npm packages, no build steps, no framework lock-in.",
  },
  {
    icon: Shield,
    title: "Secure by Default",
    description: "SRI checksums, domain validation, project-scoped tokens, and Zod payload validation.",
  },
  {
    icon: Globe,
    title: "Multi-Website Support",
    description: "Manage multiple websites under one project. Each with its own domain and configuration.",
  },
  {
    icon: BarChart3,
    title: "Analytics & Insights",
    description: "Track delivery rates, click-through rates, engagement metrics, and subscriber growth.",
  },
  {
    icon: Layers,
    title: "Custom Events",
    description: "Trigger frontend JavaScript events from notification button clicks. Add to cart, open modal, navigate — anything.",
  },
]

const notificationTypes = [
  { code: "-1", name: "Browser push", detail: "Native OS notifications through a service worker, even when the tab is closed." },
  { code: "0", name: "Glassmorphism toast", detail: "Rich in-app cards with media, buttons, stacking and custom events." },
  { code: "1", name: "Custom template", detail: "Your own HTML templates, filled with per-notification variables." },
  { code: "2", name: "Compat toast", detail: "A lightweight in-app renderer with icon, media and actions." },
]

export default function FeaturesPage() {
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Features"
        title="Built for notifications that land"
        description="Everything you need to deliver beautiful, real-time notifications to your users."
        actions={
          <>
            <Button asChild className="rounded-lg">
              <Link href="/auth/register">
                Get started free
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-lg">
              <Link href="/docs">Read the docs</Link>
            </Button>
          </>
        }
      />

      <Section aria-label="Feature list">
        <Container>
          <div className="grid overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4 [&>*]:bg-card" style={{ gap: 1 }}>
            {features.map((f, i) => (
              <Reveal key={f.title} delay={(i % 4) * 0.05} className="flex flex-col gap-4 p-6 transition-colors hover:bg-surface">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <f.icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[15px] font-semibold">{f.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.description}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      <Section divided tone="surface" aria-labelledby="types-title">
        <Container>
          <SectionHeading
            id="types-title"
            eyebrow="One API"
            title="Four notification types, one payload shape"
            description="Pick a type per message. The SDK renders it, tracks it and reports back."
          />
          <dl className="grid gap-4 md:grid-cols-2">
            {notificationTypes.map((t) => (
              <div key={t.code} className="panel flex gap-5 p-6">
                <dt className="shrink-0">
                  <span className="numeric inline-flex h-7 min-w-[2.75rem] items-center justify-center rounded-md border bg-surface px-2 font-mono text-xs">
                    type {t.code}
                  </span>
                </dt>
                <dd>
                  <p className="font-semibold">{t.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t.detail}</p>
                </dd>
              </div>
            ))}
          </dl>
        </Container>
      </Section>

      <FlowShowcase />
      <CtaBand title="Ready to get started?" />
    </main>
  )
}
