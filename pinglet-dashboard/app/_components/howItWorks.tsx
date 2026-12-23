"use client"

import { useId, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Container, Section, SectionHeading } from "@/components/marketing/layout-primitives"
import { CodeBlock } from "@/components/marketing/code-block"
import { cn } from "@/lib/utils"
import { steps } from "./_data/how-it-works"

export default function HowItWorksSection() {
  const [active, setActive] = useState(0)
  const reduce = useReducedMotion()
  const baseId = useId()
  const current = steps[active]

  return (
    <Section id="how-it-works" divided tone="surface" aria-labelledby="how-title">
      <Container>
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="Up and running in minutes"
          description="Three simple steps to start engaging your users with targeted push notifications."
        />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div role="tablist" aria-label="Setup steps" aria-orientation="vertical" className="flex flex-col">
            {steps.map((s, i) => {
              const selected = i === active
              return (
                <button
                  key={s.step}
                  id={`${baseId}-tab-${i}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                      e.preventDefault()
                      const next = (i + 1) % steps.length
                      setActive(next)
                      document.getElementById(`${baseId}-tab-${next}`)?.focus()
                    }
                    if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                      e.preventDefault()
                      const prev = (i - 1 + steps.length) % steps.length
                      setActive(prev)
                      document.getElementById(`${baseId}-tab-${prev}`)?.focus()
                    }
                  }}
                  className={cn(
                    "group relative flex gap-5 border-l-2 py-6 pl-6 pr-2 text-left transition-colors",
                    selected ? "border-primary" : "border-border hover:border-muted-foreground/40",
                  )}
                >
                  <span className={cn("numeric pt-0.5 font-mono text-sm", selected ? "text-primary" : "text-muted-foreground")}>{s.step}</span>
                  <span>
                    <span className={cn("block text-lg font-semibold", !selected && "text-foreground/80")}>{s.title}</span>
                    <span className="mt-1.5 block max-w-[48ch] text-sm leading-relaxed text-muted-foreground">{s.description}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${active}`} className="min-w-0 lg:pt-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.step}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
              >
                <CodeBlock code={current.code} title={current.file} lang={current.lang} className="bg-card shadow-md" />
              </motion.div>
            </AnimatePresence>
            <p className="mt-4 font-mono text-xs text-muted-foreground">
              Step {current.step} of {String(steps.length).padStart(2, "0")}. See the{" "}
              <Link href="/docs" className="text-primary underline-offset-4 hover:underline">
                docs
              </Link>{" "}
              for every option.
            </p>
          </div>
        </div>
      </Container>
    </Section>
  )
}
