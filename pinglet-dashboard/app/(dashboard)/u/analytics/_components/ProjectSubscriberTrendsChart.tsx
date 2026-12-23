"use client"

import { useState, useCallback, useMemo, useId } from "react"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts"
import { FolderKanban } from "lucide-react"
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, type ChartConfig } from "@/components/ui/chart"
import { API } from "@/lib/api/handler"
import { fillTimeBuckets } from "@/lib/helper"
import { AXIS_PROPS, AnalyticsChartCard, AreaGradient, RangeSelect } from "./chart-shell"

const defaultColors = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
]

interface ProjectMeta {
  key: string
  label: string
}

interface Props {
  initialData: {
    projects?: ProjectMeta[]
    data?: Array<Record<string, any>>
  } | null
}

export function ProjectSubscriberTrendsChart({ initialData }: Props) {
  const [timeFilter, setTimeFilter] = useState("daily")
  const [rawData, setRawData] = useState(initialData)
  const [loading, setLoading] = useState(false)
  const gid = useId().replace(/:/g, "")

  const projects = rawData?.projects ?? []
  const data = fillTimeBuckets(rawData?.data ?? [], timeFilter)

  const chartConfig = useMemo(() => {
    const cfg: ChartConfig = {}
    projects.forEach((p, i) => {
      cfg[p.key] = { label: p.label, color: defaultColors[i % defaultColors.length] }
    })
    return cfg
  }, [projects])

  const handleFilterChange = useCallback(async (filter: string) => {
    setTimeFilter(filter)
    setLoading(true)
    try {
      const res = await API.getProjectSubscriberTrends(filter)
      setRawData(res.data?.result ?? null)
    } catch {
      setRawData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <AnalyticsChartCard
      title="Project subscriber trends"
      description="Compare subscriber activity across projects"
      icon={FolderKanban}
      height={320}
      loading={loading}
      empty={data.length === 0}
      actions={<RangeSelect label="Project subscriber trends time range" value={timeFilter} onChange={handleFilterChange} />}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-full w-full">
        <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            {projects.map((p, i) => (
              <AreaGradient key={p.key} id={`${gid}-p${i}`} color={`var(--color-${p.key})`} />
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="time" {...AXIS_PROPS} minTickGap={24} />
          <YAxis {...AXIS_PROPS} width={36} allowDecimals={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
          {projects.map((p, i) => (
            <Area
              key={p.key}
              dataKey={p.key}
              type="monotone"
              fill={`url(#${gid}-p${i})`}
              strokeWidth={2}
              stroke={`var(--color-${p.key})`}
              stackId={String.fromCharCode(97 + i)}
            />
          ))}
          <ChartLegend content={<ChartLegendContent />} />
        </AreaChart>
      </ChartContainer>
    </AnalyticsChartCard>
  )
}
