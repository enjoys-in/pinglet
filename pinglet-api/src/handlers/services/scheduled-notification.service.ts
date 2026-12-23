import { randomUUID } from "node:crypto";
import type { Job } from "bullmq";
import { Logging } from "@/logs";
import { findOwnedProject } from "@/utils/helpers/ownership";
import { AppEvents } from "@/utils/services/Events";
import { NotificationLifecycleEvent } from "@/utils/services/kafka/topics";
import { QueueService } from "@/utils/services/queue";
import { QUEUE_JOBS } from "@/utils/services/queue/name";
import { Cache } from "@/utils/services/redis/cacheService";
import { type NotificationBody, notificationSchema } from "@/utils/validators/notfication-send";
import { type SendProject, type SendResult, notificationTitle, sendNotificationCore } from "./notification-dispatch.service";

/**
 * Scheduled sends: a BullMQ delayed job on SCHEDULED_NOTIFICATION per send.
 * The worker process runs it at `scheduleAt` through sendNotificationCore, so
 * every plan / quota / quiet-hours rule is evaluated at send time. In-page
 * payloads reach the API process's SSE clients through in-page-hub (pub/sub).
 *
 * A per-user sorted set (score = scheduleAt ms, member = job id) indexes the
 * pending jobs so listing never scans the whole delayed set.
 */

export const MAX_SCHEDULE_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;
/** Pending scheduled sends per user. */
export const MAX_PENDING_PER_USER = 200;
const JOB_ID_RE = /^sched-[0-9a-f-]{36}$/;
/** Not yet picked up by the worker ("waiting" = due, worker busy or down). */
const PENDING_STATES = new Set<string>(["delayed", "waiting", "prioritized"]);

export interface ScheduledJobData {
	projectUniqueId: string;
	projectDbId: number;
	projectName: string;
	userId: number;
	body: NotificationBody;
	scheduleAt: string;
	createdAt: string;
}

export interface ScheduledNotificationItem {
	id: string;
	projectId: string;
	projectDbId: number;
	projectName: string;
	title: string;
	type: string;
	scheduleAt: string;
	createdAt: string;
}

const scheduledQueue = QueueService.createQueue("SCHEDULED_NOTIFICATION");
const userIndexKey = (userId: number) => `pinglet:scheduled-ntfy:user:${userId}`;

export const isScheduledJobId = (v: unknown): v is string => typeof v === "string" && JOB_ID_RE.test(v);

/** Validates an ISO `scheduleAt`: parseable, in the future, at most 30 days ahead. */
export function parseScheduleAt(raw: unknown, now = Date.now()): { date: Date } | { error: string } {
	if (typeof raw !== "string" || !raw.trim() || raw.length > 64) {
		return { error: "`scheduleAt` must be an ISO 8601 date-time string" };
	}
	const ms = Date.parse(raw);
	if (!Number.isFinite(ms)) return { error: "`scheduleAt` is not a valid date-time" };
	if (ms <= now) return { error: "`scheduleAt` must be in the future" };
	if (ms - now > MAX_SCHEDULE_AHEAD_MS) return { error: "`scheduleAt` can be at most 30 days ahead" };
	return { date: new Date(ms) };
}

export class ScheduleLimitError extends Error {}

export async function scheduleNotification(input: {
	project: { id: number; unique_id: string; name?: string | null };
	userId: number;
	body: NotificationBody;
	scheduleAt: Date;
}): Promise<{ jobId: string; scheduleAt: string }> {
	const key = userIndexKey(input.userId);
	// Drop index entries whose time is long past (jobs ran or vanished) before counting.
	await Cache.cache.zRemRangeByScore(key, 0, Date.now() - 24 * 60 * 60 * 1000).catch(() => 0);
	const pending = await Cache.cache.zCard(key);
	if (pending >= MAX_PENDING_PER_USER) {
		throw new ScheduleLimitError(`You can have at most ${MAX_PENDING_PER_USER} scheduled notifications pending`);
	}

	const jobId = `sched-${randomUUID()}`;
	const scheduleAt = input.scheduleAt.toISOString();
	const data: ScheduledJobData = {
		projectUniqueId: input.project.unique_id,
		projectDbId: input.project.id,
		projectName: input.project.name || input.project.unique_id,
		userId: input.userId,
		body: input.body,
		scheduleAt,
		createdAt: new Date().toISOString(),
	};
	await scheduledQueue.add(QUEUE_JOBS.SCHEDULED_NOTIFICATION, data, {
		jobId,
		delay: Math.max(0, input.scheduleAt.getTime() - Date.now()),
		attempts: 3,
		backoff: { type: "exponential", delay: 30_000 },
		removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
		removeOnFail: { age: 7 * 24 * 60 * 60 },
	});
	await Cache.cache.zAdd(key, { score: input.scheduleAt.getTime(), value: jobId });
	await Cache.cache.expire(key, Math.ceil(MAX_SCHEDULE_AHEAD_MS / 1000) + 2 * 24 * 60 * 60);
	return { jobId, scheduleAt };
}

