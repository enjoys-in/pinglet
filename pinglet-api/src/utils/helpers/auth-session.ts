import { __CONFIG__ } from "@/app/config";
import { Logging } from "@/logs";
import utils from "@/utils";
import { Cache } from "@/utils/services/redis/cacheService";
import type { CookieOptions, Response } from "express";

/**
 * Session cookie + session revocation helpers.
 *
 * Revocation model: `auth:valid-after:{userId}` holds an epoch-seconds
 * timestamp. Any JWT for that user whose `iat` is older is rejected
 * ("Session expired"). Setting it to "now" signs the user out everywhere;
 * the caller can be re-issued a fresh cookie afterwards (its `iat` is >= now).
 */

export const AUTH_COOKIE = "access_token";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days (matches the JWT expiry)

const VALID_AFTER_PREFIX = "auth:valid-after:";
/** Tokens live 30 days, so after 31 days every older token has expired anyway. */
const VALID_AFTER_REDIS_TTL = 60 * 60 * 24 * 31;
/** How long an instance trusts its in-memory copy before re-reading Redis. */
const LOCAL_CACHE_TTL_MS = 30 * 1000;
/** Hard cap so the in-memory map can never grow without bound. */
const LOCAL_CACHE_MAX = 10_000;
/**
 * node-redis queues commands while reconnecting, so a Redis outage would
 * otherwise stall every authenticated request. Give up quickly and fail open.
 */
const REDIS_LOOKUP_TIMEOUT_MS = 750;

/** Cookie options shared by set + clear (clearCookie must match path/domain/sameSite/secure). */
function baseCookieOptions(): CookieOptions {
	return {
		httpOnly: true,
		secure: __CONFIG__.APP.APP_ENV !== "DEV",
		sameSite: "lax",
		path: "/",
	};
}

/** Signs a 30-day JWT for the user and sets it as the httpOnly session cookie. */
export function issueSessionCookie(res: Response, user: { id: number; email: string }): string {
	const token = utils.signJWT({ id: user.id, email: user.email }, user.id.toString(), "30d");
	res.cookie(AUTH_COOKIE, token, {
		...baseCookieOptions(),
		maxAge: SESSION_TTL_MS,
	});
	return token;
}

/** Clears the session cookie with the same options it was set with. */
export function clearSessionCookie(res: Response) {
	res.clearCookie(AUTH_COOKIE, baseCookieOptions());
}

// ── valid-after cache ────────────────────────────────────────────────────────

type Entry = { value: number; fetchedAt: number };
const localCache = new Map<number, Entry>();

function remember(userId: number, value: number) {
	// Re-insert so Map order approximates recency; evict the oldest when full.
	localCache.delete(userId);
	if (localCache.size >= LOCAL_CACHE_MAX) {
		const oldest = localCache.keys().next().value;
		if (oldest !== undefined) localCache.delete(oldest);
	}
	localCache.set(userId, { value, fetchedAt: Date.now() });
}

/**
 * Epoch seconds before which this user's tokens are invalid (0 = none revoked).
 * Reads Redis at most once per LOCAL_CACHE_TTL_MS per user per instance.
 * If Redis is unavailable we fail open with the last known value, so a Redis
 * outage does not sign every user out.
 */
export async function getValidAfter(userId: number): Promise<number> {
	const hit = localCache.get(userId);
	if (hit && Date.now() - hit.fetchedAt < LOCAL_CACHE_TTL_MS) return hit.value;
	try {
		let timer: NodeJS.Timeout | undefined;
		const raw = await Promise.race([
			Cache.cache.get(`${VALID_AFTER_PREFIX}${userId}`),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error("Redis lookup timed out")), REDIS_LOOKUP_TIMEOUT_MS);
			}),
		]).finally(() => clearTimeout(timer));
		const value = raw ? Number(raw) || 0 : 0;
		remember(userId, value);
		return value;
	} catch (error: any) {
		Logging.dev(`[auth] valid-after lookup failed for user ${userId}: ${error?.message || error}`, "error");
		// Keep the last known value for one more window so an outage doesn't add
		// the lookup timeout to every request.
		const fallback = hit?.value ?? 0;
		remember(userId, fallback);
		return fallback;
	}
}

/** True when a token issued at `iat` (epoch seconds) has been revoked. */
export async function isSessionRevoked(userId: number, iat: number | undefined): Promise<boolean> {
	const validAfter = await getValidAfter(userId);
	if (!validAfter) return false;
	// Tokens without iat cannot prove they are newer than the revocation.
	if (typeof iat !== "number") return true;
	return iat < validAfter;
}

/**
 * Revokes every session of the user issued before now. Other API instances
 * pick it up within LOCAL_CACHE_TTL_MS; this instance immediately.
 */
export async function revokeUserSessions(userId: number): Promise<number> {
	const now = Math.floor(Date.now() / 1000);
	await Cache.cache.set(`${VALID_AFTER_PREFIX}${userId}`, String(now), { EX: VALID_AFTER_REDIS_TTL });
	remember(userId, now);
	return now;
}
