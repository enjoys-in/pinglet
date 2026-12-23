import { NotificationLogEntity } from "@/factory/entities/notifications-log.entity";
import { NotificationEntity } from "@/factory/entities/notifications.entity";
import { InjectRepository } from "@/factory/typeorm";
import { Logging } from "@/logs";
import { ANALYTICS_EVENTS } from "@/utils/services/kafka/topics";
import { Cache } from "@/utils/services/redis/cacheService";
import { REDIS_KEYS_NAME } from "@/utils/services/redis/name";

import type { Repository } from "typeorm";

/** Redis hash field (lifecycle event) → `notifications` counter column. */
const COUNTER_COLUMNS = {
	request: "total_request",
	queued: "total_queued",
	sent: "total_sent",
	delivered: "total_delivered",
	clicked: "total_clicked",
	dismissed: "total_dismissed",
	closed: "total_closed",
	dropped: "total_dropped",
	failed: "total_failed",
} as const;

const VALID_LOG_EVENTS = new Set<string>(Object.values(ANALYTICS_EVENTS));

/** How long a failed tmp key is kept for retries before Redis expires it. */
const RETRY_TTL_SECONDS = 60 * 60 * 6;
/** Max retry entries drained per cron tick (per list). */
const RETRY_BATCH = 50;

const DELTA_PREFIX = REDIS_KEYS_NAME.ANALYTICS_DELTA.replace("projectId", "");
const BUFFER_PREFIX = REDIS_KEYS_NAME.ANALYTICS_BUFFER.replace("projectId", "");

/** `analytics:delta:<pid>[:tmp:<ts>]` → `<pid>` */
function projectIdFromKey(key: string, prefix: string): string {
	return key.slice(prefix.length).replace(/:tmp:\d+$/, "");
}

/** triggered_at is read with CAST(... AS BIGINT) by the dashboard — it must be a unix-ms digit string. */
function toUnixMs(...candidates: unknown[]): string {
	for (const c of candidates) {
		if (typeof c === "number" && Number.isFinite(c) && c > 0) return String(Math.trunc(c));
		if (typeof c === "string" && /^\d{1,15}$/.test(c) && Number(c) > 0) return c;
	}
	return String(Date.now());
}

class NotificationFlusherService {
	private readonly redis = Cache.cache;
	private running = false;

	constructor(
		private readonly notificationRepo: Repository<NotificationEntity>,
		private readonly notificationLogRepo: Repository<NotificationLogEntity>,
	) {
		this.notificationRepo = notificationRepo;
		this.notificationLogRepo = notificationLogRepo;
	}

	// ─── Counters (`notifications` table) ───

	private async upsertCounters(projectId: string, tmpCounterKey: string): Promise<void> {
		const counters = await this.redis.hGetAll(tmpCounterKey);
		const columns = Object.values(COUNTER_COLUMNS);
		const values: Record<string, string | number> = { project_id: projectId };
		for (const [event, column] of Object.entries(COUNTER_COLUMNS)) {
			const n = Number.parseInt(counters[event] || "0", 10);
			values[column] = Number.isFinite(n) ? n : 0;
		}

		await this.notificationRepo
			.createQueryBuilder()
			.insert()
			.into(NotificationEntity, ["project_id", ...columns])
			.values(values)
			.onConflict(
				`("project_id") DO UPDATE SET ${columns
					.map((c) => `"${c}" = "notifications"."${c}" + EXCLUDED."${c}"`)
					.join(", ")}`,
			)
			.execute();

		// Only delete the Redis key once the DB update succeeded
		await this.redis.del(tmpCounterKey);
	}

	async flushCounterData(baseCounterKeys: string[]): Promise<void> {
		for (const baseCounterKey of baseCounterKeys) {
			const projectId = projectIdFromKey(baseCounterKey, DELTA_PREFIX);
			const tmpCounterKey = `${baseCounterKey}:tmp:${Date.now()}`;

			try {
				const exists = await this.redis.exists(baseCounterKey);
				if (!exists) continue;
				// Atomic: new increments go to a fresh base key while we flush the tmp one
				await this.redis.multi().rename(baseCounterKey, tmpCounterKey).expire(tmpCounterKey, 60 * 15).exec();
			} catch (err: any) {
				// e.g. another instance renamed it first
				Logging.dev(`[FlushCounter] rename skipped for ${baseCounterKey}: ${err?.message || err}`, "alert");
				continue;
			}

			try {
				await this.upsertCounters(projectId, tmpCounterKey);
			} catch (err) {
				console.error(`[FlushCounter] Failed to flush counter for project ${projectId}:`, err);
				await this.redis.rPush(REDIS_KEYS_NAME.ANALYTICS_RETRY_DELTA, tmpCounterKey).catch(() => {});
				await this.redis.expire(tmpCounterKey, RETRY_TTL_SECONDS).catch(() => {});
				console.warn(`[Delta Counter] Moved ${tmpCounterKey} to retry queue`);
			}
		}
	}

	// ─── Event logs (`notification_logs` table) ───

