"use client"

import { useCachedFetch } from "@/lib/use-cached-fetch"
import { fetchProjectsList, PROJECTS_LIST_KEY } from "../_lib/page-data"
import { SessionsClient } from "./_components/sessions-client"
import Loading from "./loading"

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function SessionsPage() {
  const { data, version } = useCachedFetch(PROJECTS_LIST_KEY, fetchProjectsList)
  if (!data) return <Loading />
  return <SessionsClient key={version} projects={data} />
}
