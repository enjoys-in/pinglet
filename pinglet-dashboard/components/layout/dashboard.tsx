import type React from "react"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import HeaderBar from "./headerBar"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-surface">
        <HeaderBar />
        <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-[1440px] min-w-0 flex-1 flex-col gap-6 p-4 md:p-6 lg:px-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
