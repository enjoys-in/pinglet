/**
 * Pinglet SDK v0.0.3 — Shared Utilities
 * Common helper functions used across all SDK modules.
 */

/**
 * Inject a Google Font and apply it to all .pinglet-* elements.
 * @param {string} [fontFamily="Manrope"] - Font family to inject
 */
export function injectFont(fontFamily = "Manrope") {
	if (document.getElementById("pinglet-font-link")) return;

	const fontLink = document.createElement("link");
	fontLink.id = "pinglet-font-link";
	fontLink.rel = "stylesheet";
	fontLink.href = `https://fonts.googleapis.com/css2?family=${fontFamily}:wght@200..800&display=swap`;
	document.head.appendChild(fontLink);

	const fontStyle = document.createElement("style");
	fontStyle.id = "pinglet-font-style";
	fontStyle.textContent = `
[class^="pinglet-"],
[class*=" pinglet-"] {
  font-family: '${fontFamily}', sans-serif !important;
  font-weight: 400 !important;
}`;
	document.head.appendChild(fontStyle);
}

/**
 * Escape text content to prevent XSS.
 * @param {string} str - Raw string
 * @returns {string} Escaped HTML-safe string
 */
export function escapeHtml(str) {
	if (!str) return "";
	const div = document.createElement("div");
	div.textContent = str;
	return div.innerHTML;
}

/**
 * Sanitize a URL — only allow http(s) protocols.
 * @param {string} url - URL to sanitize
 * @returns {string} Safe URL or empty string
 */
export function safeUrl(url) {
	if (!url) return "";
	try {
		const u = new URL(url, window.location.origin);
		if (u.protocol === "http:" || u.protocol === "https:") return u.href;
	} catch (_) {}
	return "";
}

/**
 * Convert a unix timestamp to a relative time string.
 * @param {number} ts - Unix timestamp in milliseconds
 * @returns {string} Relative time (e.g., "2m ago")
 */
export function relativeTime(ts) {
	if (!ts) return "";
	const diff = Date.now() - ts;
	if (diff < 5000) return "now";
	if (diff < 60000) return Math.floor(diff / 1000) + "s ago";
	if (diff < 3600000) return Math.floor(diff / 60000) + "m ago";
	if (diff < 86400000) return Math.floor(diff / 3600000) + "h ago";
	return Math.floor(diff / 86400000) + "d ago";
}

/**
 * Generate a unique key for notification dedup/tracking.
 * @returns {string}
 */
export function uniqueKey() {
	return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Detect if the user prefers dark mode.
 * @param {"light"|"dark"|"auto"} [mode="auto"] - Theme mode
 * @returns {boolean}
 */
export function isDarkMode(mode = "auto") {
	if (mode === "dark") return true;
	if (mode === "light") return false;
	return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const ALLOWED_BRANDING_TAGS = new Set(["A", "B", "STRONG", "EM", "I", "SPAN", "BR", "SMALL"]);

/**
 * Sanitize a small HTML snippet (e.g. branding text). Keeps plain text and a
 * handful of inline tags; links keep only a safe http(s) href and are forced
 * to open in a new tab with rel="noopener noreferrer". Everything else
 * (scripts, handlers, styles, iframes, …) is dropped.
 * @param {string} html
 * @returns {DocumentFragment}
 */
export function sanitizeHtml(html) {
	const out = document.createDocumentFragment();
	if (!html) return out;
	const tpl = document.createElement("template");
	tpl.innerHTML = String(html); // template content is inert (no scripts run, no images load)

	const walk = (src, dest) => {
		for (const node of Array.from(src.childNodes)) {
			if (node.nodeType === Node.TEXT_NODE) {
				dest.appendChild(document.createTextNode(node.textContent || ""));
			} else if (node.nodeType === Node.ELEMENT_NODE) {
				const tag = /** @type {Element} */ (node).tagName;
				if (!ALLOWED_BRANDING_TAGS.has(tag)) {
					// Unknown element: keep its text, drop the element itself
					if (tag !== "SCRIPT" && tag !== "STYLE") walk(node, dest);
					continue;
				}
				const el = document.createElement(tag.toLowerCase());
				if (tag === "A") {
					const href = safeUrl(/** @type {Element} */ (node).getAttribute("href") || "");
					if (href) el.setAttribute("href", href);
					el.setAttribute("target", "_blank");
					el.setAttribute("rel", "noopener noreferrer");
				}
				const cls = /** @type {Element} */ (node).getAttribute("class");
				if (cls) el.setAttribute("class", cls);
				walk(node, el);
				dest.appendChild(el);
			}
		}
	};
	walk(tpl.content, out);
	return out;
}

let _scriptConfigCache = null;

/**
 * Read the SDK script element's data attributes.
 * Prefers the <script> tag whose src contains "pinglet-sse"; falls back to any
 * script carrying both data-endpoint and data-project-id (self-hosted / renamed
 * bundles), then document.currentScript. The result is cached, so later callers
 * (events.js, async code) get the same values even after currentScript is gone.
 * @returns {{ endpoint: string, configuredDomain: string, projectId: string, pingletId: string, checksum: string, testimonials: boolean, templatesIds: string, swPath: string }}
 */
export function getScriptConfig() {
	if (_scriptConfigCache && _scriptConfigCache.endpoint) return _scriptConfigCache;
	const scripts = Array.from(document.scripts);
	const scriptEl =
		scripts.find((s) => s.src.includes("pinglet-sse") && s.dataset.endpoint) ||
		scripts.find((s) => s.dataset.endpoint && s.dataset.projectId);
	const el = scriptEl || document.currentScript;
	_scriptConfigCache = {
		endpoint: (el?.dataset.endpoint || "").replace(/\/+$/, ""),
		configuredDomain: el?.dataset.configuredDomain || "",
		projectId: el?.dataset.projectId || "",
		pingletId: el?.dataset.pingletId || "",
		checksum: el?.dataset.checksum || "",
		testimonials: el?.dataset.testimonials === "true",
		templatesIds: el?.dataset.templates || "",
		// Optional same-origin service worker path (e.g. "/pinglet-sw.js") that
		// does importScripts("<endpoint>/sw.js"). Empty → register <endpoint>/sw.js.
		swPath: el?.dataset.swPath || "",
	};
	return _scriptConfigCache;
}
