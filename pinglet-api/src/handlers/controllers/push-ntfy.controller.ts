import { createReadStream, readFile, readFileSync } from "node:fs";
import { createHash, timingSafeEqual } from "node:crypto";
import path from "node:path";
import type { Request, Response } from "express";
import { __CONFIG__ } from "@/app/config";
import { Logging } from "@/logs";
import { planService } from "../services/plan.service";
import { projectService } from "../services/project.service";

import { WebhookEvent, WebhookType } from "@/factory/entities/webhook.entity";
import {
	DEFAULT_WIDGET_TEMPLATE,
	WidgetErrorTemplate,
} from "@/factory/templates/widget.template";
import { pushSubscriptionService } from "@/handlers/services/subscription.service";
import { notificationInboxService } from "@/handlers/services/notification-inbox.service";
import { isInQuietHours } from "@/handlers/services/notification-guards.service";
import { livePresenceService } from "@/handlers/services/live-presence.service";
import { unsubscribeAnalyticsService } from "@/handlers/services/unsubscribe-analytics.service";
import { AppEvents } from "@/utils/services/Events";
import { QueueService } from "@/utils/services/queue";
import { Cache } from "@/utils/services/redis/cacheService";
import {
	type NotificationBody,
	notificationSchema,
} from "@/utils/validators/notfication-send";
import { In, IsNull } from "typeorm";
import { templateService } from "../services/template.service";
import { WidgetService } from "../services/widget.service";
import { cached } from "@/utils/helpers/cache";
import { findOwnedProject } from "@/utils/helpers/ownership";
import { invalidatePushSubscribersCache } from "@/utils/services/queue/event-listener";
import { CacheKeys, CacheTTL } from "@/utils/types/cache";
import { NotificationLifecycleEvent, ALLOWED_NOTIFICATION_EVENTS } from "@/utils/services/kafka/topics";

const clients = new Map<string, Set<Response>>();

const sendPushQueue = QueueService.createQueue("SEND_BROWSER_NOTIFICATION");

let base64Mp3: string | null = null;
/** In-memory copy of public/scripts/v0.0.3/sw.js (see swJSFile). */
let swFileCache: string | null = null;

/** Widget ids are hex tokens (helpers.RandomToken) — reject anything else before touching Redis/DB. */
const SDK_WIDGET_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

/** Cached widget content for the public loaders (namespaced Redis key, see CacheKeys.sdkWidget). */
async function loadSdkWidget(wid: string): Promise<{ data: any; style_props: any } | null> {
	if (!SDK_WIDGET_ID_RE.test(wid)) return null;
	const key = CacheKeys.sdkWidget(wid);
	const cachedValue = await Cache.cache.get(key);
	if (cachedValue) return JSON.parse(cachedValue);
	const widget = await WidgetService.getWidgetByWidgetId(wid);
	if (!widget || widget.is_active === false) return null;
	const value = { data: widget.data, style_props: widget.style_props };
	Cache.cache.set(key, JSON.stringify(value), { EX: 60 * 60 * 24 }).catch(() => {});
	return value;
}

/** Project fields the send pipeline needs (cached under CacheKeys.ntfyProject). */
type SendProject = {
	id: number;
	unique_id: string;
	secret_key?: string | null;
	quiet_hours?: any;
	rate_limit?: any;
	user?: { id: number } | null;
};

/**
 * Cached hot-path project lookup (invalidated on project/flow/webhook mutations
 * and on secret rotation). Includes the secret key so auth needs no extra query.
 */
function loadSendProject(projectId: string): Promise<SendProject | null> {
	return cached(
		CacheKeys.ntfyProject(projectId),
		CacheTTL.LONG,
		async () =>
			(await projectService.getSelectedProjects({
				where: { unique_id: projectId },
				select: {
					id: true,
					unique_id: true,
					secret_key: true,
					user: { id: true },
					quiet_hours: true,
					rate_limit: true,
				},
				relations: { user: true },
			})) as SendProject | null,
	);
}

