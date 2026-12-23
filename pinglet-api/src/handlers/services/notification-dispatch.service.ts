import { randomUUID } from "node:crypto";
import { planService } from "@/handlers/services/plan.service";
import { isInQuietHours } from "@/handlers/services/notification-guards.service";
import { AppEvents } from "@/utils/services/Events";
import { NotificationLifecycleEvent } from "@/utils/services/kafka/topics";
import { QueueService } from "@/utils/services/queue";
import { QUEUE_JOBS } from "@/utils/services/queue/name";
import { deliverInPage } from "@/utils/services/sse/in-page-hub";
import type { NotificationBody } from "@/utils/validators/notfication-send";

/** Project fields the send pipeline needs (cached under CacheKeys.ntfyProject). */
export type SendProject = {
	id: number;
	unique_id: string;
	secret_key?: string | null;
	quiet_hours?: any;
	rate_limit?: any;
	user?: { id: number } | null;
};

/** Outcome of a send, independent of HTTP. `status` is the HTTP status the API answers with. */
export interface SendResult {
	status: number;
	success: boolean;
	message: string;
	result: unknown;
	/** Response headers for the HTTP wrapper (success paths only). */
	headers?: Record<string, string>;
}

const sendPushQueue = QueueService.createQueue("SEND_BROWSER_NOTIFICATION");

const fail = (status: number, message: string, result: unknown = null): SendResult => ({
	status,
	success: false,
	message,
	result,
});

/**
 * Plan checks: monthly quota, white-label branding, audio/video media.
 * `skipQuota` is used when scheduling (the quota may reset before the send time;
 * it is checked again when the job runs). Returns null when allowed.
 */
export async function checkPlanGuards(
	project: SendProject,
	rest: Omit<NotificationBody, "projectId">,
	opts: { skipQuota?: boolean } = {},
): Promise<SendResult | null> {
	if (!project.user?.id) return null;
	// Single consolidated check: plan type (1 DB call) + quota (Redis-cached) + feature flags (in-memory)
	const featuresToCheck: Array<"white_label" | "media_audio_video"> = [];
	if (rest.overrides?.branding) featuresToCheck.push("white_label");
	const mediaType = rest.body?.media?.type;
	if (mediaType === "audio" || mediaType === "video") featuresToCheck.push("media_audio_video");

	const { quota, features } = await planService.checkSendPermissions(project.user.id, featuresToCheck);

	if (!opts.skipQuota && !quota.allowed) {
		return fail(403, "Monthly notification limit reached for your plan", { current: quota.current, max: quota.max });
	}
	if (rest.overrides?.branding && !features.white_label) {
		return fail(403, "Branding customization requires an Enterprise plan");
	}
	if ((mediaType === "audio" || mediaType === "video") && !features.media_audio_video) {
		return fail(403, "Audio and video media require a Professional or Enterprise plan");
	}
	return null;
}

/** Inbox row for a browser-push (-1) payload (`data` is the Web Push notification). */
function pushInboxEntry(projectId: string, rest: Omit<NotificationBody, "projectId">) {
	const d = (rest.data || {}) as Record<string, any>;
	const str = (v: unknown) => (typeof v === "string" ? v : "");
	return {
		project_id: projectId,
		title: str(d.title) || "Notification",
		body: str(d.body),
		icon: str(d.icon),
		image: str(d.image),
		url: str(d.data?.url),
		type: "-1",
		data: d,
	};
}

/**
 * Res-free send pipeline shared by every entry point (POST /notifications/send,
 * POST /project/:id/send, POST /notifications/demo-send and the
 * SCHEDULED_NOTIFICATION worker). `body` must have passed notificationSchema
 * and `project` must be the verified target project.
 *
 *  - type "-1": enqueued on SEND_BROWSER_NOTIFICATION (web push, worker process)
 *  - type "0"/"1"/"2": written to SSE clients on every API instance (in-page-hub)
 * Both are stored in the notification inbox.
 */
export async function sendNotificationCore(project: SendProject, body: NotificationBody): Promise<SendResult> {
	const projectId = project.unique_id;
	const { projectId: _ignored, ...rest } = body;

	// --- Quiet hours check ---
	if (isInQuietHours(project.quiet_hours)) {
		return fail(429, "Notifications are paused during quiet hours");
	}

	const denied = await checkPlanGuards(project, rest);
	if (denied) return denied;

	// Log "request" event — fire-and-forget (event bus + webhooks + flows handled by event-listener)
	AppEvents.emit("notificationLifecycle", {
		event: NotificationLifecycleEvent.REQUEST,
		projectId,
		userId: project.user?.id,
		notificationId: projectId + "-" + Date.now(),
		type: rest.type || "0",
		data: rest,
	});

	const payloadObject = { ...rest, projectId };

	if (rest.type === "-1" && rest?.data) {
		await sendPushQueue.add(QUEUE_JOBS.SEND_BROWSER_NOTIFICATION, JSON.stringify(payloadObject), {
			// Unique: BullMQ silently drops a job whose id already exists (same-ms sends).
			jobId: `${projectId}-${Date.now()}-${randomUUID().slice(0, 8)}`,
			removeOnComplete: true,
			removeOnFail: true,
		});
		AppEvents.emit("storeInbox", pushInboxEntry(projectId, rest));
		AppEvents.emit("notificationLifecycle", {
			event: NotificationLifecycleEvent.QUEUED,
			projectId,
			userId: project.user?.id,
			notificationId: projectId + "-" + Date.now(),
			type: rest.type,
			data: rest,
		});
		return {
			status: 200,
			success: true,
			message: "OK",
			result: "Notification Sent",
			headers: {
				"Content-Security-Policy": "img-src * data: 'self';",
				"X-Content-Type-Options": "nosniff",
				"X-Notification-Type": "push",
			},
		};
	}

	deliverInPage(projectId, JSON.stringify(payloadObject));

	// Store in notification inbox — fire-and-forget via event emitter
	AppEvents.emit("storeInbox", {
		project_id: projectId,
		title: (rest.data as any)?.title || rest.body?.title || "Notification",
		body: (rest.data as any)?.body || rest.body?.description || "",
		icon: (rest.data as any)?.icon || rest.body?.icon || "",
		image: (rest.data as any)?.image || "",
		url: rest.body?.url || "",
		type: rest.type || "0",
		data: rest.data || rest.body || {},
	});

	AppEvents.emit("notificationLifecycle", {
		event: NotificationLifecycleEvent.SENT,
		projectId,
		userId: project.user?.id,
		notificationId: projectId + "-" + Date.now(),
		type: rest.type || "0",
		data: rest,
	});
	return {
		status: 200,
		success: true,
		message: "OK",
		result: "Notification Sent",
		headers: { "X-Notification-Type": "custom" },
	};
}

/** Best-effort display title of a notification payload (scheduled list, logs). */
export function notificationTitle(body: Partial<NotificationBody> | null | undefined): string {
	const b = (body || {}) as Record<string, any>;
	const t = b.data?.title || b.body?.title || b.custom_template?.title;
	return typeof t === "string" && t ? t.slice(0, 200) : "Notification";
}
