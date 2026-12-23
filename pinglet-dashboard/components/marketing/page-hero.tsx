import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Container } from "./layout-primitives"

interface PageHeroProps {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  /** Buttons or links under the description. */
  actions?: ReactNode
  /** Small meta line (e.g. "Last updated"), rendered in mono. */
  meta?: ReactNode
  /** Optional visual rendered to the right on large screens. */
  aside?: ReactNode
  align?: "left" | "center"
  className?: string
}

/**
 * Shared hero for inner marketing pages. Left-aligned editorial headline over a
 * faint, masked grid, separated from the page body by a hairline.
 */
export function PageHero({ eyebrow, title, description, actions, meta, aside, align = "left", className }: PageHeroProps) {
  const center = align === "center"
  return (
    <header className={cn("relative isolate overflow-hidden border-b", className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,hsl(var(--border)/0.6)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.6)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_70%_80%_at_30%_0%,#000_20%,transparent_75%)]"
      />
      <Container className={cn("py-20 md:py-28", aside && "grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]")}>
        <div className={cn("flex max-w-3xl flex-col gap-5", center && "mx-auto items-center text-center")}>
          {eyebrow && (
            <p className="eyebrow flex items-center gap-2">
              <span aria-hidden="true" className="h-px w-5 bg-primary" />
              {eyebrow}
            </p>
          )}
          <h1 className="text-balance font-display text-4xl font-semibold tracking-[-0.03em] sm:text-5xl lg:text-6xl lg:leading-[1.02]">
            {title}
          </h1>
          {description && (
            <p className="max-w-[60ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>
          )}
          {meta && <p className="font-mono text-xs text-muted-foreground">{meta}</p>}
          {actions && <div className={cn("mt-3 flex flex-wrap gap-3", center && "justify-center")}>{actions}</div>}
        </div>
        {aside && <div className="hidden lg:block">{aside}</div>}
      </Container>
    </header>
  )
}
