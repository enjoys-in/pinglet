import { pushSubscriptionService, SAFE_SUBSCRIPTION_SELECT, toSubscriberRow } from "@/handlers/services/subscription.service";
import { cached } from "@/utils/helpers/cache";
import { NotFoundError, findOwnedProject, requireUserId, sendError } from "@/utils/helpers/ownership";
import { CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";

class SubscriptionController {
	/**
	 * GET /get-my-subscriptions[?projectId=&limit=&offset=]
	 * Owner-scoped, paginated subscriber list for the dashboard.
	 * result: { items: SubscriberRow[], total, limit, offset, counts: [{ project_id, count }] }
	 * Rows never include `keys` (p256dh/auth) and the endpoint is shortened.
	 */
	async getSubscriptionsByProjectId(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const projectParam = req.query?.projectId ?? req.params?.project_id;
			let projectUniqueId: string | undefined;
			if (projectParam !== undefined && projectParam !== "") {
				// never filter on an undefined key; the project must be the caller's
				const project = await findOwnedProject(projectParam, userId, { select: { id: true, unique_id: true } });
				if (!project) throw new NotFoundError("Project not found");
				projectUniqueId = project.unique_id;
			}
			const limit = Math.min(Math.max(Math.trunc(Number(req.query?.limit)) || 25, 1), 100);
			const offset = Math.max(Math.trunc(Number(req.query?.offset)) || 0, 0);

			const [{ items, total }, counts] = await Promise.all([
				pushSubscriptionService.listForOwner(userId, { projectUniqueId, limit, offset }),
				pushSubscriptionService.countsByProjectForOwner(userId),
			]);

			res
				.json({
					message: "All subscriptions",
					result: { items, total, limit, offset, counts },
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async getSubscriptionsOfUser(req: Request, res: Response) {
		try {
			const isLatest = req.query?.latest === "true";
			const limited = req.query?.limited === "true";
			const userId = requireUserId(req.user?.id);
			const subscriptions = await cached(
				// v2: v1 entries held full rows including `keys`.
				CacheKeys.userSubscriptions(userId, `v2:latest=${isLatest}:limited=${limited}`),
				CacheTTL.BRIEF,
				async () => (await pushSubscriptionService.getSubscriptions({
				// `keys` (p256dh/auth) are push credentials — never send them to the dashboard.
				select: SAFE_SUBSCRIPTION_SELECT,
				where: {
					project: {
						user: {
							id: userId,
						},
					},
				},
				order: isLatest ? { created_at: "DESC" } : { created_at: "ASC" },
				take: limited ? 10 : 100,
				})).map(toSubscriberRow),
			);

			res
				.json({
					message: "All subscriptions of User",
					result: subscriptions,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
}

export default new SubscriptionController();
