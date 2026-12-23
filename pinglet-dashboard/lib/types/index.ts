export interface ApiResponse<T> {
  result: T;
  message: string;
  success: boolean;
}
/** GET /api/v1/auth/profile (and PUT /api/v1/account/profile) */
export interface UserProfileResponse {
  id: number;
  email: string;
  first_name: string | null;
  last_name: string | null;
  plan_type: string;
  created_at: string;
  email_verified: boolean;
  email_verified_at: string | null;
  /** false for Google-created accounts that never chose a password */
  has_password: boolean;
}

/** GET/PUT /api/v1/account/settings */
export interface NotificationPreferences {
  is_notification_enabled: boolean;
  email_weekly_report: boolean;
  email_on_quota_warning: boolean;
  email_on_webhook_failure: boolean;
}