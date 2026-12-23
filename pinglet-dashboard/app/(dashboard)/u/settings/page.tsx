import serverAxios from "@/lib/api/server.instance"
import SettingsClient, { type PlanSummary, type Profile } from "./_components/settings-client"

async function fetchSettingsData() {
  const [profileRes, planRes] = await Promise.allSettled([
    // Returns the decoded JWT: { id, email, iat, exp }
    serverAxios.get('/api/v1/auth/profile'),
    serverAxios.get('/api/v1/my-plan'),
  ])
  const profile = profileRes.status === 'fulfilled' && profileRes.value.data?.success
    ? (profileRes.value.data.result as Profile)
    : null
  const plan = planRes.status === 'fulfilled' && planRes.value.data?.success
    ? (planRes.value.data.result as PlanSummary)
    : null
  return { profile, plan }
}

export default async function SettingsPage() {
  const { profile, plan } = await fetchSettingsData()
  return <SettingsClient profile={profile} plan={plan} />
}
