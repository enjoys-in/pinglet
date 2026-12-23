"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AlertCircle, CheckCircle2, Loader2, Mail, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { API } from "@/lib/api/handler"
import { useToast } from "@/hooks/use-toast"
import { AuthHeading, AuthIcon, AuthNote } from "../../auth/_components/auth-shell"

type Status = "verifying" | "verified" | "already_verified" | "invalid" | "no_token"

/**
 * Landing page for the link in the verification email:
 *   /verify-email?token=…&email=…
 * Lives outside /auth/* because the proxy redirects signed-in users away from
 * /auth/*, and the link is usually opened while signed in.
 */
export function VerifyEmailPage() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")
  const email = searchParams.get("email")
  const { toast } = useToast()

  const [status, setStatus] = useState<Status>(token && email ? "verifying" : "no_token")
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [alreadyVerifiedAccount, setAlreadyVerifiedAccount] = useState(false)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  // The token is single-use: never send it twice (React StrictMode runs effects twice in dev).
  const submitted = useRef(false)

  useEffect(() => {
    if (!token || !email || submitted.current) return
    submitted.current = true
    API.verifyEmail(token, email)
      .then(({ data }) => {
        const s = data?.result?.status
        setStatus(data?.success ? (s === "already_verified" ? "already_verified" : "verified") : "invalid")
      })
      .catch(() => setStatus("invalid"))
  }, [token, email])

  // Only decides which links/actions to show; never redirects on 401.
  useEffect(() => {
    let cancelled = false
    API.peekUserProfile()
      .then(({ data }) => {
        if (cancelled) return
        setSignedIn(!!data?.success)
        if (data?.success && data.result?.email_verified) setAlreadyVerifiedAccount(true)
      })
      .catch(() => !cancelled && setSignedIn(false))
    return () => {
      cancelled = true
    }
  }, [status])

  const handleResend = async () => {
    setResending(true)
    try {
      const { data } = await API.resendVerificationEmail()
      if (!data?.success) throw new Error(data?.message)
      setResent(true)
      toast({ title: "Verification email sent", description: data.message })
    } catch (e: any) {
      toast({
        title: "Could not resend",
        description: e?.response?.data?.message || e?.message || "Try again in a few minutes.",
        variant: "destructive",
      })
    } finally {
      setResending(false)
    }
  }

  const primaryLink = signedIn ? (
    <Button asChild className="h-10 w-full rounded-lg font-medium">
      <Link href="/u/dashboard">Go to dashboard</Link>
    </Button>
  ) : (
    <Button asChild className="h-10 w-full rounded-lg font-medium">
      <Link href="/auth/login">Sign in</Link>
    </Button>
  )

  if (status === "verifying") {
    return (
      <div>
        <AuthHeading
          icon={
            <AuthIcon>
              <Loader2 className="animate-spin" />
            </AuthIcon>
          }
          title="Verifying your email"
          subtitle="This only takes a moment."
        />
      </div>
    )
  }

  if (status === "verified" || status === "already_verified") {
    return (
      <div className="space-y-6">
        <AuthHeading
          icon={
            <AuthIcon tone="success">
              <CheckCircle2 />
            </AuthIcon>
          }
          title={status === "verified" ? "Email verified" : "Already verified"}
          subtitle={
            <>
              {email ? <span className="font-medium text-foreground">{email}</span> : "Your email address"}{" "}
              {status === "verified" ? "is now verified. Thanks for confirming!" : "was verified earlier. Nothing else to do."}
            </>
          }
        />
        {primaryLink}
      </div>
    )
  }

  const canResend = signedIn === true && !alreadyVerifiedAccount
  const isInvalid = status === "invalid"

  return (
    <div className="space-y-6">
      <AuthHeading
        icon={
          <AuthIcon tone={isInvalid ? "destructive" : "primary"}>
            {isInvalid ? <AlertCircle /> : <Mail />}
          </AuthIcon>
        }
        title={isInvalid ? "Link expired or invalid" : "Check your inbox"}
        subtitle={
          isInvalid
            ? "This verification link has expired, was already used, or is incomplete. Links are valid for 24 hours."
            : "We sent a verification link to your email address. Open it on this device to confirm your account."
        }
      />

      {alreadyVerifiedAccount && (
        <AuthNote>Your signed-in account is already verified, so there is nothing more to do.</AuthNote>
      )}

      {canResend && (
        <Button
          type="button"
          variant="outline"
          onClick={handleResend}
          disabled={resending || resent}
          className="h-10 w-full gap-2 rounded-lg font-medium"
        >
          {resending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          {resent ? "Email sent. Check your inbox" : resending ? "Sending..." : "Resend verification email"}
        </Button>
      )}

      {signedIn === false && (
        <AuthNote>
          Sign in to request a new link. Signing in doesn&apos;t require a verified email.
        </AuthNote>
      )}

      {primaryLink}
    </div>
  )
}
