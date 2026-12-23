import { Cache } from "@/utils/services/redis/cacheService";
import { CacheInvalidation, CacheTTL, type CacheTTLKey } from "@/utils/types/cache";
import { Logging } from "@/logs";

/**
 * Read-through cache helper.
 * Check Redis first; on miss, call `fetcher()`, cache the result, return it.
 * All JSON serialization is handled internally.
 *
 * @param key   - Redis key (use CacheKeys.* builders)
 * @param ttl   - TTL in seconds, or a CacheTTLKey name
 * @param fetcher - async function that returns the fresh data
 */
export async function cached<T>(
	key: string,
	ttl: number | CacheTTLKey,
	fetcher: () => Promise<T>,
): Promise<T> {
	const raw = await Cache.cache.get(key);
	if (raw !== null) {
		Logging.dev(`[Cache] HIT ${key}`);
		return JSON.parse(raw) as T;
	}

	Logging.dev(`[Cache] MISS ${key}`);
	const data = await fetcher();
	const seconds = typeof ttl === "string" ? CacheTTL[ttl] : ttl;

	// fire-and-forget — don't block response for the cache write
	Cache.cache.set(key, JSON.stringify(data), { EX: seconds }).catch(() => {});

	return data;
}

/**
 * Invalidate one or more cache keys.
 * Accepts a single key or an array (from CacheInvalidation.* helpers).
 */
export async function invalidateCache(keys: string | string[]): Promise<void> {
	const list = Array.isArray(keys) ? keys : [keys];
	if (list.length === 0) return;
	Logging.dev(`[Cache] INVALIDATE ${list.join(", ")}`);
	await Promise.all(list.map((k) => Cache.cache.del(k).catch(() => {})));
}

/**
 * Deletes every SDK `loadTemplates` entry of a project. Those keys are
 * `base64("<projectId>-<id,id,...>")` (CacheKeys.sdkTemplates) with an arbitrary
 * id list, so they can't be enumerated — instead SCAN for the stable base64
 * prefix of `"<projectId>-"` and confirm each candidate by decoding it.
 */
export async function invalidateSdkTemplateCaches(projectUniqueId: string): Promise<void> {
	if (!projectUniqueId) return;
	const plain = `${projectUniqueId}-`;
	const bytes = Buffer.from(plain);
	// Only whole 3-byte groups encode to a stable prefix regardless of what follows.
	const stable = bytes.subarray(0, bytes.length - (bytes.length % 3));
	const prefix = stable.toString("base64").replace(/[*?[\]\\^]/g, "\\$&");
	const toDelete: string[] = [];
	try {
		for await (const entry of Cache.cache.scanIterator({ MATCH: `${prefix}*`, COUNT: 500 })) {
			const keys = Array.isArray(entry) ? (entry as string[]) : [entry as string];
			for (const key of keys) {
				if (!/^[A-Za-z0-9+/]+=*$/.test(key)) continue;
				if (Buffer.from(key, "base64").toString().startsWith(plain)) toDelete.push(key);
			}
			if (toDelete.length > 5000) break; // safety valve
		}
	} catch (err) {
		Logging.dev(`[Cache] SDK template scan failed for ${projectUniqueId}: ${err}`);
		return;
	}
	await invalidateCache(toDelete);
}

/**
 * Invalidates the public SDK caches (`loadConfig` + `loadTemplates`) for the
 * given projects so template edits show up immediately instead of after the
 * 24h SDK TTL.
 */
export async function invalidateSdkProjectCaches(
	projects: Array<{ unique_id: string; domains?: string[] }>,
): Promise<void> {
	await Promise.all(
		projects.map(async (p) => {
			await invalidateCache(CacheInvalidation.sdkConfig(p.unique_id, p.domains ?? []));
			await invalidateSdkTemplateCaches(p.unique_id);
		}),
	);
}
