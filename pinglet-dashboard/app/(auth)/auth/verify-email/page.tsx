"use client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useToast } from "@/hooks/use-toast"
import { Mail } from "lucide-react"
import { AuthHeading, AuthIcon } from "../_components/auth-shell"

const otpSchema = z.object({
  otp: z.string().length(6, "OTP must be exactly 6 digits").regex(/^\d+$/, "OTP must contain only numbers"),
})

type OtpForm = z.infer<typeof otpSchema>

export default function VerifyEmailPage() {
  const { toast } = useToast()

  const form = useForm<OtpForm>({
    resolver: zodResolver(otpSchema),
    defaultValues: {
      otp: "",
    },
  })

  const onSubmit = async (data: OtpForm) => {
    try {
      console.log("OTP data:", data)
      toast({
        title: "Email verified successfully!",
        description: "Welcome to Pinglet!",
      })
      window.location.href = "/u/dashboard"
    } catch (error) {
      toast({
        title: "Verification failed",
        description: "Please check your OTP and try again.",
        variant: "destructive",
      })
    }
  }

  const resendOtp = () => {
    toast({
      title: "OTP Resent",
      description: "A new verification code has been sent to your email.",
    })
  }

  return (
    <div>
      <AuthHeading
        icon={
          <AuthIcon>
            <Mail />
          </AuthIcon>
        }
        title="Verify your email"
        subtitle="We've sent a 6-digit verification code to your email."
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="otp"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-medium">Verification code</FormLabel>
                <FormControl>
                  <Input
                    placeholder="000000"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="numeric h-12 rounded-lg text-center font-mono text-xl tracking-[0.6em]"
                    maxLength={6}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="h-10 w-full rounded-lg font-medium">
            Verify email
          </Button>
        </form>
      </Form>

      <p className="mt-8 text-sm text-muted-foreground">
        Didn&apos;t get a code?{" "}
        <button type="button" onClick={resendOtp} className="font-medium text-primary underline-offset-4 hover:underline">
          Resend verification code
        </button>
      </p>
    </div>
  )
}
