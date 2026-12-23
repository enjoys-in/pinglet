export interface AllWebsitesResponse {
  id: number
  name: string
  tags: string[]
  domain: string
  is_active: boolean
  created_at: string
  updated_at: string
  deleted_at: any
  /** Public VAPID key only — the dashboard must never keep or show the private key. */
  pinglet_id?: { publicKey: string } | null
}

/**
 * GET /websites currently returns the full entity, including pinglet_id.privateKey.
 * Strip everything except the public key before it reaches React state or IndexedDB.
 */
export function sanitizeWebsite<T extends Record<string, any>>(website: T): AllWebsitesResponse {
  const { pinglet_id, ...rest } = (website ?? {}) as Record<string, any>
  return {
    ...(rest as AllWebsitesResponse),
    tags: Array.isArray(rest.tags) ? rest.tags : [],
    pinglet_id: pinglet_id?.publicKey ? { publicKey: String(pinglet_id.publicKey) } : null,
  }
}
