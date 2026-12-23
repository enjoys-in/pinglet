"use client"

import { useState, useCallback, useId } from "react"
import { Area, AreaChart, XAxis, YAxis, CartesianGrid } from "recharts"
import { UserPlus } from "lucide-react"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { API } from "@/lib/api/handler"
import { fillTimeBuckets } from "@/lib/helper"
import { AXIS_PROPS, AnalyticsChartCard, AreaGradient, RangeSelect, type RangeOption } from "./chart-shell"

const chartConfig = {
  subscribers: {
    label: "Subscribers gained",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig

const GROWTH_RANGES: RangeOption[] = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "3months", label: "Last 3 months" },
  { value: "6months", label: "Last 6 months" },
  { value: "yearly", label: "Yearly" },
]

interface Props {
  initialData: Array<{ time: string; subscribers: number }> | null
}

export function SubscriberGrowthChart({ initialData }: Props) {
  const [timeFilter, setTimeFilter] = useState("monthly")
  const [rawData, setRawData] = useState(initialData ?? [])
  const [loading, setLoading] = useState(false)
  const gid = useId().replace(/:/g, "")

  const data = fillTimeBuckets(rawData, timeFilter)

  const handleFilterChange = useCallback(async (filter: string) => {
    setTimeFilter(filter)
    setLoading(true)
    try {
      const res = await API.getSubscriberGrowth(filter)
      setRawData(res.data?.result ?? [])
    } catch {
      setRawData([])
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <AnalyticsChartCard
      title="Subscriber growth"
      description="New push subscribers over time"
      icon={UserPlus}
      loading={loading}
      empty={data.length === 0}
      emptyDescription="New subscribers appear here once visitors opt in to push notifications."
      actions={
        <RangeSelect label="Subscriber growth time range" value={timeFilter} onChange={handleFilterChange} options={GROWTH_RANGES} />
      }
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <AreaGradient id={`${gid}-subs`} color="var(--color-subscribers)" />
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="time" {...AXIS_PROPS} minTickGap={24} />
          <YAxis {...AXIS_PROPS} width={36} allowDecimals={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          <Area
            dataKey="subscribers"
            type="monotone"
            fill={`url(#${gid}-subs)`}
            stroke="var(--color-subscribers)"
            strokeWidth={2}
            stackId="a"
            dot={{ r: 2.5, strokeWidth: 0, fill: "var(--color-subscribers)" }}
            activeDot={{ r: 4 }}
          />
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
    </AnalyticsChartCard>
  )
}