/** Reads the project secret from `x-pinglet-secret` or `Authorization: Bearer <key>`. */
function readProjectSecret(req: Request<any, any, any, any>): string {
	const header = req.headers["x-pinglet-secret"];
	const direct = Array.isArray(header) ? header[0] : header;
	if (typeof direct === "string" && direct.trim()) return direct.trim();
	const auth = req.headers.authorization;
	if (typeof auth === "string") {
		const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
		if (m) return m[1].trim();
	}
	return "";
}

/** Constant-time comparison (hashing first equalises lengths for timingSafeEqual). */
function secretMatches(provided: string, expected: string | null | undefined): boolean {
	if (!provided || !expected) return false;
	const a = createHash("sha256").update(provided).digest();
	const b = createHash("sha256").update(expected).digest();
	return timingSafeEqual(a, b);
}

function sendInvalidPayload(res: Response, error: { format: () => unknown }) {
	res
		.status(400)
		.json({
			message: "Bad Request. Invalid Payload",
			result: error.format(),
			success: false,
		})
		.end();
}

/**
 * Shared send pipeline used by POST /notifications/send (secret key),
 * POST /project/:id/send (dashboard, JWT + ownership) and
 * POST /notifications/demo-send (marketing demo project only).
 * `body` must be a payload that passed notificationSchema (forwarded as-is) and
 * `project` must be the verified target project.
 */
export async function dispatchNotification(
	project: SendProject,
	body: NotificationBody,
	res: Response,
): Promise<void> {
	const projectId = project.unique_id;
	const { projectId: _ignored, ...rest } = body;

	// --- Quiet hours check ---
	if (isInQuietHours(project.quiet_hours)) {
		res.status(429).json({
			message: "Notifications are paused during quiet hours",
			result: null,
			success: false,
		}).end();
		return;
	}

	if (project.user?.id) {
		// Single consolidated check: plan type (1 DB call) + quota (Redis-cached) + feature flags (in-memory)
		const featuresToCheck: Array<"white_label" | "media_audio_video"> = [];
		if (rest.overrides?.branding) featuresToCheck.push("white_label");
		const mediaType = rest.body?.media?.type;
		if (mediaType === "audio" || mediaType === "video") featuresToCheck.push("media_audio_video");

		const { quota, features } = await planService.checkSendPermissions(project.user.id, featuresToCheck);

		if (!quota.allowed) {
			res
				.status(403)
				.json({
					message: "Monthly notification limit reached for your plan",
					result: { current: quota.current, max: quota.max },
					success: false,
				})
				.end();
			return;
		}

		if (rest.overrides?.branding && !features.white_label) {
			res.status(403).json({
				message: "Branding customization requires an Enterprise plan",
				result: null,
				success: false,
			}).end();
			return;
		}

		if ((mediaType === "audio" || mediaType === "video") && !features.media_audio_video) {
			res.status(403).json({
				message: "Audio and video media require a Professional or Enterprise plan",
				result: null,
				success: false,
			}).end();
			return;
		}
	}

	// Log "request" event — fire-and-forget (Kafka + webhooks + flows handled by event-listener)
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
		sendPushQueue.add(
			"send-browser-notification",
			JSON.stringify(payloadObject),
			{
				jobId: `${projectId}-${Date.now()}`,
				removeOnComplete: true,
				removeOnFail: true,
			},
		);
		res.setHeader("Content-Security-Policy", "img-src * data: 'self';");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader("X-Notification-Type", "push");
		res
			.json({
				message: "OK",
				result: "Notification Sent",
				success: true,
			})
			.end();
		AppEvents.emit("notificationLifecycle", {
			event: NotificationLifecycleEvent.QUEUED,
			projectId,
			userId: project.user?.id,
			notificationId: projectId + "-" + Date.now(),
			type: rest.type,
			data: rest,
		});
		return;
	}
	res.setHeader("X-Notification-Type", "custom");

	const payload = JSON.stringify(payloadObject);
	const listeners = clients.get(projectId);
	listeners?.forEach((client) => {
		if (client.writableEnded || client.destroyed) {
			listeners.delete(client);
			return;
		}
		client.write(`data: ${payload}\n\n`);
	});
	if (listeners && listeners.size === 0) clients.delete(projectId);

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
	res
		.json({
			message: "OK",
			result: "Notification Sent",
			success: true,
		})
		.end();
}

