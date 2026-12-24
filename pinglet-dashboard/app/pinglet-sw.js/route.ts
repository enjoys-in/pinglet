import { readServerRuntimeConfig } from "@/lib/runtime-config"

/**
 * Same-origin service worker for the dashboard's own Pinglet widget.
 *
 * Browsers only register service workers from the page's origin, so the SDK's
 * `<api>/notifications/sw.js` cannot be registered directly from
 * pinglet.enjoys.in. This worker (data-sw-path="/pinglet-sw.js" on the SDK
 * script) pulls it in with importScripts(); the API injects its own origin as
 * PINGLET_API_BASE, so push events are still reported straight to the API.
 *
 * Built per request from the runtime environment (never at build time).
 */
export const dynamic = "force-dynamic"

export function GET() {
  const { BASE_URL } = readServerRuntimeConfig()
  const swUrl = JSON.stringify(`${BASE_URL}/api/v1/notifications/sw.js`).replace(/</g, "\\u003c")
  return new Response(`importScripts(${swUrl});\n`, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      // Browsers re-check workers on navigation; never serve a stale API URL.
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
