import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "Interactive Demo",
  description:
    "Test Pinglet notifications live in your browser: trigger toast, glassmorphism, custom template, and browser push notifications interactively.",
  path: "/demo",
  keywords: [
    "Pinglet demo",
    "web push demo",
    "toast notification playground",
    "glassmorphism notification demo",
  ],
})

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children
}