function sendCatchAll(res: Response, error: unknown) {
	if (res.headersSent) return;
	if (error instanceof Error) {
		res
			.json({ message: error.message, result: null, success: false })
			.end();
		return;
	}
	res
		.json({
			message: "Something went wrong",
			result: null,
			success: false,
		})
		.end();
}

class PushNtfyController {
	logEvent = async (req: Request, res: Response) => {
		const body = req.body && typeof req.body === "object" ? req.body : {};
		const event = typeof body.event === "string" ? body.event : undefined;
		const projectId = typeof body.project_id === "string" ? body.project_id : undefined;

		// Client info captured server-side (trust proxy is enabled, so req.ip is the real client IP)
		const header = (name: string) => {
			const v = req.headers[name];
			return (Array.isArray(v) ? v[0] : v) || undefined;
		};
		const client = {
			ip: req.ip || req.socket?.remoteAddress || undefined,
			user_agent: header("user-agent"),
			referrer: header("referer") || header("origin"),
			origin: header("origin"),
		};

		if (event && ALLOWED_NOTIFICATION_EVENTS.includes(event as NotificationLifecycleEvent)) {
			// Only client-side lifecycle events may be reported by the public SDK endpoint.
			// request / queued / sent / dropped / failed are emitted by the server itself.
			const SDK_REPORTABLE_EVENTS: string[] = [
				NotificationLifecycleEvent.CLICKED,
				NotificationLifecycleEvent.DISMISSED,
				NotificationLifecycleEvent.CLOSED,
				NotificationLifecycleEvent.DELIVERED,
			];
			if (!SDK_REPORTABLE_EVENTS.includes(event)) {
				res.status(400).json({ success: false, message: `Event "${event}" cannot be reported by clients`, result: null });
				return;
			}
			if (!projectId) {
				res.status(400).json({ success: false, message: "Missing project_id", result: null });
				return;
			}
			Logging.dev(`[/log/event] lifecycle | event=${event} project=${projectId}`);
			const { tracked: _tracked, ...data } = body;
			// Notification lifecycle event → Kafka analytics + webhook dispatch + flow execution
			AppEvents.emit("notificationLifecycle", {
				event,
				projectId,
				type: typeof body.type === "string" ? body.type : body.type != null ? String(body.type) : undefined,
				notificationId: typeof body.notification_id === "string" ? body.notification_id : undefined,
				data,
				client,
			});
		} else if (projectId) {
			Logging.dev(`[/log/track] activity | event=${body?.eventType || event} project=${projectId}`);
			// Activity / interaction event (click, scroll, pageview, etc.)
			// → Store as visitor activity tracking
			AppEvents.emit("trackActivity", {
				project_id: projectId,
				event_type: body?.eventType || event || "custom",
				page_url: body?.page?.url,
				page_title: body?.page?.title,
				referrer: body?.page?.referrer,
				visitor_id: body?.anonId || body?.fingerprint,
				user_agent: client.user_agent,
				ip: client.ip,
				metadata: {
					element: body?.element,
					browser: body?.browser,
					utm: body?.utm,
					timestamp: body?.timestamp,
					scrollDepth: body?.scrollDepth,
					sessionTime: body?.sessionTime,
					performance: body?.performance,
					client: { referrer: client.referrer, origin: client.origin },
				},
			});
		}

		res.end("OK");
	};
	loadConfig = async (req: Request, res: Response) => {
		try {
			const query = req.query as { projectId: string; domain: string };

			if (typeof query.projectId !== "string" || typeof query.domain !== "string" || !query.projectId || !query.domain) {
				throw new Error("Missing projectIds or domain");
			}
			const cacheKey = `${query.projectId}-${query.domain}`;
			const cache = await Cache.cache.get(cacheKey);
			if (cache) {
				res
					.json({ message: "OK", result: JSON.parse(cache), success: true })
					.end();
				return;
			}
			const key = req.headers["x-pinglet-checksum"] as string;
			const configuredDomain = query.domain;
			const project =
				await projectService.getProjectsByWebsite(configuredDomain);
			if (!project) {
				throw new Error("Project not found for the given domain");
			}

			// const keyBuffer = Buffer.from(key, 'base64').toString("base64").slice(0, 32)
			// const iv = Buffer.from(query.projectId, 'hex')
			// const { tag, encrypted } = encryptToString(JSON.stringify({ is_premium: false }), keyBuffer, iv)

			const loadConfig = await projectService.getSelectedProjects({
				where: { unique_id: query.projectId, is_active: true },
				select: {
					id: true,
					config: true,
					user: { id: true },
					category: {
						id: true,
						templates: {
							id: true,
							compiled_text: true,
							config: true,
							is_active: true,
							is_default: true,
							user: { id: true },
						},
					},
				},
				relations: {
					user: true,
					category: {
						templates: { user: true },
					},
				},
			});
			if (!loadConfig) {
				throw new Error("No projects found for the given IDs");
			}

			// White-label enforcement: force branding for non-Enterprise users
			const config = { ...loadConfig.config };
			if (loadConfig.user?.id) {
				const hasWhiteLabel = await planService.hasFeature(loadConfig.user.id, "white_label");
				if (!hasWhiteLabel && config.branding) {
					config.branding = { ...config.branding, show: true };
				}
			}

			// category is nullable (ON DELETE SET NULL); only system templates or the
			// project owner's own templates may be served.
			const ownerId = loadConfig.user?.id;
			const result = (loadConfig.category?.templates ?? [])
				.filter((t) => t.is_active && t.is_default && (!t.user || t.user.id === ownerId))
				.map(({ user: _u, ...t }) => t);

			const obj = {
				config,
				template: result[0] || null,
				// tag,
				// pid: encrypted
			};
			Cache.cache.set(String(cacheKey), JSON.stringify(obj), {
				EX: 60 * 60 * 24,
			});
			res.json({ message: "OK", result: obj, success: true }).end();
			return;
		} catch (error) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	};
	loadTemplates = async (req: Request, res: Response) => {
		try {
			const projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
			const templatesIdsRaw = typeof req.query.templatesIds === "string" ? req.query.templatesIds : "";

			if (!projectId) {
				throw new Error("Missing projectId or templatesIds");
			}
			if (!templatesIdsRaw) {

				res.json({ message: "OK", result: {}, success: true }).end();
				return
			}
			const templateIds = [...new Set(templatesIdsRaw.split(",").map((s) => s.trim()))]
				.filter((s) => /^\d{1,15}$/.test(s))
				.map(Number)
				.slice(0, 50);
			if (templateIds.length === 0) {
				res.json({ message: "OK", result: {}, success: true }).end();
				return;
			}
			const duplicationKey = Buffer.from(
				`${projectId}-${templateIds.join(",")}`,
			).toString("base64");

			const cache = await Cache.cache.get(duplicationKey);
			if (cache) {
				res
					.json({ message: "OK", result: JSON.parse(cache), success: true })
					.end();
				return;
			}

			const project = await projectService.getSelectedProjects({
				where: { unique_id: projectId, is_active: true },
				select: { id: true, user: { id: true }, category: { id: true } },
				relations: { user: true, category: true },
			});
			if (!project) {
				throw new Error("No projects found for the given IDs");
			}
			const categoryId = project.category?.id;
			const ownerId = project.user?.id;
			// Only templates in the project's category that are system templates
			// (user IS NULL) or owned by the project's owner — never another user's.
			const found = categoryId
				? await templateService.getAllTemplates({
						where: [
							{ id: In(templateIds), category: { id: categoryId }, user: IsNull() },
							...(ownerId
								? [{ id: In(templateIds), category: { id: categoryId }, user: { id: ownerId } }]
								: []),
						],
						select: { id: true, compiled_text: true, config: true, is_active: true, is_default: true },
					})
				: [];
			const templates = Object.fromEntries(found.map((t) => [String(t.id), t]));

			await Cache.cache.set(String(duplicationKey), JSON.stringify(templates), {
				EX: 60 * 60 * 24,
			});
			res.json({ message: "OK", result: templates, success: true }).end();
			return;
		} catch (error) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	};
	subscribeNotificatons = async (req: Request, res: Response) => {
		try {
			const projectId = typeof req.query?.projectId === "string" ? req.query.projectId : "";

			if (!projectId) {
				res.status(400).send("Missing projectId");
				return;
			}

			// Whitelist the PushSubscription fields — the body can never override project_id/id/etc.
			const body = req.body && typeof req.body === "object" ? req.body : {};
			const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
			const keys = body.keys && typeof body.keys === "object" ? body.keys : null;
			if (
				!/^https:\/\//i.test(endpoint) ||
				endpoint.length > 2048 ||
				!keys ||
				typeof keys.p256dh !== "string" ||
				typeof keys.auth !== "string"
			) {
				res.status(400).json({ message: "Invalid push subscription", result: null, success: false }).end();
				return;
			}

			// --- Project must exist; plan feature gate: browser_notifications ---
			const project = await projectService.getSelectedProjects({
				where: { unique_id: projectId, is_active: true },
				select: { id: true, user: { id: true } },
				relations: { user: true },
			});
			if (!project) {
				res.status(404).json({ message: "Project not found", result: null, success: false }).end();
				return;
			}
			if (project.user?.id) {
				const allowed = await planService.hasFeature(project.user.id, "browser_notifications");
				if (!allowed) {
					res.status(403).json({
						message: "Browser notifications are not available on your current plan",
						result: null,
						success: false,
					}).end();
					return;
				}
			}

			const ua = req.headers["user-agent"] || "";
			await pushSubscriptionService.handleSubscription({
				project_id: projectId,
				info: ua,
				endpoint,
				keys: { p256dh: keys.p256dh, auth: keys.auth },
				expirationTime:
					body.expirationTime === null || body.expirationTime === undefined
						? (null as any)
						: String(body.expirationTime),
			});
			await invalidatePushSubscribersCache(projectId);
			AppEvents.emit(
				"triggerWebhook",
				JSON.stringify({
					webhookType: WebhookType.API,
					event: WebhookEvent.USER_SUBSCRIBED,
					projectId: projectId,
					userId: project?.user?.id,
					notificationType: "-1",
					notificationData: null,
					timestamp: Date.now(),
				}),
			);
			res
				.json({
					message: "OK",
					result: null,
					success: true,
				})
				.end();
		} catch (error) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	};
	unsubscribeNotificatons = async (req: Request, res: Response) => {
		try {
			const body = req.body && typeof req.body === "object" ? req.body : {};
			const projectId = typeof body.projectId === "string" ? body.projectId : "";
			const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
			if (!projectId || !endpoint) {
				res.status(400).json({ message: "Missing projectId or endpoint", result: null, success: false }).end();
				return;
			}
			// Signature is (project_id, endpoint) — arguments were previously swapped.
			await pushSubscriptionService.deleteSubscription(projectId, endpoint);
			await invalidatePushSubscribersCache(projectId);
			// Log unsubscribe reason for analytics
			unsubscribeAnalyticsService.logUnsubscribe({
				project_id: projectId,
				endpoint,
				reason: typeof body.reason === "string" ? body.reason : null,
				feedback: typeof body.feedback === "string" ? body.feedback : null,
				user_agent: req.headers["user-agent"] || "",
			} as any).catch(() => { });
			AppEvents.emit(
				"triggerWebhook",
				JSON.stringify({
					webhookType: WebhookType.API,
					event: WebhookEvent.USER_UNSUBSCRIBED,
					projectId,
					notificationType: "-1",
					notificationData: null,
					timestamp: Date.now(),
				}),
			);
			res
				.json({
					message: "OK",
					result: null,
					success: true,
				})
				.end();
		} catch (error) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	};
	customNotificatons = async (req: Request, res: Response) => {
		const projectId = req.query?.projectId;
		// Public endpoint: bound the key space so random ids can't grow `clients` without limit.
		if (typeof projectId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(projectId)) {
			res.status(400).send("Missing or invalid projectId");
			return;
		}
		req.socket.setTimeout(0);
		res.writeHead(200, {
			"Content-Type": "text/event-stream",
			"Cache-Control": "no-cache",
			Connection: "keep-alive",
		});

		res.write("\n");
		let set = clients.get(projectId);
		if (!set) {
			set = new Set();
			clients.set(projectId, set);
		}
		set.add(res);

		// Track live presence
		const connectionId = `${projectId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
		livePresenceService.connect(projectId, connectionId).catch(() => { });

		let cleaned = false;
		const cleanup = () => {
			if (cleaned) return;
			cleaned = true;
			clearInterval(heartbeatInterval);
			const current = clients.get(projectId);
			current?.delete(res);
			// Drop empty sets, otherwise every projectId ever seen stays in memory.
			if (current && current.size === 0) clients.delete(projectId);
			livePresenceService.disconnect(projectId, connectionId).catch(() => { });
		};

		// Heartbeat to keep presence alive
		const heartbeatInterval = setInterval(() => {
			if (res.writableEnded || res.destroyed) {
				cleanup();
				return;
			}
			res.write(":heartbeat\n\n");
			livePresenceService.heartbeat(projectId, connectionId).catch(() => { });
		}, 30_000);

		// `res` "close" fires when the client disconnects; on modern Node, req "close"
		// can fire once the (empty) GET body is consumed, so don't rely on it.
		res.on("close", cleanup);
		res.on("error", cleanup);
	};
	/**
	 * POST /notifications/send — server-to-server API.
	 * Requires the project secret key: header `x-pinglet-secret: <key>` or
	 * `Authorization: Bearer <key>`.
	 */
	triggerNotification = async (
		req: Request<{}, {}, NotificationBody, {}>,
		res: Response,
	) => {
		try {
			const parsed = notificationSchema.safeParse(req.body);

			if (!parsed.success) {
				sendInvalidPayload(res, parsed.error);
				return;
			}
			const project = await loadSendProject(parsed.data.projectId);
			// Unknown project → 404 (previously the request skipped every quota/plan check).
			if (!project) {
				res.status(404).json({ message: "Project not found", result: null, success: false }).end();
				return;
			}
			if (!secretMatches(readProjectSecret(req), project.secret_key)) {
				res.status(401).json({ message: "Invalid or missing project secret key", result: null, success: false }).end();
				return;
			}
			// Forward the validated raw body (not parsed.data) so zod defaults/stripping
			// don't alter what the SDK receives — same as before this refactor.
			await dispatchNotification(project, req.body, res);
		} catch (error) {
			sendCatchAll(res, error);
		}
	};

	/**
	 * POST /project/:id/send — protected (JWT). Dashboard-initiated send: the
	 * caller must own the project; no secret key needed in the browser.
	 * Body: same as /notifications/send; `projectId` is optional and forced to
	 * the project's unique_id.
	 */
	sendFromDashboard = async (req: Request, res: Response) => {
		try {
			const project = await findOwnedProject(req.params.id, req.user?.id, {
				select: { id: true, unique_id: true, quiet_hours: true, rate_limit: true, user: { id: true } },
				relations: { user: true },
			});
			if (!project) {
				res.status(404).json({ message: "Project not found", result: null, success: false }).end();
				return;
			}
			const body = req.body && typeof req.body === "object" ? req.body : {};
			const payload = { ...body, projectId: project.unique_id };
			const parsed = notificationSchema.safeParse(payload);
			if (!parsed.success) {
				sendInvalidPayload(res, parsed.error);
				return;
			}
			await dispatchNotification(project as SendProject, payload as NotificationBody, res);
		} catch (error) {
			sendCatchAll(res, error);
		}
	};

	/**
	 * POST /notifications/demo-send — public, rate-limited. Only sends to the
	 * project whose unique_id is DEMO_PROJECT_ID; 404 when that is unset.
	 */
	demoSend = async (req: Request, res: Response) => {
		try {
			const demoProjectId = __CONFIG__.APP.DEMO_PROJECT_ID;
			if (!demoProjectId) {
				res.status(404).json({ message: "Demo is not available", result: null, success: false }).end();
				return;
			}
			const body = req.body && typeof req.body === "object" ? req.body : {};
			if (body.projectId !== undefined && body.projectId !== demoProjectId) {
				res.status(403).json({ message: "Demo sends are limited to the demo project", result: null, success: false }).end();
				return;
			}
			const payload = { ...body, projectId: demoProjectId };
			const parsed = notificationSchema.safeParse(payload);
			if (!parsed.success) {
				sendInvalidPayload(res, parsed.error);
				return;
			}
			const project = await loadSendProject(demoProjectId);
			if (!project) {
				res.status(404).json({ message: "Demo is not available", result: null, success: false }).end();
				return;
			}
			await dispatchNotification(project, payload as NotificationBody, res);
		} catch (error) {
			sendCatchAll(res, error);
		}
	};

	sound = async (req: Request, res: Response) => {
		const ext = req.query?.ext as string;
		const filePath = path.join(process.cwd(), "public", "pinglet-sound.mp3");
		if (ext === "mp3") {
			res.setHeader("Content-Type", "audio/mp3");
			res.setHeader(
				"Content-Disposition",
				"inline; filename=pinglet-sound.mp3",
			);
			res.setHeader("Cache-Control", "public, max-age=31536000"); // 1 year cache
			res.setHeader("Content-Type", "audio/mpeg");
			createReadStream(filePath).pipe(res);
		} else {
			res.setHeader("Cache-Control", "public, max-age=31536000"); // 1 year cache

			if (base64Mp3) {
				res.send(`data:audio/mp3;base64,${base64Mp3}`);
				return;
			}

			readFile(filePath, (err, data) => {
				if (err) return res.status(500).send("Error reading file");
				base64Mp3 = data.toString("base64");
				res.send(`data:audio/mp3;base64,${base64Mp3}`);
			});
		}
	};
	swJSFile = async (req: Request, res: Response) => {
		// Serve the v0.0.3 SDK service worker (public/scripts/v0.0.3/sw.js), read once and cached.
		if (swFileCache === null || __CONFIG__.APP.APP_ENV === "DEV") {
			try {
				swFileCache = readFileSync(
					path.join(process.cwd(), "public", "scripts", "v0.0.3", "sw.js"),
					"utf-8",
				);
			} catch (err) {
				Logging.dev(`[sw.js] failed to read service worker: ${(err as Error)?.message}`, "error");
				res.status(500).type("application/javascript").send("/* Pinglet service worker unavailable */");
				return;
			}
		}
		// API base the worker posts events to (…/api/v1/notifications). Injected so it also
		// works when a customer-hosted worker pulls this file in with importScripts().
		const host = req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host");
		const apiBase = `${req.protocol}://${host}${req.originalUrl.split("?")[0].replace(/\/sw\.js$/, "")}`;
		res.set("Content-Type", "application/javascript; charset=utf-8");
		res.set("Service-Worker-Allowed", "/");
		res.set(
			"Cache-Control",
			"no-store, no-cache, must-revalidate, proxy-revalidate",
		);
		res.set("Pragma", "no-cache");
		res.set("Expires", "0");
		res.send(
			`self.PINGLET_API_BASE = self.PINGLET_API_BASE || ${JSON.stringify(apiBase).replace(/</g, "\\u003c")};\n${swFileCache}`,
		);
	};
	loadWidgetJsV1File = async (req: Request, res: Response) => {
		res.set("Content-Type", "application/javascript");
		try {
			const wid = req.params.wid;
			if (!wid) {
				res.send(WidgetErrorTemplate("Widget ID is required"));
				return;
			}
			const widget = await loadSdkWidget(wid);
			if (!widget) {
				res.send(WidgetErrorTemplate("Invalid Widget ID"));
				return;
			}
			const data = widget.data || {};
			res.send(
				DEFAULT_WIDGET_TEMPLATE(
					wid,
					data.text,
					data.description,
					data.buttonText,
					data.link,
					data.imagePreview ?? data.imageUrl,
				),
			);
		} catch (error) {
			Logging.dev(`[loadWidgetJsV1File] ${(error as Error)?.message || error}`, "error");
			if (!res.headersSent) res.status(500).send(WidgetErrorTemplate());
		}
	};

