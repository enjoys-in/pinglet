import { createHash, randomUUID } from "node:crypto";
import {
	WebhookEvent,
	WebhookType,
} from "@/factory/entities/webhook.entity";
import { projectService } from "@/handlers/services/project.service";
import { webhookService } from "@/handlers/services/webhook.service";
import { notificationInboxService } from "@/handlers/services/notification-inbox.service";
import { visitorActivityService } from "@/handlers/services/visitor-activity.service";
import { OnEvent } from "@/utils/decorators";
import { invalidateCache } from "@/utils/helpers/cache";
import { CacheInvalidation } from "@/utils/types/cache";
import { MailService } from "@/utils/services/mail/mailService";
import { AppEvents } from "@/utils/services/Events";
import { NotificationLifecycleEvent } from "@/utils/services/kafka/topics";
import { dispatchFlows } from "@/utils/services/flow-engine";
import { Logging } from "@/logs";
import { Cache } from "@/utils/services/redis/cacheService";
import { QueueService } from ".";
import { QUEUE_JOBS } from "./name";
const triggerWebhookQueue = QueueService.createQueue("TRIGGER_WEBHOOK");
const sendToKafkaQueue = QueueService.createQueue("SEND_KAFKA_NOTIFICATION");
const mailer = MailService.getInstance();

// ─── Lifecycle → WebhookEvent mapping ───
const LIFECYCLE_TO_WEBHOOK: Partial<Record<NotificationLifecycleEvent, WebhookEvent>> = {
	[NotificationLifecycleEvent.SENT]: WebhookEvent.NOTIFICATION_SENT,
	[NotificationLifecycleEvent.FAILED]: WebhookEvent.NOTIFICATION_FAILED,
	[NotificationLifecycleEvent.DROPPED]: WebhookEvent.NOTIFICATION_DROPPED,
	[NotificationLifecycleEvent.CLICKED]: WebhookEvent.NOTIFICATION_CLICKED,
	[NotificationLifecycleEvent.CLOSED]: WebhookEvent.NOTIFICATION_CLOSED,
	[NotificationLifecycleEvent.QUEUED]: WebhookEvent.NOTIFICATION_QUEUED,
	[NotificationLifecycleEvent.DELIVERED]: WebhookEvent.NOTIFICATION_DELIVERED,
	[NotificationLifecycleEvent.DISMISSED]: WebhookEvent.NOTIFICATION_DISMISSED,
};

// ─── Client info captured by the public SDK endpoints (/log/event, /log/track) ───
export interface LifecycleClientInfo {
	ip?: string;
	user_agent?: string;
	referrer?: string;
	origin?: string;
}

// ─── Payload shape for the unified lifecycle event ───
export interface LifecycleEventPayload {
	event: NotificationLifecycleEvent | string;
	projectId: string;
	userId?: number;
	type?: string;           // notification type: "0" | "1" | "-1"
	notificationId?: string;
	data?: Record<string, any>;
	/** Who reported the event (SDK-reported events only) — stored in notification_logs.metadata */
	client?: LifecycleClientInfo;
	/** Extra analytics metadata (e.g. success/failure counts) — stored in notification_logs.metadata */
	metadata?: Record<string, any>;
}

/** Fields of the SDK payload worth keeping in notification_logs.metadata (bounded, no blobs). */
function pickLogMetadata(payload: LifecycleEventPayload): Record<string, any> | undefined {
	const d = payload.data || {};
	const fromData: Record<string, any> = {};
	for (const key of ["reason", "action", "action_event", "source", "notificationTag", "url"]) {
		const v = d[key];
		if (v !== undefined && v !== null && (typeof v !== "string" || v.length <= 2048)) fromData[key] = v;
	}
	const meta: Record<string, any> = {
		...fromData,
		...(payload.metadata || {}),
		...(payload.client ? { client: payload.client } : {}),
	};
	return Object.keys(meta).length > 0 ? meta : undefined;
}

// ─── Push subscriber list cache (read by the SEND_BROWSER_NOTIFICATION worker) ───
/** Short TTL: subscribe/unsubscribe should take effect quickly even without explicit invalidation. */
export const PUSH_SUBSCRIBERS_CACHE_TTL_SECONDS = 60;
export const pushSubscribersCacheKey = (projectId: string) => `${projectId}-notification`;

