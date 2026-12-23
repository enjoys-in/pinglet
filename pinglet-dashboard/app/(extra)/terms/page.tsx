import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { LegalLayout, type LegalSection } from "@/components/marketing/legal-layout"

export const metadata: Metadata = createPageMetadata({
  title: "Terms of Service",
  description:
    "Terms of Service governing use of the Pinglet notification platform and SDK at pinglet.enjoys.in, powered by enjoys.in.",
  path: "/terms",
})

const sections: LegalSection[] = [
  {
    id: "acceptance",
    title: "Acceptance of Terms",
    body: (
      <p>
        By accessing or using Pinglet, you agree to be bound by these Terms of Service. If you do not agree, do not use our
        services.
      </p>
    ),
  },
  {
    id: "service-description",
    title: "Service Description",
    body: (
      <p>
        Pinglet provides a notification delivery platform including APIs, SDKs, and a dashboard for managing push notifications,
        in-app notifications, and related services.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    body: (
      <p>
        You agree not to use Pinglet for spam, malware distribution, phishing, or any illegal purpose. Notifications must comply
        with applicable laws and respect user consent.
      </p>
    ),
  },
  {
    id: "rate-limits",
    title: "Rate Limits & Fair Use",
    body: (
      <p>
        API usage is subject to rate limits (currently 30 requests/minute). Exceeding limits may result in temporary throttling.
        Enterprise plans have custom limits.
      </p>
    ),
  },
  {
    id: "account-responsibility",
    title: "Account Responsibility",
    body: (
      <p>
        You are responsible for maintaining the security of your account credentials, API keys, and project tokens. Notify us
        immediately of any unauthorized access.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of Liability",
    body: (
      <p>
        Pinglet is provided &quot;as is&quot; without warranties. We are not liable for any indirect, incidental, or consequential
        damages arising from your use of the service.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        For questions about these terms, contact us at <a href="mailto:support@pinglet.enjoys.in">support@pinglet.enjoys.in</a>.
      </p>
    ),
  },
]

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Service"
      description="The terms that govern your use of the Pinglet platform and SDK."
      updated="June 2025"
      sections={sections}
    />
  )
}
