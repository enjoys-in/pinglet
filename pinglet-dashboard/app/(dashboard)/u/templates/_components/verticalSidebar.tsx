"use client"

import { useState, useMemo } from "react"
import { Search, X, Menu, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { useDebounce } from "@/hooks/useDebounce"
import { useTemplateStore } from "@/store/template.store"
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"

interface SidebarProps {
  templateGroups: TemplateCategoryResponse[]
}

export function VerticalSidebar({ templateGroups }: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const debouncedQuery = useDebounce(searchQuery, 200)

  const { selectedCategoryId, setCategory, sidebarOpen, setSidebarOpen } = useTemplateStore()

  const filteredGroups = useMemo(() => {
    const q = debouncedQuery.toLowerCase()
    return templateGroups.filter(
      (group) =>
        group.name.toLowerCase().includes(q) || group.description.toLowerCase().includes(q),
    )
  }, [debouncedQuery, templateGroups])

  const SidebarContent = () => (
    <div className="flex h-full flex-col border-r bg-card">
      <div className="space-y-3 border-b p-4">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Categories</span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(false)}
            className="h-7 w-7 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search categories..."
            aria-label="Search categories"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-9 pr-8"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSearchQuery("")}
              className="absolute right-0.5 top-1/2 h-7 w-7 -translate-y-1/2"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <nav className="space-y-0.5 p-2" aria-label="Template categories">
          {filteredGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Search className="h-4 w-4" />
              </span>
              <p className="text-sm font-medium">No categories found</p>
              <p className="mt-1 text-xs text-muted-foreground">Try adjusting your search</p>
            </div>
          ) : (
            filteredGroups.map((group) => {
              const isSelected = selectedCategoryId === group.id

              return (
                <button
                  key={group.slug}
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => {
                    setCategory(group.id)
                    setSidebarOpen(false)
                  }}
                  className={cn(
                    "group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                    isSelected ? "bg-primary-soft text-foreground" : "hover:bg-muted"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "truncate text-[13px] font-medium",
                        isSelected ? "text-primary" : "text-foreground"
                      )}
                    >
                      {group.name}
                    </div>
                    {group.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{group.description}</p>
                    )}
                  </div>
                  <Badge variant={isSelected ? "soft" : "muted"} className="numeric min-w-[1.75rem] justify-center">
                    {group.template_count}
                  </Badge>
                  <ChevronRight
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-opacity",
                      isSelected ? "text-primary opacity-100" : "text-muted-foreground opacity-0 group-hover:opacity-100"
                    )}
                  />
                </button>
              )
            })
          )}
        </nav>
      </ScrollArea>

      <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
        <span className="numeric">
          {filteredGroups.length} {filteredGroups.length === 1 ? 'category' : 'categories'}
        </span>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile Overlay with blur */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <div className="hidden h-full w-72 shrink-0 lg:block">
        <SidebarContent />
      </div>

      {/* Mobile Sidebar with smooth slide animation */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-80 shadow-lg transition-transform duration-300 ease-out lg:hidden",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <SidebarContent />
      </div>
    </>
  )
}

export function SidebarTrigger() {
  const { setSidebarOpen } = useTemplateStore()

  return (
    <Button
      onClick={() => setSidebarOpen(true)}
      variant="outline"
      size="icon"
      className="h-8 w-8 lg:hidden"
      aria-label="Open categories"
    >
      <Menu className="h-4 w-4" />
    </Button>
  )
}
