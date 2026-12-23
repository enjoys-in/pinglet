import { Star } from "lucide-react"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { Reveal } from "@/components/marketing/reveal"
import { cn } from "@/lib/utils"
import { testimonials, type Testimonial } from "./_data/testimonials"

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

export function Rating({ value }: { value: number }) {
  return (
    <div className="flex gap-0.5" role="img" aria-label={`Rated ${value} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={cn("size-3.5", i < value ? "fill-warning text-warning" : "fill-muted text-muted")}
        />
      ))}
    </div>
  )
}

export function TestimonialCard({ t, large }: { t: Testimonial; large?: boolean }) {
  return (
    <figure className={cn("panel flex h-full flex-col p-6", large && "md:p-8")}>
      <Rating value={t.rating} />
      <blockquote className={cn("mt-4 flex-1 text-pretty text-foreground/90", large ? "font-display text-xl leading-snug tracking-tight md:text-2xl" : "text-sm leading-relaxed")}>
        &ldquo;{t.quote}&rdquo;
      </blockquote>
      <figcaption className="mt-6 flex items-center gap-3 border-t pt-4">
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full border bg-surface font-mono text-[11px] font-medium text-muted-foreground">
          {initials(t.author)}
        </span>
        <span>
          <span className="block text-sm font-medium leading-tight">{t.author}</span>
          <span className="block text-xs text-muted-foreground">{t.role}</span>
        </span>
      </figcaption>
    </figure>
  )
}

export default function TestimonialsSection() {
  const [featured, ...rest] = testimonials
  return (
    <Section id="testimonials" divided tone="surface" aria-labelledby="testimonials-title">
      <Container>
        <SectionHeading
          id="testimonials-title"
          eyebrow="Early feedback"
          title="What our early users are saying"
          description="Real feedback from developers and founders building with Pinglet."
        />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Reveal className="md:col-span-2 lg:row-span-2">
            <TestimonialCard t={featured} large />
          </Reveal>
          {rest.map((t, i) => (
            <Reveal key={t.author} delay={i * 0.05}>
              <TestimonialCard t={t} />
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  )
}
