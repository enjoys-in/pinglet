import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { FlowShowcase } from "@/components/marketing/flow-showcase"
import HeroSection from "./_components/heroSection"
import LogosSection from "./_components/logosSection"
import FeaturesSection from "./_components/features"
import HowItWorksSection from "./_components/howItWorks"
import TestimonialsSection from "./_components/testimonials"
import PricingSection from "./_components/pricing"
import FAQSection from "./_components/faqs"
import CTASection from "./_components/ctaSection"
import MainLayout from "./(extra)/layout"

export const metadata: Metadata = createPageMetadata({
  title: "Pinglet — Web Push & Real-Time Notification Service | Powered by enjoys.in",
  description:
    "Send real-time browser push, in-app toast, glassmorphism overlays & custom template notifications. Lightweight JS SDK, visual flow builder, SSE & REST API powered by enjoys.in.",
  path: "/",
})

export default function Page() {
  return (
    <MainLayout>
      <main id="main" className="flex-1">
        <HeroSection />
        <LogosSection />
        <FeaturesSection />
        <HowItWorksSection />
        <FlowShowcase />
        <PricingSection />
        <TestimonialsSection />
        <FAQSection />
        <CTASection />
      </main>
    </MainLayout>
  )
}
