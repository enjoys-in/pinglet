import type { Metadata } from "next"
import { createPageMetadata } from "@/lib/seo"
import { PageHero } from "@/components/marketing/page-hero"
import { Container } from "@/components/marketing/layout-primitives"

export const metadata: Metadata = createPageMetadata({
  title: "Changelog",
  description:
    "Latest Pinglet releases, SDK updates, dashboard improvements, API enhancements, and bug fixes powered by enjoys.in.",
  path: "/changelog",
  keywords: ["Pinglet changelog", "Pinglet releases", "SDK updates"],
})

const changelog = [
  {
    version: "v1.1.0",
    date: "March 2026",
    tag: "Latest",
    sections: [
      {
        title: "Activity Tracking",
        changes: [
          "Activity page fully aligned with backend API response shapes",
          "Typed interfaces for ActivityEvent, ActivityStats, TopPage",
          "Fixed Total Events showing [object Object] — now safely sums numeric counts only",
          "Fixed avgDuration → avgSessionDuration field name",
          "Fixed Top Pages chart keys (page_url/views instead of page/count)",
          "Events response now reads { events, total } shape with proper pagination",
          "Unique Visitors label corrected to 30d",
        ],
      },
      {
        title: "Flows Engine",
        changes: [
          "Duplicate event trigger prevention — used events are disabled in preset dropdown",
          "Loop detection warning banner when same event is assigned to multiple triggers",
          "Event name input shows red border + error text for duplicate events",
          "Fixed JSON editor validation for template variables inside quotes (e.g. \"{{userId}}\")",
          "Fixed JSON editor width overflow in flow config panel",
          "Fixed Invalid Date display — supports both camelCase and snake_case date fields",
        ],
      },
      {
        title: "Widgets",
        changes: [
          "Widget configuration system with 11 fields (position, autoDismiss, autoShow, animation, etc.)",
          "Config badges displayed on widget list cards",
          "Fixed copy script URL generating undefined — now outputs proper <script> tag",
          "Widget edit mode (WidgetForm supports update via widgetId prop)",
        ],
      },
      {
        title: "Data & Sync",
        changes: [
          "IDB-first fetch with background API refresh across all CRUD operations",
          "IDB sync on create/update/delete for projects, websites, widgets, and flows",
          "Fixed non-functional project delete handler",
          "WebhookEvent enum expanded to 12 events (added queued, delivered, dismissed)",
          "Flow EVENT_PRESETS with 24 events across 6 categories + custom event support",
        ],
      },
    ],
  },
  {
    version: "v1.0.0",
    date: "March 2026",
    tag: "",
    sections: [
      {
        title: "Flows Engine",
        changes: [
          "Visual notification flow builder with 15 node types (Event Trigger, Condition, Delay, Notification, Webhook, A/B Split, Filter, Schedule, Rate Limit, Presence Check, Transform, Email, Merge, Diverge, Note)",
          "Flows backend — entity, service, controller, routes, stats API",
          "Flows CRUD with real backend API integration (create, update, delete, toggle status)",
          "Flow stats dashboard (total flows, active, triggers, notifications)",
          "Context menu & keyboard shortcuts (Ctrl+S save, Ctrl+Z undo, Ctrl+C/V copy-paste)",
          "SmoothStep edges, transitions, CSS animations on flow canvas",
          "Flow export/import as JSON",
        ],
      },
      {
        title: "Payload Creator",
        changes: [
          "Visual payload builder for all 4 notification types",
          "JSON / cURL / fetch output tabs with copy support",
        ],
      },
      {
        title: "Tracking & Events",
        changes: [
          "Emit 'request' event to Kafka for total_request tracking",
          "Activity & session tracking integrated into SDK v0.0.3 bundle",
          "Custom Events documentation tab in docs + event fields in demo playground",
        ],
      },
    ],
  },
  {
    version: "v0.4.0",
    date: "November 2025",
    tag: "",
    sections: [
      {
        title: "SDK v0.0.3",
        changes: [
          "Custom video player, playSound fix, scoping fix",
          "Type 0 → Glassmorphism rename, Type 2 → Compat renderer",
          "Custom event button action support",
          "Tag-based notification deduplication",
          "Overrides for sound, theme, and progress bar",
          "Improved stacking & queue behavior",
        ],
      },
      {
        title: "Pages & Navigation",
        changes: [
          "Added Docs, Demo, Pricing, Changelog, Privacy, Terms extra pages",
          "Navbar active state indicator & Home link",
          "Full-fledged demo with all 4 notification types",
          "Demo playground redesign with type selector and live preview",
        ],
      },
    ],
  },
  {
    version: "v0.3.0",
    date: "October 2025",
    tag: "",
    sections: [
      {
        title: "Dashboard Features",
        changes: [
          "Activity, sessions, inbox, unsubscribe analytics pages",
          "Project settings (quiet hours, rate limiting, fallback channels)",
          "Live presence widget",
          "16 new API methods for dashboard endpoints",
          "Sidebar nav updates with all new sections",
        ],
      },
      {
        title: "Backend",
        changes: [
          "CORS split (public/protected routes)",
          "New entities & services: inbox, activity, presence, session-recording, unsubscribe-analytics, notification-guards, fallback-channel",
          "Webhook event listener & dispatch",
          "Protected routes enforcement",
        ],
      },
      {
        title: "Analytics & Dashboard",
        changes: [
          "Dashboard & analytics endpoints with subscriber enrichment",
          "Replace mock data with real API calls on dashboard & analytics",
          "Webhook endpoints return tracking stats with success_rate",
          "Webhook dispatch, tracking & notification stats",
          "Chart bucket filling & stats neutral state",
          "Settings page and error pages",
        ],
      },
      {
        title: "Bug Fixes",
        changes: [
          "Hydration errors, null safety, webhook 404, template layout fixes",
          "Project details page redesign with theme-aware colors + error state",
          "Cookies not being set in browser",
          "Smooth sidebar animation + analytics redesign with modern chart colors",
        ],
      },
    ],
  },
  {
    version: "v0.2.0",
    date: "September 2025",
    tag: "",
    sections: [
      {
        title: "Caching & Plans",
        changes: [
          "Redis caching layer with typed keys/TTLs",
          "Seed 43 default templates migration",
          "Cache all GET API endpoints with invalidation on writes",
          "Plan-based feature enforcement, quota middleware, white-label gates",
          "Plan seeding migration",
        ],
      },
      {
        title: "Dashboard Redesign",
        changes: [
          "Glassmorphism, gradients, animations across all dashboard pages",
          "Auth pages redesign matching purple theme",
          "Fresh landing page with purple theme, dot grid, bento features, vertical timeline",
          "NextTopLoader color update",
          "Notification stats computed from data + responsive layout",
        ],
      },
      {
        title: "Infrastructure",
        changes: [
          "Docker images & Dockerfile with memory optimizations",
          "Build scripts & deployment pipeline",
          "Database migrations — enum fixes, template escaping, PostgreSQL compatibility",
          "Buffer-equal-constant-time patch for Node.js v25",
          "Reset password flow fixes",
        ],
      },
    ],
  },
  {
    version: "v0.1.0",
    date: "August 2025",
    tag: "",
    sections: [
      {
        title: "Templates & Webhooks",
        changes: [
          "Custom template support in SDK npm package",
          "Webhook and template support backend",
          "Template reference error fixes",
          "Tracking event API URL fixes",
          "Dump & load templates from production DB via .sql",
        ],
      },
      {
        title: "Core Notifications",
        changes: [
          "Browser push notifications (Type -1) via service worker",
          "Kafka event stream introduced",
          "SRI checksum validation & domain whitelisting",
          "Rate limiting (30 req/min)",
          "Notification API routes for send & subscribe",
          "Service worker ready for push",
        ],
      },
      {
        title: "Initial Release",
        changes: [
          "Type 0 in-app toast notifications with SSE real-time connection",
          "Basic notification API with Zod validation",
          "Project, website, and template management UI",
          "Dashboard layout with sidebar navigation",
          "Authentication (login, signup, logout, password reset)",
          "JS SDK builder with versioning and checksum/hash",
        ],
      },
    ],
  },
]

