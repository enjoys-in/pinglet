import type { EventBusDriverName } from "./types"

const env = (key: string): string | undefined => {
	const v = process.env[key]
	return v === undefined || v.trim() === "" ? undefined : v.trim()
}

const KNOWN: EventBusDriverName[] = ["kafka", "redis", "valkey", "rabbitmq"]
export const DEFAULT_DRIVER: EventBusDriverName = "valkey"

function parseDrivers(value: string | undefined): EventBusDriverName[] {
	// Valkey is the project default transport; Kafka/RabbitMQ/Redis are opt-in.
	const list = (value ?? DEFAULT_DRIVER)
		.split(",")
		.map((d) => d.trim().toLowerCase())
		.filter(Boolean)
	const unknown = list.filter((d) => !KNOWN.includes(d as EventBusDriverName))
	if (unknown.length) {
		throw new Error(`[event-bus] Unknown EVENT_BUS_DRIVER value(s): ${unknown.join(", ")}. Use ${KNOWN.join(" | ")}.`)
	}
	return [...new Set(list)] as EventBusDriverName[]
}

/**
 * EVENT_BUS_DRIVER      valkey (default) | redis | kafka | rabbitmq, or a comma list
 *                       e.g. "valkey,kafka" publishes to both (dual-write / migration).
 * EVENT_BUS_CONSUME_FROM which driver consumers read from when several are listed
 *                       (default: the first one in EVENT_BUS_DRIVER).
 */
const drivers = parseDrivers(env("EVENT_BUS_DRIVER"))
const consumeFrom = (env("EVENT_BUS_CONSUME_FROM")?.toLowerCase() ?? drivers[0]) as EventBusDriverName
if (!drivers.includes(consumeFrom)) {
	throw new Error(`[event-bus] EVENT_BUS_CONSUME_FROM=${consumeFrom} is not listed in EVENT_BUS_DRIVER=${drivers.join(",")}`)
}

const cacheHost = env("CACHE_HOST") ?? "redis://localhost"
const cachePort = env("CACHE_PORT") ?? "6379"

export const EVENT_BUS_CONFIG = {
	drivers,
	consumeFrom,
	/** Prefix for stream keys / exchange so several apps can share one broker. */
	namespace: env("EVENT_BUS_NAMESPACE") ?? "pinglet",
	/** Per-driver publish/connect timeout so one dead transport can't stall the others. */
	opTimeoutMs: Number(env("EVENT_BUS_TIMEOUT_MS")) || 5_000,
	/** After a failure, skip that driver for this long (circuit breaker), then retry. */
	cooldownMs: Number(env("EVENT_BUS_DRIVER_COOLDOWN_MS")) || 30_000,
	kafka: {
		brokers: (env("KAFKA_BROKERS") ?? `${env("KAFKA_HOST") ?? "localhost"}:${env("KAFKA_PORT") ?? "9092"}`)
			.split(",")
			.map((b) => b.trim())
			.filter(Boolean),
		clientId: env("KAFKA_CLIENT_ID") ?? "pinglet",
	},
	redis: {
		// Defaults to the app's existing cache Redis.
		url: env("EVENT_BUS_REDIS_URL") ?? `${cacheHost}:${cachePort}`,
	},
	valkey: {
		// Valkey speaks the Redis protocol, so it uses the same Streams driver.
		// Same server as the app cache (CACHE_HOST:CACHE_PORT) unless VALKEY_URL overrides it.
		url: env("VALKEY_URL") ?? env("EVENT_BUS_REDIS_URL") ?? `${cacheHost}:${cachePort}`,
	},
	streams: {
		/** Approximate max entries kept per stream (XADD MAXLEN ~). */
		maxLen: Number(env("EVENT_BUS_STREAM_MAXLEN")) || 100_000,
		/** Block time for XREADGROUP in ms. */
		blockMs: Number(env("EVENT_BUS_STREAM_BLOCK_MS")) || 5_000,
		/** Pending entries idle longer than this are reclaimed from dead consumers. */
		claimIdleMs: Number(env("EVENT_BUS_STREAM_CLAIM_IDLE_MS")) || 60_000,
	},
	rabbitmq: {
		url: env("RABBITMQ_URL") ?? "amqp://guest:guest@localhost:5672",
		prefetch: Number(env("RABBITMQ_PREFETCH")) || 20,
	},
}
