import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { LegalLayout, type LegalSection } from "@/components/marketing/legal-layout"

export const metadata: Metadata = createPageMetadata({
  title: "Privacy Policy",
  description:
    "Privacy Policy for Pinglet (pinglet.enjoys.in) powered by enjoys.in — how we handle account, subscriber, and notification delivery data.",
  path: "/privacy",
})

const sections: LegalSection[] = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    body: (
      <p>
        We collect information you provide directly, such as your name, email, and account details when you register. We also
        collect usage data including notification delivery metrics, API usage patterns, and browser information needed for push
        notification delivery.
      </p>
    ),
  },
  {
    id: "how-we-use-information",
    title: "How We Use Your Information",
    body: (
      <p>
        We use your information to provide and improve our services, send notifications on your behalf, provide analytics and
        insights, communicate with you about your account, and ensure the security of our platform.
      </p>
    ),
  },
  {
    id: "storage-security",
    title: "Data Storage & Security",
    body: (
      <p>
        Your data is stored securely with encryption at rest and in transit. We implement industry-standard security measures
        including SRI checksums, domain validation, and project-scoped access tokens.
      </p>
    ),
  },
  {
    id: "third-party-services",
    title: "Third-Party Services",
    body: (
      <p>
        We may use third-party services for analytics, error tracking, and infrastructure. These services have their own privacy
        policies and we ensure they meet our data protection standards.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "Your Rights",
    body: (
      <p>
        You have the right to access, correct, or delete your personal data. You can export your data or close your account at
        any time through your dashboard settings.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        For privacy-related questions, contact us at <a href="mailto:support@pinglet.enjoys.in">support@pinglet.enjoys.in</a>.
      </p>
    ),
  },
]

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      description="How we handle account, subscriber, and notification delivery data."
      updated="June 2025"
      sections={sections}
    />
  )
}
