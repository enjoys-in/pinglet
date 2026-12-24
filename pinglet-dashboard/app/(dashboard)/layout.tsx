import type React from "react"
import type { Metadata } from "next"
import DashboardLayout from "@/components/layout/dashboard"
import ToastContainer from "@/components/brand-toaster/toastContainer"
import PingletWidget from "@/components/pinglet"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "Dashboard",
  description: "Manage projects, notifications, templates, webhooks, and analytics in Pinglet.",
  path: "/u/dashboard",
  noIndex: true,
})


export default function Layout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <DashboardLayout>
      <PingletWidget />
      <ToastContainer position="top-right" />
      <main className="min-w-0 flex-1 overflow-auto">{children}</main>
    </DashboardLayout>
  )
}
