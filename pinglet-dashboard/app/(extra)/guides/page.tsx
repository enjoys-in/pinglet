import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, BookOpen, Code2, Layers, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section } from "@/components/marketing/layout-primitives"

export const metadata: Metadata = createPageMetadata({
  title: "Guides & Tutorials",
  description:
    "Step-by-step developer guides for setting up Pinglet web push, glassmorphism cards, SSE streams, and custom notification workflows.",
  path: "/guides",
  keywords: ["Pinglet guides", "web push tutorial", "in-app notification tutorial"],
})

const guides = [
  {
    title: "Getting Started with Pinglet",
    description: "Set up your first project and send your first notification in under 2 minutes.",
    icon: Zap,
    href: "/docs",
    tag: "Beginner",
  },
  {
    title: "Custom Events Deep Dive",
    description: "Learn how to trigger frontend actions from notification button clicks.",
    icon: Code2,
    href: "/docs",
    tag: "Intermediate",
  },
  {
    title: "Advanced Overrides & Theming",
    description: "Customize every aspect of your notifications — position, sound, branding, and more.",
    icon: Layers,
    href: "/docs",
    tag: "Advanced",
  },
  {
    title: "Browser Push with Service Workers",
    description: "Set up native OS push notifications that work even when the browser is closed.",
    icon: BookOpen,
    href: "/docs",
    tag: "Intermediate",
  },
]

export default function GuidesPage() {
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Guides"
        title="Learn Pinglet step by step"
        description="Step-by-step tutorials to help you make the most of Pinglet."
        actions={
          <Button asChild variant="outline" className="rounded-lg">
            <Link href="/docs">
              <BookOpen />
              Full documentation
            </Link>
          </Button>
        }
      />

      <Section aria-label="Guides">
        <Container>
          <ul className="grid gap-4 md:grid-cols-2">
            {guides.map((guide, i) => (
              <li key={guide.title}>
                <Link href={guide.href} className="panel-interactive group flex h-full gap-5 p-6">
                  <span className="numeric font-mono text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2.5">
                      <guide.icon className="size-4 text-primary" aria-hidden="true" />
                      <span className="rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{guide.tag}</span>
                    </span>
                    <span className="mt-4 block text-lg font-semibold leading-snug transition-colors group-hover:text-primary">{guide.title}</span>
                    <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">{guide.description}</span>
                  </span>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </Section>
    </main>
  )
}
