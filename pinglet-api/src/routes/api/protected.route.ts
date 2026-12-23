import {
	ActivityController,
	AnalyticsController,
	DashboardController,
	FlowController,
	InboxController,
	NotificationController,
	PlanController,
	PresenceController,
	ProjectController,
	SubscriptionController,
	TemplateCategoryController,
	TemplateController,
	UnsubscribeAnalyticsController,
	UserAuthController,
	WebhookController,
	WebsiteController,
	WidgetController,
} from "@handlers/controllers/user";
import { checkPlanQuota, requireFeature } from "@/middlewares/plan.middleware";
import { ALLOWED_NOTIFICATION_EVENTS } from "@/utils/services/kafka/topics";
import { WebhookEvent } from "@/factory/entities/webhook.entity";
import pushNtfyController from "@/handlers/controllers/push-ntfy.controller";
import scheduledNotificationController from "@/handlers/controllers/user/scheduled-notification.controller";
import AccountController from "@/handlers/controllers/user/AccountController";
import { Limiter } from "@/app/common/Limiter";
import { Router } from "express";

const router: Router = Router();

// Plan
router.get("/plans", PlanController.default.getPlans);
router.get("/my-plan", PlanController.default.getMyPlan);
router.post("/change-plan", PlanController.default.changePlan);
router.get("/plan/feature/:feature", PlanController.default.checkFeature);

// Project
router.get("/projects", ProjectController.default.getAllProjects);
router.post("/project", checkPlanQuota("project"), ProjectController.default.createNewProject);
router.delete("/project/:id", ProjectController.default.deleteProject);
router.get("/project/:id", ProjectController.default.getProject);
router.put("/project/:id", ProjectController.default.updateProject);
// Owner-only: per-project secret key for POST /notifications/send
router.get("/project/:id/secret", ProjectController.default.getProjectSecret);
router.post("/project/:id/secret/rotate", ProjectController.default.rotateProjectSecret);
// Dashboard-initiated send (JWT + ownership; no secret key in the browser)
router.post("/project/:id/send", pushNtfyController.sendFromDashboard);
// Scheduled sends (created by POST /project/:id/send with `scheduleAt`)
router.get("/scheduled-notifications", scheduledNotificationController.list);
router.delete("/scheduled-notifications/:jobId", scheduledNotificationController.cancel);

// // User
// router.use("/user", UserAuthController.default);
// Website
router.get("/website/:id", WebsiteController.default.getWebsite);
router.get("/websites", WebsiteController.default.getWebsites);
router.post("/website", WebsiteController.default.createWebsite);
router.delete("/website/:id", WebsiteController.default.deleteWebsite);
router.put("/website/:id", WebsiteController.default.updateWebsite);

// Subscriptions
router.get(
	"/get-subscriptions",
	SubscriptionController.default.getSubscriptionsOfUser,
);
router.get(
	"/get-my-subscriptions",
	SubscriptionController.default.getSubscriptionsByProjectId,
);

// Widgets
router.get("/widgets", WidgetController.default.getWidgets);
router.get("/widget/:id", WidgetController.default.getWidget);
router.post("/widget", checkPlanQuota("widget"), WidgetController.default.createWidget);
router.put("/widget/:id", WidgetController.default.updateWidget);
router.delete("/widget/:id", WidgetController.default.deleteWidget);

// Notification
router.get(
	"/notification-stats",
	NotificationController.default.getNotificationStats,
);
router.get(
	"/my-notifications",
	NotificationController.default.getAllNotifications,
);
router.get(
	"/my-notification/:id",
	NotificationController.default.getNotification,
);
// Static "/logs" must be registered before the "/:project_id" param route,
// otherwise Express routes /my-notifications/logs with project_id = "logs".
router.get(
	"/my-notifications/logs",
	NotificationController.default.getRawNotificationsByProjectId,
);
router.get(
	"/my-notifications/:project_id",
	NotificationController.default.getNotificationsByProjectId,
);
router.get(
	"/my-notification/logs/:id",
	NotificationController.default.getRawNotification,
);

// Webhook
router.get("/webhooks", WebhookController.default.getAllWebhooks);
router.get("/webhook/:id", WebhookController.default.getWebhook);
router.post("/webhook", checkPlanQuota("webhook"), WebhookController.default.createNewWebhook);
router.put("/webhook/:id", WebhookController.default.updateWebhook);
router.delete("/webhook/:id", WebhookController.default.deleteWebhook);
router.post("/webhook/:id/test", WebhookController.default.testWebhook);
// Template
router.get("/template", TemplateController.default.getTemplates);
router.get("/template/:id", TemplateController.default.getTemplateById);
router.post("/template", requireFeature("custom_html_editor"), checkPlanQuota("template"), TemplateController.default.createTemplate);
router.put("/template/:id", requireFeature("custom_html_editor"), TemplateController.default.updateTemplate);
router.delete("/template/:id", TemplateController.default.deleteTemplate);
// Template Category
router.get(
	"/template-categories",
	TemplateCategoryController.default.getTemplateCategories,
);
router.get(
	"/template-categories/:id/templates",
	TemplateCategoryController.default.getTemplatesByCategory,
);