function slug(version: string) {
  return version.replace(/\./g, "-")
}

export default function ChangelogPage() {
  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Changelog"
        title="What's new in Pinglet"
        description="All the latest updates and improvements to the SDK, dashboard and API."
        meta={`Latest: ${changelog[0].version} · ${changelog[0].date}`}
      />

      <Container className="py-16 md:py-24">
        <ol className="relative space-y-16 md:space-y-20">
          {changelog.map((release) => (
            <li
              key={release.version}
              id={slug(release.version)}
              className="grid scroll-mt-24 gap-6 md:grid-cols-[200px_minmax(0,1fr)] md:gap-12"
            >
              <div className="md:sticky md:top-24 md:self-start">
                <div className="flex items-center gap-3 md:flex-col md:items-start md:gap-2">
                  <a href={`#${slug(release.version)}`} className="font-mono text-lg font-semibold tracking-tight hover:text-primary">
                    {release.version}
                  </a>
                  <time className="text-sm text-muted-foreground">{release.date}</time>
                  {release.tag && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">
                      <span className="live-dot" aria-hidden="true" />
                      {release.tag}
                    </span>
                  )}
                </div>
              </div>

              <div className="panel divide-y">
                {release.sections.map((section) => (
                  <section key={section.title} className="p-6">
                    <h2 className="eyebrow mb-4 text-foreground">{section.title}</h2>
                    <ul className="space-y-2.5">
                      {section.changes.map((change, i) => (
                        <li key={i} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                          <span aria-hidden="true" className="mt-[0.6rem] h-px w-2.5 shrink-0 bg-primary" />
                          <span>{change}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </main>
  )
}
