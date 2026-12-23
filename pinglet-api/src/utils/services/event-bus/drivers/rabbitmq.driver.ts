import { randomUUID } from "node:crypto"
import { Logging } from "@/logs"
import type { Channel, ChannelModel, ConfirmChannel, ConsumeMessage } from "amqplib"
import * as amqp from "amqplib"
import { EVENT_BUS_CONFIG } from "../config"
import type { BusHandler, EventBusDriver, PublishOptions, SubscribeOptions, Subscription } from "../types"
import { backoff, safeParse, sleep } from "./shared"

interface Registration {
	topic: string
	group: string
	handler: BusHandler<any>
	options: SubscribeOptions
	channel: Channel | null
	consumerTag: string | null
	active: boolean
}

/**
 * RabbitMQ transport (amqplib).
 *
 * Topology:  exchange  <ns>.events      (topic, durable) — routing key = topic
 *            queue     <ns>.<group>.<topic>   one durable queue per consumer group
 *            dlx       <ns>.events.dlx  → queue <ns>.<group>.<topic>.dlq
 * Publishes use a confirm channel (resolve only once the broker has the message).
 * A failing handler is re-queued with an incremented `x-attempt` header after a
 * backoff; past `maxRetries` it is nacked without requeue and dead-lettered.
 * The connection auto-reconnects and restores every subscription.
 */
export class RabbitMQDriver implements EventBusDriver {
	readonly name = "rabbitmq" as const
	private conn: ChannelModel | null = null
	private pubChannel: ConfirmChannel | null = null
	private connecting: Promise<void> | null = null
	private closing = false
	private registrations = new Set<Registration>()

	private get exchange() {
		return `${EVENT_BUS_CONFIG.namespace}.events`
	}
	private get dlx() {
		return `${this.exchange}.dlx`
	}

	async connect() {
		if (this.conn && this.pubChannel) return
		if (!this.connecting) {
			this.connecting = this.open().finally(() => {
				this.connecting = null
			})
		}
		return this.connecting
	}

	private async open() {
		this.closing = false
		const conn = await amqp.connect(EVENT_BUS_CONFIG.rabbitmq.url)
		conn.on("error", (err) => Logging.dev(`[event-bus:rabbitmq] connection error: ${err?.message ?? err}`, "error"))
		conn.on("close", () => {
			this.conn = null
			this.pubChannel = null
			for (const r of this.registrations) {
				r.channel = null
				r.consumerTag = null
			}
			if (!this.closing) void this.reconnect()
		})
		const pub = await conn.createConfirmChannel()
		await pub.assertExchange(this.exchange, "topic", { durable: true })
		await pub.assertExchange(this.dlx, "topic", { durable: true })
		this.conn = conn
		this.pubChannel = pub
		Logging.dev("[event-bus:rabbitmq] connected", "notice")
		// Restore subscriptions after a reconnect.
		for (const r of this.registrations) if (r.active && !r.channel) await this.startConsumer(r)
	}

	private async reconnect() {
		for (let attempt = 1; !this.closing; attempt++) {
			await sleep(backoff(attempt, 30_000))
			try {
				await this.connect()
				return
			} catch (err: any) {
				Logging.dev(`[event-bus:rabbitmq] reconnect attempt ${attempt} failed: ${err?.message ?? err}`, "error")
			}
		}
	}

	async publish<T>(topic: string, payload: T, options: PublishOptions = {}) {
		await this.connect()
		const raw = typeof payload === "string" ? payload : JSON.stringify(payload)
		await new Promise<void>((resolve, reject) => {
			this.pubChannel!.publish(
				this.exchange,
				topic,
				Buffer.from(raw),
				{
					persistent: true,
					contentType: "application/json",
					messageId: randomUUID(),
					timestamp: Math.floor(Date.now() / 1000),
					headers: { ...options.headers, "x-key": options.key ?? "", "x-attempt": 1, "x-published-at": Date.now() },
				},
				(err) => (err ? reject(err) : resolve()),
			)
		})
	}

