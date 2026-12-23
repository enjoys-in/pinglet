import type React from "react"
import { cn } from "@/lib/utils"

interface FormSectionProps {
  title: React.ReactNode
  description?: React.ReactNode
  children: React.ReactNode
  className?: string
}

/**
 * A titled group of form fields. On lg+ the title/description sit in a
 * left column and the fields in a panel on the right.
 */
export function FormSection({ title, description, children, className }: FormSectionProps) {
  return (
    <section className={cn("grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8", className)}>
      <div className="space-y-1 lg:pt-1">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="panel space-y-5 p-5">{children}</div>
    </section>
  )
}

interface FieldProps {
  label?: React.ReactNode
  htmlFor?: string
  description?: React.ReactNode
  error?: React.ReactNode
  required?: boolean
  children: React.ReactNode
  className?: string
}

/** Label + control + description/error with consistent spacing. */
export function Field({ label, htmlFor, description, error, required, children, className }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-sm font-medium leading-none">
          {label}
          {required && <span className="ml-0.5 text-destructive">*</span>}
        </label>
      )}
      {children}
      {description && !error && <p className="text-xs text-muted-foreground">{description}</p>}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  )
}

/** Sticky bottom action bar for create/edit forms. */
export function FormFooter({ children, hint, className }: { children: React.ReactNode; hint?: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 flex flex-col gap-3 rounded-xl border bg-card/90 px-4 py-3 shadow-md backdrop-blur sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="text-xs text-muted-foreground">{hint}</div>
      <div className="flex items-center justify-end gap-2">{children}</div>
    </div>
  )
}
