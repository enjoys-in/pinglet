/**
 * Transport-agnostic event bus contracts.
 *
 * Producers call `publish(topic, payload)`; consumers call
 * `subscribe(topic, group, handler)`. Every driver gives the same guarantees:
 *  - at-least-once delivery (handlers must be idempotent),
 *  - competing consumers within a `group` (each message handled once per group),
 *  - a message is acknowledged only after the handler resolves; a throwing
 *    handler gets the message redelivered (bounded by `maxRetries`, then
 *    dead-lettered where the transport supports it).
 */

export type EventBusDriverName = "kafka" | "redis" | "valkey" | "rabbitmq"

export interface BusMessage<T = unknown> {
	/** Stable id from the transport (Kafka offset, stream entry id, AMQP delivery tag). */
	id: string
	topic: string
	/** Partition / ordering key supplied at publish time, if any. */
	key?: string
	payload: T
	/** Raw JSON string as it travelled on the wire. */
	raw: string
	/** 1 for the first delivery, >1 for redeliveries when the driver knows. */
	attempt: number
	headers: Record<string, string>
	publishedAt: number
	/** Which driver delivered it. */
	driver: EventBusDriverName
}

export type BusHandler<T = unknown> = (message: BusMessage<T>) => Promise<void> | void

export interface PublishOptions {
	/** Ordering/partition key (Kafka message key, AMQP header, stream field). */
	key?: string
	headers?: Record<string, string>
}

export interface SubscribeOptions {
	/** Messages processed in parallel per subscription. Default 1 (ordered). */
	concurrency?: number
	/** Redeliveries before a message is dead-lettered / dropped. Default 5. */
	maxRetries?: number
	/** Start from the oldest retained message for a brand-new group. Default false. */
	fromBeginning?: boolean
}

export interface Subscription {
	unsubscribe(): Promise<void>
}

export interface EventBusDriver {
	readonly name: EventBusDriverName
	connect(): Promise<void>
	publish<T>(topic: string, payload: T, options?: PublishOptions): Promise<void>
	subscribe<T>(topic: string, group: string, handler: BusHandler<T>, options?: SubscribeOptions): Promise<Subscription>
	disconnect(): Promise<void>
	/** Lightweight liveness probe for health checks. */
	healthy(): Promise<boolean>
}
