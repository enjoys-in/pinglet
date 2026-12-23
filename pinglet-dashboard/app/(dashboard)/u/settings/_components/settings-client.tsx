"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { User, Shield, Bell, Loader2, Mail, LogOut, KeyRound, Trash2, RefreshCw } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { FormSection, Field, FormFooter } from "@/components/dashboard/form-section"
import { SectionCard } from "@/components/dashboard/section-card"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyList } from "@/components/dashboard/property-list"
import { API } from "@/lib/api/handler"
import type { NotificationPreferences, UserProfileResponse } from "@/lib/types"
import { useAuthStore } from "@/store/auth.store"
import { useToast } from "@/hooks/use-toast"
import { LogoutUser } from "@/components/server-actions/handleLogoutUser"

/** GET /auth/profile */
export type Profile = UserProfileResponse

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

const NAME_MAX = 100
const PASSWORD_MIN = 8

const DEFAULT_PREFERENCES: NotificationPreferences = {
  is_notification_enabled: true,
  email_weekly_report: false,
  email_on_quota_warning: true,
  email_on_webhook_failure: true,
}

const PREFERENCE_ROWS: { key: Exclude<keyof NotificationPreferences, "is_notification_enabled">; title: string; desc: string }[] = [
  { key: "email_on_quota_warning", title: "Quota warnings", desc: "Email me when a plan limit is close to being reached" },
  { key: "email_on_webhook_failure", title: "Webhook failures", desc: "Email me when webhook deliveries keep failing" },
  { key: "email_weekly_report", title: "Weekly report", desc: "A summary of delivery and engagement every week" },
]

const errorMessage = (e: any, fallback: string) => e?.response?.data?.message || e?.message || fallback

/** Signs out locally (dashboard cookie + store) and hard-navigates to the login page. */
async function leaveToLogin(setUser: (u: null) => void) {
  await LogoutUser().catch(() => false)
  setUser(null)
  window.location.href = "/auth/login"
}

