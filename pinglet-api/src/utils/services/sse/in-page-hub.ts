import { randomUUID } from "node:crypto";
import type { Response } from "express";
import type { RedisClientType } from "redis";
import { Logging } from "@/logs";
import { Cache } from "@/utils/services/redis/cacheService";

/**
 * In-page (type 0/1/2) notification delivery over SSE.
 *
 * Each API process keeps its own open `GET /notifications/custom` responses in
 * `clients`. A send is written to the local clients immediately and also
 * PUBLISHed on a Redis/Valkey pub/sub channel; every API instance that called
 * startInPageSubscriber() writes it to *its* clients. That gives:
 *  - fan-out to every instance (a consumer group would hand each message to
 *    only one instance — wrong for SSE, where every instance has its own clients),
 *  - a path for processes without SSE clients (the BullMQ worker running a
 *    scheduled send) to reach the API process,
 *  - no backlog: SSE delivery is "who is connected right now", so a message
 *    nobody is listening for may be lost — same as a local write with no clients.
 * Messages carry the publishing instance id so the publisher skips its own echo.
 */

const CHANNEL = `${process.env.EVENT_BUS_NAMESPACE?.trim() || "pinglet"}:sse:in-page`;
const INSTANCE_ID = randomUUID();

interface FanoutMessage {
	/** Origin instance id. */
	o: string;
	/** Project unique_id. */
	p: string;
	/** Serialized SSE payload (already JSON). */
	d: string;
}

const clients = new Map<string, Set<Response>>();

export function addInPageClient(projectId: string, res: Response): void {
	let set = clients.get(projectId);
	if (!set) {
		set = new Set();
		clients.set(projectId, set);
	}
	set.add(res);
}

export function removeInPageClient(projectId: string, res: Response): void {
	const current = clients.get(projectId);
	current?.delete(res);
	// Drop empty sets, otherwise every projectId ever seen stays in memory.
	if (current && current.size === 0) clients.delete(projectId);
}

/** Writes an SSE `data:` frame to this process's clients of the project. Returns how many got it. */
function writeLocal(projectId: string, payload: string): number {
	const listeners = clients.get(projectId);
	if (!listeners) return 0;
	let delivered = 0;
	for (const client of listeners) {
		if (client.writableEnded || client.destroyed) {
			listeners.delete(client);
			continue;
		}
		client.write(`data: ${payload}\n\n`);
		delivered++;
	}
	if (listeners.size === 0) clients.delete(projectId);
	return delivered;
}

/**
 * Delivers an in-page payload to every connected SDK client of the project on
 * every API instance. Local clients are written synchronously; the cross-instance
 * publish is fire-and-forget (a Redis outage only affects other instances).
 */
export function deliverInPage(projectId: string, payload: string): void {
	writeLocal(projectId, payload);
	const message: FanoutMessage = { o: INSTANCE_ID, p: projectId, d: payload };
	Cache.cache.publish(CHANNEL, JSON.stringify(message)).catch((err: any) => {
		Logging.dev(`[in-page-hub] publish failed: ${err?.message || err}`, "error");
	});
}

let subscriber: RedisClientType | null = null;
let starting: Promise<void> | null = null;

/**
 * Starts this process's fan-out subscriber (API process only — call once at
 * boot). Uses a dedicated connection because a subscribed client cannot run
 * other commands. node-redis re-subscribes automatically after a reconnect.
 */
export function startInPageSubscriber(): Promise<void> {
	if (starting) return starting;
	const client = Cache.cache.duplicate() as RedisClientType;
	client.on("error", (err: any) => {
		Logging.dev(`[in-page-hub] subscriber error: ${err?.message || err}`, "error");
	});
	starting = (async () => {
		await client.connect();
		await client.subscribe(CHANNEL, (raw: string) => {
			let msg: FanoutMessage;
			try {
				msg = JSON.parse(raw);
			} catch {
				return;
			}
			if (!msg || msg.o === INSTANCE_ID || typeof msg.p !== "string" || typeof msg.d !== "string") return;
			writeLocal(msg.p, msg.d);
		});
		subscriber = client;
		Logging.dev(`[in-page-hub] subscribed to ${CHANNEL}`);
	})().catch((err) => {
		starting = null;
		client.disconnect().catch(() => {});
		Logging.dev(`[in-page-hub] subscriber start failed: ${err?.message || err}`, "error");
	});
	return starting;
}

export async function stopInPageSubscriber(): Promise<void> {
	const client = subscriber;
	subscriber = null;
	starting = null;
	if (!client) return;
	try {
		await client.unsubscribe(CHANNEL);
	} catch {}
	try {
		await client.quit();
	} catch {}
}
