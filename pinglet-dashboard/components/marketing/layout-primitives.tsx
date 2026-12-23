import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Standard marketing content width. */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-6", className)}>{children}</div>
}

interface SectionProps {
  children: ReactNode
  id?: string
  className?: string
  /** Draw a hairline above the section to separate it from the previous one. */
  divided?: boolean
  /** Use the slightly recessed surface colour as the section background. */
  tone?: "default" | "surface"
  "aria-labelledby"?: string
}

/** Vertical rhythm for marketing sections: 24 (mobile) to 32 (desktop). */
export function Section({ children, id, className, divided, tone = "default", ...rest }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={rest["aria-labelledby"]}
      className={cn(
        "relative w-full scroll-mt-20 py-24 md:py-32",
        divided && "border-t",
        tone === "surface" && "bg-surface",
        className,
      )}
    >
      {children}
    </section>
  )
}

interface SectionHeadingProps {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  align?: "left" | "center"
  id?: string
  className?: string
  children?: ReactNode
}

export function SectionHeading({ eyebrow, title, description, align = "left", id, className, children }: SectionHeadingProps) {
  const center = align === "center"
  return (
    <div className={cn("mb-12 flex max-w-2xl flex-col gap-4 md:mb-16", center && "mx-auto items-center text-center", className)}>
      {eyebrow && (
        <p className="eyebrow flex items-center gap-2">
          <span aria-hidden="true" className="h-px w-5 bg-primary" />
          {eyebrow}
        </p>
      )}
      <h2 id={id} className="text-balance font-display text-3xl font-semibold tracking-[-0.025em] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
        {title}
      </h2>
      {description && <p className="max-w-[65ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>}
      {children}
    </div>
  )
}
