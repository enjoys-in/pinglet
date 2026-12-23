"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Check, Copy, WandSparkles, AlertCircle } from "lucide-react"

interface JsonEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  height?: string
  readOnly?: boolean
}

function highlightJson(json: string): string {
  // Escape HTML first
  const escaped = json
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")

  return escaped.replace(
    /("(?:\\.|[^"\\])*")\s*:/g, // keys
    '<span class="text-chart-1">$1</span>:'
  ).replace(
    /:\s*("(?:\\.|[^"\\])*")/g, // string values
    ': <span class="text-success">$1</span>'
  ).replace(
    /:\s*(\d+\.?\d*)/g, // numbers
    ': <span class="text-warning">$1</span>'
  ).replace(
    /:\s*(true|false)/g, // booleans
    ': <span class="text-info">$1</span>'
  ).replace(
    /:\s*(null)/g, // null
    ': <span class="text-destructive">$1</span>'
  )
}

function validateJson(str: string): { valid: boolean; error?: string } {
  if (!str.trim()) return { valid: true }
  // Replace template placeholders like {{var}} or "{{var}}" with valid JSON strings before parsing
  const sanitized = str.replace(/"\{\{[^}]*\}\}"|\{\{[^}]*\}\}/g, '"__tpl__"')
  try {
    JSON.parse(sanitized)
    return { valid: true }
  } catch (e: any) {
    return { valid: false, error: e.message?.replace(/^JSON\.parse:\s*/, "") || "Invalid JSON" }
  }
}

export default function JsonEditor({ value, onChange, placeholder, className, height = "h-32", readOnly = false }: JsonEditorProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const [error, setError] = useState<string>()
  const [copied, setCopied] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!isEditing) setEditValue(value)
  }, [value, isEditing])

  const handleFocus = useCallback(() => {
    setIsEditing(true)
    setEditValue(value)
  }, [value])

  const handleBlur = useCallback(() => {
    setIsEditing(false)
    const result = validateJson(editValue)
    if (result.valid) {
      setError(undefined)
      onChange(editValue)
    } else {
      setError(result.error)
    }
  }, [editValue, onChange])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value
    setEditValue(val)
    const result = validateJson(val)
    setError(result.valid ? undefined : result.error)
    onChange(val)
  }, [onChange])

  const handleFormat = useCallback(() => {
    try {
      const parsed = JSON.parse(editValue || "{}")
      const formatted = JSON.stringify(parsed, null, 2)
      setEditValue(formatted)
      onChange(formatted)
      setError(undefined)
    } catch {
      // already invalid, do nothing
    }
  }, [editValue, onChange])

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(editValue || value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [editValue, value])

  const displayValue = isEditing ? editValue : value

  return (
    <div className={cn("group relative w-full min-w-0 overflow-hidden rounded-lg border bg-surface", error ? "border-destructive/50" : "border-border", className)}>
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b bg-muted/50 px-2 py-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">json</span>
        <div className="flex items-center gap-0.5">
          {!readOnly && (
            <Button
              variant="ghost"
              size="icon"
              className="size-5 text-muted-foreground hover:text-foreground"
              onClick={handleFormat}
              title="Format JSON"
              aria-label="Format JSON"
            >
              <WandSparkles className="size-3" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-5 text-muted-foreground hover:text-foreground"
            onClick={handleCopy}
            title="Copy"
            aria-label="Copy JSON"
          >
            {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
          </Button>
        </div>
      </div>

      {/* Editor area */}
      <div className={cn("relative overflow-auto", height)}>
        {isEditing || readOnly ? null : (
          <pre
            className={cn(
              "absolute inset-0 p-2.5 text-xs font-mono leading-relaxed overflow-auto whitespace-pre-wrap break-all pointer-events-none",
              "text-foreground/80"
            )}
            dangerouslySetInnerHTML={{ __html: highlightJson(displayValue || placeholder || "{}") }}
          />
        )}

        {!readOnly && (
          <textarea
            ref={textareaRef}
            value={editValue}
            onChange={handleChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            spellCheck={false}
            placeholder={placeholder}
            className={cn(
              "absolute inset-0 w-full h-full p-2.5 text-xs font-mono leading-relaxed resize-none",
              "bg-transparent outline-none whitespace-pre-wrap break-all",
              isEditing ? "text-foreground caret-primary" : "text-transparent caret-transparent",
              "placeholder:text-muted-foreground/60"
            )}
          />
        )}

        {readOnly && (
          <pre
            className="p-2.5 text-xs font-mono leading-relaxed overflow-auto whitespace-pre-wrap break-all text-foreground/80 h-full"
            dangerouslySetInnerHTML={{ __html: highlightJson(displayValue || "{}") }}
          />
        )}
      </div>

      {/* Error bar */}
      {error && (
        <div className="flex items-center gap-1.5 px-2 py-1 border-t border-destructive/30 bg-destructive/10">
          <AlertCircle className="size-3 shrink-0 text-destructive" />
          <span className="truncate text-[10px] text-destructive">{error}</span>
        </div>
      )}
    </div>
  )
}