	private async insertLogs(projectId: string, tmpBufferKey: string): Promise<void> {
		const rawLogs = await this.redis.lRange(tmpBufferKey, 0, -1);
		if (rawLogs.length === 0) {
			await this.redis.del(tmpBufferKey);
			return;
		}

		await this.notificationLogRepo.manager.transaction(async (tx) => {
			const logs: NotificationLogEntity[] = [];
			for (const raw of rawLogs) {
				let parsed: any;
				try {
					parsed = JSON.parse(raw);
				} catch {
					continue; // malformed entry — skip instead of poisoning the whole batch
				}
				const { notificationId, event, timestamp, type, metadata, projectId: _pid, ...rest } = parsed || {};
				const eventName = `notification.${event}`;
				if (!VALID_LOG_EVENTS.has(eventName)) continue; // unknown event → enum insert would fail

				const notificationIdStr = typeof notificationId === "string" ? notificationId : notificationId != null ? String(notificationId) : null;
				const idTs = notificationIdStr?.includes("-") ? notificationIdStr.slice(notificationIdStr.lastIndexOf("-") + 1) : undefined;
				const eventTs = Number(timestamp);
				const createdAt = Number.isFinite(eventTs) && eventTs > 0 ? new Date(eventTs) : new Date();
				const extra = metadata && typeof metadata === "object" ? metadata : {};

				logs.push(
					tx.create(this.notificationLogRepo.target, {
						notification_id: notificationIdStr as string,
						project_id: projectId,
						event: eventName as ANALYTICS_EVENTS,
						type: type != null ? String(type) : (null as unknown as string),
						created_at: createdAt,
						// When the notification was triggered (from `<projectId>-<unixMs>` ids), else the event time
						triggered_at: toUnixMs(idTs, eventTs),
						metadata: { ...rest, ...extra },
					}) as NotificationLogEntity,
				);
			}
			if (logs.length > 0) await tx.save(this.notificationLogRepo.target, logs);
		});

		// Only delete once the DB transaction succeeded
		await this.redis.del(tmpBufferKey);
	}

	async flushBufferData(baseBufferkeys: string[]): Promise<void> {
		for (const baseBufferKey of baseBufferkeys) {
			const projectId = projectIdFromKey(baseBufferKey, BUFFER_PREFIX);
			const tmpBufferKey = `${baseBufferKey}:tmp:${Date.now()}`;

			try {
				const bufferExists = await this.redis.exists(baseBufferKey);
				if (!bufferExists) continue;
				await this.redis.multi().rename(baseBufferKey, tmpBufferKey).expire(tmpBufferKey, 60 * 15).exec();
			} catch (err: any) {
				Logging.dev(`[FlushBuffer] rename skipped for ${baseBufferKey}: ${err?.message || err}`, "alert");
				continue;
			}

			try {
				await this.insertLogs(projectId, tmpBufferKey);
			} catch (err) {
				console.error(`[Buffer Counter] Failed to flush logs for project ${projectId}:`, err);
				await this.redis.rPush(REDIS_KEYS_NAME.ANALYTICS_RETRY_BUFFER, tmpBufferKey).catch(() => {});
				await this.redis.expire(tmpBufferKey, RETRY_TTL_SECONDS).catch(() => {});
			}
		}
	}

	// ─── Retry queues ───

	/**
	 * Drain ANALYTICS_RETRY_DELTA / ANALYTICS_RETRY_BUFFER. Each entry is a tmp key that
	 * failed to flush earlier; it is retried until it succeeds or its TTL expires
	 * (RETRY_TTL_SECONDS, not extended on repeated failures).
	 */
	private async drainRetryQueue(
		listKey: string,
		prefix: string,
		flush: (projectId: string, tmpKey: string) => Promise<void>,
	): Promise<void> {
		const requeue: string[] = [];
		for (let i = 0; i < RETRY_BATCH; i++) {
			const tmpKey = await this.redis.lPop(listKey);
			if (!tmpKey) break;
			const exists = await this.redis.exists(tmpKey).catch(() => 0);
			if (!exists) continue; // expired or already flushed
			try {
				await flush(projectIdFromKey(tmpKey, prefix), tmpKey);
			} catch (err: any) {
				Logging.dev(`[FlushRetry] ${tmpKey} still failing: ${err?.message || err}`, "error");
				requeue.push(tmpKey);
			}
		}
		if (requeue.length > 0) await this.redis.rPush(listKey, requeue).catch(() => {});
	}

	async fetchAllRegisteredProjects(): Promise<void> {
		// Cron fires every 10s; never let runs overlap.
		if (this.running) return;
		this.running = true;
		try {
			const baseCounterKeys = await this.scanKeys(REDIS_KEYS_NAME.ANALYTICS_DELTA.replace("projectId", "*"));
			const baseBufferkeys = await this.scanKeys(REDIS_KEYS_NAME.ANALYTICS_BUFFER.replace("projectId", "*"));
			await this.flushCounterData(baseCounterKeys);
			await this.flushBufferData(baseBufferkeys);
			await this.drainRetryQueue(REDIS_KEYS_NAME.ANALYTICS_RETRY_DELTA, DELTA_PREFIX, (pid, key) =>
				this.upsertCounters(pid, key),
			);
			await this.drainRetryQueue(REDIS_KEYS_NAME.ANALYTICS_RETRY_BUFFER, BUFFER_PREFIX, (pid, key) =>
				this.insertLogs(pid, key),
			);
		} catch (err: any) {
			Logging.dev(`[Flusher] run failed: ${err?.message || err}`, "error");
		} finally {
			this.running = false;
		}
	}

	/** Base keys only — `…:tmp:<ts>` keys belong to an in-flight or retrying flush. */
	private async scanKeys(pattern: string): Promise<string[]> {
		const keys: string[] = [];
		let cursor = 0;
		do {
			const result = await this.redis.scan(cursor, { MATCH: pattern, COUNT: 100 });
			cursor = Number(result.cursor);
			keys.push(...result.keys);
		} while (cursor !== 0);
		return Array.from(new Set(keys)).filter((k) => !k.includes(":tmp:"));
	}
}

export const notificationFlusherService = new NotificationFlusherService(
	InjectRepository(NotificationEntity),
	InjectRepository(NotificationLogEntity),
);
