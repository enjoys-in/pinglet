export interface PricingPlan {
  name: string
  monthlyPrice: string
  annualPrice: string
  description: string
  features: string[]
  cta: string
  popular?: boolean
}

export const freePlanFeatures = [
  "Up to 10K notifications/month",
  "Basic analytics dashboard",
  "Standard delivery speed",
  "Email support",
  "Basic targeting",
  "5 Widgets",
  "REST API access",
]

export const pricingPlans: PricingPlan[] = [
  {
    name: "Starter",
    monthlyPrice: "$7",
    annualPrice: "$5",
    description: "For side projects and early-stage apps.",
    features: [
      "Up to 100K notifications/month",
      "Basic analytics dashboard",
      "Standard delivery speed",
      "Email support",
      "Basic targeting",
      "Up to 100 Widgets",
      "REST API access",
    ],
    cta: "Start Now",
  },
  {
    name: "Professional",
    monthlyPrice: "$29",
    annualPrice: "$24",
    description: "For growing products with real users.",
    features: [
      "Up to 500K notifications/month",
      "Advanced analytics & insights",
      "Up to 250 Custom Widgets",
      "Custom HTML Editor",
      "Browser notifications",
      "Priority email support",
      "Webhook integration",
    ],
    cta: "Start Now",
    popular: true,
  },
  {
    name: "Enterprise",
    monthlyPrice: "$99",
    annualPrice: "$80",
    description: "For teams that need more power.",
    features: [
      "Unlimited notifications",
      "Custom analytics & reports",
      "Unlimited Custom Widgets",
      "Advanced API access",
      "Custom HTML templates",
      "Dedicated Slack support",
      "White-label option",
    ],
    cta: "Contact Us",
  },
]

/** Percentage saved per month when billed annually, e.g. "$7" vs "$5" -> 29. */
export function annualSavings(plan: PricingPlan) {
  const m = Number(plan.monthlyPrice.replace(/[^0-9.]/g, ""))
  const a = Number(plan.annualPrice.replace(/[^0-9.]/g, ""))
  if (!m || !a || a >= m) return 0
  return Math.round((1 - a / m) * 100)
}

export const maxAnnualSavings = Math.max(...pricingPlans.map(annualSavings))

/**
 * Plan comparison, derived from the feature lists above.
 * `true` = included, `false` = not included, string = included with this limit.
 */
// Names and limits mirror the plans the API enforces (pinglet-api seed_plans migration).
export const comparisonPlans = ["Free", "Starter", "Professional", "Enterprise"] as const

export interface ComparisonRow {
  label: string
  values: [string | boolean, string | boolean, string | boolean, string | boolean]
}

export const comparisonGroups: { title: string; rows: ComparisonRow[] }[] = [
  {
    title: "Usage",
    rows: [
      { label: "Notifications / month", values: ["10K", "100K", "500K", "Unlimited"] },
      { label: "Projects", values: ["1", "5", "20", "Unlimited"] },
      { label: "Widgets", values: ["5", "100", "250 custom", "Unlimited custom"] },
    ],
  },
  {
    title: "Channels & building",
    rows: [
      { label: "REST API access", values: [true, true, true, "Advanced"] },
      { label: "Browser notifications", values: [false, false, true, true] },
      { label: "Custom HTML", values: [false, false, "Editor", "Templates"] },
      { label: "Webhook integration", values: [false, false, true, true] },
      { label: "White-label option", values: [false, false, false, true] },
    ],
  },
  {
    title: "Insights & support",
    rows: [
      { label: "Analytics", values: ["Basic", "Basic", "Advanced & insights", "Custom reports"] },
      { label: "Support", values: ["Email", "Email", "Priority email", "Dedicated Slack"] },
    ],
  },
]
