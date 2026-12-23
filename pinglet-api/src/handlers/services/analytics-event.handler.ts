import { Logging } from "@/logs"
import type { NotificationEvent } from "@/utils/services/kafka"
import { Cache } from "@/utils/services/redis/cacheService"
import { REDIS_KEYS_NAME } from "@/utils/services/redis/name"

/**
 * Transport-independent analytics ingestion: bump the per-project counter hash
 * and append the raw event to the buffer the notificationFlusher cron drains.
 * Shared by every event bus driver (Kafka, Redis/Valkey Streams, RabbitMQ).
 *
 * Returns false for malformed events (they are skipped, not retried).
 */
export async function handleAnalyticsEvent(raw: string, source = "event-bus"): Promise<boolean> {
	let data: NotificationEvent
	try {
		data = JSON.parse(raw) as NotificationEvent
	} catch {
		Logging.dev(`[${source}] skipped — invalid JSON`, "error")
		return false
	}
	const { projectId, event } = data ?? ({} as NotificationEvent)
	if (!projectId || !event) {
		Logging.dev(`[${source}] skipped — missing projectId=${projectId} event=${event}`, "error")
		return false
	}

	const counterKey = REDIS_KEYS_NAME.ANALYTICS_DELTA.replace("projectId", projectId)
	const bufferKey = REDIS_KEYS_NAME.ANALYTICS_BUFFER.replace("projectId", projectId)
	// Throws on Redis failure so the bus redelivers the message.
	await Cache.cache.hIncrBy(counterKey, event, 1)
	await Cache.cache.rPush(bufferKey, raw)
	Logging.dev(`[${source}] ${event} project=${projectId}`)
	return true
}
