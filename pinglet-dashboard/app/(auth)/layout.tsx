import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { createPageMetadata } from "@/lib/seo"
import { BrandMark } from "@/components/marketing/brand-mark"
import { ThemeToggle } from "@/components/marketing/theme-toggle"
import { NotificationStage } from "@/components/marketing/notification-stage"
import { Rating } from "@/app/_components/testimonials"
import { testimonials } from "@/app/_components/_data/testimonials"

export const metadata: Metadata = createPageMetadata({
  title: "Account",
  description: "Sign in or manage your Pinglet account powered by enjoys.in.",
  path: "/auth/login",
  noIndex: true,
})

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const quote = testimonials[0]
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Form column */}
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <header className="flex items-center justify-between">
          <BrandMark />
          <div className="flex items-center gap-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to site
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main id="main" className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm animate-fade-up">{children}</div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Pinglet. Powered by ENJOYS.</p>
          <nav aria-label="Legal" className="flex gap-4">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="/contact" className="hover:text-foreground">
              Help
            </Link>
          </nav>
        </footer>
      </div>

      {/* Brand panel (desktop only) */}
      <aside aria-label="About Pinglet" className="relative isolate hidden overflow-hidden border-l bg-surface lg:flex lg:flex-col lg:justify-center lg:px-12 xl:px-20">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,hsl(var(--border)/0.6)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.6)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,#000_20%,transparent_75%)]"
        />
        <div aria-hidden="true" className="absolute left-1/2 top-1/3 -z-10 size-[420px] -translate-x-1/2 rounded-full bg-primary/[0.08] blur-[110px]" />

        <div className="mx-auto w-full max-w-lg">
          <p className="eyebrow mb-4 flex items-center gap-2">
            <span className="live-dot" aria-hidden="true" />
            Real-time, by default
          </p>
          <h2 className="text-balance font-display text-3xl font-semibold tracking-[-0.03em] xl:text-4xl">
            Notifications your users actually see
          </h2>
          <NotificationStage compact className="mt-10" />

          <figure className="mt-10 border-t pt-8">
            <Rating value={quote.rating} />
            <blockquote className="mt-3 text-pretty text-[15px] leading-relaxed text-foreground/85">&ldquo;{quote.quote}&rdquo;</blockquote>
            <figcaption className="mt-3 text-sm">
              <span className="font-medium">{quote.author}</span>
              <span className="text-muted-foreground"> · {quote.role}</span>
            </figcaption>
          </figure>
        </div>
      </aside>
    </div>
  )
}
