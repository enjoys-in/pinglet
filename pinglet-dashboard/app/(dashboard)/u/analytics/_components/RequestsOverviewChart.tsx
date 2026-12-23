"use client"

import { useState, useCallback, useId } from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Activity } from "lucide-react"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { API } from "@/lib/api/handler"
import { fillTimeBuckets } from "@/lib/helper"
import { AXIS_PROPS, AnalyticsChartCard, AreaGradient, RangeSelect } from "./chart-shell"

const chartConfig = {
  requests: {
    label: "Requests",
    color: "hsl(var(--chart-1))",
  },
  sent: {
    label: "Sent",
    color: "hsl(var(--chart-2))",
  },
  failed: {
    label: "Failed",
    color: "hsl(var(--chart-5))",
  },
  closed: {
    label: "Closed",
    color: "hsl(var(--chart-3))",
  },
  dropped: {
    label: "Dropped",
    color: "hsl(var(--chart-4))",
  },
} satisfies ChartConfig

interface Props {
  initialData: Array<{ time: string; requests: number; sent: number; failed: number; closed: number; dropped: number }> | null
}

export function RequestsOverviewChart({ initialData }: Props) {
  const [timeFilter, setTimeFilter] = useState("daily")
  const [rawData, setRawData] = useState(initialData ?? [])
  const [loading, setLoading] = useState(false)
  const gid = useId().replace(/:/g, "")

  const data = fillTimeBuckets(rawData, timeFilter)

  const handleFilterChange = useCallback(async (filter: string) => {
    setTimeFilter(filter)
    setLoading(true)
    try {
      const res = await API.getRequestsOverview(filter)
      setRawData(res.data?.result ?? [])
    } catch {
      setRawData([])
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <AnalyticsChartCard
      title="Requests overview"
      description="Send requests and what happened to them"
      icon={Activity}
      height={320}
      loading={loading}
      empty={data.length === 0}
      actions={<RangeSelect label="Requests overview time range" value={timeFilter} onChange={handleFilterChange} />}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <AreaGradient id={`${gid}-sent`} color="var(--color-sent)" />
            <AreaGradient id={`${gid}-failed`} color="var(--color-failed)" />
            <AreaGradient id={`${gid}-closed`} color="var(--color-closed)" />
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="time" {...AXIS_PROPS} minTickGap={24} />
          <YAxis {...AXIS_PROPS} width={36} allowDecimals={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          <Area dataKey="requests" type="monotone" fill="transparent" strokeWidth={2} dot={false} stroke="var(--color-requests)" stackId="a" />
          <Area dataKey="sent" type="monotone" fill={`url(#${gid}-sent)`} strokeWidth={2} stroke="var(--color-sent)" stackId="b" />
          <Area dataKey="failed" type="monotone" fill={`url(#${gid}-failed)`} strokeWidth={2} stroke="var(--color-failed)" stackId="c" />
          <Area dataKey="closed" type="monotone" fill={`url(#${gid}-closed)`} strokeWidth={2} stroke="var(--color-closed)" stackId="d" />
          <Area dataKey="dropped" type="monotone" fill="transparent" stroke="var(--color-dropped)" strokeDasharray="4 3" dot={false} strokeWidth={2} stackId="e" />
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
    </AnalyticsChartCard>
  )
}
