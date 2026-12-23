"use client"

import type React from "react"
import type { LucideIcon } from "lucide-react"
import { BarChart3 } from "lucide-react"
import { ChartCard } from "@/components/dashboard/section-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export interface RangeOption {
  value: string
  label: string
}

/** Filters accepted by the realtime analytics endpoints. */
export const REALTIME_RANGES: RangeOption[] = [
  { value: "5min", label: "Last 5 minutes" },
  { value: "1hour", label: "Last hour" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
]

/** Shared recharts axis props: no axis or tick lines, muted ticks. */
export const AXIS_PROPS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
} as const

export function RangeSelect({
  value,
  onChange,
  options = REALTIME_RANGES,
  label,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  options?: RangeOption[]
  label: string
  disabled?: boolean
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="h-8 w-[150px] text-xs" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="text-xs">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Soft vertical fill for area series: `fill="url(#<id>)"`. */
export function AreaGradient({ id, color }: { id: string; color: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={0.28} />
      <stop offset="100%" stopColor={color} stopOpacity={0.02} />
    </linearGradient>
  )
}

interface AnalyticsChartCardProps {
  title: string
  description: string
  icon?: LucideIcon
  actions?: React.ReactNode
  loading: boolean
  empty: boolean
  emptyTitle?: string
  emptyDescription?: string
  /** Plot height in px; skeleton and empty state match it. */
  height?: number
  className?: string
  children: React.ReactNode
}

/** Chart card with consistent header, skeleton loading and empty state. */
export function AnalyticsChartCard({
  title,
  description,
  icon,
  actions,
  loading,
  empty,
  emptyTitle = "No data for this range",
  emptyDescription = "Data appears here as soon as notifications are sent. Try a wider time range.",
  height = 300,
  className,
  children,
}: AnalyticsChartCardProps) {
  return (
    <ChartCard title={title} description={description} icon={icon} actions={actions} className={className}>
      {loading ? (
        <div className="flex flex-col justify-end gap-3" style={{ height }} aria-busy="true" aria-label={`Loading ${title}`}>
          <Skeleton className="h-full w-full rounded-lg" />
        </div>
      ) : empty ? (
        <div className="flex items-center justify-center" style={{ height }}>
          <EmptyState compact icon={icon ?? BarChart3} title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <div className="w-full" style={{ height }}>
          {children}
        </div>
      )}
    </ChartCard>
  )
}
