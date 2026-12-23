import { Logging } from "@/logs"
import { BUS_GROUPS, BUS_TOPICS, type Subscription, eventBus } from "@/utils/services/event-bus"
import { handleAnalyticsEvent } from "./analytics-event.handler"

/**
 * Analytics consumer that reads `notification-events` from whichever transport
 * EVENT_BUS_CONSUME_FROM / EVENT_BUS_DRIVER selects (default: valkey). With
 * EVENT_BUS_DRIVER=kafka it is equivalent to the original KafkaAnalyticsConsumer:
 * same topic, same "analytics-group" consumer group.
 */
export class AnalyticsStreamConsumer {
	private subscription: Subscription | null = null
	private retry = 0

	async start(): Promise<void> {
		try {
			this.subscription = await eventBus.subscribe<unknown>(
				BUS_TOPICS.NOTIFICATION_EVENTS,
				BUS_GROUPS.ANALYTICS,
				async (msg) => {
					await handleAnalyticsEvent(msg.raw, `analytics:${msg.driver}`)
				},
				{ concurrency: 4, maxRetries: 5 },
			)
			this.retry = 0
			Logging.dev(`[analytics] consuming ${BUS_TOPICS.NOTIFICATION_EVENTS} via ${eventBus.driverNames.join(",")}`, "notice")
		} catch (err: any) {
			const delay = Math.min(1000 * 2 ** this.retry++, 60_000)
			Logging.dev(`[analytics] consumer start failed (${err?.message ?? err}); retrying in ${delay}ms`, "error")
			setTimeout(() => void this.start(), delay)
		}
	}

	async stop(): Promise<void> {
		await this.subscription?.unsubscribe().catch(() => {})
		await eventBus.disconnect()
	}
}
