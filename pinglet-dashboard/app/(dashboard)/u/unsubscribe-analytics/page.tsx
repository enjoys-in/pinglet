"use client"

import { instance } from "@/lib/api/client.instance"
import { useCachedFetch } from "@/lib/use-cached-fetch"
import { UnsubscribeClient } from "./_components/unsubscribe-client"
import Loading from "./loading"

async function fetchUnsubscribeData() {
  const [projectsRes, summaryRes] = await Promise.allSettled([
    instance.get('/api/v1/projects'),
    instance.get('/api/v1/unsubscribe-analytics/summary'),
  ])

  return {
    projects: projectsRes.status === 'fulfilled' ? projectsRes.value.data?.result : [],
    summary: summaryRes.status === 'fulfilled' ? summaryRes.value.data?.result : null,
  }
}

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function UnsubscribeAnalyticsPage() {
  const { data, version } = useCachedFetch("unsubscribe-analytics", fetchUnsubscribeData)
  if (!data) return <Loading />
  return <UnsubscribeClient key={version} projects={data.projects} summary={data.summary} />
}
