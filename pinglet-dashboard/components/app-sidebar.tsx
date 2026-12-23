"use client"

import type * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, BookOpen, Plus } from "lucide-react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { NAV_GROUPS, isNavActive } from "@/components/layout/nav"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="gap-3 pb-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-transparent">
              <Link href="/u/dashboard" aria-label="Pinglet dashboard">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                  <Bell className="h-4 w-4" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-display text-[15px] font-semibold tracking-tight">Pinglet</span>
                  <span className="truncate text-[11px] text-muted-foreground">Notification platform</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="New notification"
              className="h-9 justify-center border border-primary/20 bg-primary/10 font-medium text-primary hover:bg-primary/15 hover:text-primary group-data-[collapsible=icon]:justify-center"
            >
              <Link href="/u/notifications/create">
                <Plus className="h-4 w-4" />
                <span className="group-data-[collapsible=icon]:hidden">New notification</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="pt-2">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.title} className="py-1">
            <SidebarGroupLabel className="eyebrow h-7 text-[10px] text-muted-foreground/80">{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = isNavActive(pathname, item.url)
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.title}
                        className="relative h-8 text-[13px] text-sidebar-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground"
                      >
                        <Link href={item.url} aria-current={active ? "page" : undefined}>
                          {active && (
                            <span aria-hidden className="absolute -left-2 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary group-data-[collapsible=icon]:hidden" />
                          )}
                          <item.icon className={active ? "text-primary" : "text-muted-foreground"} />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Documentation" className="h-8 text-[13px] text-muted-foreground">
              <Link href="/docs" target="_blank" rel="noopener noreferrer">
                <BookOpen />
                <span>Documentation</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <p className="px-2 pb-1 text-[10px] text-muted-foreground/70 group-data-[collapsible=icon]:hidden">
          Pinglet by ENJOYS
        </p>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
