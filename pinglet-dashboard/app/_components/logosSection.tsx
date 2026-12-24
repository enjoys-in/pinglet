import { Container } from "@/components/marketing/layout-primitives"

const companies = [
  "IndieHackers", "SideProject", "DevTools", "LaunchPad", "BuildShip",
  "CodeCraft", "StartupKit", "ShipFast", "NextStack", "PixelForge",
]

const metrics = [
  { value: "500+", label: "Early adopters" },
  { value: "99.9%", label: "Uptime SLA" },
  { value: "<40ms", label: "Avg. latency" },
  { value: "1M+", label: "Notifications sent" },
]

export default function LogosSection() {
  return (
    <section aria-label="Social proof" className="border-y bg-surface">
      {/* minmax(0,…) + min-w-0: the marquee track is w-max (every logo twice), and a plain
          1fr column grows to fit it, widening the whole page by ~1200px. */}
      <Container className="grid grid-cols-1 gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:gap-16">
        <div className="min-w-0">
          <p className="eyebrow mb-5">Built for indie hackers &amp; growing startups</p>
          <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
            <ul className="animate-marquee flex w-max items-center gap-12">
              {[...companies, ...companies].map((company, i) => (
                <li
                  key={`${company}-${i}`}
                  aria-hidden={i >= companies.length ? true : undefined}
                  className="whitespace-nowrap font-display text-lg font-semibold tracking-tight text-muted-foreground/70"
                >
                  {company}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
          {metrics.map((m) => (
            <div key={m.label} className="bg-card px-5 py-4">
              <dt className="text-xs text-muted-foreground">{m.label}</dt>
              <dd className="numeric mt-1 font-display text-2xl font-semibold tracking-tight">{m.value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}
