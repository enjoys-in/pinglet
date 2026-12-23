import os from "node:os";
import { __CONFIG__ } from "@/app/config";
import { pushSubscriptionService } from "@/handlers/services/subscription.service";
import { websiteService } from "@/handlers/services/website.service";
import type { NotificationBody } from "@/utils/validators/notfication-send";
import { UnrecoverableError, Worker } from "bullmq";
import webpush from "web-push";
import { QueueService } from ".";
import { Cache } from "../redis/cacheService";
import { QUEUE_NAME } from "./name";

import { WebhookEvent, WebhookType } from "@/factory/entities/webhook.entity";
import { webhookService } from "@/handlers/services/webhook.service";
import { BUS_TOPICS, eventBus } from "../event-bus";
import type { NotificationEvent } from "../kafka";
import { AppEvents } from "@/utils/services/Events";
import { NotificationLifecycleEvent } from "@/utils/services/kafka/topics";
import { executeFlow } from "../flow-engine";
import {
	type ScheduledJobData,
	processScheduledJob,
} from "@/handlers/services/scheduled-notification.service";
import { SsrfBlockedError, safeFetch } from "@/utils/helpers/ssrf-guard";
import {
	PUSH_SUBSCRIBERS_CACHE_TTL_SECONDS,
	invalidatePushSubscribersCache,
	pushSubscribersCacheKey,
} from "./event-listener";

const VAPID_SUBJECT = `mailto:${process.env.VAPID_MAILTO || "admin@pinglet.enjoys.in"}`;

/** Cached per project under pushSubscribersCacheKey(projectId). */
interface PushTargets {
	vapidKeys: { publicKey: string; privateKey: string };
	subcription: { endpoint: string; keys: { p256dh: string; auth: string } }[];
}

/** Return value of a SEND_BROWSER_NOTIFICATION job (read by the "completed" handler). */
interface PushSendResult {
	notificationId: string;
	total: number;
	sent: number;
	failed: number;
	removed: number;
}

function safeJsonParse(raw: unknown): any {
	if (typeof raw !== "string") return raw ?? {};
	try {
		return JSON.parse(raw);
	} catch {
		return {};
	}
}

export class ListenWorkers extends QueueService {
	private static workers: Worker[] = [];

	static listen() {
		console.log("Listening to Queue");
		// Valkey (default) / Redis / Kafka / RabbitMQ, chosen by EVENT_BUS_DRIVER.
		eventBus
			.connect()
			.catch((err) => console.error("[event-bus] initial connect failed:", err?.message ?? err));

		ListenWorkers.ProcessSendtoSocketNotification();
		ListenWorkers.ProcessSendtoKafka();
		ListenWorkers.ProcessTriggerWebhook();
		ListenWorkers.ProcessExecuteFlow();
		ListenWorkers.ProcessScheduledNotification();
	}

