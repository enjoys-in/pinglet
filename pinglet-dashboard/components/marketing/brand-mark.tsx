import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * Pinglet glyph: a dot emitting two signal arcs. Drawn with currentColor so it
 * inherits the token colour of its container.
 */
export function PingletGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-4", className)}>
      <circle cx="8" cy="16" r="2.5" fill="currentColor" />
      <path d="M8 9.5a6.5 6.5 0 0 1 6.5 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8 4a12 12 0 0 1 12 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
    </svg>
  )
}

interface BrandMarkProps {
  className?: string
  /** Render as a link to the home page (default true). */
  href?: string | null
  size?: "sm" | "md"
}

export function BrandMark({ className, href = "/", size = "md" }: BrandMarkProps) {
  const content = (
    <>
      <span
        className={cn(
          "flex items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs",
          size === "sm" ? "size-6" : "size-7",
        )}
      >
        <PingletGlyph className={size === "sm" ? "size-3.5" : "size-4"} />
      </span>
      <span className={cn("font-display font-semibold tracking-tight", size === "sm" ? "text-[15px]" : "text-base")}>
        Pinglet
      </span>
    </>
  )

  if (href === null) {
    return <span className={cn("inline-flex items-center gap-2", className)}>{content}</span>
  }

  return (
    <Link href={href} aria-label="Pinglet home" className={cn("inline-flex items-center gap-2 rounded-md", className)}>
      {content}
    </Link>
  )
}
