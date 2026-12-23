import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { LegalLayout, type LegalSection } from "@/components/marketing/legal-layout"

export const metadata: Metadata = createPageMetadata({
  title: "Cookie Policy",
  description:
    "How Pinglet (pinglet.enjoys.in) uses essential and analytics cookies to keep your notification dashboard fast and secure.",
  path: "/cookies",
})

const cookieTypes = [
  { name: "Essential Cookies", desc: "Required for authentication, security, and basic functionality. Cannot be disabled." },
  { name: "Analytics Cookies", desc: "Help us understand usage patterns and improve our services. Can be opted out." },
  { name: "Preference Cookies", desc: "Remember your settings like theme preference (light/dark mode)." },
]

const sections: LegalSection[] = [
  {
    id: "what-are-cookies",
    title: "What Are Cookies",
    body: (
      <p>
        Cookies are small text files stored on your device when you visit a website. They help us provide a better experience by
        remembering your preferences and keeping you signed in.
      </p>
    ),
  },
  {
    id: "cookies-we-use",
    title: "Cookies We Use",
    body: (
      <dl className="divide-y overflow-hidden rounded-lg border bg-card">
        {cookieTypes.map((c) => (
          <div key={c.name} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_1fr] sm:gap-4">
            <dt className="text-sm font-medium text-foreground">{c.name}</dt>
            <dd className="text-sm">{c.desc}</dd>
          </div>
        ))}
      </dl>
    ),
  },
  {
    id: "managing-cookies",
    title: "Managing Cookies",
    body: (
      <p>
        You can manage or delete cookies through your browser settings. Disabling essential cookies may affect the functionality of
        our services.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        For questions about our cookie usage, contact us at <a href="mailto:support@pinglet.enjoys.in">support@pinglet.enjoys.in</a>.
      </p>
    ),
  },
]

export default function CookiesPage() {
  return (
    <LegalLayout
      title="Cookie Policy"
      description="How we use essential and analytics cookies to keep your dashboard fast and secure."
      updated="June 2025"
      sections={sections}
    />
  )
}
