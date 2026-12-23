import type React from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface DataToolbarProps {
  /** Controlled search value; omit to hide the search input. */
  search?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  /** Filters / selects rendered after the search input. */
  filters?: React.ReactNode
  /** Right side: result count, view toggles, actions. */
  children?: React.ReactNode
  /** Shorthand for a "N items" label on the right. */
  count?: number
  countLabel?: string
  className?: string
}

/** Toolbar row placed at the top of a table panel. */
export function DataToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search…",
  filters,
  children,
  count,
  countLabel = "results",
  className,
}: DataToolbarProps) {
  return (
    <div className={cn("flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        {onSearchChange && (
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-8 pl-9"
            />
          </div>
        )}
        {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
      </div>
      {(children || typeof count === "number") && (
        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          {typeof count === "number" && (
            <span className="numeric">
              {count.toLocaleString()} {countLabel}
            </span>
          )}
          {children}
        </div>
      )}
    </div>
  )
}
