"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowLeft, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { API } from "@/lib/api/handler"
import { AuthHeading, AuthIcon, AuthNote } from "../../auth/_components/auth-shell"

const resetPasswordSchema = z.object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Password must be at least 8 characters"),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
})

type ResetPasswordForm = z.infer<typeof resetPasswordSchema>

export function ResetPasswordPage() {
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [isSuccess, setIsSuccess] = useState(false)
    const [tokenError, setTokenError] = useState<string | null>(null)
    const { toast } = useToast()
    const router = useRouter()
    const searchParams = useSearchParams()

    const token = searchParams.get("token")
    const email = searchParams.get("email")

    useEffect(() => {
        if (!token || !email) {
            setTokenError("Invalid or missing reset link. Please request a new password reset.")
        }
    }, [token, email])

    const form = useForm<ResetPasswordForm>({
        resolver: zodResolver(resetPasswordSchema),
        defaultValues: {
            password: "",
            confirmPassword: "",
        },
    })

    const onSubmit = async (data: ResetPasswordForm) => {
        if (!token || !email) {
            toast({
                title: "Error",
                description: "Invalid reset link",
                variant: "destructive",
            })
            return
        }

        setIsLoading(true)
        try {
            const { data: res } = await API.resetPassword(token, email, { password: data.password, confirmPassword: data.confirmPassword })
            if (res.success) {
                setIsSuccess(true)
                toast({
                    title: "Success",
                    description: "Your password has been reset successfully",
                })
                setTimeout(() => {
                    router.push("/auth/login")
                }, 3000)
            } else {
                throw new Error(res.message || "Failed to reset password")
            }
        } catch (error: Error | any) {
            toast({
                title: "Error",
                description: error.message || "Something went wrong. Please try again.",
                variant: "destructive",
            })
        } finally {
            setIsLoading(false)
        }
    }

    if (tokenError) {
        return (
            <div role="alert">
                <AuthHeading
                    icon={
                        <AuthIcon tone="destructive">
                            <AlertCircle />
                        </AuthIcon>
                    }
                    title="Invalid reset link"
                    subtitle={tokenError}
                />

                <AuthNote>The password reset link may have expired or is invalid. Please request a new one.</AuthNote>

                <Button asChild className="mt-6 h-10 w-full rounded-lg font-medium">
                    <Link href="/forgot-password">Request new reset link</Link>
                </Button>
                <BackToLogin />
            </div>
        )
    }

    if (isSuccess) {
        return (
            <div role="status">
                <AuthHeading
                    icon={
                        <AuthIcon tone="success">
                            <CheckCircle2 />
                        </AuthIcon>
                    }
                    title="Password reset successful"
                    subtitle="Your password has been reset successfully."
                />

                <AuthNote className="flex items-center gap-2">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    Redirecting you to login page...
                </AuthNote>

                <Button asChild className="mt-6 h-10 w-full rounded-lg font-medium">
                    <Link href="/auth/login">Go to login</Link>
                </Button>
            </div>
        )
    }

    return (
        <div>
            <AuthHeading
                icon={
                    <AuthIcon>
                        <Lock />
                    </AuthIcon>
                }
                title="Reset your password"
                subtitle="Enter your new password below."
            />

            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                    <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium">New password</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                                        <Input
                                            type={showPassword ? "text" : "password"}
                                            autoComplete="new-password"
                                            placeholder="Enter new password"
                                            className="h-10 rounded-lg pl-10 pr-10"
                                            {...field}
                                            disabled={isLoading}
                                        />
                                        <button
                                            type="button"
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                            className="absolute right-1.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                            onClick={() => setShowPassword(!showPassword)}
                                        >
                                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="confirmPassword"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium">Confirm password</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                                        <Input
                                            type={showConfirmPassword ? "text" : "password"}
                                            autoComplete="new-password"
                                            placeholder="Confirm new password"
                                            className="h-10 rounded-lg pl-10 pr-10"
                                            {...field}
                                            disabled={isLoading}
                                        />
                                        <button
                                            type="button"
                                            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                                            className="absolute right-1.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        >
                                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <p className="text-xs text-muted-foreground">Password must be at least 8 characters long.</p>

                    <Button type="submit" className="h-10 w-full rounded-lg font-medium" disabled={isLoading}>
                        {isLoading && <Loader2 className="animate-spin" />}
                        {isLoading ? "Resetting password..." : "Reset password"}
                    </Button>
                </form>
            </Form>

            <BackToLogin />
        </div>
    )
}

function BackToLogin() {
    return (
        <Link
            href="/auth/login"
            className="mt-8 inline-flex items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
            <ArrowLeft className="mr-1.5 size-3.5" aria-hidden="true" />
            Back to login
        </Link>
    )
}
