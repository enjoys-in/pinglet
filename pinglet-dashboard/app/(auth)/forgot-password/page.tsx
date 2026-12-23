"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Mail, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { API } from "@/lib/api/handler"
import { AuthHeading, AuthIcon, AuthNote } from "../auth/_components/auth-shell"

const forgotPasswordSchema = z.object({
    email: z.string().email("Please enter a valid email address"),
})

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>

export default function ForgotPasswordPage() {
    const [isLoading, setIsLoading] = useState(false)
    const [isSubmitted, setIsSubmitted] = useState(false)
    const [submittedEmail, setSubmittedEmail] = useState("")
    const { toast } = useToast()

    const form = useForm<ForgotPasswordForm>({
        resolver: zodResolver(forgotPasswordSchema),
        defaultValues: {
            email: "",
        },
    })

    const onSubmit = async (data: ForgotPasswordForm) => {
        setIsLoading(true)
        try {
            const { data: res } = await API.forgetPassword(data.email)
            if (res.success) {
                setSubmittedEmail(data.email)
                setIsSubmitted(true)
                toast({
                    title: "Email sent",
                    description: "Check your inbox for the password reset link",
                })
            } else {
                throw new Error(res.message || "Failed to send reset email")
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

    if (isSubmitted) {
        return (
            <div role="status">
                <AuthHeading
                    icon={
                        <AuthIcon tone="success">
                            <CheckCircle2 />
                        </AuthIcon>
                    }
                    title="Check your email"
                    subtitle={
                        <>
                            We&apos;ve sent a password reset link to{" "}
                            <span className="font-medium text-foreground">{submittedEmail}</span>
                        </>
                    }
                />

                <AuthNote>
                    Click the link in the email to reset your password. If you don&apos;t see it, check your spam folder.
                </AuthNote>

                <Button asChild variant="outline" className="mt-6 h-10 w-full rounded-lg">
                    <Link href="/auth/login">
                        <ArrowLeft />
                        Back to login
                    </Link>
                </Button>

                <p className="mt-6 text-sm text-muted-foreground">
                    Didn&apos;t receive the email?{" "}
                    <button
                        type="button"
                        className="font-medium text-primary underline-offset-4 hover:underline"
                        onClick={() => {
                            setIsSubmitted(false)
                            form.reset()
                        }}
                    >
                        Try again
                    </button>
                </p>
            </div>
        )
    }

    return (
        <div>
            <AuthHeading
                icon={
                    <AuthIcon>
                        <Mail />
                    </AuthIcon>
                }
                title="Forgot password?"
                subtitle="Enter your email and we'll send you a reset link."
            />

            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                    <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium">Email</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                                        <Input
                                            type="email"
                                            autoComplete="email"
                                            placeholder="you@example.com"
                                            className="h-10 rounded-lg pl-10"
                                            {...field}
                                            disabled={isLoading}
                                        />
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <Button type="submit" className="h-10 w-full rounded-lg font-medium" disabled={isLoading}>
                        {isLoading && <Loader2 className="animate-spin" />}
                        {isLoading ? "Sending..." : "Send reset link"}
                    </Button>
                </form>
            </Form>

            <Link
                href="/auth/login"
                className="mt-8 inline-flex items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
                <ArrowLeft className="mr-1.5 size-3.5" aria-hidden="true" />
                Back to login
            </Link>
        </div>
    )
}
