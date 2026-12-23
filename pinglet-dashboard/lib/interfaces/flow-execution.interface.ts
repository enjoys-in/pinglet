/** Row of GET /api/v1/flows/:id/logs (FlowExecutionEntity, newest first). */
export type FlowExecutionStatus = "running" | "completed" | "failed"

export interface FlowExecutionLogEntry {
  node_id: string
  node_type: string
  status: "success" | "error" | "skipped"
  started_at: string
  ended_at?: string
  error?: string
  output?: Record<string, any>
}

export interface FlowExecution {
  id: string
  flow_id: string
  project_id: string
  /**
   * `running` also covers executions parked on a DELAY node: the rest of the flow
   * resumes from a delayed job and the execution stays running until it finishes.
   */
  status: FlowExecutionStatus
  trigger_event: string | null
  trigger_payload: Record<string, any> | null
  execution_log: FlowExecutionLogEntry[]
  nodes_executed: number
  notifications_sent: number
  error_message: string | null
  duration_ms: number
  created_at: string
  completed_at: string | null
}
