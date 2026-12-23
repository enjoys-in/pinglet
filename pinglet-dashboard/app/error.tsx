"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Home, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/marketing/brand-mark"
import { CopyButton } from "@/components/marketing/code-block"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Global error:", error)
  }, [error])

  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,hsl(var(--border)/0.6)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.6)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_60%_55%_at_50%_40%,#000_10%,transparent_75%)]"
      />
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center px-6">
        <BrandMark />
      </header>

      <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-16" role="alert">
        <p className="inline-flex w-fit items-center gap-2 rounded-md border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground shadow-xs">
          <span className="size-1.5 rounded-full bg-destructive" aria-hidden="true" />
          500 · unexpected error
        </p>
        <h1 className="mt-6 text-balance font-display text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">
          Something went wrong.
        </h1>
        <p className="mt-4 max-w-[52ch] text-muted-foreground">
          An unexpected error occurred. You can try again, or head back home. If it keeps happening, send us the error ID below.
        </p>

        {error.digest && (
          <div className="mt-6 flex items-center justify-between gap-3 rounded-lg border bg-surface py-1 pl-4 pr-1">
            <span className="truncate font-mono text-xs text-muted-foreground">
              Error ID: <span className="text-foreground">{error.digest}</span>
            </span>
            <CopyButton value={error.digest} label="Copy error ID" />
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={reset} className="rounded-lg">
            <RefreshCw />
            Try again
          </Button>
          <Button asChild variant="outline" className="rounded-lg">
            <Link href="/">
              <Home />
              Back to home
            </Link>
          </Button>
          <Button asChild variant="ghost" className="rounded-lg">
            <Link href="/contact">Contact support</Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
