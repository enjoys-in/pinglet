import { redirect } from "next/navigation"

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** Legacy URL. Keeps old links working by forwarding to /forgot-password with the query string intact. */
export default async function LegacyForgetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) value.forEach((v) => query.append(key, v))
    else if (value !== undefined) query.set(key, value)
  }
  const qs = query.toString()
  redirect(qs ? `/forgot-password?${qs}` : "/forgot-password")
}
