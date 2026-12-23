"use client"

import { useState } from "react"
import Link from "next/link"
import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  annualSavings,
  freePlanFeatures,
  maxAnnualSavings,
  pricingPlans,
} from "@/app/_components/_data/pricing"

type Billing = "monthly" | "annual"

function BillingToggle({ value, onChange }: { value: Billing; onChange: (v: Billing) => void }) {
  const options: { id: Billing; label: string }[] = [
    { id: "monthly", label: "Monthly" },
    { id: "annual", label: "Annual" },
  ]
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex items-center rounded-lg border bg-card p-1 shadow-xs">
      {options.map((o) => {
        const selected = value === o.id
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
              selected ? "bg-foreground text-background shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {o.id === "annual" && maxAnnualSavings > 0 && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                  selected ? "bg-background/15 text-background" : "bg-success/15 text-foreground",
                )}
              >
                up to -{maxAnnualSavings}%
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

interface PlanCardProps {
  name: string
  description: string
  price: string
  note: string
  features: string[]
  cta: { label: string; href: string }
  highlight?: boolean
  badge?: string
}

function PlanCard({ name, description, price, note, features, cta, highlight, badge }: PlanCardProps) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col rounded-xl border bg-card p-6 shadow-xs",
        highlight && "border-primary/50 shadow-md ring-1 ring-primary/20",
      )}
    >
      {highlight && <div aria-hidden="true" className="absolute inset-x-6 -top-px h-px bg-primary" />}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold tracking-tight">{name}</h3>
        {badge && (
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">{badge}</span>
        )}
      </div>
      <p className="mt-1.5 min-h-[2.5rem] text-sm text-muted-foreground">{description}</p>

      <div className="mt-6 flex items-baseline gap-1">
        <span className="numeric font-display text-4xl font-semibold tracking-tight">{price}</span>
        <span className="text-sm text-muted-foreground">/mo</span>
      </div>
      <p className="mt-1 h-4 font-mono text-[11px] text-muted-foreground">{note}</p>

      <Button asChild variant={highlight ? "default" : "outline"} className="mt-6 w-full rounded-lg">
        <Link href={cta.href}>{cta.label}</Link>
      </Button>

      <ul className="mt-6 space-y-2.5 border-t pt-6">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm">
            <Check className={cn("mt-0.5 size-4 shrink-0", highlight ? "text-primary" : "text-success")} aria-hidden="true" />
            <span className="text-muted-foreground">{f}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Plan cards with a monthly / annual toggle. Shared by the landing page and /pricing. */
export function PricingPlans({ className }: { className?: string }) {
  const [billing, setBilling] = useState<Billing>("monthly")
  const annual = billing === "annual"

  return (
    <div className={className}>
      <div className="mb-10 flex justify-center">
        <BillingToggle value={billing} onChange={setBilling} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <PlanCard
          name="Free"
          description="Free forever. No credit card required."
          price="$0"
          note="forever"
          features={freePlanFeatures}
          cta={{ label: "Start free", href: "/auth/register" }}
        />
        {pricingPlans.map((plan) => {
          const savings = annualSavings(plan)
          return (
            <PlanCard
              key={plan.name}
              name={plan.name}
              description={plan.description}
              price={annual ? plan.annualPrice : plan.monthlyPrice}
              note={annual ? `billed annually${savings ? ` · save ${savings}%` : ""}` : "billed monthly"}
              features={plan.features}
              cta={{ label: plan.cta, href: `/contact?plan=${encodeURIComponent(plan.name)}` }}
              highlight={plan.popular}
              badge={plan.popular ? "Most popular" : undefined}
            />
          )
        })}
      </div>

      <p className="mx-auto mt-8 max-w-xl text-center text-sm text-muted-foreground">
        Paid plans are activated on request. Start on Free today and{" "}
        <Link href="/contact" className="font-medium text-foreground underline-offset-4 hover:underline">
          get in touch
        </Link>{" "}
        when you need more.
      </p>
    </div>
  )
}
