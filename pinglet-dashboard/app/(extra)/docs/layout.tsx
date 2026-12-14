import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "Documentation & API Reference",
  description:
    "Complete Pinglet SDK and REST API documentation: install the lightweight script, configure service workers, trigger SSE & browser push notifications.",
  path: "/docs",
  keywords: [
    "Pinglet docs",
    "web push API",
    "notification SDK documentation",
    "SSE push API",
  ],
})

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return children
}
