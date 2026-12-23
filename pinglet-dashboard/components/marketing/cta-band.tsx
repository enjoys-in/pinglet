import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Container } from "./layout-primitives"

interface CtaBandProps {
  title?: string
  description?: string
  primary?: { label: string; href: string }
  secondary?: { label: string; href: string }
}

/** Closing call-to-action panel shared by the landing page and inner pages. */
export function CtaBand({
  title = "Ready to boost your engagement?",
  description = "Join hundreds of early adopters building better notification experiences with Pinglet.",
  primary = { label: "Start building free", href: "/auth/register" },
  secondary = { label: "Talk to us", href: "/contact" },
}: CtaBandProps) {
  return (
    <section className="w-full py-24 md:py-32" aria-labelledby="cta-title">
      <Container>
        <div className="relative isolate overflow-hidden rounded-2xl border bg-card px-6 py-16 shadow-sm sm:px-12 md:py-20">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,hsl(var(--border)/0.7)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.7)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_60%_90%_at_100%_100%,#000_10%,transparent_70%)]"
          />
          <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 size-72 rounded-full bg-primary/10 blur-3xl" />
          <div className="flex flex-col items-start gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow mb-4 flex items-center gap-2">
                <span className="live-dot" aria-hidden="true" />
                Get started today
              </p>
              <h2 id="cta-title" className="text-balance font-display text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">
                {title}
              </h2>
              <p className="mt-4 max-w-[52ch] text-muted-foreground">{description}</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button asChild size="lg" className="h-11 rounded-lg px-6">
                <Link href={primary.href}>
                  {primary.label}
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 rounded-lg px-6">
                <Link href={secondary.href}>{secondary.label}</Link>
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
