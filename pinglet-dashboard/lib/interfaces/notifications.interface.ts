 

export interface GetAllNotificationsResponse {
  id: string
  is_active: boolean
  total_request: number
  total_sent: number
  total_clicked: number
  total_failed: number
  total_closed: number
  total_dropped: number
  created_at: string
  project: Project
}

export interface Project {
  id: number
  unique_id: string
  name: string
  website: Website
}

export interface Website {
  id: number
  domain: string
}

/** Row from GET /dashboard/recent-notifications (notification_inbox joined to projects). */
export interface RecentNotification {
  id: string
  /** Project unique_id */
  project_id: string
  /** Project numeric id */
  project_db_id: number
  project_name: string
  title: string
  body: string | null
  icon: string | null
  image: string | null
  url: string | null
  /** "-1" = browser push, "0" = in-page, "1" = template, "2" = glassmorphism */
  type: string
  created_at: string
}

/** Per-project aggregate row from GET /my-notification/:id (NotificationEntity, no relations). */
export interface NotificationAggregate {
  id: string
  project_id: string
  is_active: boolean
  total_request: number
  total_sent: number
  total_clicked: number
  total_failed: number
  total_closed: number
  total_dropped: number
  total_dismissed?: number
  total_delivered?: number
  total_queued?: number
  created_at: string
  updated_at?: string
}

/** Raw lifecycle event from GET /my-notifications/logs (NotificationLogEntity). */
export interface NotificationLogRow {
  id: string
  project_id: string
  event: string
  type: string | null
  /** Unix epoch ms as a digit string */
  triggered_at: string | null
  notification_id: string | null
  metadata: Record<string, any> | null
  created_at: string
}

/** Pending scheduled send from GET /scheduled-notifications. */
export interface ScheduledNotification {
  /** BullMQ job id (use it to cancel) */
  id: string
  /** Project unique_id */
  projectId: string
  /** Project numeric id */
  projectDbId: number
  projectName: string
  title: string
  /** "-1" = browser push, "0" = in-page, "1" = template, "2" = glassmorphism */
  type: string
  /** ISO 8601 */
  scheduleAt: string
  createdAt: string
}

/** `result` of POST /project/:id/send when `scheduleAt` is given. */
export interface ScheduledSendResult {
  scheduled: true
  jobId: string
  scheduleAt: string
}
