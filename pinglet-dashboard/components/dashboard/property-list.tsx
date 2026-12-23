import type React from "react"
import { cn } from "@/lib/utils"

export interface PropertyItem {
  label: React.ReactNode
  value: React.ReactNode
  /** Render the value in monospace (ids, keys, domains). */
  mono?: boolean
}

/** Key-value "properties" list for detail pages. */
export function PropertyList({ items, className }: { items: PropertyItem[]; className?: string }) {
  return (
    <dl className={cn("divide-y", className)}>
      {items.map((item, i) => (
        <div key={i} className="grid grid-cols-[minmax(110px,40%)_minmax(0,1fr)] items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-[13px] text-muted-foreground">{item.label}</dt>
          <dd className={cn("min-w-0 truncate text-right text-[13px] font-medium", item.mono && "font-mono text-xs")}>
            {item.value ?? <span className="text-muted-foreground">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
