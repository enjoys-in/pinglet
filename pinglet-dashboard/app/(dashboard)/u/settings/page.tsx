"use client"

import { instance } from "@/lib/api/client.instance"
import { useCachedFetch } from "@/lib/use-cached-fetch"
import type { NotificationPreferences, UserProfileResponse } from "@/lib/types"
import SettingsClient, { type PlanSummary } from "./_components/settings-client"
import Loading from "./loading"

async function fetchSettingsData() {
  const [profileRes, planRes, prefsRes] = await Promise.allSettled([
    // Full user row: names, plan, email_verified, has_password
    instance.get('/api/v1/auth/profile'),
    instance.get('/api/v1/my-plan'),
    instance.get('/api/v1/account/settings'),
  ])
  const profile = profileRes.status === 'fulfilled' && profileRes.value.data?.success
    ? (profileRes.value.data.result as UserProfileResponse)
    : null
  const plan = planRes.status === 'fulfilled' && planRes.value.data?.success
    ? (planRes.value.data.result as PlanSummary)
    : null
  const preferences = prefsRes.status === 'fulfilled' && prefsRes.value.data?.success
    ? (prefsRes.value.data.result as NotificationPreferences)
    : null
  return { profile, plan, preferences }
}

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function SettingsPage() {
  const { data, version } = useCachedFetch("settings", fetchSettingsData)
  if (!data) return <Loading />
  return <SettingsClient key={version} profile={data.profile} plan={data.plan} preferences={data.preferences} />
}