	loadWidgetJsV2File = async (req: Request, res: Response) => {
		res.set("Content-Type", "application/javascript");
		try {
			const wid = req.params.wid;
			if (!wid) {
				res.send(WidgetErrorTemplate("Widget ID is required"));
				return;
			}
			const widget = await loadSdkWidget(wid);
			if (!widget) {
				res.send(WidgetErrorTemplate("Invalid Widget ID"));
				return;
			}
			res.send(
				`const element = [document.createElement("p")];element[0].innerText = "Right side notification!";`,
			);
		} catch (error) {
			Logging.dev(`[loadWidgetJsV2File] ${(error as Error)?.message || error}`, "error");
			if (!res.headersSent) res.status(500).send(WidgetErrorTemplate());
		}
	};

	/**
	 * GET /api/v1/inbox?projectId=xxx — public endpoint for the SDK bell widget.
	 * Unauthenticated, so it only exposes what every visitor of the site already
	 * received: broadcast items (subscriber_id IS NULL) of an existing, active
	 * project, with a minimal field set. `subscriberId` is ignored here because a
	 * numeric id cannot authenticate a visitor. The dashboard uses the protected
	 * GET /dashboard-inbox instead.
	 */
	getPublicInbox = async (req: Request, res: Response) => {
		try {
			const projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
			const limit = Math.min(Number(req.query.limit) || 20, 50);
			if (!projectId || projectId.length > 64) {
				res.status(400).json({ message: "Missing projectId", success: false });
				return;
			}
			const project = await projectService.getSelectedProjects({
				where: { unique_id: projectId, is_active: true },
				select: { id: true },
			});
			if (!project) {
				res.status(404).json({ message: "Project not found", success: false });
				return;
			}
			const rows = await notificationInboxService.getInbox(projectId, undefined, limit, 0, true);
			const unreadCount = await notificationInboxService.getUnreadCount(projectId, undefined, true);
			const items = rows.map((r) => ({
				id: r.id,
				title: r.title,
				body: r.body,
				icon: r.icon,
				image: r.image,
				url: r.url,
				type: r.type,
				is_read: r.is_read,
				created_at: r.created_at,
			}));
			res.json({ message: "OK", success: true, result: { items, unreadCount } });
		} catch (error) {
			res.json({ message: "Failed to get inbox", success: false }).end();
		}
	};
}

export default new PushNtfyController();
