/**
 * Runtime configuration — read from the server's environment when the process
 * runs (docker run --env-file .env), NOT inlined at build time. One image works
 * in every environment.
 *
 * - Server (SSR, route handlers, server actions): reads process.env directly.
 * - Browser: reads window.__PINGLET_CONFIG__, injected by /runtime-config.js
 *   (app/runtime-config.js/route.ts) via a beforeInteractive <Script> in the root layout.
 *
 * Variable names are unprefixed (APP_ENV, BASE_URL, …). Legacy NEXT_PUBLIC_* names
 * are still read as a fallback so existing .env files keep working.
 *
 * NOTE: everything here is delivered to the browser. API_KEY / APP_SECRET are
 * client identifiers for the API gateway, not user secrets — real auth is the
 * httpOnly JWT cookie. Never add true secrets to this object.
 */
export interface PublicRuntimeConfig {
  APP_ENV: string
  /** Pinglet API origin, e.g. https://api.example.com */
  BASE_URL: string
  /** Dashboard origin. */
  APP_URL: string
  API_KEY: string
  APP_SECRET: string
  ENCRYPTION_KEY: string
  NOTIFICATIONS_API_URL: string
  CDN_URL: string
  SITE_URL: string
}

declare global {
  interface Window {
    __PINGLET_CONFIG__?: PublicRuntimeConfig
  }
}

/** Dynamic key access so the bundler never inlines a build-time value. */
function env(name: string): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined
  const value = process.env[name] ?? process.env[`NEXT_PUBLIC_${name}`]
  return value === undefined || value === "" ? undefined : value
}

const trimSlash = (v: string) => v.replace(/\/+$/, "")

/** Builds the config from the current process environment (server only). */
export function readServerRuntimeConfig(): PublicRuntimeConfig {
  const APP_ENV = env("APP_ENV") ?? "DEV"
  const isDev = APP_ENV === "DEV"
  // Same rule as before: DEV always talks to the local API; other envs use BASE_URL.
  const BASE_URL = trimSlash(isDev ? "http://localhost:8888" : env("BASE_URL") ?? "")
  const APP_URL = trimSlash(env("APP_URL") ?? (isDev ? "http://localhost:3000" : "https://pinglet.enjoys.in"))
  return {
    APP_ENV,
    BASE_URL,
    APP_URL,
    API_KEY: env("API_KEY") ?? "",
    APP_SECRET: env("APP_SECRET") ?? "",
    ENCRYPTION_KEY: env("ENCRYPTION_KEY") ?? "",
    NOTIFICATIONS_API_URL: env("NOTIFICATIONS_API_URL") ?? `${BASE_URL}/api/v1/notifications`,
    CDN_URL: env("CDN_URL") ?? `${BASE_URL}/api/v1/public/scripts/v0.0.3/pinglet-sse.js`,
    SITE_URL: trimSlash(env("SITE_URL") ?? "https://pinglet.enjoys.in"),
  }
}

let warned = false

/** Current config for whichever side we're running on. */
export function getRuntimeConfig(): PublicRuntimeConfig {
  if (typeof window === "undefined") return readServerRuntimeConfig()
  const injected = window.__PINGLET_CONFIG__
  if (injected) return injected
  if (!warned) {
    warned = true
    console.error("[pinglet] window.__PINGLET_CONFIG__ missing — /runtime-config.js did not load; using defaults.")
  }
  return readServerRuntimeConfig()
}
