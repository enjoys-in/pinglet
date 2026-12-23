"use client"

import { useState, useCallback, useId } from "react"
import { Area, AreaChart, XAxis, YAxis, CartesianGrid } from "recharts"
import { Send } from "lucide-react"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { API } from "@/lib/api/handler"
import { fillTimeBuckets } from "@/lib/helper"
import { AXIS_PROPS, AnalyticsChartCard, AreaGradient, RangeSelect } from "./chart-shell"

const chartConfig = {
  sent: {
    label: "Sent",
    color: "hsl(var(--chart-1))",
  },
  failed: {
    label: "Failed",
    color: "hsl(var(--chart-5))",
  },
} satisfies ChartConfig

interface Props {
  initialData: Array<{ time: string; sent: number; failed: number }> | null
}

export function DeliveryOverviewChart({ initialData }: Props) {
  const [timeFilter, setTimeFilter] = useState("daily")
  const [rawData, setRawData] = useState(initialData ?? [])
  const [loading, setLoading] = useState(false)
  const gid = useId().replace(/:/g, "")

  const data = fillTimeBuckets(rawData, timeFilter)

  const handleFilterChange = useCallback(async (filter: string) => {
    setTimeFilter(filter)
    setLoading(true)
    try {
      const res = await API.getDeliveryOverview(filter)
      setRawData(res.data?.result ?? [])
    } catch {
      setRawData([])
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <AnalyticsChartCard
      title="Delivery overview"
      description="Successful and failed deliveries over time"
      icon={Send}
      loading={loading}
      empty={data.length === 0}
      actions={<RangeSelect label="Delivery overview time range" value={timeFilter} onChange={handleFilterChange} />}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <AreaGradient id={`${gid}-sent`} color="var(--color-sent)" />
            <AreaGradient id={`${gid}-failed`} color="var(--color-failed)" />
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="time" {...AXIS_PROPS} minTickGap={24} />
          <YAxis {...AXIS_PROPS} width={36} allowDecimals={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          <Area dataKey="sent" type="monotone" fill={`url(#${gid}-sent)`} stroke="var(--color-sent)" strokeWidth={2} stackId="a" />
          <Area dataKey="failed" type="monotone" fill={`url(#${gid}-failed)`} stroke="var(--color-failed)" strokeWidth={2} stackId="b" />
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
    </AnalyticsChartCard>
  )
}
