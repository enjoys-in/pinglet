"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"

interface CopyButtonProps {
  value: string
  label?: string
  className?: string
  /** Called after the value is written to the clipboard. */
  onCopied?: () => void
}

/** Icon-only copy-to-clipboard button with a transient check state. */
export function CopyButton({ value, label = "Copy to clipboard", className, onCopied }: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(t)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      onCopied?.()
    } catch {
      /* clipboard unavailable (insecure context) */
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

interface CopyFieldProps {
  value: string
  /** Optional label rendered above the field. */
  label?: React.ReactNode
  /** Mask the value (e.g. secrets) while still copying the real value. */
  masked?: boolean
  /** Multi-line block (snippets) instead of a single-line field. */
  multiline?: boolean
  className?: string
  onCopied?: () => void
}

/** Read-only monospace value with a copy button: ids, keys, snippets. */
export function CopyField({ value, label, masked, multiline, className, onCopied }: CopyFieldProps) {
  const display = masked ? "•".repeat(Math.min(Math.max(value.length, 12), 32)) : value
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && <div className="text-xs font-medium text-muted-foreground">{label}</div>}
      <div
        className={cn(
          "group relative flex gap-2 rounded-lg border bg-muted/40 pl-3 pr-1",
          multiline ? "items-start py-2" : "h-9 items-center",
        )}
      >
        {multiline ? (
          <pre className="max-h-64 min-w-0 flex-1 overflow-auto whitespace-pre-wrap break-all py-0.5 font-mono text-xs leading-relaxed text-foreground">
            {display}
          </pre>
        ) : (
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground" title={masked ? undefined : value}>
            {display}
          </code>
        )}
        <CopyButton value={value} onCopied={onCopied} label={typeof label === "string" ? `Copy ${label}` : undefined} />
      </div>
    </div>
  )
}