/**
 * Drop the cached subscriber list (+ VAPID keys) for a project.
 * Call after subscribe / unsubscribe / subscription deletion.
 */
export async function invalidatePushSubscribersCache(projectId: string | string[]): Promise<void> {
	const ids = (Array.isArray(projectId) ? projectId : [projectId]).filter(Boolean);
	if (ids.length === 0) return;
	try {
		await Cache.cache.del(ids.map(pushSubscribersCacheKey));
	} catch (err: any) {
		Logging.dev(`[invalidatePushSubscribersCache] failed: ${err?.message || err}`, "error");
	}
}

// ─── Fire-and-forget cache invalidation for hot-path notification lookups ───
AppEvents.on("invalidateNtfyCache", (payload: { projectId?: string; projectIds?: string[] }) => {
	Logging.dev(`[Event:invalidateNtfyCache] projectId=${payload.projectId || ""} projectIds=${payload.projectIds?.join(",") || ""}`);
	const ids = payload.projectIds || (payload.projectId ? [payload.projectId] : []);
	// Project changes (e.g. VAPID keys / website) also invalidate the push subscriber cache
	invalidatePushSubscribersCache(ids);
	const keys = ids.flatMap((pid) => CacheInvalidation.ntfyProject(pid));
	if (keys.length > 0) invalidateCache(keys).catch((err) => {
		Logging.dev(`[Event:invalidateNtfyCache] cache invalidation failed: ${err?.message || err}`, "error");
	});
});

// ─── Fire-and-forget inbox store ───
AppEvents.on("storeInbox", (payload: {
	project_id: string;
	title: string;
	body: string;
	icon: string;
	image: string;
	url: string;
	type: string;
	data: Record<string, any>;
}) => {
	Logging.dev(`[Event:storeInbox] project=${payload.project_id} title=${payload.title}`);
	notificationInboxService.addToInbox(payload).catch((err) => {
		Logging.dev(`[Event:storeInbox] DB insert failed: ${err?.message || err}`, "error");
	});
});

// ─── Fire-and-forget activity tracking ───
AppEvents.on("trackActivity", (payload: {
	project_id: string;
	event_type: string;
	page_url?: string;
	page_title?: string;
	referrer?: string;
	visitor_id?: string;
	user_agent?: string;
	/** Raw client IP — only its hash is persisted (same scheme as /track/activity). */
	ip?: string;
	metadata?: Record<string, any>;
}) => {
	Logging.dev(`[Event:trackActivity] project=${payload.project_id} event=${payload.event_type} visitor=${payload.visitor_id || "anonymous"}`);
	visitorActivityService.trackEvent({
		project_id: payload.project_id,
		visitor_id: payload.visitor_id || "anonymous",
		event_type: payload.event_type,
		page_url: payload.page_url,
		page_title: payload.page_title,
		referrer: payload.referrer,
		metadata: payload.metadata,
		...(payload.user_agent ? { user_agent: payload.user_agent.slice(0, 1024) } : {}),
		...(payload.ip ? { ip_hash: createHash("sha256").update(payload.ip).digest("hex").slice(0, 16) } : {}),
	}).catch((err) => {
		Logging.dev(`[Event:trackActivity] DB upsert failed: ${err?.message || err}`, "error");
	});
});

