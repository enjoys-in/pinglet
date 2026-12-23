/** Row of GET /api/v1/sessions?projectId= — one row per stitched session. */
export interface SessionRecordingRow {
  id: string
  project_id: string
  visitor_id: string
  /** SDK session id (null for recordings from pre-chunking SDKs). */
  session_id: string | null
  duration_ms: number
  page_url: string | null
  user_agent: string | null
  event_count: number
  chunk_count: number
  created_at: string
  updated_at: string
}

/** GET /api/v1/sessions/:id — recording with all chunk events merged in order. */
export interface SessionReplay extends SessionRecordingRow {
  events: any[]
  chunks_received: number
  /** Chunk indexes below the highest received one that never arrived. */
  missing_chunks: number[]
  /** False when the initial rrweb snapshot (chunk 0) is missing. */
  has_full_snapshot: boolean
}