	private queueName(group: string, topic: string) {
		return `${EVENT_BUS_CONFIG.namespace}.${group}.${topic}`
	}

	private async startConsumer(reg: Registration) {
		if (!this.conn) return
		const { topic, group, handler, options } = reg
		const maxRetries = options.maxRetries ?? 5
		const queue = this.queueName(group, topic)
		const dlqKey = `${group}.${topic}.dlq`

		const ch = await this.conn.createChannel()
		await ch.prefetch(Math.max(1, options.concurrency ?? EVENT_BUS_CONFIG.rabbitmq.prefetch))
		await ch.assertExchange(this.exchange, "topic", { durable: true })
		await ch.assertExchange(this.dlx, "topic", { durable: true })
		await ch.assertQueue(queue, { durable: true, deadLetterExchange: this.dlx, deadLetterRoutingKey: dlqKey })
		await ch.bindQueue(queue, this.exchange, topic)
		await ch.assertQueue(`${queue}.dlq`, { durable: true })
		await ch.bindQueue(`${queue}.dlq`, this.dlx, dlqKey)

		const onMessage = async (msg: ConsumeMessage | null) => {
			if (!msg) return // consumer cancelled by the broker
			const raw = msg.content.toString()
			const headers = (msg.properties.headers ?? {}) as Record<string, any>
			const attempt = Number(headers["x-attempt"]) || 1
			try {
				await handler({
					id: String(msg.properties.messageId ?? msg.fields.deliveryTag),
					topic,
					key: headers["x-key"] || undefined,
					payload: safeParse(raw),
					raw,
					attempt,
					headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, String(v)])),
					publishedAt: Number(headers["x-published-at"]) || (msg.properties.timestamp ?? 0) * 1000,
					driver: "rabbitmq",
				})
				ch.ack(msg)
			} catch (err: any) {
				if (attempt > maxRetries) {
					Logging.dev(`[event-bus:rabbitmq] ${queue} dead-lettered after ${maxRetries} retries: ${err?.message ?? err}`, "error")
					ch.nack(msg, false, false) // → DLX → <queue>.dlq
					return
				}
				await sleep(backoff(attempt))
				// Re-publish to the same queue with a bumped attempt, then drop the original.
				ch.sendToQueue(queue, msg.content, {
					...msg.properties,
					headers: { ...headers, "x-attempt": attempt + 1, "x-last-error": String(err?.message ?? err).slice(0, 500) },
				})
				ch.ack(msg)
			}
		}

		const { consumerTag } = await ch.consume(queue, (m) => void onMessage(m), { noAck: false })
		reg.channel = ch
		reg.consumerTag = consumerTag
		Logging.dev(`[event-bus:rabbitmq] consuming ${queue}`, "info")
	}

	async subscribe<T>(topic: string, group: string, handler: BusHandler<T>, options: SubscribeOptions = {}): Promise<Subscription> {
		await this.connect()
		const reg: Registration = { topic, group, handler: handler as BusHandler<any>, options, channel: null, consumerTag: null, active: true }
		this.registrations.add(reg)
		await this.startConsumer(reg)
		return {
			unsubscribe: async () => {
				reg.active = false
				this.registrations.delete(reg)
				if (reg.channel && reg.consumerTag) await reg.channel.cancel(reg.consumerTag).catch(() => {})
				await reg.channel?.close().catch(() => {})
			},
		}
	}

	async disconnect() {
		this.closing = true
		for (const r of this.registrations) r.active = false
		await Promise.allSettled([...this.registrations].map((r) => r.channel?.close()))
		this.registrations.clear()
		await this.pubChannel?.close().catch(() => {})
		await this.conn?.close().catch(() => {})
		this.conn = null
		this.pubChannel = null
	}

	async healthy() {
		try {
			await this.connect()
			await this.pubChannel!.checkExchange(this.exchange)
			return true
		} catch {
			return false
		}
	}
}
