import Link from "next/link"
import { Video } from "lucide-react"
import serverAxios from "@/lib/api/server.instance"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { ReplayClient } from "./_components/replay-client"

async function fetchSession(id: string) {
  try {
    const { data } = await serverAxios.get('/api/v1/sessions/' + id)
    return data?.result ?? null
  } catch {
    return null
  }
}

export default async function SessionReplayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await fetchSession(id)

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

  return <ReplayClient session={session} />
}