	static async closeAll(): Promise<void> {
		await Promise.allSettled(ListenWorkers.workers.map((w) => w.close()));
		await eventBus.disconnect().catch(() => {});
	}
	/**
	 * Publishes lifecycle events to the analytics stream. The queue keeps its
	 * historical name (SEND_KAFKA_NOTIFICATION) so queued jobs survive upgrades,
	 * but the transport is whatever EVENT_BUS_DRIVER selects.
	 */
	private static ProcessSendtoKafka() {
		const worker = new Worker(
			QUEUE_NAME.SEND_KAFKA_NOTIFICATION,
			async (job) => {
				const { project_id, timestamp, type, event, notification_id, metadata } =
					job.data as {
						project_id: string;
						timestamp: number;
						type: "0" | "1" | "-1";
						event: string;
						notification_id?: string;
						metadata?: Record<string, any>;
					};
				const notificationId = notification_id || `${project_id}-${timestamp}`;
				const message: NotificationEvent = {
					event,
					timestamp,
					type,
					projectId: project_id,
					notificationId,
					...(metadata ? { metadata } : {}),
				};
				// Throwing lets BullMQ retry the job if every bus driver rejected it.
				await eventBus.publish(BUS_TOPICS.NOTIFICATION_EVENTS, message, { key: notificationId });
			},
			{
				connection: ListenWorkers.connection,
				useWorkerThreads: true,
				concurrency: os.cpus().length,
			},
		);
		ListenWorkers.workers.push(worker);
		worker.on("completed", async (job) => {
			console.log(`Published to event bus (${eventBus.driverNames.join(",")}) ${job.id}`);
		});
		worker.on("error", async (error: Error) => {
			console.log("error", error);
		});
	}
	/**
	 * Subscribers + VAPID keys for a project. Cached for PUSH_SUBSCRIBERS_CACHE_TTL_SECONDS
	 * (invalidate with invalidatePushSubscribersCache after subscribe/unsubscribe).
	 */
	private static async getPushTargets(projectId: string): Promise<PushTargets> {
		const cacheKey = pushSubscribersCacheKey(projectId);
		const cachedValue = await Cache.cache.get(cacheKey).catch(() => null);
		if (cachedValue) {
			const parsed = safeJsonParse(cachedValue) as PushTargets;
			if (parsed?.vapidKeys?.publicKey && Array.isArray(parsed.subcription)) return parsed;
		}

		const sub = await pushSubscriptionService.getSubscriptionsByProjectId(
			projectId,
			["endpoint", "keys", "id"],
		);
		const getWebsite = await websiteService.getWebsiteWithOptions({
			where: { projects: { unique_id: projectId } },
			select: { pinglet_id: true, id: true },
		});
		if (!getWebsite?.pinglet_id?.publicKey || !getWebsite.pinglet_id.privateKey) {
			throw new Error(`Website / VAPID keys not found for project ${projectId}`);
		}

		const targets: PushTargets = {
			vapidKeys: {
				publicKey: getWebsite.pinglet_id.publicKey,
				privateKey: getWebsite.pinglet_id.privateKey,
			},
			subcription: (sub || []).map((item) => ({
				endpoint: item.endpoint,
				keys: item.keys as { p256dh: string; auth: string },
			})),
		};
		await Cache.cache
			.set(cacheKey, JSON.stringify(targets), { EX: PUSH_SUBSCRIBERS_CACHE_TTL_SECONDS })
			.catch(() => {});
		return targets;
	}

