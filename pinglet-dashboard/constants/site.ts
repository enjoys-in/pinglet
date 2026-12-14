import { __config } from "./config"

export type SiteConfigType = typeof SiteConfig

export const SiteConfig = {
    name: "Pinglet",
    url: "https://pinglet.enjoys.in",
    apiUrl: __config.APP.APP_URL,
    description:
        "Modern web push & real-time notification platform powered by enjoys.in. Send browser push, in-app toast, glassmorphism & custom template notifications with a lightweight SDK.",
    mainNav: [
        {
            title: "Home",
            href: "/",
        },
    ],
    links: {
        docs: __config.APP.APP_URL,
        enjoys: "https://enjoys.in",
        github: "https://github.com/enjoys-in/pinglet",
        twitter: "https://x.com/enjoys_in",
    },
    poweredBy: {
        name: "enjoys.in",
        url: "https://enjoys.in",
    },
    ogImage: "/og-image.png",
    twitterHandle: "@enjoys_in",
    ServerName: "Pinglet — Powered by enjoys.in",
    Keywords: [
        // Core product
        "Pinglet",
        "Pinglet SDK",
        "enjoys.in",
        "web push notifications",
        "push notification service",
        "in-app notifications",
        "real-time notifications",
        "notification SDK",

        // Notification types
        "toast notifications",
        "browser push notifications",
        "glassmorphism notifications",
        "custom template notifications",
        "transactional notifications",

        // Developer tools
        "javascript notification library",
        "notification API",
        "lightweight push SDK",
        "server-sent events",
        "SSE notifications",
        "developer notification tool",

        // Features
        "notification flow builder",
        "event-driven notifications",
        "notification automation",
        "notification workflow",
        "notification templates",

        // Use cases
        "user engagement notifications",
        "SaaS notifications",
        "onboarding notifications",
        "marketing notifications",
        "user retention",
        "real-time messaging",
    ],
}
