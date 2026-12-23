import serverAxios from "@/lib/api/server.instance"
import type { NotificationPreferences, UserProfileResponse } from "@/lib/types"
import SettingsClient, { type PlanSummary } from "./_components/settings-client"

async function fetchSettingsData() {
  const [profileRes, planRes, prefsRes] = await Promise.allSettled([
    // Full user row: names, plan, email_verified, has_password
    serverAxios.get('/api/v1/auth/profile'),
    serverAxios.get('/api/v1/my-plan'),
    serverAxios.get('/api/v1/account/settings'),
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

export default async function SettingsPage() {
  const { profile, plan, preferences } = await fetchSettingsData()
  return <SettingsClient profile={profile} plan={plan} preferences={preferences} />
}
