"use client"

import { useParams } from "next/navigation"
import { useCachedFetch } from "@/lib/use-cached-fetch"
import { fetchApiResult } from "../../_lib/page-data"
import Loading from "./loading"
import { EditTemplatePage } from "./client.page"
import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"



/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function Page() {
    const { id } = useParams<{ id: string }>()
    const { data, error, version } = useCachedFetch(`template:${id}`, () => fetchApiResult<any>(`/api/v1/template/${id}`))
    if (!data && !error) return <Loading />
    if (data) return <EditTemplatePage key={version} data={data} />
    {
        return (
            <EmptyState
                icon={AlertTriangle}
                title="Couldn't load this template"
                description={(error as Error | undefined)?.message || "The template may have been deleted, or the server is unavailable."}
                action={
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/u/templates">Back to templates</Link>
                    </Button>
                }
            />
        )
    }
}

