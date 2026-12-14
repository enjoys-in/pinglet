import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "Contact",
  description:
    "Get in touch with the Pinglet team at enjoys.in for product support, enterprise push notification plans, SDK help, and partnerships.",
  path: "/contact",
  keywords: ["contact Pinglet", "enjoys.in support", "web push support"],
})

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
