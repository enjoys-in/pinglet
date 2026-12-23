"use client"
import React, { useEffect } from "react"
import Link from "next/link"
import { LogOut, Settings } from "lucide-react"
import { Skeleton } from "../ui/skeleton"
import { API } from "@/lib/api/handler"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuthStore } from "@/store/auth.store"
import { Avatar, AvatarFallback } from "../ui/avatar"
import { useLogout } from "./use-logout"

const UserInfo = () => {
  const { user, setUser } = useAuthStore()
  const logout = useLogout()
  const [loading, setLoading] = React.useState<boolean>(!user)

  useEffect(() => {
    let cancelled = false
    API.getUserProfile()
      .then((response) => {
        // GET /auth/profile returns the full user row (names, plan, verification state).
        if (!cancelled && response.data?.success) setUser(response.data.result)
      })
      .catch(() => {
        /* 401s are handled globally by the axios interceptor */
      })
      .finally(() => {
        // Never leave the header stuck on a skeleton.
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [setUser])

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-1">
        <Skeleton className="h-7 w-7 rounded-full" />
      </div>
    )
  }

  const email = user?.email ?? ""
  const name = [user?.first_name?.trim(), user?.last_name?.trim()].filter(Boolean).join(" ")
  const initials = (name || email || "?").charAt(0).toUpperCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-muted lg:rounded-lg lg:pr-2"
          aria-label="Account menu"
        >
          <Avatar className="h-7 w-7 border">
            <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[160px] truncate text-xs text-muted-foreground lg:block">{name || email}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60 rounded-xl" side="bottom" align="end" sideOffset={8}>
        <DropdownMenuLabel className="font-normal">
          {name && <p className="truncate text-sm font-medium">{name}</p>}
          <p className="truncate text-xs text-muted-foreground">{email || "Signed in"}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/u/settings" className="cursor-pointer">
            <Settings className="mr-2 h-4 w-4" />
            Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout()} className="cursor-pointer text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default UserInfo
