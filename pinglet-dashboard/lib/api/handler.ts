import axios from "axios";
import { instance } from "./client.instance";
import { __config } from "@/constants/config";
import { LoginResponse } from "../interfaces/auth.interface";
import { ApiResponse, UserProfileResponse } from "../types";
import { AllWebsitesResponse } from "../interfaces/website.interface";
import { signal } from "../requestController";
import { TemplateCategoryResponse } from "../interfaces/template-category.interface";
import { TemplateCategoryWithTemplate, TemplateResponse } from "../interfaces/templates.interface";
import { AllProjectsResponse } from "../interfaces/project.interface";
import { GetAllNotificationsResponse, NotificationLogRow, RecentNotification, ScheduledNotification } from "../interfaces/notifications.interface";
import { WebhookResponse } from "../interfaces/webhook.interface";

const adminRoutes = (url: string) => `/api/v1/admin${url}`
const apiRoutes = (url: string) => `/api/v1/${url}`

const authHeaders = {
    'X-App-Version': '1.0.0',
    'X-App-Name': 'Pinglet',
    'x-api-key': __config.APP.API_KEY,
    'Accept': 'application/json',
}

export class API {
    static handleLogin(data: any) {
        return axios.post<ApiResponse<LoginResponse>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/login', data, {
            headers: authHeaders,
            // Same-origin via the /api/v1 proxy, so the access_token cookie is first-party.
            withCredentials: true,
        })
    }
    static resetPassword(token: string, email: string, data: { password: string; confirmPassword: string }) {
        // AuthController.ResetPassword reads token/email from the JSON body, not the query string.
        return axios.post<ApiResponse<null>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/reset-password', { ...data, token, email }, {
            headers: authHeaders,
        })
    }
    static forgetPassword(email: string) {
        // Backend route is POST /auth/forget-password and reads req.body.email.
        return axios.post<ApiResponse<null>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/forget-password', { email }, {
            headers: authHeaders,
        })
    }
    static handleRegister(data: { email: string; password: string }) {
        return axios.post<ApiResponse<LoginResponse>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/register', data, {
            headers: authHeaders,
            withCredentials: true,
        })
    }
    /** @deprecated use handleRegister — kept for older callers. */
    static handleSignup(data: any) {
        return API.handleRegister(data)
    }
    /** Starts Google sign-in; resolves with the Google consent URL to navigate to. */
    static startGoogleLogin() {
        return axios.post<ApiResponse<{ redirect_uri: string }>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/google', {}, {
            headers: authHeaders,
            withCredentials: true,
        })
    }
    /** Completes Google sign-in with the code/state Google redirected back with. */
    static completeGoogleLogin(code: string, state: string) {
        return axios.get<ApiResponse<LoginResponse>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/callback', {
            params: { code, state },
            headers: authHeaders,
            withCredentials: true,
        })
    }
    static handleLogout() {
        return instance.post('/api/v1/auth/logout', {}, {
            headers: {
                'X-App-Name': 'Pinglet',
                'x-api-key': __config.APP.API_KEY,
                'Accept': 'application/json',
                'Access-Control-Allow-Origin': __config.APP.APP_URL,
            },
            withCredentials: true
        })
    }
    static getWebsites() {
        return instance.get<ApiResponse<AllWebsitesResponse[]>>('/api/v1/websites', {
            signal: signal("/api/v1/websites")
        })
    }
    static getSingleWebsite(id: string) {
        return instance.get('/api/v1/website/' + id)
    }
    static addNewWebsite(data: any) {
        return instance.post('/api/v1/website', data)
    }
    static updateWebsite(websiteId: string, data: any) {
        return instance.put('/api/v1/website/' + websiteId, data, {
            signal: signal("/api/v1/websites", "PUT")
        })
    }
    static deleteWebsite(websiteId: string) {
        return instance.delete('/api/v1/website/' + websiteId, {
            signal: signal("/api/v1/websites", "DELETE")
        })
    }
    static getTemplateCategories() {
        return instance.get<ApiResponse<TemplateCategoryResponse[]>>('/api/v1/template-categories', {
            // signal: signal("/api/v1/template-categories", "DELETE")
        })
    }
    /**
     * Sends a notification as the logged-in owner via the JWT-protected
     * POST /project/:id/send, so the project's secret key never reaches the browser.
     * `data.projectId` (unique_id or numeric id) selects the project.
     */
    static sendProjectNotification(data: { projectId: string | number; [key: string]: any }) {
        return instance.post<ApiResponse<any>>(`/api/v1/project/${encodeURIComponent(String(data.projectId))}/send`, data)
    }
    /** @deprecated kept for existing callers; now routes through sendProjectNotification. */
    static demoNotification(data: any) {
        return API.sendProjectNotification(data)
    }
    /** Public marketing demo: sends only to the server's DEMO_PROJECT_ID project. */
    static publicDemoNotification(data: any) {
        return axios.post<ApiResponse<any>>(__config.APP.REQUEST_BASE_URL + '/api/v1/notifications/demo-send', data, { headers: authHeaders })
    }
    /** Owner-only: the project's server-side secret key for POST /notifications/send. */
    static getProjectSecret(projectId: string | number) {
        return instance.get<ApiResponse<{ unique_id: string; secret_key: string }>>(`/api/v1/project/${projectId}/secret`)
    }
    /** Owner-only: rotate the secret key (the old key stops working immediately). */
    static rotateProjectSecret(projectId: string | number) {
        return instance.post<ApiResponse<{ unique_id: string; secret_key: string }>>(`/api/v1/project/${projectId}/secret/rotate`, {})
    }
    static createProject(data: any) {
        return instance.post<ApiResponse<{ id: number }>>('/api/v1/project', data)
    }
    static deleteProject(id: string | number) {
        return instance.delete<ApiResponse<{ id: number }>>('/api/v1/project/' + id,)
    }
    static getProject(id: string | number) {
        return instance.get<ApiResponse<{ id: number }>>('/api/v1/project/' + id,)
    }
    static updateProject(id: string | number, data: any) {
        return instance.put<ApiResponse<{ id: number }>>('/api/v1/project/' + id, data)
    }
    static getAllProjects() {
        return instance.get<ApiResponse<AllProjectsResponse[]>>('/api/v1/projects')
    }
    static getTemplatesByCategory(categoryId: string) {
        return instance.get<ApiResponse<TemplateCategoryWithTemplate>>(`/api/v1/template-categories/${categoryId}/templates`, {
            // signal: signal("/api/v1/template-categories", "DELETE")
        })
    }
    static getUserProfile() {
        return instance.get<ApiResponse<UserProfileResponse>>('/api/v1/auth/profile')
    }
    static getMyNotifications(isLatest: boolean = false, limited: boolean = false) {
        return instance.get<ApiResponse<GetAllNotificationsResponse[]>>('/api/v1/my-notifications', {
            params: { ...(isLatest ? { latest: true } : {}), ...(limited ? { limited: true } : {}) },
        })
    }
    static getMyNotification(notification_id: string | number) {
        return instance.get<ApiResponse<any>>('/api/v1/my-notification/' + notification_id)
    }
    static getMyNotificationsByProjectId(project_id: string | number) {
        return instance.get<ApiResponse<any>>('/api/v1/my-notifications/' + project_id)
    }
    /** Raw lifecycle logs (newest first); `projectUniqueId` narrows to one project via ?projectId=. */
    static getMyNotificationsLogs(projectUniqueId?: string) {
        return instance.get<ApiResponse<NotificationLogRow[]>>('/api/v1/my-notifications/logs', {
            params: projectUniqueId ? { projectId: projectUniqueId } : undefined,
        })
    }
    static getMyNotificationsLogById(logs_id: string | number) {
        return instance.get<ApiResponse<any>>('/api/v1/my-notification/logs/' + logs_id)
    }

    static getWidgets() {
        return instance.get<ApiResponse<any>>('/api/v1/widgets')
    }
    static createWidget(data: any) {
        return instance.post<ApiResponse<any>>('/api/v1/widget', data)
    }
    static updateWidget(widget_id: string, data: any) {
        return instance.put<ApiResponse<any>>('/api/v1/widget/' + widget_id, data)
    }
    static deleteWidget(widget_id: string) {
        return instance.delete<ApiResponse<any>>('/api/v1/widget/' + widget_id)
    }
    static getWidgetById(widget_id: string) {
        return instance.get<ApiResponse<any>>('/api/v1/widget/' + widget_id)
    }

    // Webhooks
    static getAllWebhooks() {
        return instance.get<ApiResponse<WebhookResponse[]>>('/api/v1/webhooks')
    }
    static getWebhookById(webhook_id: string | number) {
        return instance.get<ApiResponse<any>>('/api/v1/webhook/' + webhook_id)
    }
    static getWebhooksByProjectId(project_id: string | number) {
        return instance.get<ApiResponse<any>>('/api/v1/webhooks/project/' + project_id)
    }
    static createWebhook(data: any) {
        return instance.post<ApiResponse<{ id: number }>>('/api/v1/webhook', data)
    }
    static updateWebhook(webhook_id: string | number, data: any) {
        return instance.put<ApiResponse<{ id: number }>>('/api/v1/webhook/' + webhook_id, data)
    }
    static deleteWebhook(webhook_id: string | number) {
        return instance.delete<ApiResponse<any>>('/api/v1/webhook/' + webhook_id)
    }
    /** Queues a test event for the webhook (POST /webhook/:id/test). */
    static testWebhook(webhook_id: string | number) {
        return instance.post<ApiResponse<{ id: number } | null>>('/api/v1/webhook/' + webhook_id + '/test')
    }

    static createTemplate(data: any) {
        return instance.post<ApiResponse<{ id: number }>>('/api/v1/template', data)
    }
    static updateTemplate(template_id: string | number, data: any) {
        return instance.put<ApiResponse<{ id: number }>>('/api/v1/template/' + template_id, data)
    }
    static deleteTemplate(template_id: string | number) {
        return instance.delete<ApiResponse<any>>('/api/v1/template/' + template_id)
    }
    static getTemplateById(template_id: string | number) {
        return instance.get<ApiResponse<TemplateResponse>>('/api/v1/template/' + template_id)
    }

    // Dashboard & Analytics
    static getDashboardStats() {
        return instance.get<ApiResponse<any>>('/api/v1/dashboard/stats')
    }
    static getDashboardNotificationsChart(period: string = 'weekly') {
        return instance.get<ApiResponse<any>>('/api/v1/dashboard/notifications-chart?period=' + period)
    }
    static getDashboardRatesChart(period: string = 'weekly') {
        return instance.get<ApiResponse<any>>('/api/v1/dashboard/rates-chart?period=' + period)
    }
    static getDashboardSubscribers(limit: number = 10) {
        return instance.get<ApiResponse<any>>('/api/v1/dashboard/subscribers?limit=' + limit)
    }
    /** Latest notifications sent; `projectUniqueId` narrows to one project. limit is clamped 1..50 server-side. */
    static getRecentNotifications(limit: number = 10, projectUniqueId?: string) {
        return instance.get<ApiResponse<RecentNotification[]>>('/api/v1/dashboard/recent-notifications', {
            params: { limit, ...(projectUniqueId ? { project_id: projectUniqueId } : {}) },
        })
    }
    static getDeliveryOverview(filter: string = 'daily') {
        return instance.get<ApiResponse<any>>('/api/v1/analytics/delivery-overview?filter=' + filter)
    }
    static getEngagementRates(filter: string = 'daily') {
        return instance.get<ApiResponse<any>>('/api/v1/analytics/engagement-rates?filter=' + filter)
    }
    static getNotificationTypes(filter: string = 'daily') {
        return instance.get<ApiResponse<any>>('/api/v1/analytics/notification-types?filter=' + filter)
    }
    static getSubscriberGrowth(filter: string = 'monthly') {
        return instance.get<ApiResponse<any>>('/api/v1/analytics/subscriber-growth?filter=' + filter)
    }
    static getRequestsOverview(filter: string = 'daily') {
        return instance.get<ApiResponse<any>>('/api/v1/analytics/requests-overview?filter=' + filter)
    }
    static getProjectSubscriberTrends(filter: string = 'daily') {
        return instance.get<ApiResponse<any>>('/api/v1/analytics/project-subscriber-trends?filter=' + filter)
    }

    // Activity Tracking
    static getActivityStats(projectId: string) {
        return instance.get<ApiResponse<any>>('/api/v1/activity/stats?projectId=' + projectId)
    }
    static getActivityEvents(projectId: string, limit: number = 50, offset: number = 0) {
        return instance.get<ApiResponse<any>>(`/api/v1/activity/events?projectId=${projectId}&limit=${limit}&offset=${offset}`)
    }
    static getVisitorEvents(projectId: string, visitorId: string) {
        return instance.get<ApiResponse<any>>(`/api/v1/activity/visitor?projectId=${projectId}&visitorId=${visitorId}`)
    }

    // Session Recordings
    static getSessionRecordings(projectId: string, limit: number = 20, offset: number = 0) {
        return instance.get<ApiResponse<any>>(`/api/v1/sessions?projectId=${projectId}&limit=${limit}&offset=${offset}`)
    }
    static getSessionById(id: string) {
        return instance.get<ApiResponse<any>>('/api/v1/sessions/' + id)
    }
    static deleteSession(id: string) {
        return instance.delete<ApiResponse<any>>('/api/v1/sessions/' + id)
    }

    // Notification Inbox
    static getInbox(projectId: string, subscriberId: string, limit: number = 30, offset: number = 0) {
        // Protected owner view; the public GET /inbox is reserved for the SDK.
        return instance.get<ApiResponse<any>>(`/api/v1/dashboard-inbox?projectId=${projectId}&subscriberId=${subscriberId}&limit=${limit}&offset=${offset}`)
    }
    static markInboxRead(id: string) {
        return instance.put<ApiResponse<any>>('/api/v1/inbox/' + id + '/read')
    }
    static markAllInboxRead(projectId: string, subscriberId: string) {
        return instance.put<ApiResponse<any>>(`/api/v1/inbox/read-all?projectId=${projectId}&subscriberId=${subscriberId}`)
    }
    static deleteInboxItem(id: string) {
        return instance.delete<ApiResponse<any>>('/api/v1/inbox/' + id)
    }

    // Unsubscribe Analytics
    static getUnsubscribeReasons(projectId: string) {
        return instance.get<ApiResponse<any>>('/api/v1/unsubscribe-analytics?projectId=' + projectId)
    }
    static getUnsubscribeTrend(projectId: string, days: number = 30) {
        return instance.get<ApiResponse<any>>(`/api/v1/unsubscribe-analytics/trend?projectId=${projectId}&days=${days}`)
    }
    static getUnsubscribeLogs(projectId: string, limit: number = 50, offset: number = 0) {
        return instance.get<ApiResponse<any>>(`/api/v1/unsubscribe-analytics/logs?projectId=${projectId}&limit=${limit}&offset=${offset}`)
    }
    static getUnsubscribeSummary() {
        return instance.get<ApiResponse<any>>('/api/v1/unsubscribe-analytics/summary')
    }

    // Live Presence
    static getPresenceOnline(projectId: string) {
        return instance.get<ApiResponse<any>>('/api/v1/presence/online?projectId=' + projectId)
    }
    static getPresenceAll() {
        return instance.get<ApiResponse<any>>('/api/v1/presence/all')
    }

    // Flows
    static getFlows() {
        return instance.get<ApiResponse<any[]>>('/api/v1/flows')
    }
    static getFlowStats() {
        return instance.get<ApiResponse<any>>('/api/v1/flows/stats')
    }
    static getFlowById(id: string) {
        return instance.get<ApiResponse<any>>('/api/v1/flows/' + id)
    }
    static createFlow(data: any) {
        return instance.post<ApiResponse<any>>('/api/v1/flows', data)
    }
    static updateFlow(id: string, data: any) {
        return instance.put<ApiResponse<any>>('/api/v1/flows/' + id, data)
    }
    static deleteFlow(id: string) {
        return instance.delete<ApiResponse<any>>('/api/v1/flows/' + id)
    }
    static toggleFlowStatus(id: string, status: string) {
        return instance.patch<ApiResponse<any>>('/api/v1/flows/' + id + '/status', { status })
    }
    static getFlowLogs(id: string) {
        return instance.get<ApiResponse<any[]>>('/api/v1/flows/' + id + '/logs')
    }

    // Account
    static updateProfile(data: { first_name?: string | null; last_name?: string | null }) {
        return instance.put<ApiResponse<UserProfileResponse>>('/api/v1/account/profile', data)
    }
    /** currentPassword may be omitted only when the account has no password yet (Google sign-up). */
    static changePassword(data: { currentPassword?: string; newPassword: string }) {
        return instance.post<ApiResponse<{ has_password: boolean }>>('/api/v1/account/password', data)
    }
    static getAccountSettings() {
        return instance.get<ApiResponse<import("../types").NotificationPreferences>>('/api/v1/account/settings')
    }
    static updateAccountSettings(data: Partial<import("../types").NotificationPreferences>) {
        return instance.put<ApiResponse<import("../types").NotificationPreferences>>('/api/v1/account/settings', data)
    }
    /** Revokes every session (including this one) and clears the cookie. */
    static logoutAllDevices() {
        return instance.post<ApiResponse<null>>('/api/v1/account/logout-all', {})
    }
    static resendVerificationEmail() {
        return instance.post<ApiResponse<{ status: string }>>('/api/v1/account/resend-verification', {})
    }
    static deleteAccount(data: { password?: string; confirmEmail: string }) {
        return instance.delete<ApiResponse<null>>('/api/v1/account', { data })
    }
    /** Public: confirms the token from the verification email. */
    static verifyEmail(token: string, email: string) {
        return axios.post<ApiResponse<{ status: import("../interfaces/auth.interface").VerifyEmailStatus } | null>>(
            __config.APP.REQUEST_BASE_URL + '/api/v1/auth/verify-email',
            { token, email },
            { headers: authHeaders },
        )
    }
    /**
     * Session check that does NOT trigger the global 401 -> /auth/login redirect
     * (plain axios), for public pages that only want to know if someone is signed in.
     */
    static peekUserProfile() {
        return axios.get<ApiResponse<UserProfileResponse>>(__config.APP.REQUEST_BASE_URL + '/api/v1/auth/profile', {
            headers: authHeaders,
            withCredentials: true,
            validateStatus: (status) => status < 500,
        })
    }
    /** Pending scheduled sends (POST /project/:id/send with `scheduleAt`), soonest first. */
    static getScheduledNotifications(projectId?: string | number) {
        return instance.get<ApiResponse<ScheduledNotification[]>>('/api/v1/scheduled-notifications', {
            params: projectId !== undefined && projectId !== '' ? { projectId } : {},
        })
    }
    /** Cancels a pending scheduled send (404 if unknown, 409 if it is already being sent). */
    static cancelScheduledNotification(jobId: string) {
        return instance.delete<ApiResponse<{ id: string } | null>>(`/api/v1/scheduled-notifications/${encodeURIComponent(jobId)}`)
    }
    /** Paginated execution history of a flow (newest first). */
    static getFlowRuns(id: string, limit: number = 25, offset: number = 0) {
        return instance.get<ApiResponse<import("../interfaces/flow-execution.interface").FlowExecution[]>>(
            '/api/v1/flows/' + encodeURIComponent(id) + '/logs',
            { params: { limit, offset } },
        )
    }
    /** Owner-scoped, paginated subscribers (never includes push keys). */
    static getSubscribers(params: { projectId?: string; limit?: number; offset?: number } = {}) {
        const { projectId, limit = 25, offset = 0 } = params
        return instance.get<ApiResponse<import("../interfaces/subscriber.interface").SubscriberListResponse>>('/api/v1/get-my-subscriptions', {
            params: { limit, offset, ...(projectId ? { projectId } : {}) },
        })
    }
}