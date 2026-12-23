"use client"

import type React from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Node categories for the notification flow builder. Each maps to a design
 * token so nodes, the palette and the minimap share one color language.
 */
export type FlowNodeCategory = "trigger" | "logic" | "timing" | "action" | "utility"

interface CategoryTheme {
  label: string
  /** Left accent bar. */
  bar: string
  /** Icon chip. */
  icon: string
  /** Selected-state border + ring. */
  selected: string
  /** Handle fill (React Flow handles need !important to beat defaults). */
  handle: string
  /** SVG fill for the minimap. */
  fill: string
}

export const CATEGORY_THEME: Record<FlowNodeCategory, CategoryTheme> = {
  trigger: {
    label: "Trigger",
    bar: "bg-primary",
    icon: "bg-primary/10 text-primary",
    selected: "border-primary/60 ring-primary/25",
    handle: "!bg-primary",
    fill: "fill-primary",
  },
  logic: {
    label: "Logic",
    bar: "bg-info",
    icon: "bg-info/10 text-info",
    selected: "border-info/60 ring-info/25",
    handle: "!bg-info",
    fill: "fill-info",
  },
  timing: {
    label: "Timing",
    bar: "bg-warning",
    icon: "bg-warning/15 text-warning",
    selected: "border-warning/60 ring-warning/25",
    handle: "!bg-warning",
    fill: "fill-warning",
  },
  action: {
    label: "Action",
    bar: "bg-success",
    icon: "bg-success/10 text-success",
    selected: "border-success/60 ring-success/25",
    handle: "!bg-success",
    fill: "fill-success",
  },
  utility: {
    label: "Utility",
    bar: "bg-muted-foreground/50",
    icon: "bg-muted text-muted-foreground",
    selected: "border-foreground/30 ring-foreground/10",
    handle: "!bg-muted-foreground",
    fill: "fill-muted-foreground",
  },
}

/** Node type → category. Unknown types fall back to "utility". */
export const NODE_CATEGORY: Record<string, FlowNodeCategory> = {
  event_trigger: "trigger",
  schedule: "trigger",
  condition: "logic",
  ab_split: "logic",
  filter: "logic",
  presence_check: "logic",
  merge: "logic",
  diverge: "logic",
  delay: "timing",
  rate_limit: "timing",
  notification: "action",
  email: "action",
  webhook: "action",
  transform: "utility",
  note: "utility",
}

export const categoryFor = (type?: string): FlowNodeCategory => NODE_CATEGORY[type || ""] || "utility"

/** Shared base classes for every React Flow handle. */
export const HANDLE_BASE = "!h-2.5 !w-2.5 !border-2 !border-card"

export function handleClass(category: FlowNodeCategory, extra?: string) {
  return cn(HANDLE_BASE, CATEGORY_THEME[category].handle, extra)
}

interface NodeShellProps {
  category: FlowNodeCategory
  icon: LucideIcon
  /** Node kind shown in the header, e.g. "Delay". */
  kind: React.ReactNode
  selected?: boolean
  children?: React.ReactNode
  /** Row under the body (branch labels). */
  footer?: React.ReactNode
  className?: string
}

/** Card chrome shared by all flow nodes: accent bar, compact header, body. */
export function NodeShell({ category, icon: Icon, kind, selected, children, footer, className }: NodeShellProps) {
  const t = CATEGORY_THEME[category]
  return (
    <div
      className={cn(
        "relative min-w-[200px] max-w-[260px] rounded-xl border bg-card text-card-foreground shadow-sm transition-[box-shadow,border-color]",
        selected ? cn("shadow-md ring-2", t.selected) : "border-border hover:shadow-md",
        className,
      )}
    >
      <span className={cn("pointer-events-none absolute inset-y-0 left-0 w-1 rounded-l-xl", t.bar)} aria-hidden />
      <div className="flex items-center gap-2 border-b py-2 pl-4 pr-3">
        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", t.icon)}>
          <Icon className="size-3.5" />
        </span>
        <span className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">{kind}</span>
      </div>
      <div className="py-2.5 pl-4 pr-3">{children}</div>
      {footer && <div className="flex justify-between gap-2 pb-2 pl-4 pr-3">{footer}</div>}
    </div>
  )
}

/** Node title line. */
export function NodeTitle({ children }: { children: React.ReactNode }) {
  return <p className="truncate text-sm font-medium">{children}</p>
}

/** Monospace detail chip used under the title. */
export function NodeCode({ children }: { children: React.ReactNode }) {
  return (
    <code className="mt-1.5 block truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
      {children}
    </code>
  )
}

/** Muted secondary line. */
export function NodeMeta({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mt-1 truncate text-[11px] text-muted-foreground", className)}>{children}</p>
}
