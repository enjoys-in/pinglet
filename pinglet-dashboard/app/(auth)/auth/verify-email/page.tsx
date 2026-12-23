import { redirect } from "next/navigation"

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/**
 * Legacy/alias URL. The real page is /verify-email: the proxy redirects
 * signed-in users away from /auth/*, which would swallow the token for anyone
 * who opens the email link while signed in. Signed-out visitors reach this
 * route and are forwarded with the query string intact.
 */
export default async function LegacyVerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) value.forEach((v) => query.append(key, v))
    else if (value !== undefined) query.set(key, value)
  }
  const qs = query.toString()
  redirect(qs ? `/verify-email?${qs}` : "/verify-email")
}
