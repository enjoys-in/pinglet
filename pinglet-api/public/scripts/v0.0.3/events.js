/**
 * Pinglet SDK v0.0.3 — Event Tracking System
 * Manages notification lifecycle events for in-page notifications
 * (clicked / dismissed / closed) and bridges service-worker broadcasts.
 *
 * Semantics (server: src/utils/services/kafka/topics.ts):
 *   clicked   — user clicked the notification / a button
 *   dismissed — user closed it (X button / swipe)
 *   closed    — closed automatically (timeout / replaced by same tag)
 *   dropped   — server-side only; never reported from the browser
 *
 * Browser-push events are reported by the service worker itself; its
 * broadcasts carry `tracked: true` and are NOT re-sent from here.
 */

/** @typedef {import('./types/index.js').NotificationEventPayload} NotificationEventPayload */

import { getScriptConfig } from "./utils.js";

/** Lifecycle events the browser is allowed to report. */
const TRACKED_EVENTS = ["clicked", "dismissed", "closed"];

// ─── Event handler registry ───
window.notificationEventHandlers = window.notificationEventHandlers || {};

/**
 * Resolve the API endpoint from the SDK script config.
 * @returns {string}
 */
function _getEndpoint() {
	return getScriptConfig().endpoint || "";
}

// ─── Service Worker Bridge ───

if ("serviceWorker" in navigator) {
	navigator.serviceWorker.addEventListener("message", (event) => {
		const { type, eventName, payload } = event.data || {};
		if (type === "CUSTOM_NOTIFICATION_EVENT") {
			triggerNotificationEvent(eventName, payload);
		}
	});
}

// ─── Core Event Functions ───

/**
 * Trigger a custom notification event on the main thread.
 * Dispatches a DOM CustomEvent that other modules can listen to.
 * @param {string} eventName - Event name (e.g., "clicked", "dismissed", "closed")
 * @param {NotificationEventPayload} payload - Event payload
 */
function triggerNotificationEvent(eventName, payload) {
	document.dispatchEvent(
		new CustomEvent(`notification:${eventName}`, { detail: payload }),
	);
}

/**
 * Register a handler for a notification event.
 * @param {string} eventName - Event name
 * @param {(payload: NotificationEventPayload) => void} handler - Callback
 */
function onNotificationEvent(eventName, handler) {
	document.addEventListener(`notification:${eventName}`, (event) => {
		handler(event.detail);
	});
}

/**
 * Send a tracking event to the backend.
 * @param {"clicked"|"dismissed"|"closed"} event - Event type
 * @param {NotificationEventPayload} data - Event data
 */
async function sendEvent(event, data) {
	if (!data || !("project_id" in data)) return;
	// Already reported by the service worker — UI broadcast only.
	if (data.tracked) return;
	const endpoint = _getEndpoint();
	if (!endpoint) return;

	try {
		await fetch(`${endpoint}/log/event`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ ...data, event }),
			credentials: "omit",
			keepalive: true, // survive navigation after a click
		});
	} catch (err) {
		console.warn("[Pinglet] Event tracking failed:", err);
	}
}

// ─── Register Default Handlers ───

for (const name of TRACKED_EVENTS) {
	onNotificationEvent(name, (payload) => sendEvent(name, payload));
}

// ─── Expose to window ───

/** @type {(eventName: string, payload: NotificationEventPayload) => void} */
window.sendNotificationEvent = triggerNotificationEvent;

// ─── Dispatch Helpers (for use by UI modules) ───

/**
 * Fire a custom DOM event (used internally by toast/variant for close events).
 * @param {string} eventName - Full event name (e.g., "pinglet:notificationClosed")
 * @param {Object} detail - Event detail
 * @returns {boolean} Whether default was prevented
 */
export function fireCustomEvent(eventName, detail) {
	return window.dispatchEvent(new CustomEvent(eventName, { detail }));
}

/**
 * Fire a Pinglet tracking event from a notification card element.
 * Reads data-notification-id and data-notification-type from the element.
 * @param {"clicked"|"dismissed"|"closed"} type - Event type
 * @param {HTMLElement} card - Notification card element
 * @param {string} [reason="user-dismiss"] - Reason string
 */
export function fireTrackingEvent(type, card, reason) {
	if (typeof window.sendNotificationEvent !== "function") return;
	const notificationId = card.getAttribute("data-notification-id");
	if (!notificationId) return;
	const notificationType = card.getAttribute("data-notification-type") || "0";
	const sep = notificationId.lastIndexOf("-");
	const projectId = sep > 0 ? notificationId.slice(0, sep) : notificationId;
	const timestamp = sep > 0 ? notificationId.slice(sep + 1) : String(Date.now());
	window.sendNotificationEvent(type, {
		project_id: projectId,
		notification_id: notificationId,
		timestamp,
		reason: reason || "user-dismiss",
		type: notificationType,
	});
}
