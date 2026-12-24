"use client"

import { instance } from "@/lib/api/client.instance"
import { useCachedFetch } from "@/lib/use-cached-fetch"
import DashboardClient from "./_components/dashboard-client"
import Loading from "./loading"

async function fetchDashboardData() {
  const [statsRes, notifChartRes, ratesChartRes, subscribersRes, recentRes] = await Promise.allSettled([
    instance.get('/api/v1/dashboard/stats'),
    instance.get('/api/v1/dashboard/notifications-chart?period=weekly'),
    instance.get('/api/v1/dashboard/rates-chart?period=weekly'),
    instance.get('/api/v1/dashboard/subscribers?limit=10'),
    instance.get('/api/v1/dashboard/recent-notifications?limit=10'),
  ])

  const recent = recentRes.status === 'fulfilled' && recentRes.value.data?.success
    ? recentRes.value.data?.result
    : null

  return {
    stats: statsRes.status === 'fulfilled' ? statsRes.value.data?.result : null,
    notificationChart: notifChartRes.status === 'fulfilled' ? notifChartRes.value.data?.result : [],
    ratesChart: ratesChartRes.status === 'fulfilled' ? ratesChartRes.value.data?.result : [],
    subscribers: subscribersRes.status === 'fulfilled' ? subscribersRes.value.data?.result : [],
    // null => let the client card fetch it itself
    recentNotifications: Array.isArray(recent) ? recent : null,
  }
}

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function DashboardPage() {
  const { data, version } = useCachedFetch("dashboard", fetchDashboardData)
  if (!data) return <Loading />
  return <DashboardClient key={version} initialData={data} />
}
