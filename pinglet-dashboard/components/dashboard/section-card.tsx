import type React from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface SectionCardProps {
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: LucideIcon
  /** Right-aligned header controls (time range, buttons). */
  actions?: React.ReactNode
  children?: React.ReactNode
  className?: string
  /** Classes for the body wrapper. */
  contentClassName?: string
  /** Remove body padding (tables, lists that run edge to edge). */
  flush?: boolean
  /** Optional footer row. */
  footer?: React.ReactNode
}

/** Raised panel with a compact header: the standard content container. */
export function SectionCard({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
  contentClassName,
  flush,
  footer,
}: SectionCardProps) {
  const hasHeader = title || description || actions
  return (
    <section className={cn("panel flex flex-col overflow-hidden", className)}>
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0 space-y-0.5">
              {title && <h2 className="text-[15px] font-semibold leading-tight tracking-tight">{title}</h2>}
              {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
            </div>
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("flex-1", !flush && "p-5", contentClassName)}>{children}</div>
      {footer && <footer className="border-t bg-muted/30 px-5 py-3">{footer}</footer>}
    </section>
  )
}

/** Alias used for charts: same container, tuned body spacing. */
export function ChartCard(props: SectionCardProps) {
  return <SectionCard {...props} contentClassName={cn("px-3 pb-4 pt-4 sm:px-5", props.contentClassName)} />
}
