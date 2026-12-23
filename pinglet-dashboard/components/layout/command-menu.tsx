"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { LogOut, Monitor, Moon, Search, Sun } from "lucide-react"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import { NAV_GROUPS, QUICK_ACTIONS } from "./nav"
import { useLogout } from "./use-logout"

/** ⌘K / Ctrl+K palette: jump to any page, run quick actions, switch theme. */
export function CommandMenu() {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const { setTheme } = useTheme()
  const logout = useLogout()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  const run = useCallback((fn: () => void) => {
    setOpen(false)
    fn()
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group hidden h-8 w-56 items-center gap-2 rounded-lg border bg-surface px-2.5 text-sm text-muted-foreground shadow-xs transition-colors hover:border-primary/30 hover:text-foreground md:flex lg:w-72"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">Search or jump to…</span>
        <kbd className="pointer-events-none rounded border bg-background px-1.5 font-mono text-[10px] font-medium">⌘K</kbd>
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open command menu"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
      >
        <Search className="h-4 w-4" />
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Type a page or action…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Quick actions">
            {QUICK_ACTIONS.map((item) => (
              <CommandItem
                key={item.url}
                value={[item.title, ...(item.keywords ?? [])].join(" ")}
                onSelect={() => run(() => router.push(item.url))}
              >
                <item.icon className="mr-2 h-4 w-4 text-primary" />
                {item.title}
              </CommandItem>
            ))}
          </CommandGroup>
          {NAV_GROUPS.map((group) => (
            <CommandGroup key={group.title} heading={group.title}>
              {group.items.map((item) => (
                <CommandItem
                  key={item.url}
                  value={[item.title, group.title, ...(item.keywords ?? [])].join(" ")}
                  onSelect={() => run(() => router.push(item.url))}
                >
                  <item.icon className="mr-2 h-4 w-4 text-muted-foreground" />
                  {item.title}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          <CommandSeparator />
          <CommandGroup heading="Preferences">
            <CommandItem value="theme light" onSelect={() => run(() => setTheme("light"))}>
              <Sun className="mr-2 h-4 w-4" /> Light theme
            </CommandItem>
            <CommandItem value="theme dark" onSelect={() => run(() => setTheme("dark"))}>
              <Moon className="mr-2 h-4 w-4" /> Dark theme
            </CommandItem>
            <CommandItem value="theme system" onSelect={() => run(() => setTheme("system"))}>
              <Monitor className="mr-2 h-4 w-4" /> System theme
            </CommandItem>
            <CommandItem value="log out sign out" onSelect={() => run(logout)}>
              <LogOut className="mr-2 h-4 w-4" /> Log out
              <CommandShortcut />
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
