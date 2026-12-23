import type { Metadata } from "next"
import { Globe, Heart, Rocket, Users } from "lucide-react"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { CtaBand } from "@/components/marketing/cta-band"

export const metadata: Metadata = createPageMetadata({
  title: "About",
  description:
    "Learn about Pinglet, built by ENJOYS (enjoys.in) to give developers fast, reliable web push, in-app toast, and real-time notification infrastructure.",
  path: "/about",
  keywords: ["about Pinglet", "ENJOYS", "enjoys.in", "developer notification platform"],
})

const values = [
  { icon: Rocket, title: "Our Mission", desc: "Make real-time notifications accessible to every developer, regardless of scale or budget." },
  { icon: Heart, title: "Built with Care", desc: "Every feature is designed with developer experience in mind. Simple APIs, clear docs, no bloat." },
  { icon: Users, title: "Community First", desc: "Open feedback, transparent roadmap, and a growing community of developers." },
  { icon: Globe, title: "Made by ENJOYS", desc: "Pinglet is built and maintained by ENJOYS, a team passionate about developer tools." },
]

export default function AboutPage() {
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="About"
        title="About Pinglet"
        description="The modern notification platform built by developers, for developers."
      />

      <Section aria-labelledby="story-title">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <SectionHeading id="story-title" eyebrow="Our story" title="Why we built it" className="mb-0 md:mb-0" />
          <p className="max-w-[62ch] text-pretty font-display text-xl leading-relaxed tracking-tight text-foreground/85 sm:text-2xl sm:leading-relaxed">
            Pinglet was born from the frustration of integrating push notifications into modern web apps. Existing
            solutions were either too complex, too expensive, or locked you into their ecosystem. We set out to build
            something better — a notification platform that&apos;s simple to integrate, powerful to use, and respects
            your users&apos; privacy.
          </p>
        </Container>
      </Section>

      <Section divided tone="surface" aria-labelledby="values-title">
        <Container>
          <SectionHeading id="values-title" eyebrow="What we value" title="How we work" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((item) => (
              <div key={item.title} className="panel p-6">
                <span className="mb-5 flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <item.icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <CtaBand />
    </main>
  )
}
