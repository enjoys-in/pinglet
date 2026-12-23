import { Logging } from "@/logs"
import { type Consumer, Kafka, type Producer, logLevel } from "kafkajs"
import { EVENT_BUS_CONFIG } from "../config"
import type { BusHandler, EventBusDriver, PublishOptions, SubscribeOptions, Subscription } from "../types"
import { backoff, safeParse, sleep } from "./shared"

/**
 * Kafka transport (kafkajs). Topic names are used verbatim so existing
 * deployments (topic "notification-events", group "analytics-group") keep
 * working. Failed handlers are retried in-process with backoff, then the
 * message is copied to `<topic>.dlq` so one poison message can't stall a partition.
 */
export class KafkaDriver implements EventBusDriver {
	readonly name = "kafka" as const
	private kafka = new Kafka({
		clientId: EVENT_BUS_CONFIG.kafka.clientId,
		brokers: EVENT_BUS_CONFIG.kafka.brokers,
		logLevel: logLevel.WARN,
		retry: { initialRetryTime: 200, retries: 8 },
	})
	private producer: Producer | null = null
	private consumers = new Set<Consumer>()

	async connect() {
		if (this.producer) return
		const producer = this.kafka.producer({ allowAutoTopicCreation: true })
		await producer.connect()
		this.producer = producer
		Logging.dev(`[event-bus:kafka] connected to ${EVENT_BUS_CONFIG.kafka.brokers.join(",")}`, "notice")
	}

	async publish<T>(topic: string, payload: T, options: PublishOptions = {}) {
		if (!this.producer) await this.connect()
		await this.producer!.send({
			topic,
			messages: [
				{
					key: options.key,
					value: typeof payload === "string" ? payload : JSON.stringify(payload),
					headers: { ...options.headers, "x-published-at": String(Date.now()) },
				},
			],
		})
	}

	async subscribe<T>(topic: string, group: string, handler: BusHandler<T>, options: SubscribeOptions = {}): Promise<Subscription> {
		const maxRetries = options.maxRetries ?? 5
		const consumer = this.kafka.consumer({ groupId: group, sessionTimeout: 30_000, heartbeatInterval: 3_000 })
		await consumer.connect()
		await consumer.subscribe({ topic, fromBeginning: options.fromBeginning ?? false })
		this.consumers.add(consumer)

		await consumer.run({
			partitionsConsumedConcurrently: Math.max(1, options.concurrency ?? 1),
			eachMessage: async ({ partition, message, heartbeat }) => {
				const raw = message.value?.toString() ?? ""
				if (!raw) return
				const headers: Record<string, string> = {}
				for (const [k, v] of Object.entries(message.headers ?? {})) {
					if (v != null) headers[k] = Array.isArray(v) ? v.map(String).join(",") : v.toString()
				}
				for (let attempt = 1; ; attempt++) {
					try {
						await handler({
							id: `${topic}:${partition}:${message.offset}`,
							topic,
							key: message.key?.toString(),
							payload: safeParse<T>(raw),
							raw,
							attempt,
							headers,
							publishedAt: Number(headers["x-published-at"]) || Number(message.timestamp),
							driver: "kafka",
						})
						return
					} catch (err: any) {
						if (attempt > maxRetries) {
							Logging.dev(`[event-bus:kafka] ${topic} offset ${message.offset} dead-lettered: ${err?.message ?? err}`, "error")
							await this.publish(`${topic}.dlq`, raw, {
								key: message.key?.toString(),
								headers: { ...headers, "x-error": String(err?.message ?? err).slice(0, 500), "x-group": group },
							}).catch(() => {})
							return
						}
						await sleep(backoff(attempt))
						await heartbeat()
					}
				}
			},
		})

		return {
			unsubscribe: async () => {
				this.consumers.delete(consumer)
				await consumer.disconnect()
			},
		}
	}

	async disconnect() {
		await Promise.allSettled([...this.consumers].map((c) => c.disconnect()))
		this.consumers.clear()
		await this.producer?.disconnect()
		this.producer = null
	}

	async healthy() {
		try {
			const admin = this.kafka.admin()
			await admin.connect()
			await admin.listTopics()
			await admin.disconnect()
			return true
		} catch {
			return false
		}
	}
}
