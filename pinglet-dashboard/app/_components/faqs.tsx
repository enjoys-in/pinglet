import Link from "next/link"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { faqs } from "./_data/faqs"

export default function FAQSection() {
  return (
    <Section id="faq" divided aria-labelledby="faq-title">
      <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <SectionHeading
          id="faq-title"
          eyebrow="FAQ"
          title="Frequently asked questions"
          description="Everything you need to know. Can't find what you're looking for? Reach out to our support team."
          className="mb-0 md:mb-0"
        >
          <Link href="/contact" className="mt-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
            Contact support
          </Link>
        </SectionHeading>

        <Accordion type="single" collapsible className="w-full border-t">
          {faqs.map((faq, i) => (
            <AccordionItem key={faq.question} value={`item-${i}`}>
              <AccordionTrigger className="py-5 text-left text-[15px] font-medium hover:no-underline">{faq.question}</AccordionTrigger>
              <AccordionContent className="max-w-[62ch] pb-5 text-sm leading-relaxed text-muted-foreground">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Container>
    </Section>
  )
}