/** Pending (delayed) scheduled sends of the user, soonest first. `project` matches unique_id or numeric id. */
export async function listScheduled(userId: number, project?: string): Promise<ScheduledNotificationItem[]> {
	const key = userIndexKey(userId);
	const ids = await Cache.cache.zRange(key, 0, MAX_PENDING_PER_USER - 1);
	if (ids.length === 0) return [];
	const jobs = await Promise.all(ids.map((id) => scheduledQueue.getJob(id)));
	const states = await Promise.all(jobs.map((j) => (j ? j.getState() : Promise.resolve("unknown" as const))));

	const stale: string[] = [];
	const items: ScheduledNotificationItem[] = [];
	jobs.forEach((job, i) => {
		const data = job?.data as ScheduledJobData | undefined;
		const state = states[i];
		// Running right now: not pending, but the processor removes its own index entry.
		if (job && state === "active") return;
		if (!job || !data || data.userId !== userId || !PENDING_STATES.has(state)) {
			stale.push(ids[i]);
			return;
		}
		if (project && data.projectUniqueId !== project && String(data.projectDbId) !== project) return;
		items.push({
			id: ids[i],
			projectId: data.projectUniqueId,
			projectDbId: data.projectDbId,
			projectName: data.projectName,
			title: notificationTitle(data.body),
			type: String(data.body?.type ?? "0"),
			scheduleAt: data.scheduleAt,
			createdAt: data.createdAt,
		});
	});
	// Index entries of jobs that already ran or were removed.
	if (stale.length) await Cache.cache.zRem(key, stale).catch(() => 0);
	return items;
}

/** Cancels a pending scheduled send owned by `userId`. */
export async function cancelScheduled(userId: number, jobId: string): Promise<"cancelled" | "not_found" | "not_pending"> {
	if (!isScheduledJobId(jobId)) return "not_found";
	const job = await scheduledQueue.getJob(jobId);
	const data = job?.data as ScheduledJobData | undefined;
	// Someone else's job is indistinguishable from a missing one.
	if (!job || !data || data.userId !== userId) return "not_found";
	if (!PENDING_STATES.has(await job.getState())) return "not_pending";
	try {
		await job.remove();
	} catch {
		// Locked: the worker picked it up between getState() and remove().
		return "not_pending";
	}
	await Cache.cache.zRem(userIndexKey(userId), jobId).catch(() => 0);
	return "cancelled";
}

/** Result of a SCHEDULED_NOTIFICATION job (BullMQ return value). */
export interface ScheduledRunResult {
	status: number;
	success: boolean;
	message: string;
}

/**
 * Worker processor. Re-validates the project (still exists, active, still owned
 * by the scheduling user) and the payload, then runs the normal send pipeline.
 * Business refusals (quota, quiet hours, plan, project gone) complete the job
 * with a DROPPED lifecycle event; infrastructure errors throw so BullMQ retries.
 */
export async function processScheduledJob(job: Job<ScheduledJobData>): Promise<ScheduledRunResult> {
	const data = job.data;
	await Cache.cache.zRem(userIndexKey(data.userId), String(job.id)).catch(() => 0);

	const drop = (status: number, message: string): ScheduledRunResult => {
		Logging.dev(`[scheduled-notification] job=${job.id} project=${data.projectUniqueId} dropped: ${message}`, "alert");
		AppEvents.emit("notificationLifecycle", {
			event: NotificationLifecycleEvent.DROPPED,
			projectId: data.projectUniqueId,
			userId: data.userId,
			notificationId: String(job.id),
			type: String(data.body?.type ?? "0"),
			data: data.body,
			metadata: { reason: "scheduled_send_refused", status, message, scheduleAt: data.scheduleAt },
		});
		return { status, success: false, message };
	};

	const project = await findOwnedProject(data.projectUniqueId, data.userId, {
		select: { id: true, unique_id: true, is_active: true, quiet_hours: true, rate_limit: true, user: { id: true } },
		relations: { user: true },
	});
	if (!project || project.unique_id !== data.projectUniqueId) return drop(404, "Project not found or no longer owned");
	if (project.is_active === false) return drop(409, "Project is inactive");

	const body = { ...data.body, projectId: project.unique_id } as NotificationBody;
	const parsed = notificationSchema.safeParse(body);
	if (!parsed.success) return drop(400, "Payload no longer valid");

	const result: SendResult = await sendNotificationCore(project as SendProject, body);
	if (!result.success) return drop(result.status, result.message);
	return { status: result.status, success: true, message: result.message };
}
