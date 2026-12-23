import { getRuntimeConfig } from "@/lib/runtime-config"

/**
 * App config backed by runtime configuration (see lib/runtime-config.ts).
 * Getters resolve lazily, so values come from the live environment on the
 * server and from window.__PINGLET_CONFIG__ in the browser.
 */
const rc = () => getRuntimeConfig()

export const __config = Object.freeze({
  get ENCRYPTION_KEY() {
    return rc().ENCRYPTION_KEY
  },
  APP: Object.freeze({
    get APP_URL() {
      return rc().APP_URL
    },
    get BASE_URL() {
      return rc().BASE_URL
    },
    get API_URL() {
      return `${rc().BASE_URL}/api/v1`
    },
    get APP_SECRET() {
      return rc().APP_SECRET
    },
    get APP_ENV() {
      return rc().APP_ENV
    },
    get API_KEY() {
      return rc().API_KEY
    },
  }),
  get NOTIFICATIONS_API_URL() {
    return rc().NOTIFICATIONS_API_URL
  },
  get CDN_URL() {
    return rc().CDN_URL
  },
})
