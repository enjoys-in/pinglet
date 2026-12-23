/**
 * Centralized cache key patterns and TTL constants.
 * All cache keys MUST be constructed using these helpers to avoid collisions.
 */

// --- TTL Constants (seconds) ---

export const CacheTTL = {
	/** Static / rarely-changing data (plans catalog, template categories) */
	STATIC: 60 * 60 * 24, // 24h
	/** Slow-changing per-user resources (websites, widgets, webhooks) */
	LONG: 60 * 60 * 24, // 24h
	/** Moderate-changing resources (templates, projects) */
	MEDIUM: 60 * 2, // 2 min
	/** Fast-changing resources (plan usage, notifications summaries) */
	SHORT: 60, // 60s
	/** High-churn data (subscriptions, raw logs) */
	BRIEF: 30, // 30s
	/** Widget/config served to SDK clients */
	SDK: 60 * 60 * 24, // 24h
} as const;

export type CacheTTLKey = keyof typeof CacheTTL;

// --- Cache key builders (type-safe, no magic strings) ---

export const CacheKeys = {
	// ---- Global (no user scope) ----
	plans: () => "plans:all",
	templateCategories: () => "template-categories:all",
	/** @deprecated unscoped — kept only so old keys can be invalidated. Use userTemplates. */
	templates: () => "templates:all",

	// ---- Per-user ----
	userTemplates: (userId: number) => `user:${userId}:templates`,
	userProjects: (userId: number) => `user:${userId}:projects`,
	/** v2: v1 entries may still hold pinglet_id.privateKey — never read them. */
	userWebsites: (userId: number) => `user:${userId}:websites:v2`,
	/** v2: list now includes `data` (v1 entries lacked it). */
	userWidgets: (userId: number) => `user:${userId}:widgets:v2`,
	userWebhooks: (userId: number) => `user:${userId}:webhooks`,
	userPlanSummary: (userId: number) => `user:${userId}:plan-summary`,
	userFeature: (userId: number, feature: string) => `user:${userId}:feature:${feature}`,
	/** `variant` encodes query params that change the result (e.g. latest/limited). */
	userNotifications: (userId: number, variant = "") =>
		`user:${userId}:notifications${variant ? `:${variant}` : ""}`,
	userSubscriptions: (userId: number, variant = "") =>
		`user:${userId}:subscriptions${variant ? `:${variant}` : ""}`,
	userFlows: (userId: number) => `user:${userId}:flows`,
	userFlowStats: (userId: number) => `user:${userId}:flow-stats`,

	// ---- Per-resource (always scoped by owner so a cache hit can never
	//      serve one user's row to another) ----
	project: (userId: number, projectId: number) => `user:${userId}:project:${projectId}`,
	website: (userId: number, websiteId: number) => `user:${userId}:website:${websiteId}`,
	widget: (widgetId: number) => `widget:${widgetId}`,
	webhook: (webhookId: number) => `webhook:${webhookId}`,
	template: (userId: number, templateId: number) => `user:${userId}:template:${templateId}`,
	notification: (notificationId: number) => `notification:${notificationId}`,
	flow: (userId: number, flowId: string) => `user:${userId}:flow:${flowId}`,

	// ---- Per-user + resource compound ----
	userProjectNotifications: (userId: number, projectId: number | string) =>
		`user:${userId}:project:${projectId}:notifications`,
	userProjectSubscriptions: (userId: number, projectId: string) =>
		`user:${userId}:project:${projectId}:subscriptions`,
	userCategoryTemplates: (userId: number, categoryId: number) =>
		`user:${userId}:category:${categoryId}:templates`,

	// ---- SDK / public endpoints ----
	sdkConfig: (projectId: string, domain: string) => `${projectId}-${domain}`,
	sdkTemplates: (projectId: string, templateIds: string) =>
		Buffer.from(`${projectId}-${templateIds}`).toString("base64"),
	/** Namespaced so a user-supplied widget id can never address another Redis key. */
	sdkWidget: (wid: string) => `sdk:widget:${wid}`,

	// ---- Hot-path (triggerNotification) ----
	/** v2: entry now includes unique_id + secret_key (old v1 entries lacked them). */
	ntfyProject: (projectId: string) => `ntfy:project:v2:${projectId}`,
	projectActiveFlows: (projectId: string) => `project:${projectId}:active-flows`,
	/** v2: stores { plan_type, plan_expires_at } so expiry is evaluated on every read. */
	userPlanType: (userId: number) => `user:${userId}:plan-type:v2`,
} as const;

// --- Invalidation groups (for busting related caches on writes) ---

export const CacheInvalidation = {
	/** Call after project create/update/delete */
	project: (userId: number, projectId?: number) => {
		const keys = [CacheKeys.userProjects(userId)];
		if (projectId) keys.push(CacheKeys.project(userId, projectId));
		return keys;
	},
	/** Call after website create/update/delete */
	website: (userId: number, websiteId?: number) => {
		const keys = [CacheKeys.userWebsites(userId)];
		if (websiteId) keys.push(CacheKeys.website(userId, websiteId));
		return keys;
	},
	/** Call after widget create/update/delete */
	widget: (userId: number, widgetId?: number, sdkWidgetId?: string) => {
		const keys = [CacheKeys.userWidgets(userId)];
		if (widgetId) keys.push(CacheKeys.widget(widgetId));
		if (sdkWidgetId) keys.push(CacheKeys.sdkWidget(sdkWidgetId), sdkWidgetId /* legacy un-namespaced key */);
		return keys;
	},
	/** Call after webhook create/update/delete */
	webhook: (userId: number, webhookId?: number) => {
		const keys = [CacheKeys.userWebhooks(userId)];
		if (webhookId) keys.push(CacheKeys.webhook(webhookId));
		return keys;
	},
	/** Call after template create/update/delete */
	template: (userId: number, templateId?: number, categoryIds: number[] = []) => {
		const keys: string[] = [CacheKeys.templates(), CacheKeys.userTemplates(userId)];
		if (templateId) keys.push(CacheKeys.template(userId, templateId));
		for (const c of categoryIds) if (c) keys.push(CacheKeys.userCategoryTemplates(userId, c));
		return keys;
	},
	/** Call after plan change */
	plan: (userId: number, featureNames: string[] = []) => [
		CacheKeys.userPlanSummary(userId),
		CacheKeys.userPlanType(userId),
		`user:${userId}:plan-type` /* legacy v1 key */,
		...featureNames.map((f) => CacheKeys.userFeature(userId, f)),
	],
	/** Call after flow create/update/delete */
	flow: (userId: number, flowId?: string) => {
		const keys = [CacheKeys.userFlows(userId), CacheKeys.userFlowStats(userId)];
		if (flowId) keys.push(CacheKeys.flow(userId, flowId));
		return keys;
	},
	/**
	 * SDK `loadConfig` entries for a project (one per served domain). The SDK
	 * `loadTemplates` entries are keyed by arbitrary id lists, so they are purged
	 * by prefix scan instead — see `invalidateSdkProjectCaches` in helpers/cache.
	 */
	sdkConfig: (projectUniqueId: string, domains: string[] = []) =>
		domains.filter(Boolean).map((d) => CacheKeys.sdkConfig(projectUniqueId, d)),
	/** Call on any mutation that could affect hot-path notification cache for a project */
	ntfyProject: (projectId: string) => [
		CacheKeys.ntfyProject(projectId),
		CacheKeys.projectActiveFlows(projectId),
	],
} as const;
