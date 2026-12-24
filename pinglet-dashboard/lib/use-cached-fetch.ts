"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Stale-while-revalidate data loading for dashboard pages.
 *
 * - Revisit: the last result renders instantly (memory, or sessionStorage after a
 *   reload), then refreshes in the background.
 * - First visit: `data` is undefined so the page shows its skeleton at once, instead
 *   of the navigation blocking on a server render.
 * - `version` changes only when fresh data differs from what is on screen; use it as
 *   a React `key` for children that copy props into state.
 *
 * Scoped to the browser tab (sessionStorage) and wiped on logout / session expiry
 * via clearCachedFetches(), so one user's data is never shown to another.
 */
const PREFIX = "pinglet:swr:"
const memory = new Map<string, unknown>()
const inflight = new Map<string, Promise<unknown>>()

function readCache<T>(key: string): T | undefined {
  if (memory.has(key)) return memory.get(key) as T
  if (typeof window === "undefined") return undefined
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key)
    if (raw === null) return undefined
    const value = JSON.parse(raw) as T
    memory.set(key, value)
    return value
  } catch {
    return undefined
  }
}

function writeCache(key: string, value: unknown) {
  memory.set(key, value)
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* quota / private mode: memory cache still works */
  }
}

/** Drops one cached entry (e.g. after a mutation the next visit must not show). */
export function invalidateCachedFetch(key: string) {
  memory.delete(key)
  try {
    window.sessionStorage.removeItem(PREFIX + key)
  } catch {
    /* ignore */
  }
}

/** Wipes every cached entry. Called on logout and when the session expires. */
export function clearCachedFetches() {
  memory.clear()
  inflight.clear()
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i)
      if (k?.startsWith(PREFIX)) window.sessionStorage.removeItem(k)
    }
  } catch {
    /* ignore */
  }
}

/** One request per key at a time, shared by every component asking for it. */
function load<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  let p = inflight.get(key) as Promise<T> | undefined
  if (!p) {
    p = fetcher().finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

const same = (a: unknown, b: unknown) => {
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

export function useCachedFetch<T>(key: string | null, fetcher: () => Promise<T>) {
  // Memory only on the first render: it is empty on a hard load (matching the server
  // HTML), and populated on client-side navigation (instant, no skeleton flash).
  const [state, setState] = useState<{ key: string | null; data?: T; error?: unknown; version: number }>(() => ({
    key,
    data: key && typeof window !== "undefined" ? (memory.get(key) as T | undefined) : undefined,
    version: 0,
  }))
  // Navigating between items (e.g. /webhooks/1 → /webhooks/2) must not show the old item.
  const current = state.key === key ? state : { key, data: undefined, error: undefined, version: state.version }
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const revalidate = useCallback(async () => {
    if (!key) return
    try {
      const fresh = await load(key, () => fetcherRef.current())
      writeCache(key, fresh)
      setState((s) =>
        s.key === key && s.data !== undefined && same(s.data, fresh)
          ? { ...s, error: undefined }
          : { key, data: fresh, version: s.version + 1 },
      )
    } catch (error) {
      // Keep showing cached data; only surface the error when there is nothing to show.
      setState((s) => (s.key === key && s.data !== undefined ? s : { key, data: undefined, error, version: s.version }))
    }
  }, [key])

  useEffect(() => {
    if (!key) return
    const cached = readCache<T>(key)
    setState((s) => {
      if (s.key === key && s.data !== undefined) return s
      return { key, data: cached, error: undefined, version: s.version + 1 }
    })
    void revalidate()
  }, [key, revalidate])

  return {
    data: current.data,
    error: current.error,
    isLoading: current.data === undefined && current.error === undefined,
    version: current.version,
    revalidate,
  }
}
