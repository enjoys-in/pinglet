import type { ReactNode } from "react"
import { PageHero } from "./page-hero"
import { Container } from "./layout-primitives"

export interface LegalSection {
  id: string
  title: string
  body: ReactNode
}

interface LegalLayoutProps {
  title: string
  description?: string
  updated: string
  sections: LegalSection[]
}

/** Readable prose layout with a sticky on-page table of contents. */
export function LegalLayout({ title, description, updated, sections }: LegalLayoutProps) {
  return (
    <main id="main" className="flex-1">
      <PageHero eyebrow="Legal" title={title} description={description} meta={`Last updated: ${updated}`} />
      <Container className="grid gap-12 py-16 md:py-24 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow mb-3">On this page</p>
          <ol className="space-y-1 border-l">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="-ml-px flex gap-2 border-l border-transparent py-1 pl-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  <span className="numeric font-mono text-xs text-muted-foreground/80">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-[68ch] space-y-12">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24">
              <h2 id={`${s.id}-title`} className="mb-4 flex items-baseline gap-3 font-display text-xl font-semibold tracking-tight sm:text-2xl">
                <span className="numeric font-mono text-sm font-normal text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="space-y-4 text-[15px] leading-7 text-muted-foreground [&_a]:font-medium [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline [&_strong]:text-foreground">
                {s.body}
              </div>
            </section>
          ))}
        </article>
      </Container>
    </main>
  )
}
