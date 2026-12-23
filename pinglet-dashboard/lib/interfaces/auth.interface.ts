/**
 * The signed-in user as kept in the auth store. Login/register/Google return
 * the first four fields; GET /auth/profile fills in the rest.
 */
export interface LoginResponse {
    id: number
    email: string
    first_name?: string | null
    last_name?: string | null
    plan_type?: string
    created_at?: string
    email_verified?: boolean
    email_verified_at?: string | null
    has_password?: boolean
}

export type VerifyEmailStatus = "verified" | "already_verified" | "invalid"
