import { Check, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { comparisonGroups, comparisonPlans } from "@/app/_components/_data/pricing"

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="mx-auto size-4 text-success" aria-label="Included" />
  if (value === false) return <Minus className="mx-auto size-4 text-muted-foreground/50" aria-label="Not included" />
  return <span className="text-sm">{value}</span>
}

/** Feature-by-plan comparison table. Scrolls horizontally on small screens. */
export function PricingComparison() {
  const highlight = comparisonPlans.indexOf("Professional")
  return (
    <div className="overflow-x-auto [contain:inline-size] rounded-xl border bg-card shadow-xs">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <caption className="sr-only">Compare Pinglet plans</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className="w-[34%] px-5 py-4 text-sm font-medium text-muted-foreground">
              Feature
            </th>
            {comparisonPlans.map((p, i) => (
              <th
                key={p}
                scope="col"
                className={cn("px-4 py-4 text-center font-display text-base font-semibold", i === highlight && "bg-primary-soft/60 text-primary")}
              >
                {p}
              </th>
            ))}
          </tr>
        </thead>
        {comparisonGroups.map((group) => (
          <tbody key={group.title}>
            <tr>
              <th colSpan={comparisonPlans.length + 1} scope="colgroup" className="bg-surface px-5 py-2.5 text-left">
                <span className="eyebrow">{group.title}</span>
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.label} className="border-t">
                <th scope="row" className="px-5 py-3.5 text-sm font-normal text-foreground/90">
                  {row.label}
                </th>
                {row.values.map((v, i) => (
                  <td key={i} className={cn("px-4 py-3.5 text-center", i === highlight && "bg-primary-soft/40")}>
                    <Cell value={v} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
