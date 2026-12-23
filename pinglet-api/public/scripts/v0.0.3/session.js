/**
 * Pinglet SDK v0.0.3 — Session Recording
 * Uses rrweb (if loaded) to record masked DOM events and posts them as JSON to
 * POST <endpoint>/track/session.
 *
 * - Flushed periodically while the page is alive (regular fetch) and when the
 *   page is hidden / unloaded (fetch keepalive — sendBeacon would send
 *   text/plain, which the API's JSON body parser ignores).
 * - Large buffers are split into chunks. Every chunk carries the same
 *   session_id plus chunk_index so the backend can stitch them together.
 */

let _endpoint = "";
let _projectId = "";
let _events = [];
let _chunkIndex = 0;
let _sessionStart = 0;
const _rrwebURL = "https://unpkg.com/rrweb@2.0.0-alpha.17/dist/rrweb.min.js";

/** Browsers cap in-flight keepalive bodies at 64 KiB. */
const KEEPALIVE_MAX_BYTES = 60 * 1024;
/** Stay well below the API's 1 MB JSON body limit for regular requests. */
const CHUNK_MAX_BYTES = 512 * 1024;
const FLUSH_INTERVAL_MS = 15000;

function _getAnonId() {
	let id = localStorage.getItem("pinglet_anon_id");
	if (!id) {
		id = crypto.randomUUID();
		localStorage.setItem("pinglet_anon_id", id);
	}
	return id;
}

function _byteLength(str) {
	return new Blob([str]).size;
}

/**
 * Split events into chunks whose serialized size stays under maxBytes.
 * A single oversized event becomes its own chunk.
 */
function _chunk(events, maxBytes) {
	const chunks = [];
	let current = [];
	let size = 0;
	for (const evt of events) {
		const evtSize = _byteLength(JSON.stringify(evt)) + 1;
		if (current.length > 0 && size + evtSize > maxBytes) {
			chunks.push(current);
			current = [];
			size = 0;
		}
		current.push(evt);
		size += evtSize;
	}
	if (current.length > 0) chunks.push(current);
	return chunks;
}

/**
 * Initialize session recording. Call once after config is loaded.
 * @param {string} endpoint - API base URL
 * @param {string} projectId - Project ID
 */
export function initSessionRecording(endpoint, projectId) {
	if (_endpoint) return;

	if (typeof rrweb === "undefined" || !rrweb.record) {
		console.warn("[Pinglet] rrweb not loaded. Session recording disabled. Load from:", _rrwebURL);
		return;
	}

	_endpoint = endpoint;
	_projectId = projectId;
	_sessionStart = Date.now();

	const anonId = _getAnonId();
	const sessionId = crypto.randomUUID();

	rrweb.record({
		maskAllInputs: true,
		maskInputOptions: { password: true, email: true, textarea: true },
		emit(event) {
			_events.push(event);
		},
	});

	const post = (events, keepalive) => {
		const body = JSON.stringify({
			event: "session_recording",
			project_id: _projectId,
			visitor_id: anonId,
			session_id: sessionId,
			chunk_index: _chunkIndex++,
			events,
			page_url: location.href,
			duration_ms: events.length > 1 ? events[events.length - 1].timestamp - events[0].timestamp : 0,
			event_count: events.length,
			started_at: new Date(_sessionStart).toISOString(),
			timestamp: new Date().toISOString(),
		});
		return fetch(`${_endpoint}/track/session`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body,
			credentials: "omit",
			keepalive: keepalive && _byteLength(body) <= KEEPALIVE_MAX_BYTES,
		}).catch(() => {});
	};

	const flush = (isUnloading) => {
		if (_events.length === 0) return;
		const pending = _events;
		_events = [];
		const chunks = _chunk(pending, isUnloading ? KEEPALIVE_MAX_BYTES - 2048 : CHUNK_MAX_BYTES);
		if (isUnloading) {
			// Only one keepalive body fits the browser quota; send the rest best-effort.
			chunks.forEach((c, i) => post(c, i === 0));
		} else {
			for (const c of chunks) post(c, false);
		}
	};

	setInterval(() => flush(false), FLUSH_INTERVAL_MS);
	document.addEventListener("visibilitychange", () => {
		if (document.visibilityState === "hidden") flush(true);
	});
	window.addEventListener("pagehide", () => flush(true));
}
