import {
  Activity,
  BarChart3,
  Bell,
  FolderOpen,
  GitBranch,
  Globe2,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  type LucideIcon,
  Settings,
  UserMinus,
  Users,
  Video,
  WalletCards,
  Webhook,
} from "lucide-react"

export interface NavItem {
  title: string
  url: string
  icon: LucideIcon
  /** Extra words the command palette should match on. */
  keywords?: string[]
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

/** Single source of truth for dashboard navigation (sidebar, command palette, breadcrumbs). */
export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { title: "Dashboard", url: "/u/dashboard", icon: LayoutDashboard, keywords: ["home", "overview"] },
      { title: "Analytics", url: "/u/analytics", icon: BarChart3, keywords: ["charts", "stats", "metrics"] },
      { title: "Activity", url: "/u/activity", icon: Activity, keywords: ["visitors", "events", "pages"] },
      { title: "Sessions", url: "/u/sessions", icon: Video, keywords: ["replay", "recordings"] },
      { title: "Unsubscribes", url: "/u/unsubscribe-analytics", icon: UserMinus, keywords: ["churn", "opt-out"] },
    ],
  },
  {
    title: "Engage",
    items: [
      { title: "Notifications", url: "/u/notifications", icon: Bell, keywords: ["send", "push", "campaign"] },
      { title: "Subscribers", url: "/u/subscribers", icon: Users, keywords: ["audience", "push", "devices", "subscriptions"] },
      { title: "Inbox", url: "/u/inbox", icon: Inbox, keywords: ["messages", "history"] },
      { title: "Flows", url: "/u/flows", icon: GitBranch, keywords: ["automation", "workflow", "journey"] },
      { title: "Templates", url: "/u/templates", icon: WalletCards, keywords: ["design", "html"] },
      { title: "Widgets", url: "/u/widgets", icon: HeartHandshake, keywords: ["popup", "embed"] },
    ],
  },
  {
    title: "Setup",
    items: [
      { title: "Websites", url: "/u/websites", icon: Globe2, keywords: ["domains", "sites"] },
      { title: "Projects", url: "/u/projects", icon: FolderOpen, keywords: ["sdk", "integration", "keys"] },
      { title: "Webhooks", url: "/u/webhooks", icon: Webhook, keywords: ["integrations", "events", "callbacks"] },
      { title: "Settings", url: "/u/settings", icon: Settings, keywords: ["account", "profile", "preferences"] },
    ],
  },
]

export const QUICK_ACTIONS: NavItem[] = [
  { title: "Send a notification", url: "/u/notifications/create", icon: Bell, keywords: ["new", "create"] },
  { title: "Create a project", url: "/u/projects/create", icon: FolderOpen, keywords: ["new"] },
  { title: "Build a flow", url: "/u/flows/manage", icon: GitBranch, keywords: ["new", "automation"] },
  { title: "Create a template", url: "/u/templates/create", icon: WalletCards, keywords: ["new"] },
  { title: "Create a widget", url: "/u/widgets/create", icon: HeartHandshake, keywords: ["new"] },
  { title: "Add a webhook", url: "/u/webhooks/create", icon: Webhook, keywords: ["new"] },
]

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

/** True when `pathname` is the item's page or one of its sub-pages. */
export function isNavActive(pathname: string, url: string) {
  return pathname === url || pathname.startsWith(url + "/")
}

const SEGMENT_LABELS: Record<string, string> = {
  create: "New",
  update: "Edit",
  manage: "Builder",
  build: "Build",
  prebuilt: "Prebuilt",
}

/**
 * Intermediate paths that have no page of their own (only sub-pages), so their
 * crumb must not link anywhere. Patterns match the full crumb href.
 */
const NON_PAGE_PATHS = [/^\/u\/flows\/[^/]+$/]

/** Human-friendly breadcrumb trail for a /u/* path. Opaque ids are shortened. */
export function breadcrumbsFor(pathname: string) {
  const segments = pathname.split("/").filter(Boolean)
  const crumbs: { title: string; href: string; linkable: boolean }[] = []
  segments.forEach((segment, index) => {
    if (index === 0 && segment === "u") return
    const href = "/" + segments.slice(0, index + 1).join("/")
    const navItem = ALL_ITEMS.find((i) => i.url === href)
    let title = navItem?.title ?? SEGMENT_LABELS[segment]
    if (!title) {
      const looksLikeId = /^[0-9]+$/.test(segment) || segment.length > 16
      title = looksLikeId
        ? `#${segment.slice(0, 8)}`
        : segment.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    }
    crumbs.push({ title, href, linkable: !NON_PAGE_PATHS.some((re) => re.test(href)) })
  })
  return crumbs
}
