"use client"

import { useState, useCallback, useId } from "react"
import { Area, AreaChart, XAxis, YAxis, CartesianGrid } from "recharts"
import { Layers } from "lucide-react"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { API } from "@/lib/api/handler"
import { fillTimeBuckets } from "@/lib/helper"
import { AXIS_PROPS, AnalyticsChartCard, AreaGradient, RangeSelect } from "./chart-shell"

const chartConfig = {
  type0: {
    label: "Default",
    color: "hsl(var(--chart-1))",
  },
  typeNeg1: {
    label: "Push notification",
    color: "hsl(var(--chart-2))",
  },
  type1: {
    label: "Custom notification",
    color: "hsl(var(--chart-3))",
  },
} satisfies ChartConfig

interface Props {
  initialData: Array<{ time: string; type0: number; typeNeg1: number; type1: number }> | null
}

export function NotificationTypesChart({ initialData }: Props) {
  const [timeFilter, setTimeFilter] = useState("daily")
  const [rawData, setRawData] = useState(initialData ?? [])
  const [loading, setLoading] = useState(false)
  const gid = useId().replace(/:/g, "")

  const data = fillTimeBuckets(rawData, timeFilter)

  const handleFilterChange = useCallback(async (filter: string) => {
    setTimeFilter(filter)
    setLoading(true)
    try {
      const res = await API.getNotificationTypes(filter)
      setRawData(res.data?.result ?? [])
    } catch {
      setRawData([])
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <AnalyticsChartCard
      title="Notification types"
      description="Volume by notification type over time"
      icon={Layers}
      loading={loading}
      empty={data.length === 0}
      actions={<RangeSelect label="Notification types time range" value={timeFilter} onChange={handleFilterChange} />}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <AreaGradient id={`${gid}-t0`} color="var(--color-type0)" />
            <AreaGradient id={`${gid}-tn1`} color="var(--color-typeNeg1)" />
            <AreaGradient id={`${gid}-t1`} color="var(--color-type1)" />
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="time" {...AXIS_PROPS} minTickGap={24} />
          <YAxis {...AXIS_PROPS} width={36} allowDecimals={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          <Area dataKey="type0" type="monotone" fill={`url(#${gid}-t0)`} stroke="var(--color-type0)" strokeWidth={2} stackId="a" />
          <Area dataKey="typeNeg1" type="monotone" fill={`url(#${gid}-tn1)`} stroke="var(--color-typeNeg1)" strokeWidth={2} stackId="b" />
          <Area dataKey="type1" type="monotone" fill={`url(#${gid}-t1)`} stroke="var(--color-type1)" strokeWidth={2} stackId="c" />
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
    </AnalyticsChartCard>
  )
}