// Dashboard
router.get("/dashboard/stats", DashboardController.default.getStats);
router.get("/dashboard/notifications-chart", DashboardController.default.getNotificationsChart);
router.get("/dashboard/rates-chart", DashboardController.default.getRatesChart);
router.get("/dashboard/subscribers", DashboardController.default.getSubscribers);
router.get("/dashboard/recent-notifications", DashboardController.default.getRecentNotifications);

// Analytics
router.get("/analytics/delivery-overview", AnalyticsController.default.getDeliveryOverview);
router.get("/analytics/engagement-rates", AnalyticsController.default.getEngagementRates);
router.get("/analytics/notification-types", AnalyticsController.default.getNotificationTypes);
router.get("/analytics/subscriber-growth", AnalyticsController.default.getSubscriberGrowth);
router.get("/analytics/requests-overview", AnalyticsController.default.getRequestsOverview);
router.get("/analytics/project-subscriber-trends", AnalyticsController.default.getProjectSubscriberTrends);

// Activity & Session Replay
router.get("/activity/stats", ActivityController.default.getActivityStats);
router.get("/activity/events", ActivityController.default.getActivityEvents);
router.get("/activity/visitor", ActivityController.default.getVisitorActivity);

// Allowed events (static — for frontend dropdowns/config)
router.get("/events/notification-lifecycle", (_req, res) => {
	res.json({ message: "Allowed notification lifecycle events", result: ALLOWED_NOTIFICATION_EVENTS, success: true }).end();
});
router.get("/events/webhook", (_req, res) => {
	res.json({ message: "Allowed webhook events", result: Object.values(WebhookEvent), success: true }).end();
});
router.get("/sessions", ActivityController.default.getSessionRecordings);
router.get("/sessions/:id", ActivityController.default.getSessionRecording);
router.delete("/sessions/:id", ActivityController.default.deleteSessionRecording);

// Notification Inbox
// GET /inbox is shadowed by the public SDK route in routes/api/index.ts (registered
// first), so the dashboard reads its inbox from /dashboard-inbox.
router.get("/dashboard-inbox", InboxController.default.getInbox);
router.put("/inbox/:id/read", InboxController.default.markAsRead);
router.put("/inbox/read-all", InboxController.default.markAllAsRead);
router.delete("/inbox/:id", InboxController.default.deleteFromInbox);

// Unsubscribe Analytics
router.get("/unsubscribe-analytics", UnsubscribeAnalyticsController.default.getReasonBreakdown);
router.get("/unsubscribe-analytics/trend", UnsubscribeAnalyticsController.default.getUnsubscribeTrend);
router.get("/unsubscribe-analytics/logs", UnsubscribeAnalyticsController.default.getLogs);
router.get("/unsubscribe-analytics/summary", UnsubscribeAnalyticsController.default.getSummary);

// Live Presence
router.get("/presence/online", PresenceController.default.getOnlineCount);
router.get("/presence/all", PresenceController.default.getAllOnlineCounts);

// Flows
router.get("/flows", FlowController.default.getAllFlows);
router.get("/flows/stats", FlowController.default.getStats);
router.get("/flows/:id", FlowController.default.getFlow);
router.post("/flows", FlowController.default.createFlow);
router.put("/flows/:id", FlowController.default.updateFlow);
router.delete("/flows/:id", FlowController.default.deleteFlow);
router.patch("/flows/:id/status", FlowController.default.updateStatus);
router.get("/flows/:id/logs", FlowController.default.getExecutions);

// Account (profile, password, preferences, sessions, deletion)
router.put("/account/profile", AccountController.updateProfile);
router.post("/account/password", AccountController.changePassword);
router.get("/account/settings", AccountController.getSettings);
router.put("/account/settings", AccountController.updateSettings);
router.post("/account/logout-all", AccountController.logoutAll);
router.post(
	"/account/resend-verification",
	Limiter.forRoute("/account/resend-verification", {
		windowMs: 15 * 60 * 1000,
		max: 3,
		standardHeaders: "draft-7",
		legacyHeaders: false,
		// Behind JwtAuth, so limit per account rather than per IP.
		keyGenerator: (req) => `user:${req.user?.id ?? req.ip}`,
	}),
	AccountController.resendVerification,
);
router.delete("/account", AccountController.deleteAccount);

export default router;
