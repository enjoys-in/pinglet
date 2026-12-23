"use client"

import { useTemplateStore } from "@/store/template.store"
import { cn } from "@/lib/utils"
import { TemplateResponse } from "@/lib/interfaces/templates.interface"
import { Check, Image as ImageIcon, Layers } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface TemplateCardProps {
  template: TemplateResponse
  variant?: "default" | "compact"
}

export function TemplateCard({ template, variant = "default" }: TemplateCardProps) {
  const { selectedTemplateId, setSelectedTemplate, setCategoryTemplates } = useTemplateStore()
  const isSelected = selectedTemplateId === String(template.id)

  const handleClick = () => {
    setSelectedTemplate(isSelected ? null : String(template.id))
    setCategoryTemplates(template)

  }

  const media = template?.config?.media
  const hasImage = !!media?.image?.src
  const hasIcon = !!media?.icon?.src

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-card shadow-xs transition-[border-color,box-shadow]",
        isSelected
          ? "border-primary/60 shadow-md ring-1 ring-primary/30"
          : "hover:border-primary/30 hover:shadow-md",
        variant === "compact" && "p-4"
      )}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          handleClick()
        }
      }}
    >
      {isSelected && (
        <span className="absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
          <Check className="h-3.5 w-3.5" />
        </span>
      )}

      {variant === "default" && (
        <div className="relative h-40 w-full overflow-hidden border-b bg-muted/50">
          {hasImage ? (
            <img
              src={media.image.src || "/placeholder.png"}
              alt={media.image.alt || template.name}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : hasIcon ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="text-5xl">{media.icon.src}</div>
            </div>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-muted-foreground">
              <ImageIcon className="mb-2 h-8 w-8 opacity-50" />
              <span className="text-xs font-medium">No preview</span>
            </div>
          )}
        </div>
      )}

      <div className={cn("flex flex-1 flex-col gap-3", variant === "default" ? "p-4" : "p-0")}>
        <div className="min-w-0">
          <h3
            className={cn(
              "line-clamp-1 font-semibold",
              variant === "compact" ? "text-sm" : "text-[15px]",
              isSelected ? "text-primary" : "text-foreground"
            )}
          >
            {template.name}
          </h3>
          <p className={cn("mt-1 line-clamp-2 text-muted-foreground", variant === "compact" ? "text-xs" : "text-[13px]")}>
            {template.description}
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between border-t pt-3">
          <div className="flex items-center gap-2">
            {template.variants?.length > 0 && (
              <Badge variant={isSelected ? "soft" : "muted"}>
                <Layers className="h-3 w-3" />
                {template.variants.length} variant{template.variants.length > 1 ? "s" : ""}
              </Badge>
            )}
          </div>
          <span className="font-mono text-xs text-muted-foreground">#{template.id}</span>
        </div>
      </div>
    </div>
  )
}
