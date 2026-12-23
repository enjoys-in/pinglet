import { Logging } from "@/logs"
import { EVENT_BUS_CONFIG } from "./config"
import { KafkaDriver } from "./drivers/kafka.driver"
import { RabbitMQDriver } from "./drivers/rabbitmq.driver"
import { RedisStreamsDriver } from "./drivers/redis-streams.driver"
import type {
	BusHandler,
	EventBusDriver,
	EventBusDriverName,
	PublishOptions,
	SubscribeOptions,
	Subscription,
} from "./types"

export * from "./types"
export { EVENT_BUS_CONFIG } from "./config"

/** Well-known topics. Kafka uses these names verbatim (backwards compatible). */
export const BUS_TOPICS = {
	NOTIFICATION_EVENTS: "notification-events",
} as const

/** Consumer groups. "analytics-group" matches the original Kafka consumer group. */
export const BUS_GROUPS = {
	ANALYTICS: "analytics-group",
} as const

// Drivers are only instantiated (and only open connections) when selected by config.
function createDriver(name: EventBusDriverName): EventBusDriver {
	switch (name) {
		case "kafka":
			return new KafkaDriver()
		case "redis":
			return new RedisStreamsDriver("redis", EVENT_BUS_CONFIG.redis.url)
		case "valkey":
			return new RedisStreamsDriver("valkey", EVENT_BUS_CONFIG.valkey.url)
		case "rabbitmq":
			return new RabbitMQDriver()
	}
}

/**
 * Application-facing event bus.
 *
 *   (unset) / EVENT_BUS_DRIVER=valkey → Valkey Streams only (default)
 *   EVENT_BUS_DRIVER=kafka            → Kafka only (the original transport)
 *   EVENT_BUS_DRIVER=valkey,kafka     → publish to both; consume from the first
 *                                       (or EVENT_BUS_CONSUME_FROM) — handy for migrating
 *
 * publish() succeeds if at least one driver accepted the message; partial
 * failures are logged. subscribe() always reads from exactly one driver so a
 * message is never processed twice when dual-writing.
 */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
	let timer: NodeJS.Timeout
	return Promise.race([
		promise,
		new Promise<T>((_, reject) => {
			timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
		}),
	]).finally(() => clearTimeout(timer))
}

class EventBus {
	private drivers = new Map<EventBusDriverName, EventBusDriver>()
	/** Circuit breaker: driver name → epoch ms until which it is skipped. */
	private downUntil = new Map<EventBusDriverName, number>()
	private ready: Promise<void> | null = null

	get driverNames() {
		return EVENT_BUS_CONFIG.drivers
	}

	private trip(name: EventBusDriverName, err: unknown, op: string) {
		const already = (this.downUntil.get(name) ?? 0) > Date.now()
		this.downUntil.set(name, Date.now() + EVENT_BUS_CONFIG.cooldownMs)
		if (!already) {
			Logging.dev(
				`[event-bus] ${name} ${op} failed (${(err as Error)?.message ?? err}); skipping it for ${EVENT_BUS_CONFIG.cooldownMs}ms`,
				"error",
			)
		}
	}

	private isUp(name: EventBusDriverName) {
		return (this.downUntil.get(name) ?? 0) <= Date.now()
	}

	connect(): Promise<void> {
		if (!this.ready) {
			this.ready = (async () => {
				for (const name of EVENT_BUS_CONFIG.drivers) {
					if (!this.drivers.has(name)) this.drivers.set(name, createDriver(name))
				}
				const entries = [...this.drivers.entries()]
				const results = await Promise.allSettled(
					entries.map(([name, d]) => withTimeout(d.connect(), EVENT_BUS_CONFIG.opTimeoutMs, `${name} connect`)),
				)
				results.forEach((r, i) => {
					if (r.status === "rejected") this.trip(entries[i][0], r.reason, "connect")
				})
				if (results.every((r) => r.status === "rejected")) {
					throw new Error("[event-bus] no event bus driver could connect")
				}
			})().catch((err) => {
				// Allow a later call to retry from scratch.
				this.ready = null
				throw err
			})
		}
		return this.ready
	}

	async publish<T>(topic: string, payload: T, options?: PublishOptions) {
		await this.connect()
		const all = [...this.drivers.values()]
		// Skip tripped drivers — unless every driver is tripped, then try them all.
		const targets = all.filter((d) => this.isUp(d.name))
		const attempt = targets.length ? targets : all
		const results = await Promise.allSettled(
			attempt.map((d) => withTimeout(d.publish(topic, payload, options), EVENT_BUS_CONFIG.opTimeoutMs, `${d.name} publish`)),
		)
		const failed: string[] = []
		results.forEach((r, i) => {
			const d = attempt[i]
			if (r.status === "rejected") {
				this.trip(d.name, r.reason, "publish")
				failed.push(`${d.name}: ${r.reason?.message ?? r.reason}`)
			} else {
				this.downUntil.delete(d.name)
			}
		})
		if (failed.length === attempt.length) {
			throw new Error(`[event-bus] publish to "${topic}" failed on every driver — ${failed.join("; ")}`)
		}
		const skipped = all.length - attempt.length
		if (skipped) Logging.dev(`[event-bus] "${topic}" published without ${skipped} tripped driver(s)`, "alert")
	}

	async subscribe<T>(topic: string, group: string, handler: BusHandler<T>, options?: SubscribeOptions): Promise<Subscription> {
		await this.connect()
		const driver = this.drivers.get(EVENT_BUS_CONFIG.consumeFrom)
		if (!driver) throw new Error(`[event-bus] consume driver "${EVENT_BUS_CONFIG.consumeFrom}" is not initialised`)
		return driver.subscribe(topic, group, handler, options)
	}

	async healthy(): Promise<Record<string, boolean>> {
		await this.connect().catch(() => {})
		const entries = await Promise.all(
			[...this.drivers.entries()].map(
				async ([n, d]) => [n, await withTimeout(d.healthy(), EVENT_BUS_CONFIG.opTimeoutMs, `${n} health`).catch(() => false)] as const,
			),
		)
		return Object.fromEntries(entries)
	}

	async disconnect() {
		await Promise.allSettled([...this.drivers.values()].map((d) => d.disconnect()))
		this.drivers.clear()
		this.downUntil.clear()
		this.ready = null
	}
}

export const eventBus = new EventBus()
