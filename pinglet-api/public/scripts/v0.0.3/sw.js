/**
 * Pinglet SDK v0.0.3 — Service Worker
 *
 * Served by GET /api/v1/notifications/sw.js. The API prepends
 * `self.PINGLET_API_BASE = "<origin>/api/v1/notifications"` so the worker can
 * reach the API whether it is registered directly from the API origin or
 * pulled into a customer-hosted worker with:
 *
 *   importScripts("https://<api-host>/api/v1/notifications/sw.js");
 *
 * The service worker is the SINGLE reporter for browser-push lifecycle events.
 * Every event is sent straight to the backend inside event.waitUntil(), so it
 * is recorded even when no tab is open. Open tabs only receive a broadcast for
 * UI purposes, flagged `tracked: true` so the page never re-reports it.
 *
 * Event semantics (see src/utils/services/kafka/topics.ts):
 *   clicked   — user clicked the notification or one of its action buttons
 *   dismissed — user closed it (X / swipe / "dismiss" action)
 *   closed    — closed automatically (duration elapsed / replaced by same tag)
 *   dropped   — server-side only (quiet hours, quota, …), never sent from here
 */
(() => {
	if (self.__pingletSwLoaded) return;
	self.__pingletSwLoaded = true;

	const API_BASE = String(
		self.PINGLET_API_BASE ||
			`${self.location.origin}${self.location.pathname.replace(/\/[^/]*$/, "")}`,
	).replace(/\/+$/, "");
	const LOG_URL = `${API_BASE}/log/event`;

	/** Browsers terminate a worker whose event takes too long — cap the auto-close wait. */
	const MAX_AUTO_CLOSE_MS = 120000;

	// ─── Lifecycle ───

	self.addEventListener("install", () => self.skipWaiting());
	self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

	// ─── Push ───

	self.addEventListener("push", (event) => {
		if (!event.data) return;
		let data = {};
		try {
			data = event.data.json() || {};
		} catch (_) {
			data = { title: event.data.text() };
		}
		event.waitUntil(handlePush(data));
	});

	async function handlePush(data) {
		const meta = Object.assign({}, data.data || {});
		const now = Date.now();
		if (!meta.notification_id && meta.project_id) {
			meta.notification_id = `${meta.project_id}-${now}`;
		}
		const tag = data.tag || undefined;

		const options = {
			body: data.body,
			icon: data.icon,
			badge: data.badge,
			tag,
			requireInteraction: data.requireInteraction ?? true,
			silent: data.silent ?? false,
			data: meta,
			actions: data.actions,
			image: data.image,
			timestamp: now,
			vibrate: [200, 100, 200],
		};

		// A notification with the same tag is replaced by this one → it was auto-closed.
		if (tag) {
			try {
				const existing = await self.registration.getNotifications({ tag });
				await Promise.allSettled(
					existing
						.filter((n) => (n.data || {}).notification_id !== meta.notification_id)
						.map((n) => report("closed", n, { reason: "replaced" })),
				);
			} catch (_) {}
		}

		await self.registration.showNotification(data.title || "", options);

		// Auto-close after duration (kept inside waitUntil so the worker stays alive).
		const duration = Number(meta.duration);
		if (!(duration > 0)) return;
		await sleep(Math.min(duration, MAX_AUTO_CLOSE_MS));

		try {
			const shown = await self.registration.getNotifications(tag ? { tag } : undefined);
			const mine = shown.filter(
				(n) => (n.data || {}).notification_id === meta.notification_id,
			);
			for (const n of mine) n.close();
			await Promise.allSettled(mine.map((n) => report("closed", n, { reason: "auto-dismiss" })));
		} catch (_) {}
	}

	// ─── Notification click (body or action button) ───

	self.addEventListener("notificationclick", (event) => {
		const notification = event.notification;
		const nd = notification.data || {};
		const actionId = event.action || "";
		notification.close();

		if (actionId === "dismiss") {
			event.waitUntil(report("dismissed", notification, { reason: "dismiss-action" }));
			return;
		}

		const actionConfig = actionId ? (nd.actionEvents || {})[actionId] : null;
		const extra = actionId ? { action: actionId, reason: `action:${actionId}` } : { reason: "user-click" };
		if (actionConfig && actionConfig.eventName) extra.action_event = actionConfig.eventName;

		const tasks = [report("clicked", notification, extra)];

		// Custom action event → open tabs only (UI hook); the click itself is tracked above.
		if (actionConfig && actionConfig.eventName) {
			tasks.push(
				broadcast(actionConfig.eventName, {
					...(actionConfig.eventData || {}),
					project_id: nd.project_id,
					notification_id: nd.notification_id,
					notificationTag: notification.tag,
					timestamp: Date.now(),
					tracked: true,
				}),
			);
		}

		// Navigate in parallel with reporting so the user-activation window isn't lost.
		const url = actionConfig ? actionConfig.url : nd.url;
		const windowAction = actionConfig ? actionConfig.windowAction || (actionConfig.url ? "open" : "focus") : "open";
		tasks.push(openOrFocus(url, windowAction));

		event.waitUntil(Promise.allSettled(tasks));
	});

	// ─── Notification close (user swipes away / clicks X) ───

	self.addEventListener("notificationclose", (event) => {
		event.waitUntil(report("dismissed", event.notification, { reason: "user-close" }));
	});

	// ─── Helpers ───

	function sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	/**
	 * Report a lifecycle event to the backend and broadcast it to open tabs.
	 * @param {"clicked"|"dismissed"|"closed"} eventName
	 * @param {Notification} notification
	 * @param {Object} [extra]
	 */
	function report(eventName, notification, extra = {}) {
		const { actionEvents, ...nd } = notification.data || {};
		const payload = {
			...nd,
			notificationTag: notification.tag,
			timestamp: Date.now(),
			source: "sw",
			...extra,
		};
		return Promise.allSettled([
			sendToApi(eventName, payload),
			broadcast(eventName, { ...payload, tracked: true }),
		]);
	}

	async function sendToApi(eventName, payload) {
		if (!payload || !payload.project_id) return;
		try {
			await fetch(LOG_URL, {
				method: "POST",
				mode: "cors",
				credentials: "omit",
				keepalive: true,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ...payload, event: eventName }),
			});
		} catch (_) {}
	}

	async function broadcast(eventName, payload) {
		try {
			const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
			for (const client of all) {
				client.postMessage({ type: "CUSTOM_NOTIFICATION_EVENT", eventName, payload });
			}
		} catch (_) {}
	}

	async function openOrFocus(url, windowAction) {
		try {
			const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
			let target = "";
			if (url) {
				try {
					target = new URL(url, self.location.origin).href;
				} catch (_) {}
			}

			if (target) {
				const existing = all.find((c) => c.url === target);
				if (existing && "focus" in existing) return await existing.focus();
				if (windowAction === "focus" && all[0] && "focus" in all[0]) return await all[0].focus();
				if (self.clients.openWindow) return await self.clients.openWindow(target);
				return;
			}

			if (all[0] && "focus" in all[0]) await all[0].focus();
		} catch (err) {
			console.error("[Pinglet SW] navigation error:", err);
		}
	}
})();