// ─── Unified notification lifecycle handler ───
// ONE event → Kafka log + webhook dispatch + flow execution (all fire-and-forget)
AppEvents.on("notificationLifecycle", async (payload: LifecycleEventPayload) => {
	if (!payload.projectId || !payload.event) {
		Logging.dev(`[Event:notificationLifecycle] skipped — missing projectId=${payload.projectId} event=${payload.event}`, "error");
		return;
	}
	Logging.dev(`[Event:notificationLifecycle] event=${payload.event} project=${payload.projectId} notificationId=${payload.notificationId || "N/A"}`);
	const ts = Date.now();

	// 1. Log to Kafka (analytics / activity tracking)
	sendToKafkaQueue.add(QUEUE_JOBS.SEND_KAFKA_NOTIFICATION, {
		project_id: payload.projectId,
		timestamp: ts,
		type: payload.type || "0",
		event: payload.event,
		notification_id: payload.notificationId,
		metadata: pickLogMetadata(payload),
	}, {
		removeOnComplete: true,
		// Must be unique: BullMQ silently drops a job whose id already exists, so
		// two events of the same kind in the same millisecond used to collapse into one.
		jobId: `${payload.projectId}-${ts}-${payload.event}-${randomUUID()}`,
	}).catch((err) => {
		Logging.dev(`[Event:notificationLifecycle] Kafka queue add failed: ${err?.message || err}`, "error");
	});

	// 2. Dispatch matching active flows (event-driven)
	dispatchFlows(
		payload.projectId,
		payload.event,
		{ ...payload.data, projectId: payload.projectId, event: payload.event },
		payload.userId,
	).catch((err) => {
		Logging.dev(`[Event:notificationLifecycle] flow dispatch failed: ${err?.message || err}`, "error");
	});

	// 2. Dispatch matching webhooks
	const webhookEvent = LIFECYCLE_TO_WEBHOOK[payload.event as NotificationLifecycleEvent];
	if (!webhookEvent) return;

	try {
		let userId = payload.userId;
		if (!userId && payload.projectId) {
			const project = await projectService.getSelectedProjects({
				where: { unique_id: payload.projectId },
				select: { id: true, user: { id: true } },
				relations: { user: true },
			});
			userId = project?.user?.id;
		}
		if (!userId) return;

		const webhooks = await webhookService.getWebhooksByEvent(userId, webhookEvent);
		for (const wh of webhooks) {
			triggerWebhookQueue.add(
				QUEUE_JOBS.TRIGGER_WEBHOOK,
				{
					webhookId: wh.id,
					webhookType: wh.type,
					event: webhookEvent,
					config: wh.config,
					projectId: payload.projectId,
					notificationType: payload.type || "0",
					notificationData: payload.data || {},
					timestamp: ts,
				},
				{
					removeOnComplete: true,
					jobId: `${wh.id}-${payload.projectId}-${webhookEvent}-${ts}-${randomUUID()}`,
					attempts: 3,
					backoff: { type: "exponential", delay: 5000 },
				},
			).catch((err) => {
				Logging.dev(`[Event:notificationLifecycle] webhook queue add failed for wh=${wh.id}: ${err?.message || err}`, "error");
			});
		}
	} catch (err: any) {
		Logging.dev(`[Event:notificationLifecycle] webhook dispatch error: ${err?.message || err}`, "error");
	}
});

export class EventListeners {
	constructor() {
		console.log("EventListeners");
	}

	// Removed broken resetPassword event listener — was emailing plain-text passwords
	// and had JSON.parse on non-string payload, undefined adminEmail, and decorator registration issues
	@OnEvent("triggerWebhook", { async: true })
	private async triggerWebhook(payload: any) {
		try {
			const data = JSON.parse(payload) as {
				webhookType: WebhookType;
				event: WebhookEvent;
				projectId: string;
				userId?: number;
				notificationType: "1" | "0" | "-1";
				notificationData: Record<string, any>;
			};

			let userId = data.userId;
			if (!userId && data.projectId) {
				const project = await projectService.getSelectedProjects({
					where: { unique_id: data.projectId },
					select: { id: true, user: { id: true } },
					relations: { user: true },
				});
				userId = project?.user?.id;
			}

			if (!userId) return;

			const webhooks = await webhookService.getWebhooksByEvent(
				userId,
				data.event,
			);

			for (const wh of webhooks) {
				await triggerWebhookQueue.add(
					QUEUE_JOBS.TRIGGER_WEBHOOK,
					{
						webhookId: wh.id,
						webhookType: wh.type,
						event: data.event,
						config: wh.config,
						projectId: data.projectId,
						notificationType: data.notificationType,
						notificationData: data.notificationData,
						timestamp: Date.now(),
					},
					{
						removeOnComplete: true,
						jobId: `${wh.id}-${data.projectId}-${data.event}-${Date.now()}`,
						attempts: 3,
						backoff: {
							type: "exponential",
							delay: 5000, // 5s, 10s, 20s
						},
					},
				);
			}
		} catch (err) {
			console.error("triggerWebhook event handler error:", err);
		}
	}
}
