import { projectService } from "@/handlers/services/project.service";
import { websiteService } from "@/handlers/services/website.service";
import { cached, invalidateCache } from "@/utils/helpers/cache";
import {
	HttpError,
	NotFoundError,
	parseIntId,
	pick,
	requireUserId,
	sendError,
	stripWebsiteSecrets,
} from "@/utils/helpers/ownership";
import { CacheInvalidation, CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";

/** Fields a user may set on a website. id, user, pinglet_id (VAPID keys), … are never client-writable. */
const WEBSITE_WRITABLE_FIELDS = ["name", "domain", "tags", "is_active"] as const;

class WebsiteController {
	async getWebsites(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);

			const websites = await cached(
				CacheKeys.userWebsites(userId),
				CacheTTL.LONG,
				async () => {
					const rows = await websiteService.getAllWebsites({
						where: { user: { id: userId } },
					});
					return rows.map((w) => stripWebsiteSecrets(w));
				},
			);
			res
				.json({
					message: "All Websites",
					result: websites,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async getWebsite(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params?.id);
			if (!id) throw new HttpError(400, "Invalid Request");
			const website = await cached(
				CacheKeys.website(userId, id),
				CacheTTL.LONG,
				async () =>
					stripWebsiteSecrets(
						await websiteService.getWebsiteWithOptions({
							where: { id, user: { id: userId } },
						}),
					),
			);
			if (!website) throw new NotFoundError("Website not found");
			res
				.json({
					message: "Website Details",
					result: website,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}

	async createWebsite(req: Request, res: Response) {
		try {
			const userID = requireUserId(req.user?.id);
			const body = req.body ?? {};
			const domain = typeof body.domain === "string" ? body.domain.trim() : "";
			if (!domain) throw new HttpError(400, "Domain is required");

			const getOldWebsite = await websiteService.getWebsiteWithOptions({
				where: { domain },
				withDeleted: true,
				relations: { user: true },
				select: { id: true, domain: true, deleted_at: true, user: { id: true } },
			});

			if (getOldWebsite) {
				// The domain column is globally unique — never hand back (or resurrect)
				// another account's website.
				if (getOldWebsite.user?.id !== userID) {
					throw new HttpError(
						409,
						"This domain is already registered to another account. Contact support if you own it.",
					);
				}
				if (!getOldWebsite.deleted_at) {
					res
						.json({ message: "Website already exists", result: getOldWebsite.id, success: true })
						.end();
					return;
				}
				await websiteService.restoreWebsiteForUser(domain, userID);
				await projectService.restoreProject({
					website: {
						id: getOldWebsite.id,
					},
				});
				await invalidateCache(CacheInvalidation.website(userID, getOldWebsite.id));
				await invalidateCache(CacheInvalidation.project(userID));

				res
					.json({
						message: "Website Restored",
						result: getOldWebsite.id,
						success: true,
					})
					.end();
				return;
			}
			const createWebsite = await websiteService.createNewWebsite({
				...pick(body, WEBSITE_WRITABLE_FIELDS),
				domain,
				user: {
					id: userID,
				},
			});
			await invalidateCache(CacheInvalidation.website(userID));
			res
				.json({
					message: "Website Created",
					result: createWebsite.id,
					success: true,
				})
				.end();
			return;
		} catch (error) {
			sendError(res, error);
		}
	}
	async updateWebsite(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Website not found");
			const data = pick(req.body, WEBSITE_WRITABLE_FIELDS);
			if (typeof data.domain === "string") data.domain = data.domain.trim();
			if (Object.keys(data).length === 0) throw new HttpError(400, "Nothing to update");

			const result = await websiteService.updateWebsiteForUser(id, userId, data);
			if (!result.affected) {
				throw new NotFoundError("Website not found");
			}
			await invalidateCache(CacheInvalidation.website(userId, id));
			res
				.json({
					message: "Website Updated",
					result: { id, affected: result.affected },
					success: true,
				})
				.end();
			return;
		} catch (error) {
			sendError(res, error);
		}
	}
	async deleteWebsite(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Website not found");
			const result = await websiteService.deleteWebsiteForUser(id, userId);
			if (!result.affected) throw new NotFoundError("Website not found");

			await projectService.deleteProjectByWebsiteId(id);
			await invalidateCache(CacheInvalidation.website(userId, id));
			await invalidateCache(CacheInvalidation.project(userId));
			res
				.json({
					message: "Website Deleted",
					result: null,
					success: true,
				})
				.end();
			return;
		} catch (error) {
			sendError(res, error);
		}
	}
}

export default new WebsiteController();