	private static ProcessSendtoSocketNotification() {
		const worker = new Worker(
			QUEUE_NAME.SEND_BROWSER_NOTIFICATION,
			async (job): Promise<PushSendResult> => {
				const { projectId, ...payload } = JSON.parse(
					job.data,
				) as NotificationBody;

				// One id per notification so SENT (server) and clicked/dismissed/closed
				// (service worker) events correlate in notification_logs.
				let notificationId = `${projectId}-${Date.now()}`;
				if (payload?.data?.data) {
					const d = payload.data.data as any;
					d.project_id = projectId;
					d.type = payload.type;
					if (typeof d.notification_id === "string" && d.notification_id) notificationId = d.notification_id;
					else d.notification_id = notificationId;
				} else {
					(payload.data as any) = {
						...(payload.data || {}),
						data: {
							project_id: projectId,
							type: payload.type,
							notification_id: notificationId,
						},
					};
				}

				const notificationPayload = JSON.stringify(
					Object.assign(
						{},
						payload.data,
						payload.data?.icon && { icon: payload.data?.icon },
						payload.data?.badge && { badge: payload.data?.badge },
						payload.data?.image && { image: payload.data?.image },
					),
				);

				// Throws (→ job "failed" → FAILED lifecycle event) if the project has no VAPID keys.
				const targets = await ListenWorkers.getPushTargets(projectId);

				// VAPID details are passed per request: webpush.setVapidDetails() is process-global
				// and concurrent jobs for different projects would sign with each other's keys.
				const options: webpush.RequestOptions = {
					vapidDetails: {
						subject: VAPID_SUBJECT,
						publicKey: targets.vapidKeys.publicKey,
						privateKey: targets.vapidKeys.privateKey,
					},
					timeout: 15000,
				};

				const results = await Promise.allSettled(
					targets.subcription.map((item) =>
						webpush.sendNotification(
							{ endpoint: item.endpoint, keys: item.keys },
							notificationPayload,
							options,
						),
					),
				);

				let sent = 0;
				let failed = 0;
				const stale: string[] = [];
				results.forEach((r, i) => {
					if (r.status === "fulfilled") {
						sent++;
						return;
					}
					failed++;
					const statusCode = (r.reason as { statusCode?: number })?.statusCode;
					if (statusCode === 404 || statusCode === 410) {
						stale.push(targets.subcription[i].endpoint);
					} else {
						console.error(
							`[Push] send failed project=${projectId} status=${statusCode ?? "n/a"}:`,
							(r.reason as Error)?.message || r.reason,
						);
					}
				});

				// Expired / unsubscribed endpoints: remove them so they are not retried forever.
				let removed = 0;
				if (stale.length > 0) {
					const deletions = await Promise.allSettled(
						stale.map((endpoint) => pushSubscriptionService.deleteSubscription(projectId, endpoint)),
					);
					removed = deletions.filter((d) => d.status === "fulfilled").length;
					await invalidatePushSubscribersCache(projectId);
				}

				return { notificationId, total: targets.subcription.length, sent, failed, removed };
			},
			{
				connection: ListenWorkers.connection,
				useWorkerThreads: true,
				concurrency: os.cpus().length,
			},
		);
		ListenWorkers.workers.push(worker);
		ListenWorkers.workerEventListener(worker);
	}
	private static workerEventListener(worker: Worker) {
		worker.on("completed", async (job, result?: PushSendResult) => {
			const p = safeJsonParse(job.data);
			const base = {
				projectId: p?.projectId,
				type: p?.type || "-1",
				notificationId: result?.notificationId || job.id!,
				data: p,
			};
			const counts = result
				? { total: result.total, sent: result.sent, failed: result.failed, removed: result.removed }
				: undefined;

			if (!result || result.total === 0) {
				AppEvents.emit("notificationLifecycle", {
					...base,
					event: NotificationLifecycleEvent.DROPPED,
					metadata: { reason: "no_subscribers", ...(counts || {}) },
				});
				return;
			}
			// SENT only when at least one subscriber actually accepted the push; per-subscriber
			// counts are kept in metadata. All deliveries failed → FAILED.
			AppEvents.emit("notificationLifecycle", {
				...base,
				event: result.sent > 0 ? NotificationLifecycleEvent.SENT : NotificationLifecycleEvent.FAILED,
				metadata: counts,
			});
		});
		worker.on("error", async (error: Error) => {
			console.log("error", error);
		});
		worker.on("failed", async (job, err) => {
			console.log(`${job?.id} has failed with ${err.message}`);
			const p = safeJsonParse(job?.data);
			AppEvents.emit("notificationLifecycle", {
				event: NotificationLifecycleEvent.FAILED,
				projectId: p?.projectId,
				type: p?.type || "-1",
				notificationId: job?.id!,
				data: p,
				metadata: { reason: "job_failed", error: err?.message?.slice(0, 500) },
			});
		});
	}
	private static ProcessTriggerWebhook() {
		const worker = new Worker(
			QUEUE_NAME.TRIGGER_WEBHOOK,
			async (job) => {
				const {
					webhookId,
					webhookType,
					event,
					config,
					projectId,
					notificationType,
					notificationData,
					timestamp,
				} = job.data as {
					webhookId: number;
					webhookType: string;
					event: WebhookEvent;
					config: Record<string, any>;
					projectId: string;
					notificationType: "1" | "0" | "-1";
					notificationData: Record<string, any>;
					timestamp: number;
				};

				const payload = {
					event,
					projectId,
					notificationType,
					notificationData,
					timestamp,
				};

				try {
					switch (webhookType) {
						case WebhookType.API: {
							const url = config?.api?.url;
							if (!url) { console.warn(`Webhook ${webhookId} skipped — API URL not configured`); return; }
							const resp = await safeFetch(url, {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify(payload),
								signal: AbortSignal.timeout(10000),
							});
							if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
							break;
						}
						case WebhookType.TELEGRAM: {
							const botToken = config?.telegram?.botToken;
							const chatId = config?.telegram?.chatId;
							if (!botToken || !chatId) { console.warn(`Webhook ${webhookId} skipped — Telegram config missing`); return; }
							const text = `*${event}*\nProject: ${projectId}\nType: ${notificationType}\nTime: ${new Date(timestamp).toISOString()}`;
							const resp = await fetch(
								`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
								{
									method: "POST",
									headers: { "Content-Type": "application/json" },
									body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
									signal: AbortSignal.timeout(10000),
								},
							);
							if (!resp.ok) throw new Error(`Telegram API ${resp.status}`);
							break;
						}
						case WebhookType.SLACK: {
							const url = config?.slack?.url;
							if (!url) { console.warn(`Webhook ${webhookId} skipped — Slack URL not configured`); return; }
							const resp = await safeFetch(url, {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify({
									text: `[${event}] Project: ${projectId} | Type: ${notificationType} | ${new Date(timestamp).toISOString()}`,
								}),
								signal: AbortSignal.timeout(10000),
							});
							if (!resp.ok) throw new Error(`Slack ${resp.status}`);
							break;
						}
						case WebhookType.DISCORD: {
							const url = config?.discord?.url;
							if (!url) { console.warn(`Webhook ${webhookId} skipped — Discord URL not configured`); return; }
							const resp = await safeFetch(url, {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify({
									content: `**${event}**\nProject: ${projectId}\nType: ${notificationType}\nTime: ${new Date(timestamp).toISOString()}`,
								}),
								signal: AbortSignal.timeout(10000),
							});
							if (!resp.ok) throw new Error(`Discord ${resp.status}`);
							break;
						}
						case WebhookType.TEAMS: {
							const url = config?.teams?.url;
							if (!url) { console.warn(`Webhook ${webhookId} skipped — Teams URL not configured`); return; }
							const resp = await safeFetch(url, {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify({
									text: `**${event}** | Project: ${projectId} | Type: ${notificationType} | ${new Date(timestamp).toISOString()}`,
								}),
								signal: AbortSignal.timeout(10000),
							});
							if (!resp.ok) throw new Error(`Teams ${resp.status}`);
							break;
						}
						default:
							console.warn(`Webhook ${webhookId} skipped — unsupported type: ${webhookType}`);
							return;
					}
					await webhookService.recordSuccess(webhookId);
				} catch (err) {
					console.error(`Webhook ${webhookId} dispatch failed:`, err);
					await webhookService.recordFailure(webhookId);
					// Blocked target (non-http(s) / private / loopback / metadata IP): retrying won't help.
					if (err instanceof SsrfBlockedError) throw new UnrecoverableError(err.message);
					throw err;
				}
			},
			{
				connection: ListenWorkers.connection,
				useWorkerThreads: true,
				concurrency: os.cpus().length,
			},
		);
		worker.on("completed", async (job) => {
			console.log(`Webhook job ${job.id} completed`);
		});
		worker.on("error", async (error: Error) => {
			console.log("Webhook worker error:", error);
		});
		ListenWorkers.workers.push(worker);
	}

	// ── Worker 4: EXECUTE_FLOW (async flow graph execution) ──
	private static ProcessExecuteFlow() {
		const worker = new Worker(
			QUEUE_NAME.EXECUTE_FLOW,
			async (job) => {
				await executeFlow(job.data);
			},
			{
				connection: ListenWorkers.connection,
				useWorkerThreads: true,
				concurrency: os.cpus().length,
			},
		);
		worker.on("completed", async (job) => {
			console.log(`Flow execution ${job.id} completed`);
		});
		worker.on("failed", async (job, err) => {
			console.error(`Flow execution ${job?.id} failed:`, err.message);
		});
		worker.on("error", async (error: Error) => {
			console.error("Flow worker error:", error);
		});
		ListenWorkers.workers.push(worker);
	}

	// ── Worker 5: SCHEDULED_NOTIFICATION (delayed dashboard sends) ──
	// Runs the normal send pipeline at the scheduled time. Browser push is
	// re-enqueued on SEND_BROWSER_NOTIFICATION; in-page payloads are published to
	// the API instances' SSE clients through in-page-hub (Redis pub/sub fan-out).
	private static ProcessScheduledNotification() {
		const worker = new Worker<ScheduledJobData>(
			QUEUE_NAME.SCHEDULED_NOTIFICATION,
			async (job) => processScheduledJob(job),
			{
				connection: ListenWorkers.connection,
				concurrency: 5,
			},
		);
		worker.on("completed", (job, result) => {
			console.log(`Scheduled notification ${job.id} completed (${result?.status ?? "?"} ${result?.message ?? ""})`);
		});
		worker.on("failed", (job, err) => {
			console.error(`Scheduled notification ${job?.id} failed (attempt ${job?.attemptsMade ?? "?"}):`, err.message);
		});
		worker.on("error", (error: Error) => {
			console.error("Scheduled notification worker error:", error);
		});
		ListenWorkers.workers.push(worker);
	}
}
