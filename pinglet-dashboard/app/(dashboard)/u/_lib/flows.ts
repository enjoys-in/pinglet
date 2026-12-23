import type { FlowExport } from "@/components/workflow/notification-flow/types"

/**
 * The flows API returns `project_id` (FlowEntity column) while the dashboard's
 * FlowExport type uses `projectId`. Normalize every flow coming from the API
 * (or from an older IndexedDB cache) so both shapes work everywhere.
 */
export function normalizeFlow(raw: any): FlowExport {
  const projectId = raw?.projectId ?? raw?.project_id ?? ""
  return {
    ...raw,
    id: String(raw?.id ?? ""),
    name: typeof raw?.name === "string" ? raw.name : "Untitled Flow",
    projectId: typeof projectId === "string" ? projectId : String(projectId),
    status: raw?.status === "active" || raw?.status === "paused" ? raw.status : "draft",
    nodes: Array.isArray(raw?.nodes) ? raw.nodes : [],
    edges: Array.isArray(raw?.edges) ? raw.edges : [],
  }
}

export const normalizeFlows = (rows: unknown): FlowExport[] =>
  Array.isArray(rows) ? rows.filter((r) => r && typeof r === "object" && (r as any).id).map(normalizeFlow) : []

/** Shape returned by GET /flows/stats (flow.service getStats). */
export interface FlowStats {
  totalFlows: number
  activeFlows: number
  eventTriggers: number
  notificationActions: number
}

export function buildFlowEditorUrl(flowId: string, projectId?: string) {
  const params = new URLSearchParams({ id: flowId })
  if (projectId) params.set("projectId", projectId)
  return `/u/flows/manage/build?${params.toString()}`
}
