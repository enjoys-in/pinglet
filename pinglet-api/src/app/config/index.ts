// NOTE: `String(process.env.X) || default` never falls back (String(undefined)
// is the truthy string "undefined"), so every value below uses `??` instead.
// Empty strings are treated as "unset" via `env()`.
const env = (key: string): string | undefined => {
	const v = process.env[key];
	return v === undefined || v === "" ? undefined : v;
};

// APP_ENV: when unset, fall back to DEV only outside NODE_ENV=production so a
// production box that forgot APP_ENV never runs with synchronize/migrationsRun.
const APP_ENV =
	env("APP_ENV") ?? (process.env.NODE_ENV === "production" ? "PRODUCTION" : "DEV");
const APP_PORT = Number(env("APP_PORT")) || 7654;
const APP_DOMAIN = env("APP_DOMAIN") ?? "localhost";
const IS_DEV = APP_ENV === "DEV";
/** Public URL of the dashboard (Next.js app). */
const DASHBOARD_URL = (
	env("DASHBOARD_URL") ?? (IS_DEV ? "http://localhost:3000" : "https://pinglet.enjoys.in")
).replace(/\/+$/, "");

const __config = {
	APP: {
		APP_PORT,
		APP_ENV,
		API_VERSION: env("API_VERSION") ?? "v1",
		APP_DOMAIN,
		APP_URL: IS_DEV ? `http://localhost:${APP_PORT}` : `https://${APP_DOMAIN}`,
		/** Public URL of the dashboard (Next.js app) — used for links in emails. */
		DASHBOARD_URL,
		API_KEY: env("API_KEY") ?? "",
		ALLOWED_PRIMARY_DOMAINS: env("ALLOWED_PRIMARY_DOMAINS") ?? "",
		MAIL_TEMPLATE_PATH: env("MAIL_TEMPLATE_PATH") ?? "./src/utils/resources/",
		/** unique_id of the project the public marketing /demo page may send to. */
		DEMO_PROJECT_ID: env("DEMO_PROJECT_ID") ?? "",
		/** Name of the configured payment verifier; empty = self-serve upgrades disabled. */
		PAYMENT_PROVIDER: env("PAYMENT_PROVIDER") ?? "",
	},
	SECRETS: {
		SALT: env("SALT") ?? "",
		JWT_SECRET_TOKEN: env("JWT_SECRET_TOKEN") ?? "",
		APP_SECRET: env("APP_SECRET") ?? "",
		COOKIE_SECRET: env("COOKIE_SECRET") ?? "",
		SESSION_SECRET: env("SESSION_SECRET") ?? "",
		/** Shared with the dashboard's /api/v1 proxy so it may pass the real client IP. */
		DASHBOARD_PROXY_SECRET: env("DASHBOARD_PROXY_SECRET") ?? "",
	},
	DATABASE: {
		DB_DIALECT: env("DB_DIALECT") ?? "postgres",
		// Datasource.ts compares this against the literal "undefined" to decide
		// between URL and host/port options — keep that sentinel when unset.
		DATABASE_URL: env("DATABASE_URL") ?? "undefined",
		DB_NAME: env("DB_NAME") ?? "",
		DB_HOST: env("DB_HOST") ?? "",
		DB_USER: env("DB_USER") ?? "",
		DB_PASS: env("DB_PASS") ?? "",
		DB_PORT: Number(env("DB_PORT")) || 5432,
	},
	SMTP_SETTINGS: {
		SMTP_HOST: env("SMTP_HOST") ?? "",
		SMTP_TYPE: env("SMTP_TYPE") ?? "SSL",
		SMTP_HOST_PORT: Number(env("SMTP_HOST_PORT")) || 465,
		SMTP_HOST_USER: env("SMTP_HOST_USER") ?? "",
		SMTP_HOST_PASS: env("SMTP_HOST_PASS") ?? "",
		SMTP_SENDER_NAME: env("SMTP_SENDER_NAME") ?? "",
	},
	OAUTH: {
		GOOGLE: {
			CLIENT_ID: env("GOOGLE_CLIENT_ID") ?? "",
			CLIENT_SECRET: env("GOOGLE_CLIENT_SECRET") ?? "",
			/**
			 * Where Google sends the browser back: the dashboard's /auth/callback page,
			 * which hands ?code&state to GET /api/v1/auth/callback. Must be listed
			 * exactly under "Authorized redirect URIs" in Google Cloud Console.
			 * GOOGLE_REDIRECT_URI is the old name, still read for compatibility.
			 */
			CALLBACK_URL: (
				env("GOOGLE_CALLBACK_URL") ?? env("GOOGLE_REDIRECT_URI") ?? `${DASHBOARD_URL}/auth/callback`
			).trim(),
		},
	},
	CACHE: {
		CACHE_ENABLED: env("CACHE_ENABLED") ?? "false",
		CACHE_HOST: env("CACHE_HOST") ?? "redis://localhost",
		CACHE_PORT: Number(env("CACHE_PORT")) || 6379,
	},
	KAFKA: {
		KAFKA_HOST: env("KAFKA_HOST") ?? "localhost",
		KAFKA_PORT: Number(env("KAFKA_PORT")) || 9092,
	},
};

// ── Boot-time secret validation ──
// Missing secrets would silently sign JWTs / cookies / sessions with an empty
// (or the literal "undefined") key. Refuse to boot outside DEV; warn in DEV.
const REQUIRED_SECRETS = [
	"JWT_SECRET_TOKEN",
	"APP_SECRET",
	"COOKIE_SECRET",
	"SESSION_SECRET",
] as const;
const missingSecrets = REQUIRED_SECRETS.filter((k) => !__config.SECRETS[k]);
if (missingSecrets.length > 0) {
	const msg = `[config] Missing required secret env var(s): ${missingSecrets.join(", ")}`;
	if (IS_DEV) {
		console.warn(`${msg} — continuing because APP_ENV=DEV. Never deploy like this.`);
	} else {
		throw new Error(`${msg}. Refusing to start with APP_ENV=${APP_ENV}.`);
	}
}
if (env("APP_ENV") === undefined) {
	console.warn(`[config] APP_ENV is not set — defaulting to "${APP_ENV}".`);
}

export const ConfigService = {
	/**
	 * A function that retrieves a value from the config based on the provided key.
	 *
	 * @param {keyof typeof __config} key - the key of the config to retrieve the value from
	 * @return {typeof __config[key]} the value associated with the key in the config
	 */
	get: (key: keyof typeof __config) => {
		const value = __config[key];
		if (!value) {
			throw new Error(`Missing config: ${key}`);
		}
		return value as (typeof __config)[typeof key];
	},
};

export const __CONFIG__ = Object.freeze(__config);
