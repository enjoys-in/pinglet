import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { PricingPlans } from "@/components/marketing/pricing-plans"

export default function PricingSection() {
  return (
    <Section id="pricing" divided aria-labelledby="pricing-title">
      <Container>
        <SectionHeading
          id="pricing-title"
          eyebrow="Pricing"
          title="Simple, transparent pricing"
          description="Start free. Upgrade when you're ready. No hidden fees, ever."
          align="center"
        />
        <PricingPlans />
        <div className="mt-6 text-center">
          <Link href="/pricing#compare" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
            Compare all features
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </Section>
  )
}
