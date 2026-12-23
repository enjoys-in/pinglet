"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useToast } from "@/hooks/use-toast"
import { API } from "@/lib/api/handler"
import { useAuthStore } from "@/store/auth.store"
import { AuthHeading } from "./auth-shell"

export type AuthMode = "signin" | "signup"

const authSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

type AuthValues = z.infer<typeof authSchema>

const copy: Record<AuthMode, { title: string; subtitle: string; cta: string; busy: string }> = {
  signin: {
    title: "Welcome back",
    subtitle: "Sign in to your Pinglet account",
    cta: "Sign in",
    busy: "Signing in...",
  },
  signup: {
    title: "Create an account",
    subtitle: "Get started with Pinglet for free",
    cta: "Create account",
    busy: "Creating account...",
  },
}

function getErrorMessage(error: unknown) {
  if (typeof error === "object" && error && "response" in error) {
    const msg = (error as { response?: { data?: { message?: string } } }).response?.data?.message
    if (msg) return msg
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again."
}

/** Where to go after auth: a same-site /u/* path from ?next=, else the dashboard. */
function postAuthPath() {
  if (typeof window === "undefined") return "/u/dashboard"
  const next = new URLSearchParams(window.location.search).get("next")
  return next && next.startsWith("/u/") && !next.startsWith("//") ? next : "/u/dashboard"
}

export function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  )
}

/**
 * Shared sign-in / sign-up form. Login and register pages both render this,
 * so validation, error handling and Google OAuth live in one place.
 */
export function AuthForm({ mode }: { mode: AuthMode }) {
  const [showPassword, setShowPassword] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const { toast } = useToast()
  const { setUser } = useAuthStore()
  const router = useRouter()
  const text = copy[mode]

  const form = useForm<AuthValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { email: "", password: "" },
  })
  const isSubmitting = form.formState.isSubmitting

  const handleGoogleLogin = async () => {
    setGoogleLoading(true)
    try {
      const { data: res } = await API.startGoogleLogin()
      if (!res.success || !res.result?.redirect_uri) {
        throw new Error(res.message || "Google sign-in is unavailable right now")
      }
      window.location.assign(res.result.redirect_uri)
    } catch (error) {
      setGoogleLoading(false)
      toast({ title: "Google sign-in failed", description: getErrorMessage(error), variant: "destructive" })
    }
  }

  const onSubmit = async (values: AuthValues) => {
    try {
      const request = mode === "signin" ? API.handleLogin : API.handleRegister
      const { data: res } = await request(values)
      if (!res.success) throw new Error(res.message)
      setUser(res.result)
      toast({
        title: mode === "signin" ? "Login successful" : "Account created",
        description:
          mode === "signin"
            ? "Welcome back to Pinglet!"
            : "Welcome to Pinglet! We sent a link to verify your email address.",
      })
      router.push(postAuthPath())
      router.refresh()
    } catch (error) {
      toast({
        title: mode === "signin" ? "Login failed" : "Registration failed",
        description: getErrorMessage(error),
        variant: "destructive",
      })
    }
  }

  const busy = isSubmitting || googleLoading

  return (
    <div>
      <AuthHeading title={text.title} subtitle={text.subtitle} />

      <Button variant="outline" className="h-10 w-full rounded-lg bg-card" type="button" onClick={handleGoogleLogin} disabled={busy}>
        {googleLoading ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
        Continue with Google
      </Button>

      <div className="my-6 flex items-center gap-3" role="separator" aria-label="or">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">or with email</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-medium">Email</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input type="email" autoComplete="email" placeholder="you@example.com" className="h-10 rounded-lg pl-10" {...field} />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel className="text-sm font-medium">Password</FormLabel>
                  {mode === "signin" && (
                    <Link href="/forgot-password" className="text-xs font-medium text-primary underline-offset-4 hover:underline">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <FormControl>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      placeholder={mode === "signin" ? "Enter your password" : "At least 8 characters"}
                      className="h-10 rounded-lg pl-10 pr-10"
                      {...field}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="h-10 w-full rounded-lg font-medium" disabled={busy}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" />
                {text.busy}
              </>
            ) : (
              <>
                {text.cta}
                <ArrowRight />
              </>
            )}
          </Button>
        </form>
      </Form>

      <p className="mt-8 text-sm text-muted-foreground">
        {mode === "signin" ? (
          <>
            Don&apos;t have an account?{" "}
            <Link href="/auth/register" className="font-medium text-primary underline-offset-4 hover:underline">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/auth/login" className="font-medium text-primary underline-offset-4 hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>

      {mode === "signup" && (
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          By creating an account you agree to our{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</Link> and{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
        </p>
      )}
    </div>
  )
}
