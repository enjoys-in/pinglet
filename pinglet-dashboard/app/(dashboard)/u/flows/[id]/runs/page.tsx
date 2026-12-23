"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Edit, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { API } from "@/lib/api/handler"
import type { FlowExport } from "@/components/workflow/notification-flow/types"
import { buildFlowEditorUrl, normalizeFlow } from "../../../_lib/flows"
import { FlowRunsTable } from "../../_components/flow-runs"

/** /u/flows/[id]/runs — execution history of one flow. */
export default function FlowRunsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [flow, setFlow] = useState<FlowExport | null>(null)

  useEffect(() => {
    let cancelled = false
    API.getFlowById(id)
      .then(({ data }) => {
        if (!cancelled && data?.success && data.result) setFlow(normalizeFlow(data.result))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [id])

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="space-y-4">
        <Link href="/u/flows" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Flows
        </Link>
        <PageHeader
          eyebrow="Run history"
          title={
            <span className="flex items-center gap-3">
              <span className="truncate">{flow?.name || "Flow runs"}</span>
              {flow && <StatusBadge status={flow.status} className="font-sans" />}
            </span>
          }
          description="Every execution of this flow: what triggered it, which steps ran and what was sent."
          actions={
            <Button asChild variant="outline">
              <Link href={buildFlowEditorUrl(id, flow?.projectId)}>
                <Edit className="mr-2 h-4 w-4" />
                Open editor
              </Link>
            </Button>
          }
        />
      </div>

      <div className="panel overflow-hidden">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <History className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-[15px] font-semibold tracking-tight">Executions</h2>
        </div>
        <FlowRunsTable flowId={id} flow={flow} />
      </div>
    </div>
  )
}