export default function SettingsClient({
  profile: initialProfile,
  plan,
  preferences: initialPreferences,
}: {
  profile: Profile | null
  plan?: PlanSummary | null
  preferences?: NotificationPreferences | null
}) {
  const storeUser = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const { toast } = useToast()

  const [profile, setProfile] = useState<Profile | null>(initialProfile)
  const email = profile?.email ?? storeUser?.email ?? ""
  const accountId = profile?.id ?? storeUser?.id
  const hasPassword = profile?.has_password ?? true
  const emailVerified = !!profile?.email_verified
  const planName = plan?.plan ? plan.plan.charAt(0).toUpperCase() + plan.plan.slice(1) : null
  const memberSince = profile?.created_at ? new Date(profile.created_at) : null

  // ── Profile ──
  const [firstName, setFirstName] = useState(profile?.first_name ?? "")
  const [lastName, setLastName] = useState(profile?.last_name ?? "")
  const [savingProfile, setSavingProfile] = useState(false)
  const profileDirty =
    firstName.trim() !== (profile?.first_name ?? "") || lastName.trim() !== (profile?.last_name ?? "")
  const displayName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ")

  const handleSaveProfile = async () => {
    setSavingProfile(true)
    try {
      const { data } = await API.updateProfile({ first_name: firstName.trim(), last_name: lastName.trim() })
      if (!data?.success) throw new Error(data?.message)
      setProfile(data.result)
      setFirstName(data.result.first_name ?? "")
      setLastName(data.result.last_name ?? "")
      setUser({ ...(storeUser ?? {}), ...data.result })
      toast({ title: "Profile updated" })
    } catch (e: any) {
      toast({ title: "Could not update profile", description: errorMessage(e, "Try again."), variant: "destructive" })
    } finally {
      setSavingProfile(false)
    }
  }

  // ── Email verification ──
  const [resending, setResending] = useState(false)
  const handleResendVerification = async () => {
    setResending(true)
    try {
      const { data } = await API.resendVerificationEmail()
      if (!data?.success) throw new Error(data?.message)
      if (data.result?.status === "already_verified" && profile) {
        setProfile({ ...profile, email_verified: true })
      }
      toast({ title: "Verification email sent", description: data.message })
    } catch (e: any) {
      toast({ title: "Could not send verification email", description: errorMessage(e, "Try again later."), variant: "destructive" })
    } finally {
      setResending(false)
    }
  }

  // ── Notification preferences ──
  const [prefs, setPrefs] = useState<NotificationPreferences>(initialPreferences ?? DEFAULT_PREFERENCES)
  const [savingPref, setSavingPref] = useState<keyof NotificationPreferences | null>(null)
  const prefsLoaded = !!initialPreferences

  const togglePreference = async (key: keyof NotificationPreferences, value: boolean) => {
    const previous = prefs
    setPrefs({ ...prefs, [key]: value }) // optimistic
    setSavingPref(key)
    try {
      const { data } = await API.updateAccountSettings({ [key]: value })
      if (!data?.success) throw new Error(data?.message)
      setPrefs(data.result)
    } catch (e: any) {
      setPrefs(previous)
      toast({ title: "Could not save preference", description: errorMessage(e, "Try again."), variant: "destructive" })
    } finally {
      setSavingPref(null)
    }
  }

  // ── Password ──
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)
  const passwordError = useMemo(() => {
    if (!newPassword && !confirmPassword) return null
    if (newPassword.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`
    if (confirmPassword && newPassword !== confirmPassword) return "Passwords do not match"
    return null
  }, [newPassword, confirmPassword])
  const canSubmitPassword =
    !savingPassword &&
    newPassword.length >= PASSWORD_MIN &&
    newPassword === confirmPassword &&
    (!hasPassword || currentPassword.length > 0)

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmitPassword) return
    setSavingPassword(true)
    try {
      const { data } = await API.changePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      })
      if (!data?.success) throw new Error(data?.message)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      if (profile) setProfile({ ...profile, has_password: true })
      toast({
        title: hasPassword ? "Password changed" : "Password set",
        description: "Other devices have been signed out.",
      })
    } catch (e: any) {
      toast({ title: "Could not update password", description: errorMessage(e, "Try again."), variant: "destructive" })
    } finally {
      setSavingPassword(false)
    }
  }

  const [sendingReset, setSendingReset] = useState(false)
  const handleSendReset = async () => {
    if (!email) return
    setSendingReset(true)
    try {
      const { data } = await API.forgetPassword(email)
      if (!data?.success) throw new Error(data?.message || "Could not send reset email")
      toast({ title: "Reset email sent", description: `Check ${email} for a link to set a new password.` })
    } catch (e: any) {
      toast({ title: "Could not send reset email", description: errorMessage(e, ""), variant: "destructive" })
    } finally {
      setSendingReset(false)
    }
  }

  // ── Sessions ──
  const [signingOutAll, setSigningOutAll] = useState(false)
  const handleLogoutAll = async () => {
    setSigningOutAll(true)
    try {
      const { data } = await API.logoutAllDevices()
      if (!data?.success) throw new Error(data?.message)
      await leaveToLogin(setUser)
    } catch (e: any) {
      setSigningOutAll(false)
      toast({ title: "Could not sign out", description: errorMessage(e, "Try again."), variant: "destructive" })
    }
  }

  // ── Delete account ──
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteEmail, setDeleteEmail] = useState("")
  const [deletePassword, setDeletePassword] = useState("")
  const [deleting, setDeleting] = useState(false)
  const deleteEmailMatches = !!email && deleteEmail.trim().toLowerCase() === email.toLowerCase()
  const canDelete = deleteEmailMatches && (!hasPassword || deletePassword.length > 0) && !deleting

  const handleDeleteAccount = async () => {
    if (!canDelete) return
    setDeleting(true)
    try {
      const { data } = await API.deleteAccount({
        confirmEmail: deleteEmail.trim(),
        ...(hasPassword ? { password: deletePassword } : {}),
      })
      if (!data?.success) throw new Error(data?.message)
      toast({ title: "Account deleted" })
      await leaveToLogin(setUser)
    } catch (e: any) {
      setDeleting(false)
      toast({ title: "Could not delete account", description: errorMessage(e, "Try again."), variant: "destructive" })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Manage your profile, notifications and account security."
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
          <FormSection title="Profile" description="Your name is shown in the dashboard and in emails we send you.">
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
              <Field label="First name" htmlFor="first-name">
                <Input
                  id="first-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  maxLength={NAME_MAX}
                  autoComplete="given-name"
                  placeholder="Ada"
                  disabled={!profile}
                />
              </Field>
              <Field label="Last name" htmlFor="last-name">
                <Input
                  id="last-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  maxLength={NAME_MAX}
                  autoComplete="family-name"
                  placeholder="Lovelace"
                  disabled={!profile}
                />
              </Field>
            </div>

            <Field label="Email address" htmlFor="email" description="Your sign-in email can't be changed">
              <Input id="email" value={email} disabled className="bg-muted/40" />
            </Field>

            <div className="flex flex-col justify-between gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">Email verification</p>
                  {profile && (
                    <StatusBadge
                      status={emailVerified ? "verified" : "pending"}
                      label={emailVerified ? "Verified" : "Not verified"}
                    />
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {emailVerified
                    ? "Your email address is confirmed."
                    : "Confirm your address so we can reach you about your account."}
                </p>
              </div>
              {profile && !emailVerified && (
                <Button variant="outline" onClick={handleResendVerification} disabled={resending} className="gap-2">
                  {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {resending ? "Sending..." : "Resend verification"}
                </Button>
              )}
            </div>
          </FormSection>

          {profileDirty && (
            <FormFooter hint="You have unsaved profile changes">
              <Button
                variant="ghost"
                onClick={() => {
                  setFirstName(profile?.first_name ?? "")
                  setLastName(profile?.last_name ?? "")
                }}
                disabled={savingProfile}
              >
                Discard
              </Button>
              <Button onClick={handleSaveProfile} disabled={savingProfile} className="gap-2">
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            </FormFooter>
          )}

          <FormSection title="Account" description="Your account details and current plan usage.">
            <PropertyList
              items={[
                { label: "Account ID", value: accountId ?? "—", mono: true },
                { label: "Plan", value: planName ?? "—" },
                { label: "Member since", value: memberSince ? memberSince.toLocaleDateString() : "—" },
                { label: "Sign-in method", value: hasPassword ? "Email and password" : "Google" },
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
                        <Progress value={pct} className="h-1.5" aria-label={`${USAGE_LABELS[key] ?? key} usage`} />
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
            title="Account emails"
            description={
              prefsLoaded
                ? "Choose which account emails we send you. Changes save automatically."
                : "Preferences could not be loaded. Reload the page to try again."
            }
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-foreground">Email notifications</p>
                <p className="text-xs text-muted-foreground">Turn off to stop all account emails below</p>
              </div>
              <Switch
                checked={prefs.is_notification_enabled}
                onCheckedChange={(v) => togglePreference("is_notification_enabled", v)}
                disabled={!prefsLoaded || savingPref !== null}
                aria-label="Email notifications"
              />
            </div>

            <Separator />

            <div className="divide-y">
              {PREFERENCE_ROWS.map((pref) => {
                const muted = !prefs.is_notification_enabled
                return (
                  <div key={pref.key} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                    <div className={muted ? "opacity-60" : undefined}>
                      <p className="text-sm font-medium text-foreground">{pref.title}</p>
                      <p className="text-xs text-muted-foreground">{pref.desc}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {savingPref === pref.key && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                      <Switch
                        checked={prefs[pref.key]}
                        onCheckedChange={(v) => togglePreference(pref.key, v)}
                        disabled={!prefsLoaded || muted || savingPref !== null}
                        aria-label={pref.title}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </FormSection>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="mt-6 space-y-8">
          <FormSection
            title="Password"
            description={
              hasPassword
                ? "Changing your password signs out your other devices."
                : "You signed up with Google. Set a password to also sign in with your email."
            }
          >
            <form onSubmit={handleChangePassword} className="space-y-4">
              {/* Hidden username helps password managers associate the new password */}
              <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
              {hasPassword && (
                <Field label="Current password" htmlFor="current-password" required>
                  <Input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </Field>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" htmlFor="new-password" required description={`At least ${PASSWORD_MIN} characters`}>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </Field>
                <Field label="Confirm new password" htmlFor="confirm-password" required error={passwordError}>
                  <Input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    aria-invalid={!!passwordError}
                  />
                </Field>
              </div>
              <div className="flex justify-end border-t pt-4">
                <Button type="submit" disabled={!canSubmitPassword} className="gap-2">
                  {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  {hasPassword ? "Update password" : "Set password"}
                </Button>
              </div>
            </form>

            <div className="flex flex-col justify-between gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-foreground">Forgot your password?</p>
                <p className="text-xs text-muted-foreground">We&apos;ll send a reset link to {email || "your email"}</p>
              </div>
              <Button variant="outline" onClick={handleSendReset} disabled={!email || sendingReset} className="gap-2">
                {sendingReset ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                {sendingReset ? "Sending..." : "Send reset link"}
              </Button>
            </div>
          </FormSection>

          <FormSection title="Sessions" description="Signed in somewhere you don't recognise? End every session at once.">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-foreground">Sign out of all devices</p>
                <p className="text-xs text-muted-foreground">Ends every session, including this one. You&apos;ll need to sign in again.</p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="gap-2" disabled={signingOutAll}>
                    {signingOutAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                    Sign out everywhere
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Sign out of all devices?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Every browser signed in to your account, including this one, will be signed out.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={signingOutAll}>Cancel</AlertDialogCancel>
                    <Button onClick={handleLogoutAll} disabled={signingOutAll} className="gap-2">
                      {signingOutAll && <Loader2 className="h-4 w-4 animate-spin" />}
                      Sign out everywhere
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </FormSection>

          <SectionCard
            title={<span className="text-destructive">Danger zone</span>}
            description="Irreversible actions for your account."
            className="border-destructive/30"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-foreground">Delete account</p>
                <p className="text-xs text-muted-foreground">
                  Deletes your account and deactivates all of your websites, projects and widgets. Their SDK snippets stop working.
                </p>
              </div>
              <AlertDialog
                open={deleteOpen}
                onOpenChange={(open) => {
                  if (deleting) return
                  setDeleteOpen(open)
                  if (!open) {
                    setDeleteEmail("")
                    setDeletePassword("")
                  }
                }}
              >
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" className="gap-2" disabled={!profile}>
                    <Trash2 className="h-4 w-4" />
                    Delete account
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This signs you out everywhere and stops every website, project and widget on this account from
                      serving notifications. This can&apos;t be undone from the dashboard.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleDeleteAccount()
                    }}
                  >
                    <Field
                      label={
                        <>
                          Type <span className="font-mono">{email}</span> to confirm
                        </>
                      }
                      htmlFor="delete-confirm-email"
                    >
                      <Input
                        id="delete-confirm-email"
                        value={deleteEmail}
                        onChange={(e) => setDeleteEmail(e.target.value)}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={email}
                      />
                    </Field>
                    {hasPassword && (
                      <Field label="Password" htmlFor="delete-password">
                        <Input
                          id="delete-password"
                          type="password"
                          autoComplete="current-password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                        />
                      </Field>
                    )}
                    <AlertDialogFooter>
                      <AlertDialogCancel type="button" disabled={deleting}>
                        Cancel
                      </AlertDialogCancel>
                      <Button type="submit" variant="destructive" disabled={!canDelete} className="gap-2">
                        {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                        Delete account
                      </Button>
                    </AlertDialogFooter>
                  </form>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}
