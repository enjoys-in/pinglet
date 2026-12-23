import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Container } from "@/components/marketing/layout-primitives"
import { NotificationStage } from "@/components/marketing/notification-stage"

const assurances = ["No credit card", "Free forever plan", "5 min setup"]

export default function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      {/* One restrained ambient glow + a faint grid, masked toward the stage. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,hsl(var(--border)/0.55)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.55)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_60%_60%_at_70%_35%,#000_10%,transparent_70%)]"
      />
      <div aria-hidden="true" className="absolute right-[-10%] top-[-10%] -z-10 size-[560px] rounded-full bg-primary/[0.09] blur-[120px]" />

      <Container className="grid items-center gap-16 pb-28 pt-16 sm:pt-20 md:pb-36 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:pt-28">
        <div className="max-w-xl animate-fade-up">
          <Link
            href="/changelog"
            className="group mb-8 inline-flex items-center gap-2.5 rounded-full border bg-card py-1 pl-2 pr-3 text-xs shadow-xs transition-colors hover:border-primary/30"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2 py-0.5 font-medium text-primary">
              <span className="live-dot" aria-hidden="true" />
              Public beta
            </span>
            <span className="text-muted-foreground transition-colors group-hover:text-foreground">See what&apos;s new</span>
            <ArrowRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>

          <h1
            id="hero-title"
            className="text-balance font-display text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]"
          >
            Notifications your users <span className="text-primary">actually see</span>
          </h1>

          <p className="mt-6 max-w-[52ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            The simple push notification platform for startups. Send targeted, real-time web notifications, with
            analytics built in.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-11 rounded-lg px-6">
              <Link href="/auth/register">
                Start building free
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 rounded-lg px-6">
              <Link href="/demo">View live demo</Link>
            </Button>
          </div>

          <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {assurances.map((a) => (
              <li key={a} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-success" aria-hidden="true" />
                {a}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-scale-in lg:pl-6 [animation-delay:120ms]">
          <NotificationStage />
          <p className="sr-only">
            Illustration: a web app receiving toast, browser push and template notifications in real time, next to a
            live event stream.
          </p>
        </div>
      </Container>
    </section>
  )
}
