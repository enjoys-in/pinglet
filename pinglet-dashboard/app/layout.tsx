import "./globals.css"
import type React from "react"
import type { Metadata, Viewport } from "next"
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import NextTopLoader from "nextjs-toploader"
import Script from "next/script"
import {
  BRAND_DOMAIN,
  BRAND_NAME,
  BRAND_URL,
  GITHUB_ORG_URL,
  GITHUB_REPO_URL,
  OG_IMAGE_ALT,
  OG_IMAGE_URL,
  SITE_NAME,
  SITE_URL,
  TWITTER_HANDLE,
} from "@/lib/seo"

const fontSans = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" })
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" })
const fontDisplay = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" })

const DEFAULT_TITLE = "Pinglet — Web Push & Real-Time Notification Service | Powered by enjoys.in"
const DEFAULT_DESCRIPTION =
  "Send real-time browser push, in-app toast, glassmorphism overlays & custom template notifications. Lightweight JS SDK, visual flow builder, SSE & REST API powered by enjoys.in."

export const viewport: Viewport = {
  themeColor: [
    { color: "#7c3aed" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  colorScheme: "dark light",
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  // ─── Core ────────────────────────────────────────────────
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Pinglet — Powered by enjoys.in",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  generator: "Next.js",
  referrer: "origin-when-cross-origin",
  authors: [{ name: BRAND_NAME, url: BRAND_URL }],
  creator: BRAND_NAME,
  publisher: BRAND_NAME,
  category: "Developer Tools",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },

  // ─── Keywords ────────────────────────────────────────────
  keywords: [
    "Pinglet",
    "Pinglet SDK",
    "pinglet.enjoys.in",
    "enjoys.in",
    "ENJOYS",
    "web push notifications",
    "push notification service",
    "in-app notifications",
    "real-time notifications",
    "notification SDK",
    "javascript notification library",
    "browser push notifications",
    "toast notifications",
    "glassmorphism notifications",
    "notification API",
    "notification flow builder",
    "event-driven notifications",
    "user engagement",
    "SaaS notifications",
    "notification templates",
    "custom notifications",
    "notification workflow",
    "web notification service",
    "lightweight push SDK",
    "developer notification tool",
    "notification automation",
    "server-sent events notifications",
    "SSE notifications",
    "real-time messaging",
    "user retention notifications",
    "transactional notifications",
    "marketing notifications",
    "onboarding notifications",
  ],

  // ─── Open Graph (WhatsApp, Facebook, LinkedIn, Slack, Discord, Reddit) ──
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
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

  // ─── X / Twitter Card ────────────────────────────────────
  twitter: {
    card: "summary_large_image",
    site: TWITTER_HANDLE,
    creator: TWITTER_HANDLE,
    title: DEFAULT_TITLE,
    description:
      "Real-time browser push, toast, glassmorphism & template notifications. Lightweight SDK + visual flow builder powered by enjoys.in.",
    images: [
      {
        url: OG_IMAGE_URL,
        alt: OG_IMAGE_ALT,
        width: 1200,
        height: 630,
      },
    ],
  },

  // ─── Robots ──────────────────────────────────────────────
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // ─── Icons & Web App Manifest ────────────────────────────
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/apple-icon.svg", type: "image/svg+xml" },
    ],
  },

  // ─── Apple Web App ───────────────────────────────────────
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: SITE_NAME,
  },

  // ─── Alternate & Canonical ───────────────────────────────
  alternates: {
    canonical: "/",
  },

  // ─── Extra meta tags (Slack unfurl fields, Microsoft, Mobile) ──────────
  other: {
    "msapplication-TileColor": "#7c3aed",
    "mobile-web-app-capable": "yes",
    "twitter:label1": "Powered by",
    "twitter:data1": BRAND_DOMAIN,
    "twitter:label2": "Category",
    "twitter:data2": "Web Push & Real-Time SDK",
  },
}

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: BRAND_NAME,
      url: BRAND_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/icon-192.png`,
        width: 192,
        height: 192,
      },
      sameAs: [
        BRAND_URL,
        GITHUB_ORG_URL,
        GITHUB_REPO_URL,
        "https://x.com/enjoys_in",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: "Pinglet by enjoys.in",
      description: DEFAULT_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      applicationCategory: "DeveloperApplication",
      applicationSubCategory: "Web Push Notification Service",
      operatingSystem: "Any (Web Browser)",
      browserRequirements: "Requires JavaScript",
      description: DEFAULT_DESCRIPTION,
      url: SITE_URL,
      image: OG_IMAGE_URL,
      screenshot: OG_IMAGE_URL,
      downloadUrl: "https://www.npmjs.com/package/@enjoys/pinglet",
      featureList: [
        "Browser Push Notifications (VAPID / Service Worker)",
        "In-App Toast & Glassmorphism Overlays",
        "Server-Sent Events (SSE) Real-Time Delivery",
        "Custom HTML & Template Notifications",
        "Visual Notification Flow Builder",
        "Webhooks & Delivery Analytics",
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        description: "Free tier available",
      },
      author: { "@id": `${SITE_URL}/#organization` },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${fontSans.variable} ${fontMono.variable} ${fontDisplay.variable} font-sans`}>
        {/* Runtime config (env read per request on the server) — must run before any app code. */}
        <Script src="/runtime-config.js" strategy="beforeInteractive" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd),
          }}
        />
        <NextTopLoader color="hsl(256, 84%, 60%)" showSpinner={false} height={2} />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster />
          <SonnerToaster richColors closeButton />
        </ThemeProvider>
      </body>
    </html>
  )
}
