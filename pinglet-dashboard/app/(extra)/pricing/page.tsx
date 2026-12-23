import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { PricingPlans } from "@/components/marketing/pricing-plans"
import { PricingComparison } from "@/components/marketing/pricing-comparison"
import { CtaBand } from "@/components/marketing/cta-band"
import FAQSection from "@/app/_components/faqs"

export default function PricingPage() {
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Pricing"
        title="Simple, transparent pricing"
        description="Start free. Upgrade when you're ready. No hidden fees, ever."
        align="center"
      />

      <Section aria-label="Plans" className="pt-16 md:pt-20">
        <Container>
          <PricingPlans />
        </Container>
      </Section>

      <Section id="compare" divided tone="surface" aria-labelledby="compare-title">
        <Container>
          <SectionHeading
            id="compare-title"
            eyebrow="Compare"
            title="Compare plans"
            description="Every plan includes the SDK, the dashboard and REST API access. Higher tiers add volume, channels and support."
          />
          <PricingComparison />
        </Container>
      </Section>

      <FAQSection />
      <CtaBand />
    </main>
  )
}
