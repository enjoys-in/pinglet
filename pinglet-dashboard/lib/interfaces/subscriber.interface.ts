/**
 * Dashboard-safe subscriber row (GET /api/v1/get-my-subscriptions).
 * The API never returns push `keys` (p256dh/auth) or the full endpoint.
 */
export interface SubscriberRow {
  id: number
  project_id: string
  /** Shortened endpoint: `host/…last8`. */
  endpoint: string
  /** FCM | Mozilla | WNS | Apple | <host> | Unknown */
  push_service: string
  browser: string
  os: string
  device_type: "Mobile" | "Tablet" | "Desktop" | "Unknown" | string
  user_agent: string | null
  expiration_time: string | null
  subscribed_at: string
  updated_at: string
}

export interface SubscriberListResponse {
  items: SubscriberRow[]
  /** Total rows for the current filter. */
  total: number
  limit: number
  offset: number
  /** Subscriber count per owned project (unfiltered). */
  counts: Array<{ project_id: string; count: number }>
}
