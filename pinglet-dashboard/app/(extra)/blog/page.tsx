import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section } from "@/components/marketing/layout-primitives"

export const metadata: Metadata = createPageMetadata({
  title: "Blog & Engineering Updates",
  description:
    "Product announcements, SDK deep dives, and engineering articles on web push, SSE real-time messaging, and glassmorphism UI from Pinglet by enjoys.in.",
  path: "/blog",
  keywords: ["Pinglet blog", "web push engineering", "SSE notifications"],
})

const posts = [
  {
    title: "Introducing Pinglet v0.0.3 — Glassmorphism Notifications",
    excerpt: "The latest release brings beautiful glassmorphism HTML notifications with rich media, stacking, and custom events.",
    date: "June 2025",
    tag: "Release",
  },
  {
    title: "How to Send Your First Push Notification in 2 Minutes",
    excerpt: "A step-by-step guide to getting real-time notifications running on your website with just two script tags.",
    date: "May 2025",
    tag: "Tutorial",
  },
  {
    title: "Custom Events: From Notification Clicks to Frontend Actions",
    excerpt: "Learn how to trigger add-to-cart, modal opens, and navigation from notification button clicks.",
    date: "May 2025",
    tag: "Guide",
  },
  {
    title: "Why We Built Pinglet",
    excerpt: "The story behind Pinglet and why we believe push notifications need a better developer experience.",
    date: "April 2025",
    tag: "Story",
  },
]

export default function BlogPage() {
  const [featured, ...rest] = posts
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Blog"
        title="Notes from the Pinglet team"
        description="Updates, tutorials, and insights from the Pinglet team."
        actions={
          <Link href="/changelog" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
            Read the changelog
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <Section aria-label="Posts">
        <Container>
          <p className="mb-8 rounded-lg border border-dashed bg-surface px-4 py-3 text-sm text-muted-foreground">
            Full articles are on the way. Until then, the{" "}
            <Link href="/changelog" className="font-medium text-foreground underline-offset-4 hover:underline">
              changelog
            </Link>{" "}
            and{" "}
            <Link href="/guides" className="font-medium text-foreground underline-offset-4 hover:underline">
              guides
            </Link>{" "}
            cover what&apos;s new and how to use it.
          </p>

          <article className="panel mb-4 grid gap-6 p-6 md:grid-cols-[1fr_1.4fr] md:p-10">
            <div className="flex items-center gap-3 md:flex-col md:items-start">
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-primary">{featured.tag}</span>
              <time className="font-mono text-xs text-muted-foreground">{featured.date}</time>
            </div>
            <div>
              <h2 className="text-balance font-display text-2xl font-semibold tracking-tight sm:text-3xl">{featured.title}</h2>
              <p className="mt-3 max-w-[60ch] text-muted-foreground">{featured.excerpt}</p>
            </div>
          </article>

          <div className="grid gap-4 md:grid-cols-3">
            {rest.map((post) => (
              <article key={post.title} className="panel flex flex-col p-6">
                <div className="flex items-center gap-3">
                  <span className="rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{post.tag}</span>
                  <time className="font-mono text-xs text-muted-foreground">{post.date}</time>
                </div>
                <h2 className="mt-4 text-lg font-semibold leading-snug">{post.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
              </article>
            ))}
          </div>
        </Container>
      </Section>
    </main>
  )
}
