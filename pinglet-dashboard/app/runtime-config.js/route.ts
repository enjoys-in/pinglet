import { readServerRuntimeConfig } from "@/lib/runtime-config"

// Evaluated per request from the live environment — never at build time.
export const dynamic = "force-dynamic"

export function GET() {
  const json = JSON.stringify(readServerRuntimeConfig())
    // Safe to embed in a <script>: no "</script>" or line-separator breakouts.
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
  return new Response(`window.__PINGLET_CONFIG__=Object.freeze(${json});`, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
