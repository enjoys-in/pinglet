"use client"

import { DeliveryOverviewChart } from './_components/DeliveryOverviewChart'
import { EngagementRatesChart } from './_components/EngagementRatesChart'
import { NotificationTypesChart } from './_components/NotificationTypesChart'
import { ProjectSubscriberTrendsChart } from './_components/ProjectSubscriberTrendsChart'
import { RequestsOverviewChart } from './_components/RequestsOverviewChart'
import { SubscriberGrowthChart } from './_components/SubscriberGrowthChart'
import { Activity, CheckCircle2, Construction, Send, UserPlus } from 'lucide-react'
import { instance } from '@/lib/api/client.instance'
import { useCachedFetch } from '@/lib/use-cached-fetch'
import Loading from './loading'
import { PageHeader } from '@/components/dashboard/page-header'
import { StatCard } from '@/components/dashboard/stat-card'

async function fetchAnalyticsData() {
  const [delivery, engagement, types, growth, requests, trends] = await Promise.allSettled([
    instance.get('/api/v1/analytics/delivery-overview?filter=daily'),
    instance.get('/api/v1/analytics/engagement-rates?filter=daily'),
    instance.get('/api/v1/analytics/notification-types?filter=daily'),
    instance.get('/api/v1/analytics/subscriber-growth?filter=monthly'),
    instance.get('/api/v1/analytics/requests-overview?filter=daily'),
    instance.get('/api/v1/analytics/project-subscriber-trends?filter=daily'),
  ])

  return {
    delivery: delivery.status === 'fulfilled' ? delivery.value.data?.result : null,
    engagement: engagement.status === 'fulfilled' ? engagement.value.data?.result : null,
    types: types.status === 'fulfilled' ? types.value.data?.result : null,
    growth: growth.status === 'fulfilled' ? growth.value.data?.result : null,
    requests: requests.status === 'fulfilled' ? requests.value.data?.result : null,
    trends: trends.status === 'fulfilled' ? trends.value.data?.result : null,
  }
}

/** Sum a numeric field across the buckets already returned for the charts. */
function sumField(rows: unknown, key: string): number | null {
  if (!Array.isArray(rows)) return null
  return rows.reduce((acc, row) => acc + (Number((row as Record<string, unknown>)?.[key]) || 0), 0)
}

const fmt = (n: number | null) => (n === null ? '—' : n.toLocaleString())

type AnalyticsData = Awaited<ReturnType<typeof fetchAnalyticsData>>

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function AnalyticsPage() {
  const { data, version } = useCachedFetch('analytics', fetchAnalyticsData)
  if (!data) return <Loading />
  return <AnalyticsView key={version} data={data} />
}

function AnalyticsView({ data }: { data: AnalyticsData }) {
  const hasNoData = Object.values(data).every(v => v === null)

  // KPI row is derived from the same responses the charts use (no extra requests).
  const totalRequests = sumField(data.requests, 'requests')
  const totalSent = sumField(data.delivery, 'sent')
  const totalFailed = sumField(data.delivery, 'failed')
  const attempts = (totalSent ?? 0) + (totalFailed ?? 0)
  const deliveryRate = totalSent !== null && attempts > 0 ? (totalSent / attempts) * 100 : null
  const newSubscribers = sumField(data.growth, 'subscribers')

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <PageHeader
        eyebrow="Insights"
        title="Analytics"
        description="Delivery, engagement and audience growth across all of your projects."
      />

      {hasNoData && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm"
        >
          <Construction className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p className="text-foreground/90">
            <span className="font-semibold">Analytics is under development.</span>{" "}
            <span className="text-muted-foreground">Charts below will populate once the backend APIs are live.</span>
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Requests" value={fmt(totalRequests)} icon={Activity} tone="primary" hint="Daily view" />
        <StatCard label="Delivered" value={fmt(totalSent)} icon={Send} tone="info" hint="Daily view" />
        <StatCard
          label="Delivery rate"
          value={deliveryRate === null ? '—' : `${deliveryRate.toFixed(1)}%`}
          icon={CheckCircle2}
          tone={deliveryRate !== null && deliveryRate < 90 ? 'warning' : 'success'}
          hint={totalFailed ? `${totalFailed.toLocaleString()} failed` : 'Sent vs. failed'}
        />
        <StatCard label="New subscribers" value={fmt(newSubscribers)} icon={UserPlus} tone="success" hint="Monthly view" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <DeliveryOverviewChart initialData={data.delivery} />
        <EngagementRatesChart initialData={data.engagement} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <NotificationTypesChart initialData={data.types} />
        <SubscriberGrowthChart initialData={data.growth} />
      </div>

      <RequestsOverviewChart initialData={data.requests} />
      <ProjectSubscriberTrendsChart initialData={data.trends} />
    </div>
  )
}
