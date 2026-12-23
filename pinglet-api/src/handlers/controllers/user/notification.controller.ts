import { notificationService } from "@/handlers/services/notifications.service";
import { cached } from "@/utils/helpers/cache";
import {
	HttpError,
	NotFoundError,
	findOwnedProject,
	isNonEmptyString,
	requireUserId,
	sendError,
} from "@/utils/helpers/ownership";
import { CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";

class NotificationController {
	getAllNotifications = async (req: Request, res: Response) => {
		try {
			const isLatest = req.query?.latest === "true";
			const limited = req.query?.limited === "true";
			const query = req.query;
			if (query?.page || query?.limit) {
			}
			const userId = requireUserId(req.user?.id);
			const subscriptions = await cached(
				// key must vary with every query param that changes the result
				CacheKeys.userNotifications(userId, `latest=${isLatest}:limited=${limited}`),
				CacheTTL.BRIEF,
				() => notificationService.getNotifications({
				where: {
					project: {
						user: {
							id: userId,
						},
					},
				},
				select: {
					id: true,
					is_active: true,
					total_request: true,
					total_sent: true,
					total_clicked: true,
					total_failed: true,
					total_closed: true,
					total_dropped: true,
					created_at: true,
					project: {
						id: true,
						unique_id: true,
						name: true,
						website: {
							id: true,
							domain: true,
						},
					},
				},
				relations: {
					project: {
						website: true,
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
	};
	getNotification = async (req: Request, res: Response) => {
		try {
			const userId = requireUserId(req.user?.id);
			if (!isNonEmptyString(req.params?.id)) {
				throw new HttpError(400, "Invalid Request");
			}
			const notification = await notificationService.getNotificationById(req.params.id, userId);
			if (!notification) throw new NotFoundError("Notification not found");
			res
				.json({
					message: "Logged In",
					result: notification,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	};

	getNotificationsByProjectId = async (req: Request, res: Response) => {
		try {
			const userId = requireUserId(req.user?.id);
			const project = await findOwnedProject(req.params.project_id, userId, {
				select: { id: true, unique_id: true },
			});
			if (!project) throw new NotFoundError("Project not found");
			const notifications = await notificationService.getNotifications({
				where: {
					project_id: project.unique_id,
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
					result: notifications,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	};
	getRawNotificationsByProjectId = async (req: Request, res: Response) => {
		try {
			// GET /my-notifications/logs[?projectId=] — all of the caller's projects, or one owned project.
			const userId = requireUserId(req.user?.id);
			const projectParam = req.query?.projectId ?? req.params?.project_id;
			let projectUniqueId: string | undefined;
			if (projectParam !== undefined && projectParam !== "") {
				const project = await findOwnedProject(projectParam, userId, { select: { id: true, unique_id: true } });
				if (!project) throw new NotFoundError("Project not found");
				projectUniqueId = project.unique_id;
			}
			const notifications = await notificationService.getRawNotificationsLogs(userId, projectUniqueId);

			res
				.json({
					message: "All subscriptions",
					result: notifications,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	};
	getRawNotification = async (req: Request, res: Response) => {
		try {
			const userId = requireUserId(req.user?.id);
			const notifications = isNonEmptyString(req.params?.id)
				? await notificationService.getRawNotificationsLog(req.params.id, userId)
				: null;
			if (!notifications) throw new NotFoundError("Notification log not found");

			res
				.json({
					message: "All subscriptions",
					result: notifications,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	};

	getNotificationStats = async (req: Request, res: Response) => {
		try {
			const userId = req.user?.id!;
			const stats = await cached(
				`user:${userId}:notification-stats`,
				CacheTTL.SHORT,
				() => notificationService.getStatsByUserId(userId),
			);
			res.json({ message: "Notification Stats", result: stats, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	};
}

export default new NotificationController();
