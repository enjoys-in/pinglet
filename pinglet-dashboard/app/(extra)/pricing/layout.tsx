import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"

export const metadata: Metadata = createPageMetadata({
  title: "Pricing",
  description:
    "Simple, developer-friendly pricing for Pinglet powered by enjoys.in. Start free with unlimited toast & SSE notifications and scale seamlessly.",
  path: "/pricing",
  keywords: [
    "Pinglet pricing",
    "free web push service",
    "push notification pricing",
  ],
})

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children
}
