import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Webhook } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section } from "@/components/marketing/layout-primitives"
import { CodeBlock } from "@/components/marketing/code-block"

export const metadata: Metadata = createPageMetadata({
  title: "Integrations",
  description:
    "Integrate Pinglet notifications into React, Next.js, Vue, Node.js, REST APIs, and webhooks in minutes — powered by enjoys.in.",
  path: "/integrations",
  keywords: ["Pinglet integrations", "Next.js push notifications", "React toast SDK"],
})

const groups = [
  {
    title: "Frameworks",
    items: [
      { name: "React", mark: "Re", description: "Drop-in hooks and components for React apps" },
      { name: "Next.js", mark: "Nx", description: "Server and client-side integration for Next.js" },
      { name: "Vue", mark: "Vu", description: "Vue composables and plugin support" },
      { name: "Angular", mark: "Ng", description: "Angular service and directive integration" },
    ],
  },
  {
    title: "Platforms",
    items: [
      { name: "WordPress", mark: "WP", description: "One-click plugin for WordPress sites" },
      { name: "Shopify", mark: "Sh", description: "Shopify app for e-commerce notifications" },
    ],
  },
  {
    title: "Automation",
    items: [
      { name: "Slack", mark: "Sl", description: "Forward notifications to Slack channels" },
      { name: "Webhooks", mark: null, description: "Send events to any HTTP endpoint" },
      { name: "Zapier", mark: "Za", description: "Connect Pinglet to 5000+ apps via Zapier" },
    ],
  },
]

const reactSnippet = `useEffect(() => {
  const handler = (e: CustomEvent) => console.log(e.detail)
  window.addEventListener("pinglet:addToCart", handler)
  return () => window.removeEventListener("pinglet:addToCart", handler)
}, [])`

export default function IntegrationsPage() {
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Integrations"
        title="Works with the stack you already have"
        description="Connect Pinglet with your favorite tools and frameworks."
      />

      <Section aria-label="Integrations">
        <Container className="space-y-14">
          {groups.map((group) => (
            <div key={group.title}>
              <h2 className="eyebrow mb-4">{group.title}</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {group.items.map((item) => (
                  <li key={item.name} className="panel flex flex-col gap-4 p-5">
                    <span
                      aria-hidden="true"
                      className="flex size-10 items-center justify-center rounded-lg border bg-surface font-mono text-sm font-semibold text-foreground/80"
                    >
                      {item.mark ?? <Webhook className="size-4" />}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold">{item.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Container>
      </Section>

      <Section divided tone="surface" aria-labelledby="custom-title">
        <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 id="custom-title" className="text-balance font-display text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">
              Need a custom integration?
            </h2>
            <p className="mt-4 max-w-[52ch] text-muted-foreground">
              Our API makes it easy to integrate with any platform. Notification buttons can also fire custom DOM events your
              app listens for.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="rounded-lg">
                <Link href="/docs">
                  View API docs
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-lg">
                <Link href="/contact">Contact us</Link>
              </Button>
            </div>
          </div>
          <CodeBlock code={reactSnippet} title="react-listener.tsx" lang="tsx" className="bg-card shadow-md" />
        </Container>
      </Section>
    </main>
  )
}
