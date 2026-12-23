import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Title block shared by every auth screen. */
export function AuthHeading({ title, subtitle, icon }: { title: string; subtitle?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-8">
      {icon && <div className="mb-6">{icon}</div>}
      <h1 className="text-balance font-display text-3xl font-semibold tracking-[-0.03em]">{title}</h1>
      {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
    </div>
  )
}

type Tone = "primary" | "success" | "destructive"

const TONE: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary",
  success: "bg-success/10 text-success",
  destructive: "bg-destructive/10 text-destructive",
}

/** Small rounded icon tile used above auth headings and status messages. */
export function AuthIcon({ children, tone = "primary" }: { children: ReactNode; tone?: Tone }) {
  return <span className={cn("inline-flex size-11 items-center justify-center rounded-xl [&_svg]:size-5", TONE[tone])}>{children}</span>
}

/** Muted callout for hints under a form or status message. */
export function AuthNote({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-lg border bg-surface px-4 py-3 text-sm text-muted-foreground", className)}>{children}</div>
}
