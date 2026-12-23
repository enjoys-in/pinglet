import { ProjectEntity } from "@/factory/entities/project.entity";
import { UserEntity } from "@/factory/entities/users.entity";
import { WebsiteEntity } from "@/factory/entities/website.entity";
import { WidgetEntity } from "@/factory/entities/widget.entity";
import { AppDataSource } from "@/app/config/Datasource";
import { Logging } from "@/logs";
import { invalidateCache } from "@/utils/helpers/cache";
import { AppEvents } from "@/utils/services/Events";
import { CacheInvalidation, CacheKeys } from "@/utils/types/cache";
import { In, IsNull } from "typeorm";

/**
 * Soft-deletes a user account and everything that serves SDK traffic for it:
 * - projects owned by the user (or attached to the user's websites): is_active=false + soft delete
 * - websites owned by the user: is_active=false + soft delete
 * - widgets owned by the user: is_active=false + soft delete
 * - the user row: is_active=false + soft delete, email renamed so the address
 *   can register again (the unique index still covers soft-deleted rows)
 *
 * Every SDK lookup filters on is_active / TypeORM's soft-delete column, and the
 * Redis caches those lookups use are invalidated afterwards.
 */
export async function softDeleteAccount(userId: number): Promise<void> {
	const { projectUniqueIds, sdkConfigKeys, widgetIds } = await AppDataSource.transaction(async (m) => {
		const user = await m.findOne(UserEntity, { where: { id: userId }, select: { id: true, email: true } });
		if (!user) throw new Error("Account not found");

		const websites = await m.find(WebsiteEntity, {
			where: { user: { id: userId } },
			select: { id: true, domain: true },
		});
		const websiteIds = websites.map((w) => w.id);

		const projects = await m.find(ProjectEntity, {
			where: [
				{ user: { id: userId } },
				...(websiteIds.length ? [{ website: { id: In(websiteIds) } }] : []),
			],
			select: { id: true, unique_id: true, website: { id: true, domain: true } },
			relations: { website: true },
		});
		const projectIds = projects.map((p) => p.id);

		const widgets = await m.find(WidgetEntity, {
			where: { user: { id: userId } },
			select: { id: true, widget_id: true },
		});

		if (projectIds.length) {
			await m.update(ProjectEntity, { id: In(projectIds) }, { is_active: false });
			await m.softDelete(ProjectEntity, { id: In(projectIds) });
		}
		if (websiteIds.length) {
			await m.update(WebsiteEntity, { id: In(websiteIds) }, { is_active: false });
			await m.softDelete(WebsiteEntity, { id: In(websiteIds) });
		}
		if (widgets.length) {
			const ids = widgets.map((w) => w.id);
			await m.update(WidgetEntity, { id: In(ids) }, { is_active: false });
			await m.softDelete(WidgetEntity, { id: In(ids) });
		}

		const freedEmail = `deleted.${userId}.${Date.now()}.${user.email}`.slice(0, 255);
		await m.update(UserEntity, { id: userId, deleted_at: IsNull() }, { is_active: false, email: freedEmail });
		await m.softDelete(UserEntity, { id: userId });

		// loadConfig caches `${projectUniqueId}-${domain}` for 24h.
		const domains = new Set(websites.map((w) => w.domain));
		for (const p of projects) if (p.website?.domain) domains.add(p.website.domain);
		const keys: string[] = [];
		for (const p of projects) for (const d of domains) keys.push(CacheKeys.sdkConfig(p.unique_id, d));

		return {
			projectUniqueIds: projects.map((p) => p.unique_id),
			sdkConfigKeys: keys,
			widgetIds: widgets.map((w) => ({ id: w.id, widget_id: w.widget_id })),
		};
	});

	// Cache busting happens after commit; failures here must not undo the deletion.
	try {
		const keys = [
			...sdkConfigKeys,
			...CacheInvalidation.project(userId),
			...CacheInvalidation.website(userId),
			...CacheInvalidation.webhook(userId),
			...CacheInvalidation.flow(userId),
			...CacheInvalidation.plan(userId),
			...widgetIds.flatMap((w) => CacheInvalidation.widget(userId, w.id, w.widget_id)),
		];
		await invalidateCache(keys);
		if (projectUniqueIds.length) {
			AppEvents.emit("invalidateNtfyCache", { projectIds: projectUniqueIds });
		}
	} catch (error: any) {
		Logging.dev(`[account] cache invalidation after delete failed: ${error?.message || error}`, "error");
	}
}
