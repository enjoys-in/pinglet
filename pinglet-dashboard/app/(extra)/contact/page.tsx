"use client"

import { useEffect, useId, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowRight, BookOpen, Github, Mail, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, Section } from "@/components/marketing/layout-primitives"
import { CopyButton } from "@/components/marketing/code-block"
import { GITHUB_REPO_URL } from "@/lib/seo"

const SUPPORT_EMAIL = "support@pinglet.enjoys.in"

const channels = [
  { icon: Mail, title: "Email", body: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}` },
  { icon: MessageSquare, title: "Community", body: "Join our Discord or GitHub Discussions for community support.", href: GITHUB_REPO_URL },
  { icon: BookOpen, title: "Documentation", body: "Most integration questions are answered in the docs.", href: "/docs" },
]

export default function ContactPage() {
  const id = useId()
  const [opened, setOpened] = useState(false)
  const [message, setMessage] = useState("")
  const [plan, setPlan] = useState<string | null>(null)

  // Pricing CTAs link here with ?plan=<name>; prefill the message for them.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("plan")
    if (p && /^[A-Za-z ]{1,24}$/.test(p)) {
      setPlan(p)
      setMessage((m) => m || `Hi! I'd like to upgrade to the ${p} plan.\n\nProject / website: \n`)
    }
  }, [])

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const name = String(data.get("name") ?? "")
    const email = String(data.get("email") ?? "")
    const subject = plan ? `${plan} plan request from ${name}` : `Message from ${name}`
    const body = `${message}\n\n— ${name} <${email}>`
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setOpened(true)
  }

  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Contact"
        title="Talk to the Pinglet team"
        description="Have a question or need help? We'd love to hear from you."
      />

      <Section aria-label="Contact options">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <ul className="space-y-3">
            {channels.map((c) => (
              <li key={c.title}>
                <Link
                  href={c.href}
                  {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="panel-interactive group flex gap-4 p-5"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <c.icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{c.title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{c.body}</span>
                  </span>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
            <li className="flex items-center gap-2 px-1 pt-2 text-xs text-muted-foreground">
              <Github className="size-3.5" aria-hidden="true" />
              Found a bug? Open an issue on GitHub.
            </li>
          </ul>

          <div className="panel p-6 sm:p-8">
            {opened ? (
              <div className="py-6" role="status">
                <h2 className="font-display text-2xl font-semibold tracking-tight">Your email app should be open</h2>
                <p className="mt-2 max-w-[48ch] text-sm text-muted-foreground">
                  We drafted the message for you. If nothing opened, email us directly and we&apos;ll get back to you within 24 hours.
                </p>
                <div className="mt-6 flex items-center justify-between gap-3 rounded-lg border bg-surface py-1 pl-4 pr-1">
                  <span className="truncate font-mono text-sm">{SUPPORT_EMAIL}</span>
                  <CopyButton value={SUPPORT_EMAIL} label="Copy email address" />
                </div>
                <Button variant="outline" className="mt-6 rounded-lg" onClick={() => setOpened(false)}>
                  Edit message
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-semibold tracking-tight">Send us a message</h2>
                  {plan && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      About the <span className="font-medium text-foreground">{plan}</span> plan.
                    </p>
                  )}
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`${id}-name`}>Name</Label>
                    <Input id={`${id}-name`} name="name" autoComplete="name" placeholder="Your name" required className="h-10" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${id}-email`}>Email</Label>
                    <Input id={`${id}-email`} name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="h-10" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${id}-message`}>Message</Label>
                  <Textarea
                    id={`${id}-message`}
                    name="message"
                    placeholder="How can we help?"
                    rows={6}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>
                <div className="flex flex-col-reverse items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">Opens your email app with the message drafted.</p>
                  <Button type="submit" className="rounded-lg">
                    Send message
                    <ArrowRight />
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Container>
      </Section>
    </main>
  )
}
