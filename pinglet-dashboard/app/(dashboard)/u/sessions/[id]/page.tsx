"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { useCachedFetch } from "@/lib/use-cached-fetch"
import { fetchApiResult } from "../../_lib/page-data"
import { ReplayClient } from "./_components/replay-client"
import Loading from "./loading"

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function SessionReplayPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session, error, version } = useCachedFetch(`session:${id}`, () => fetchApiResult<any>('/api/v1/sessions/' + id))

  if (!session && !error) return <Loading />
  if (!session) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          className="w-full max-w-md"
          icon={Video}
          title="Session not found"
          description="This recording may have been deleted or you don't have access to it."
          action={
            <Button asChild variant="outline">
              <Link href="/u/sessions">Back to recordings</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return <ReplayClient key={version} session={session} />
}
