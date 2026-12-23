import type { Metadata } from "next"

/**
 * Canonical public origin for metadataBase, canonical/OG URLs, robots, sitemap,
 * and JSON-LD. Kept independent of APP_ENV (used for API routing)
 * so production/Docker builds never emit localhost URLs to search or social bots.
 */
export const SITE_URL = (
  // Dynamic lookup: read from the runtime environment, never inlined at build.
  process.env["SITE_URL"] || process.env["NEXT_PUBLIC_SITE_URL"] || "https://pinglet.enjoys.in"
).replace(/\/+$/, "")

export const SITE_NAME = "Pinglet"
export const BRAND_NAME = "ENJOYS"
export const BRAND_DOMAIN = "enjoys.in"
export const BRAND_URL = "https://enjoys.in"
export const GITHUB_ORG_URL = "https://github.com/enjoys-in"
export const GITHUB_REPO_URL = "https://github.com/enjoys-in/pinglet"
export const TWITTER_HANDLE = "@enjoys_in"
export const OG_IMAGE_PATH = "/og-image.png"
export const OG_IMAGE_URL = `${SITE_URL}${OG_IMAGE_PATH}`
export const OG_IMAGE_ALT =
  "Pinglet — Real-Time Web Push, Toast & Template Notifications powered by enjoys.in"

export interface PageSeoInput {
  title: string
  description: string
  path: string
  keywords?: string[]
  noIndex?: boolean
  ogType?: "website" | "article"
}

/**
 * Builds complete Next.js Metadata for a route, including canonical URL,
 * Open Graph (WhatsApp, Facebook, LinkedIn, Slack, Discord, Reddit), and X/Twitter cards.
 */
export function createPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
  ogType = "website",
}: PageSeoInput): Metadata {
  const normalizedPath = path === "/" ? "/" : `/${path.replace(/^\/+|\/+$/g, "")}`
  const canonicalUrl = `${SITE_URL}${normalizedPath === "/" ? "" : normalizedPath}`
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`

  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: {
      canonical: normalizedPath,
    },
    openGraph: {
      type: ogType,
      locale: "en_US",
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [
        {
          url: OG_IMAGE_URL,
          secureUrl: OG_IMAGE_URL,
          width: 1200,
          height: 630,
          alt: OG_IMAGE_ALT,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
      title: fullTitle,
      description,
      images: [
        {
          url: OG_IMAGE_URL,
          alt: OG_IMAGE_ALT,
          width: 1200,
          height: 630,
        },
      ],
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            nocache: true,
            googleBot: {
              index: false,
              follow: false,
              noimageindex: true,
            },
          },
        }
      : {}),
  }
}
