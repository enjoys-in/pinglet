/**
 * Lightweight, dependency-free parsing of a push subscription's user agent
 * (stored in `push_subscriptions.info`) and endpoint host, for dashboard display.
 */

export type DeviceType = "Mobile" | "Tablet" | "Desktop" | "Unknown";

/** Push service behind an endpoint host (deterministic per browser vendor). */
export function derivePushService(endpoint: string | null | undefined): string {
	const host = endpointHost(endpoint);
	if (!host) return "Unknown";
	if (host.includes("fcm.googleapis.com") || host.includes("firebase") || host.includes("android.googleapis.com")) return "FCM";
	if (host.includes("push.services.mozilla.com")) return "Mozilla";
	if (host.includes("notify.windows.com") || host.includes("wns.windows.com")) return "WNS";
	if (host.includes("push.apple.com")) return "Apple";
	return host;
}

export function deriveBrowser(endpoint: string | null | undefined, ua: string | null | undefined): string {
	const lower = (ua ?? "").toLowerCase();
	if (lower) {
		if (lower.includes("edg/") || lower.includes("edge/") || lower.includes("edga/") || lower.includes("edgios/")) return "Edge";
		if (lower.includes("opr/") || lower.includes("opera")) return "Opera";
		if (lower.includes("samsungbrowser/")) return "Samsung Internet";
		if (lower.includes("firefox/") || lower.includes("fxios/")) return "Firefox";
		if (lower.includes("chrome/") || lower.includes("crios/") || lower.includes("chromium/")) return "Chrome";
		if (lower.includes("safari/")) return "Safari";
	}
	switch (derivePushService(endpoint)) {
		case "FCM":
			return "Chrome";
		case "Mozilla":
			return "Firefox";
		case "WNS":
			return "Edge";
		case "Apple":
			return "Safari";
		default:
			return "Unknown";
	}
}

export function deriveOs(ua: string | null | undefined): string {
	const lower = (ua ?? "").toLowerCase();
	if (!lower) return "Unknown";
	if (lower.includes("windows")) return "Windows";
	if (lower.includes("iphone") || lower.includes("ipad") || lower.includes("ipod")) return "iOS";
	if (lower.includes("android")) return "Android";
	if (lower.includes("cros")) return "ChromeOS";
	if (lower.includes("mac os") || lower.includes("macintosh")) return "macOS";
	if (lower.includes("linux")) return "Linux";
	return "Unknown";
}

export function deriveDeviceType(ua: string | null | undefined): DeviceType {
	const lower = (ua ?? "").toLowerCase();
	if (!lower) return "Unknown";
	// Tablet first: tablet UAs often contain "mobile" too.
	if (lower.includes("ipad") || lower.includes("tablet") || (lower.includes("android") && !lower.includes("mobile"))) return "Tablet";
	if (lower.includes("mobile") || lower.includes("iphone") || lower.includes("android")) return "Mobile";
	return "Desktop";
}

export function endpointHost(endpoint: string | null | undefined): string {
	if (!endpoint) return "";
	try {
		return new URL(endpoint).host;
	} catch {
		return "";
	}
}

/**
 * Shortened, non-reusable form of a push endpoint (`host/…last8`). Push
 * endpoints are capability URLs, so the dashboard never needs the full value.
 */
export function shortenEndpoint(endpoint: string | null | undefined): string {
	if (!endpoint) return "";
	const host = endpointHost(endpoint);
	const tail = endpoint.replace(/\/+$/, "").slice(-8);
	return host ? `${host}/…${tail}` : `…${tail}`;
}
