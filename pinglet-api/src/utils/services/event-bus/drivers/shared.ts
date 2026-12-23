import { hostname } from "node:os"
import { randomUUID } from "node:crypto"

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Capped exponential backoff with jitter: 250ms, 500ms, 1s … max `capMs`. */
export const backoff = (attempt: number, capMs = 30_000) =>
	Math.min(capMs, 250 * 2 ** Math.max(0, attempt - 1)) * (0.75 + Math.random() * 0.5)

/** Unique, human-readable consumer name for this process. */
export const consumerName = () => `${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}`

export function safeParse<T>(raw: string): T {
	try {
		return JSON.parse(raw) as T
	} catch {
		// Non-JSON payloads are delivered as the raw string.
		return raw as unknown as T
	}
}

/** Runs `items` through `fn` with at most `limit` in flight. */
export async function runPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
	if (limit <= 1) {
		for (const item of items) await fn(item)
		return
	}
	let i = 0
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (i < items.length) {
			const item = items[i++]
			await fn(item)
		}
	})
	await Promise.all(workers)
}
