"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { API } from "@/lib/api/handler"
import { useAuthStore } from "@/store/auth.store"
import { AuthHeading, AuthIcon } from "../_components/auth-shell"

/**
 * Google redirects here (API env GOOGLE_CALLBACK_URL) with ?code&state. We hand both to
 * the API, which verifies state + id_token and sets the session cookie.
 */
function GoogleCallback() {
  const params = useSearchParams()
  const router = useRouter()
  const { setUser } = useAuthStore()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    // Codes are single-use: guard against React strict-mode double effects.
    if (started.current) return
    started.current = true

    const code = params.get("code")
    const state = params.get("state")
    const googleError = params.get("error")
    if (googleError || !code || !state) {
      setError(googleError === "access_denied" ? "Google sign-in was cancelled." : "Missing sign-in details from Google.")
      return
    }
    API.completeGoogleLogin(code, state)
      .then(({ data: res }) => {
        if (!res.success) throw new Error(res.message)
        setUser(res.result)
        router.replace("/u/dashboard")
        router.refresh()
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Google sign-in failed.")
      })
  }, [params, router, setUser])

  if (error) {
    return (
      <div role="alert">
        <AuthHeading
          icon={
            <AuthIcon tone="destructive">
              <AlertCircle />
            </AuthIcon>
          }
          title="Couldn't sign you in"
          subtitle={error}
        />
        <Button asChild className="h-10 w-full rounded-lg">
          <Link href="/auth/login">Back to sign in</Link>
        </Button>
      </div>
    )
  }

  return <CallbackLoading />
}

function CallbackLoading() {
  return (
    <div role="status" aria-live="polite">
      <AuthHeading
        icon={
          <AuthIcon>
            <Loader2 className="animate-spin" />
          </AuthIcon>
        }
        title="Signing you in"
        subtitle="Finishing Google sign-in. This only takes a moment…"
      />
      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
      </div>
    </div>
  )
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<CallbackLoading />}>
      <GoogleCallback />
    </Suspense>
  )
}
