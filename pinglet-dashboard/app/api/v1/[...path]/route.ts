import type { NextRequest } from "next/server"
import { readServerRuntimeConfig } from "@/lib/runtime-config"

/**
 * Same-origin proxy for the Pinglet API: /api/v1/* → `${BASE_URL}/api/v1/*`.
 *
 * The browser only ever talks to the dashboard origin, so the httpOnly
 * access_token cookie the API sets is first-party here: SameSite=Lax works, and
 * proxy.ts / server components can read it. One catch-all route for every path.
 *
 * The real client IP is passed with a shared secret (DASHBOARD_PROXY_SECRET,
 * server-only — never put it in runtime config) so the API's IP rate limits
 * stay per user instead of per dashboard server.
 */
export const dynamic = "force-dynamic"

// Hop-by-hop and recomputed headers that must not be copied across the proxy.
const DROP_REQUEST = ["host", "connection", "keep-alive", "transfer-encoding", "upgrade", "content-length", "accept-encoding", "x-pinglet-proxy-secret", "x-pinglet-client-ip"]
// fetch() already decoded the body, so the original encoding/length no longer apply.
const DROP_RESPONSE = ["connection", "keep-alive", "transfer-encoding", "content-encoding", "content-length", "set-cookie"]

function clientIp(req: NextRequest): string | undefined {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || req.headers.get("x-real-ip")?.trim() || undefined
}

async function forward(req: NextRequest): Promise<Response> {
  const { BASE_URL } = readServerRuntimeConfig()
  if (!BASE_URL) {
    return Response.json({ success: false, result: null, message: "API is not configured (BASE_URL)." }, { status: 502 })
  }
  // Use the raw request URL (not [...path] params or nextUrl, which re-encode) so
  // path and query reach the API byte for byte.
  const incoming = new URL(req.url)
  const target = new URL(incoming.pathname + incoming.search, BASE_URL)

  const headers = new Headers(req.headers)
  for (const name of DROP_REQUEST) headers.delete(name)
  const ip = clientIp(req)
  const secret = process.env.DASHBOARD_PROXY_SECRET
  if (ip && secret) {
    headers.set("x-pinglet-proxy-secret", secret)
    headers.set("x-pinglet-client-ip", ip)
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD"
  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      // Required by fetch to stream a request body.
      ...(hasBody ? { duplex: "half" } : {}),
      redirect: "manual",
      signal: req.signal,
      cache: "no-store",
    } as RequestInit)
  } catch (error) {
    if (req.signal.aborted) return new Response(null, { status: 499 })
    console.error("[api-proxy] upstream request failed:", error)
    return Response.json({ success: false, result: null, message: "API is unreachable. Please try again." }, { status: 502 })
  }

  const out = new Headers(upstream.headers)
  for (const name of DROP_RESPONSE) out.delete(name)
  // Copy each Set-Cookie separately; a merged header would corrupt them.
  for (const cookie of upstream.headers.getSetCookie()) out.append("set-cookie", cookie)

  // Stream the body through (keeps SSE and large responses working).
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out })
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE, forward as HEAD, forward as OPTIONS }
