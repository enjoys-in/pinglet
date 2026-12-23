import { Logging } from "@/logs"
import { type RedisClientType, createClient } from "redis"
import { EVENT_BUS_CONFIG } from "../config"
import type { BusHandler, BusMessage, EventBusDriver, PublishOptions, SubscribeOptions, Subscription } from "../types"
import { backoff, consumerName, runPool, safeParse, sleep } from "./shared"

type StreamEntry = { id: string; message: Record<string, string> }

/**
 * Redis Streams transport — also used for Valkey, which is protocol-compatible.
 *
 * Layout per topic:  <ns>:stream:<topic>      (XADD, trimmed with MAXLEN ~)
 *                    <ns>:stream:<topic>:dlq  (entries that exhausted retries)
 * Each `group` is a Redis consumer group, so several API/worker processes share
 * the load. Entries are XACKed only after the handler succeeds; failures stay in
 * the Pending Entries List and are re-claimed (XPENDING + XCLAIM) once idle for
 * `claimIdleMs` — that also recovers messages from crashed consumers.
 */
export class RedisStreamsDriver implements EventBusDriver {
	private pub: RedisClientType | null = null
	private readers = new Set<{ stop: () => Promise<void> }>()

	constructor(
		readonly name: "redis" | "valkey",
		private readonly url: string,
	) {}

	private streamKey(topic: string) {
		return `${EVENT_BUS_CONFIG.namespace}:stream:${topic}`
	}

	private newClient(): RedisClientType {
		const client = createClient({
			url: this.url,
			socket: { reconnectStrategy: (retries) => Math.min(retries * 200, 10_000) },
		}) as RedisClientType
		client.on("error", (err) => Logging.dev(`[event-bus:${this.name}] ${err?.message ?? err}`, "error"))
		return client
	}

	async connect() {
		if (this.pub?.isOpen) return
		this.pub = this.newClient()
		await this.pub.connect()
		Logging.dev(`[event-bus:${this.name}] connected`, "notice")
	}

	async publish<T>(topic: string, payload: T, options: PublishOptions = {}) {
		if (!this.pub?.isOpen) await this.connect()
		const raw = typeof payload === "string" ? payload : JSON.stringify(payload)
		await this.pub!.xAdd(
			this.streamKey(topic),
			"*",
			{
				payload: raw,
				key: options.key ?? "",
				headers: JSON.stringify(options.headers ?? {}),
				ts: String(Date.now()),
			},
			{ TRIM: { strategy: "MAXLEN", strategyModifier: "~", threshold: EVENT_BUS_CONFIG.streams.maxLen } },
		)
	}

	async subscribe<T>(topic: string, group: string, handler: BusHandler<T>, options: SubscribeOptions = {}): Promise<Subscription> {
		if (!this.pub?.isOpen) await this.connect()
		const key = this.streamKey(topic)
		const maxRetries = options.maxRetries ?? 5
		const concurrency = Math.max(1, options.concurrency ?? 1)
		const { blockMs, claimIdleMs } = EVENT_BUS_CONFIG.streams
		const consumer = consumerName()

		try {
			await this.pub!.xGroupCreate(key, group, options.fromBeginning ? "0" : "$", { MKSTREAM: true })
		} catch (err: any) {
			if (!String(err?.message).includes("BUSYGROUP")) throw err
		}

		// Blocking XREADGROUP needs a dedicated connection.
		const reader = this.newClient()
		await reader.connect()
		let running = true
		let lastClaim = 0

		const toMessage = (entry: StreamEntry, attempt: number): BusMessage<T> => {
			const raw = entry.message.payload ?? ""
			let headers: Record<string, string> = {}
			try {
				headers = JSON.parse(entry.message.headers || "{}")
			} catch {}
			return {
				id: entry.id,
				topic,
				key: entry.message.key || undefined,
				payload: safeParse<T>(raw),
				raw,
				attempt,
				headers,
				publishedAt: Number(entry.message.ts) || Number(entry.id.split("-")[0]),
				driver: this.name,
			}
		}

		const handle = async (entry: StreamEntry, attempt: number) => {
			try {
				await handler(toMessage(entry, attempt))
				await reader.xAck(key, group, entry.id)
			} catch (err: any) {
				// Left un-ACKed: it stays pending and is re-claimed after claimIdleMs.
				Logging.dev(`[event-bus:${this.name}] ${topic} ${entry.id} attempt ${attempt} failed: ${err?.message ?? err}`, "error")
			}
		}

		/** Re-deliver idle pending entries (failed or orphaned by a dead consumer). */
		const reclaim = async () => {
			const pending = await reader.xPendingRange(key, group, "-", "+", 100)
			const stale = pending.filter((p) => p.millisecondsSinceLastDelivery >= claimIdleMs)
			if (!stale.length) return
			const exhausted = stale.filter((p) => p.deliveriesCounter > maxRetries)
			const retry = stale.filter((p) => p.deliveriesCounter <= maxRetries)

			if (exhausted.length) {
				const claimed = await reader.xClaim(key, group, consumer, claimIdleMs, exhausted.map((p) => p.id))
				for (const entry of claimed) {
					if (!entry) continue
					await reader.xAdd(`${key}:dlq`, "*", { ...entry.message, group, source_id: entry.id, dead_at: String(Date.now()) })
					await reader.xAck(key, group, entry.id)
					Logging.dev(`[event-bus:${this.name}] ${topic} ${entry.id} dead-lettered after ${maxRetries} retries`, "error")
				}
			}
			if (retry.length) {
				const attempts = new Map(retry.map((p) => [p.id, p.deliveriesCounter + 1]))
				const claimed = await reader.xClaim(key, group, consumer, claimIdleMs, retry.map((p) => p.id))
				const entries = claimed.filter(Boolean) as StreamEntry[]
				await runPool(entries, concurrency, (e) => handle(e, attempts.get(e.id) ?? 2))
			}
		}

		const loop = async () => {
			let failures = 0
			while (running) {
				try {
					if (Date.now() - lastClaim >= claimIdleMs / 2) {
						lastClaim = Date.now()
						await reclaim()
					}
					const res = await reader.xReadGroup(group, consumer, { key, id: ">" }, { COUNT: concurrency * 10, BLOCK: blockMs })
					failures = 0
					const entries = (res?.[0]?.messages ?? []) as StreamEntry[]
					if (entries.length) await runPool(entries, concurrency, (e) => handle(e, 1))
				} catch (err: any) {
					if (!running) break
					failures++
					Logging.dev(`[event-bus:${this.name}] read loop error: ${err?.message ?? err}`, "error")
					await sleep(backoff(failures))
				}
			}
		}
		const done = loop()

		const stop = async () => {
			running = false
			// disconnect() aborts the in-flight blocking XREADGROUP immediately.
			await reader.disconnect().catch(() => {})
			await done.catch(() => {})
		}
		const handleRef = { stop }
		this.readers.add(handleRef)
		Logging.dev(`[event-bus:${this.name}] consuming ${key} as ${group}/${consumer}`, "info")

		return {
			unsubscribe: async () => {
				this.readers.delete(handleRef)
				await stop()
			},
		}
	}

	async disconnect() {
		await Promise.allSettled([...this.readers].map((r) => r.stop()))
		this.readers.clear()
		if (this.pub?.isOpen) await this.pub.quit().catch(() => {})
		this.pub = null
	}

	async healthy() {
		try {
			if (!this.pub?.isOpen) await this.connect()
			return (await this.pub!.ping()) === "PONG"
		} catch {
			return false
		}
	}
}
