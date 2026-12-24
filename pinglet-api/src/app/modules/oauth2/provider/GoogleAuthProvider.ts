import crypto, { type KeyObject } from "node:crypto";
import type { ID_TOKEN } from "@/utils/interfaces/provider.interface";
import { AbstractOAuth2Provider } from "../abstract";

/**
 * Google sign-in (OpenID Connect, authorization-code flow) without the
 * `googleapis` SDK: the consent URL is plain query parameters, the token
 * exchange is one form POST, and the id_token is verified locally with
 * node:crypto against Google's published signing keys (cached per their
 * Cache-Control). No third-party dependency.
 */
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
const CLOCK_SKEW_S = 60;
const HTTP_TIMEOUT_MS = 10_000;
const DEFAULT_KEYS_TTL_MS = 60 * 60 * 1000;

// ── Google signing keys (JWKS) ─────────────────────────────────────────────
let keyCache: { keys: Map<string, KeyObject>; expiresAt: number } | null = null;
let keyFetch: Promise<Map<string, KeyObject>> | null = null;

async function fetchKeys(): Promise<Map<string, KeyObject>> {
	const res = await fetch(GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
	if (!res.ok) throw new Error(`Could not load Google signing keys (HTTP ${res.status})`);
	const body = (await res.json()) as { keys?: Array<Record<string, any>> };
	const keys = new Map<string, KeyObject>();
	for (const jwk of body.keys ?? []) {
		if (jwk.kty === "RSA" && typeof jwk.kid === "string") {
			keys.set(jwk.kid, crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: "jwk" }));
		}
	}
	const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1]);
	keyCache = { keys, expiresAt: Date.now() + (maxAge > 0 ? maxAge * 1000 : DEFAULT_KEYS_TTL_MS) };
	return keys;
}

/** Shares one in-flight fetch between concurrent sign-ins. */
function refreshKeys(): Promise<Map<string, KeyObject>> {
	keyFetch ??= fetchKeys().finally(() => {
		keyFetch = null;
	});
	return keyFetch;
}

async function signingKey(kid: string): Promise<KeyObject> {
	const fresh = keyCache && keyCache.expiresAt > Date.now();
	const cached = fresh ? keyCache?.keys.get(kid) : undefined;
	if (cached) return cached;
	// Expired cache, or Google rotated keys since we fetched: refetch once.
	const key = (await refreshKeys()).get(kid);
	if (!key) throw new Error("Google id_token is signed with an unknown key");
	return key;
}

function decodeSegment<T>(segment: string): T {
	return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
}

export class GoogleAuthProvider extends AbstractOAuth2Provider {
	getAuthUrl(state?: string): string {
		const params = new URLSearchParams({
			client_id: this.clientId,
			redirect_uri: this.redirectUri,
			response_type: "code",
			scope: "openid email profile",
			prompt: "select_account",
			include_granted_scopes: "true",
		});
		if (state) params.set("state", state);
		return `${GOOGLE_AUTH_URL}?${params.toString()}`;
	}

	async handleCallback<T>(code: string): Promise<T> {
		// Google's token endpoint expects application/x-www-form-urlencoded.
		const response = await fetch(GOOGLE_TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				client_id: this.clientId,
				client_secret: this.clientSecret,
				code,
				redirect_uri: this.redirectUri,
				grant_type: "authorization_code",
			}),
			signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
		});
		const data = await response.json().catch(() => ({}));
		if (!response.ok) {
			throw new Error(data?.error_description || data?.error || "Google token exchange failed");
		}
		return data as T;
	}

	/**
	 * Verifies the id_token's RS256 signature against Google's keys, then its
	 * issuer, audience and lifetime, and returns the payload. Never trust a
	 * decoded but unverified token.
	 */
	async verifyIdToken(idToken: string): Promise<ID_TOKEN> {
		const parts = typeof idToken === "string" ? idToken.split(".") : [];
		if (parts.length !== 3) throw new Error("Malformed Google id_token");
		const [headerB64, payloadB64, signatureB64] = parts;

		const header = decodeSegment<{ alg?: string; kid?: string }>(headerB64);
		if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported Google id_token");

		const key = await signingKey(header.kid);
		const valid = crypto.verify(
			"RSA-SHA256",
			Buffer.from(`${headerB64}.${payloadB64}`),
			key,
			Buffer.from(signatureB64, "base64url"),
		);
		if (!valid) throw new Error("Invalid Google id_token signature");

		const payload = decodeSegment<ID_TOKEN & { aud: string | string[] }>(payloadB64);
		const now = Math.floor(Date.now() / 1000);
		const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
		if (!GOOGLE_ISSUERS.has(payload.iss)) throw new Error("Google id_token has the wrong issuer");
		if (!audiences.includes(this.clientId)) throw new Error("Google id_token was issued for another app");
		if (typeof payload.exp !== "number" || payload.exp + CLOCK_SKEW_S < now) {
			throw new Error("Google id_token has expired");
		}
		if (typeof payload.iat === "number" && payload.iat - CLOCK_SKEW_S > now) {
			throw new Error("Google id_token is not valid yet");
		}
		if (!payload.email) throw new Error("Google account has no email");
		return payload as ID_TOKEN;
	}

	async refreshToken<T>(refresh_token: string): Promise<T> {
		const response = await fetch(GOOGLE_TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				client_id: this.clientId,
				client_secret: this.clientSecret,
				refresh_token,
				grant_type: "refresh_token",
			}),
			signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
		});
		return (await response.json()) as T;
	}
}
