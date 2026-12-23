import Link from "next/link"
import { ArrowRight, BookOpen, Home, LifeBuoy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/marketing/brand-mark"
import { BackButton } from "@/components/marketing/back-button"

const suggestions = [
  { href: "/docs", label: "Documentation", desc: "SDK setup, payloads and API reference", icon: BookOpen },
  { href: "/demo", label: "Live demo", desc: "Send a test notification in your browser", icon: ArrowRight },
  { href: "/contact", label: "Contact support", desc: "Tell us what you were looking for", icon: LifeBuoy },
]

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,hsl(var(--border)/0.6)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.6)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_60%_55%_at_50%_40%,#000_10%,transparent_75%)]"
      />
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center px-6">
        <BrandMark />
      </header>

      <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-16">
        <p className="inline-flex w-fit items-center gap-2 rounded-md border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground shadow-xs">
          <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
          404 · route not found
        </p>
        <h1 className="mt-6 text-balance font-display text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">
          This signal didn&apos;t land.
        </h1>
        <p className="mt-4 max-w-[52ch] text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has been moved to a different URL.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild className="rounded-lg">
            <Link href="/">
              <Home />
              Back to home
            </Link>
          </Button>
          <BackButton />
        </div>

        <nav aria-label="Helpful links" className="mt-12">
          <p className="eyebrow mb-3">Try one of these</p>
          <ul className="panel divide-y">
            {suggestions.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-surface">
                  <s.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-muted-foreground">{s.desc}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </div>
  )
}
