"use client"

import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Goes back in history, or home when there is nothing to go back to. */
export function BackButton({ label = "Go back" }: { label?: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      className="rounded-lg"
      onClick={() => {
        if (window.history.length > 1) window.history.back()
        else window.location.assign("/")
      }}
    >
      <ArrowLeft />
      {label}
    </Button>
  )
}
