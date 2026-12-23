"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Clock, Globe, Calendar, Video, MousePointerClick } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { SectionCard } from "@/components/dashboard/section-card"
import { PropertyList } from "@/components/dashboard/property-list"
import { CopyButton } from "@/components/dashboard/copy-field"
import { EmptyState } from "@/components/dashboard/empty-state"

interface SessionData {
  id: string
  visitor_id: string
  page_url: string
  duration_ms: number
  events: any[]
  created_at: string
}

export function ReplayClient({ session }: { session: SessionData }) {
  const playerRef = useRef<HTMLDivElement>(null)
  const playerInstanceRef = useRef<any>(null)

  useEffect(() => {
    if (!session.events?.length || !playerRef.current) return

    let mounted = true

    const initPlayer = async () => {
      try {
        const rrwebPlayer = await import("rrweb-player")
        await import("rrweb-player/dist/style.css")

        if (!mounted || !playerRef.current) return

        // Clear previous player
        playerRef.current.innerHTML = ""

        playerInstanceRef.current = new rrwebPlayer.default({
          target: playerRef.current,
          props: {
            events: session.events,
            width: playerRef.current.clientWidth,
            height: 500,
            autoPlay: false,
            showController: true,
            speedOption: [1, 2, 4, 8],
          },
        })
      } catch (e) {
        console.error("Failed to load rrweb-player:", e)
        if (playerRef.current) {
          playerRef.current.innerHTML = '<p class="text-center text-sm text-muted-foreground py-12">Failed to load replay player. Make sure rrweb-player is installed.</p>'
        }
      }
    }

    initPlayer()

    return () => {
      mounted = false
      if (playerInstanceRef.current?.$destroy) {
        playerInstanceRef.current.$destroy()
      }
    }
  }, [session.events])

  const eventCount = session.events?.length ?? 0
  const duration = session.duration_ms ? `${Math.round(session.duration_ms / 1000)}s` : "—"
  const recorded = session.created_at ? new Date(session.created_at).toLocaleString() : "—"

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 h-7 gap-1 px-2 text-muted-foreground">
          <Link href="/u/sessions">
            <ArrowLeft className="h-3.5 w-3.5" />
            Session recordings
          </Link>
        </Button>
      </div>

      <PageHeader
        eyebrow="Session replay"
        title={
          <span className="flex items-center gap-2">
            Visitor <span className="font-mono text-xl font-medium text-muted-foreground md:text-2xl">{session.visitor_id?.slice(0, 16)}…</span>
          </span>
        }
        description={
          <span className="font-mono text-xs" title={session.page_url}>
            {session.page_url}
          </span>
        }
        actions={<Badge variant="muted" className="numeric">{eventCount.toLocaleString()} events</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Duration" icon={Clock} tone="warning" value={duration} />
        <StatCard label="Recorded events" icon={MousePointerClick} tone="primary" value={eventCount.toLocaleString()} />
        <StatCard label="Page" icon={Globe} tone="info" value={<span className="block truncate text-base font-medium">{session.page_url || "—"}</span>} />
        <StatCard label="Recorded" icon={Calendar} tone="neutral" value={<span className="text-base font-medium">{recorded}</span>} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <SectionCard title="Replay" description="Use the controls to play, scrub and change speed." icon={Video} flush>
          {eventCount > 0 ? (
            <div className="p-4">
              <div ref={playerRef} className="overflow-hidden rounded-lg border bg-surface" />
            </div>
          ) : (
            <EmptyState compact icon={Video} title="Nothing to replay" description="This recording has no captured events." />
          )}
        </SectionCard>

        <SectionCard title="Properties">
          <PropertyList
            items={[
              {
                label: "Session ID",
                value: (
                  <span className="inline-flex max-w-full items-center justify-end gap-1">
                    <span className="truncate font-mono text-xs">{session.id}</span>
                    <CopyButton value={String(session.id)} label="Copy session ID" className="h-6 w-6" />
                  </span>
                ),
              },
              {
                label: "Visitor ID",
                value: (
                  <span className="inline-flex max-w-full items-center justify-end gap-1">
                    <span className="truncate font-mono text-xs">{session.visitor_id}</span>
                    {session.visitor_id && <CopyButton value={session.visitor_id} label="Copy visitor ID" className="h-6 w-6" />}
                  </span>
                ),
              },
              { label: "Page URL", value: session.page_url || "—", mono: true },
              { label: "Duration", value: <span className="numeric">{duration}</span> },
              { label: "Events", value: <span className="numeric">{eventCount.toLocaleString()}</span> },
              { label: "Recorded", value: recorded },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  )
}
