"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"

export function CopyButton({ value, className, label = "Copy code" }: { value: string; className?: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }, [value])

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : label}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  )
}

interface CodeBlockProps {
  code: string
  /** Shown in the header bar, e.g. a file name or language. */
  title?: string
  lang?: string
  className?: string
  /** Hide the header bar (copy button floats top-right instead). */
  bare?: boolean
}

/** Mono code panel with a header and copy button. Uses theme tokens only. */
export function CodeBlock({ code, title, lang, className, bare }: CodeBlockProps) {
  return (
    <div className={cn("group relative overflow-hidden rounded-xl border bg-surface text-left", className)}>
      {bare ? (
        <CopyButton value={code} className="absolute right-2 top-2 bg-surface/80 backdrop-blur" />
      ) : (
        <div className="flex h-10 items-center justify-between border-b bg-card/60 pl-4 pr-2">
          <span className="truncate font-mono text-[11px] text-muted-foreground">{title ?? lang ?? "code"}</span>
          <div className="flex items-center gap-2">
            {title && lang && (
              <span className="hidden rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground sm:inline">
                {lang}
              </span>
            )}
            <CopyButton value={code} />
          </div>
        </div>
      )}
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-foreground/90">
        <code>{code}</code>
      </pre>
    </div>
  )
}
