"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { User, Shield, Bell, Loader2, Mail } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { FormSection, Field } from "@/components/dashboard/form-section"
import { PropertyList } from "@/components/dashboard/property-list"
import { API } from "@/lib/api/handler"
import { useAuthStore } from "@/store/auth.store"
import { useToast } from "@/hooks/use-toast"

/** GET /auth/profile returns the decoded JWT — there is no name/avatar. */
export interface Profile {
  id: number
  email: string
  iat?: number
  exp?: number
}

interface UsageEntry {
  current: number
  max: number
}

/** GET /my-plan (plan.service getUserPlanSummary) */
export interface PlanSummary {
  plan: string
  limits?: Record<string, unknown>
  usage?: {
    widgets?: UsageEntry
    webhooks?: UsageEntry
    notifications_this_month?: UsageEntry
    projects?: UsageEntry
  }
}

const USAGE_LABELS: Record<string, string> = {
  projects: "Projects",
  notifications_this_month: "Notifications this month",
  webhooks: "Webhooks",
  widgets: "Widgets",
}

function ComingSoon({ children, label = "Coming soon" }: { children: React.ReactNode; label?: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* span wrapper so the tooltip still works on disabled controls */}
          <span tabIndex={0} className="inline-flex cursor-not-allowed">{children}</span>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

const SoonBadge = () => (
  <Badge variant="muted" className="text-[10px] font-medium">Coming soon</Badge>
)

export default function SettingsClient({ profile, plan }: { profile: Profile | null; plan?: PlanSummary | null }) {
  const user = useAuthStore((s) => s.user)
  const { toast } = useToast()
  const email = profile?.email ?? user?.email ?? ""
  const accountId = profile?.id ?? user?.id
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(" ")
  const planName = plan?.plan ? plan.plan.charAt(0).toUpperCase() + plan.plan.slice(1) : null
  const sessionExpires = profile?.exp ? new Date(profile.exp * 1000) : null

  const [sendingReset, setSendingReset] = useState(false)

  const handleSendReset = async () => {
    if (!email) return
    setSendingReset(true)
    try {
      const { data } = await API.forgetPassword(email)
      if (!data?.success) throw new Error(data?.message || "Could not send reset email")
      toast({ title: "Reset email sent", description: `Check ${email} for a link to set a new password.` })
    } catch (e: any) {
      toast({
        title: "Could not send reset email",
        description: e?.response?.data?.message || e?.message,
        variant: "destructive",
      })
    } finally {
      setSendingReset(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Manage your account, plan usage and security."
        actions={planName ? <Badge variant="soft">{planName} plan</Badge> : undefined}
      />

      <Tabs defaultValue="profile" className="w-full">
        <TabsList>
          <TabsTrigger value="profile" className="gap-2">
            <User className="h-4 w-4" /> Profile
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" /> Notifications
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <Shield className="h-4 w-4" /> Security
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="mt-6 space-y-8">
          <FormSection
            title={<span className="flex items-center gap-2">Profile <SoonBadge /></span>}
            description="Your sign-in details. Profile editing is not available yet."
          >
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft font-display text-xl font-semibold text-primary"
                aria-hidden
              >
                {(displayName || email || "?").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{displayName || email || "Unknown user"}</p>
                {displayName && <p className="truncate text-xs text-muted-foreground">{email}</p>}
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Display name" htmlFor="name" description="Profile editing is not available yet">
                <ComingSoon label="Editing your profile is coming soon">
                  <Input
                    id="name"
                    value={displayName}
                    disabled
                    placeholder="Not set"
                    className="pointer-events-none bg-muted/40"
                  />
                </ComingSoon>
              </Field>
              <Field label="Email address" htmlFor="email" description="Email cannot be changed">
                <Input id="email" value={email} disabled className="bg-muted/40" />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Account" description="Your account details and current plan usage.">
            <PropertyList
              items={[
                { label: "Account ID", value: accountId ?? "—", mono: true },
                { label: "Plan", value: planName ?? "—" },
                { label: "Session expires", value: sessionExpires ? sessionExpires.toLocaleString() : "—" },
              ]}
            />

            {plan?.usage && (
              <div className="space-y-4 border-t pt-5">
                <p className="eyebrow">Usage</p>
                {Object.entries(plan.usage).map(([key, entry]) => {
                  if (!entry) return null
                  const unlimited = entry.max < 0
                  const pct = unlimited || entry.max === 0 ? 0 : Math.min(100, Math.round((entry.current / entry.max) * 100))
                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-muted-foreground">{USAGE_LABELS[key] ?? key}</span>
                        <span className="numeric font-medium text-foreground">
                          {entry.current.toLocaleString()} / {unlimited ? "Unlimited" : entry.max.toLocaleString()}
                        </span>
                      </div>
                      {!unlimited && (
                        <Progress
                          value={pct}
                          className="h-1.5"
                          aria-label={`${USAGE_LABELS[key] ?? key} usage`}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </FormSection>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="mt-6 space-y-8">
          <FormSection
            title={<span className="flex items-center gap-2">Notification preferences <SoonBadge /></span>}
            description="Choose how you want to be notified."
          >
            <div className="divide-y">
              {[
                { title: "Email Notifications", desc: "Receive alerts and updates via email" },
                { title: "Push Notifications", desc: "Browser push for real-time alerts" },
                { title: "Weekly Digest", desc: "Summary of analytics every Monday" },
              ].map((pref) => (
                <div key={pref.title} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-foreground">{pref.title}</p>
                    <p className="text-xs text-muted-foreground">{pref.desc}</p>
                  </div>
                  <ComingSoon label="Notification preferences are coming soon">
                    <Switch checked={false} disabled aria-label={pref.title} />
                  </ComingSoon>
                </div>
              ))}
            </div>
          </FormSection>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="mt-6 space-y-8">
          <FormSection
            title="Password"
            description="Changing your password in-app is coming soon. You can reset it by email right now."
          >
            <div className="flex flex-col justify-between gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-foreground">Reset password by email</p>
                <p className="text-xs text-muted-foreground">We&apos;ll send a reset link to {email || "your email"}</p>
              </div>
              <Button variant="outline" onClick={handleSendReset} disabled={!email || sendingReset} className="gap-2">
                {sendingReset ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                {sendingReset ? "Sending..." : "Send reset link"}
              </Button>
            </div>

            <div className="space-y-4 opacity-60">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">Change password</p>
                <SoonBadge />
              </div>
              <Field label="Current password" htmlFor="current-password">
                <Input id="current-password" type="password" placeholder="••••••••" disabled className="bg-muted/40" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" htmlFor="new-password">
                  <Input id="new-password" type="password" placeholder="••••••••" disabled className="bg-muted/40" />
                </Field>
                <Field label="Confirm password" htmlFor="confirm-password">
                  <Input id="confirm-password" type="password" placeholder="••••••••" disabled className="bg-muted/40" />
                </Field>
              </div>
            </div>
            <div className="flex justify-end border-t pt-4">
              <ComingSoon label="Changing your password in-app is coming soon">
                <Button variant="outline" disabled>Update password</Button>
              </ComingSoon>
            </div>
          </FormSection>

          <section className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
            <div className="space-y-1 lg:pt-1">
              <h2 className="text-sm font-semibold tracking-tight text-destructive">Danger zone</h2>
              <p className="text-[13px] leading-relaxed text-muted-foreground">Irreversible actions for your account.</p>
            </div>
            <div className="panel border-destructive/30 p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-foreground">Delete account <SoonBadge /></p>
                  <p className="text-xs text-muted-foreground">Self-service deletion isn&apos;t available yet — contact support to delete your account</p>
                </div>
                <ComingSoon label="Self-service account deletion is coming soon">
                  <Button variant="destructive" size="sm" disabled>Delete account</Button>
                </ComingSoon>
              </div>
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  )
}
