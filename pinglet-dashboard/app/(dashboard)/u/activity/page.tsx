"use client"

import { useCachedFetch } from "@/lib/use-cached-fetch"
import { fetchProjectsList, PROJECTS_LIST_KEY } from "../_lib/page-data"
import { ActivityClient } from "./_components/activity-client"
import Loading from "./loading"

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function ActivityPage() {
  const { data, version } = useCachedFetch(PROJECTS_LIST_KEY, fetchProjectsList)
  if (!data) return <Loading />
  return <ActivityClient key={version} projects={data} />
}
