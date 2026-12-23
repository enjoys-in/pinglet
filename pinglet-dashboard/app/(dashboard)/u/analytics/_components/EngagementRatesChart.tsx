"use client"

import { useState, useCallback, useId } from "react"
import { Area, AreaChart, XAxis, YAxis, CartesianGrid } from "recharts"
import { MousePointerClick } from "lucide-react"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { API } from "@/lib/api/handler"
import { fillTimeBuckets } from "@/lib/helper"
import { AXIS_PROPS, AnalyticsChartCard, AreaGradient, RangeSelect } from "./chart-shell"

const chartConfig = {
  clickRate: {
    label: "Click rate (%)",
    color: "hsl(var(--chart-1))",
  },
  dropRate: {
    label: "Drop rate (%)",
    color: "hsl(var(--chart-2))",
  },
  closeRate: {
    label: "Close rate (%)",
    color: "hsl(var(--chart-3))",
  },
} satisfies ChartConfig

interface Props {
  initialData: Array<{ time: string; clickRate: number; dropRate: number; closeRate: number }> | null
}

export function EngagementRatesChart({ initialData }: Props) {
  const [timeFilter, setTimeFilter] = useState("daily")
  const [rawData, setRawData] = useState(initialData ?? [])
  const [loading, setLoading] = useState(false)
  const gid = useId().replace(/:/g, "")

  const data = fillTimeBuckets(rawData, timeFilter)

  const handleFilterChange = useCallback(async (filter: string) => {
    setTimeFilter(filter)
    setLoading(true)
    try {
      const res = await API.getEngagementRates(filter)
      setRawData(res.data?.result ?? [])
    } catch {
      setRawData([])
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <AnalyticsChartCard
      title="Engagement rates"
      description="Click, drop and close rates as a share of deliveries"
      icon={MousePointerClick}
      loading={loading}
      empty={data.length === 0}
      actions={<RangeSelect label="Engagement rates time range" value={timeFilter} onChange={handleFilterChange} />}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <AreaGradient id={`${gid}-click`} color="var(--color-clickRate)" />
            <AreaGradient id={`${gid}-drop`} color="var(--color-dropRate)" />
            <AreaGradient id={`${gid}-close`} color="var(--color-closeRate)" />
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="time" {...AXIS_PROPS} minTickGap={24} />
          <YAxis {...AXIS_PROPS} width={36} tickFormatter={(v) => `${v}%`} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          <Area dataKey="clickRate" type="monotone" fill={`url(#${gid}-click)`} stroke="var(--color-clickRate)" strokeWidth={2} stackId="a" />
          <Area dataKey="dropRate" type="monotone" fill={`url(#${gid}-drop)`} stroke="var(--color-dropRate)" strokeWidth={2} stackId="b" />
          <Area dataKey="closeRate" type="monotone" fill={`url(#${gid}-close)`} stroke="var(--color-closeRate)" strokeWidth={2} stackId="c" />
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
    </AnalyticsChartCard>
  )
}
