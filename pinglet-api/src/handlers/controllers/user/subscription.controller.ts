import { pushSubscriptionService } from "@/handlers/services/subscription.service";
import { cached } from "@/utils/helpers/cache";
import { NotFoundError, findOwnedProject, requireUserId, sendError } from "@/utils/helpers/ownership";
import { CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";

class SubscriptionController {
	async getSubscriptionsByProjectId(req: Request, res: Response) {
		try {
			// GET /get-my-subscriptions[?projectId=] — never filter on an undefined key.
			const userId = requireUserId(req.user?.id);
			const projectParam = req.query?.projectId ?? req.params?.project_id;
			let projectUniqueId: string | undefined;
			if (projectParam !== undefined && projectParam !== "") {
				const project = await findOwnedProject(projectParam, userId, { select: { id: true, unique_id: true } });
				if (!project) throw new NotFoundError("Project not found");
				projectUniqueId = project.unique_id;
			}
			const subscriptions = await pushSubscriptionService.getSubscriptions({
				where: {
					...(projectUniqueId ? { project_id: projectUniqueId } : {}),
					project: {
						user: {
							id: userId,
						},
					},
				},
			});

			res
				.json({
					message: "All subscriptions",
					result: subscriptions,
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
				CacheKeys.userSubscriptions(userId, `latest=${isLatest}:limited=${limited}`),
				CacheTTL.BRIEF,
				() => pushSubscriptionService.getSubscriptions({
				where: {
					project: {
						user: {
							id: userId,
						},
					},
				},
				order: isLatest ? { created_at: "DESC" } : { created_at: "ASC" },
				take: limited ? 10 : 100,
				}),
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
