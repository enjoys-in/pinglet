import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "Payload Creator",
  description:
    "Visual notification payload builder for Pinglet: design rich push, glassmorphism, action buttons, and template payloads with instant cURL & JS snippets.",
  path: "/payload-creator",
  keywords: [
    "notification payload builder",
    "web push payload generator",
    "Pinglet payload creator",
  ],
})

export default function PayloadCreatorLayout({ children }: { children: React.ReactNode }) {
  return children
}
