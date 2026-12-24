"use client"

import { useCallback } from "react"
import { API } from "@/lib/api/handler"
import { useAuthStore } from "@/store/auth.store"
import { LogoutUser } from "../server-actions/handleLogoutUser"
import { clearCachedFetches } from "@/lib/use-cached-fetch"

/**
 * Logs out everywhere the session cookie can live: the API (clears its
 * httpOnly cookie) and the dashboard origin (server action), then hard-navigates
 * so no protected client state survives.
 */
export function useLogout() {
  const setUser = useAuthStore((s) => s.setUser)
  return useCallback(async () => {
    await Promise.allSettled([API.handleLogout(), LogoutUser()])
    setUser(null)
    clearCachedFetches()
    window.location.href = "/auth/login"
  }, [setUser])
}
