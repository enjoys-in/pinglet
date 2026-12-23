import { dashboardService } from "@/handlers/services/dashboard.service";
import { notificationInboxService } from "@/handlers/services/notification-inbox.service";
import { cached } from "@/utils/helpers/cache";
import { CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";

class DashboardController {
	getStats = async (req: Request, res: Response) => {
		try {
			const userId = req.user?.id!;
			const stats = await cached(
				`user:${userId}:dashboard:stats`,
				CacheTTL.SHORT,
				() => dashboardService.getStats(userId),
			);
			res.json({ message: "Dashboard Stats", result: stats, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	};

	getNotificationsChart = async (req: Request, res: Response) => {
		try {
			const userId = req.user?.id!;
			const period = (req.query.period as string) || "weekly";
			const data = await cached(
				`user:${userId}:dashboard:notifications-chart:${period}`,
				CacheTTL.SHORT,
				() => dashboardService.getNotificationsChart(userId, period as any),
			);
			res.json({ message: "Notifications Chart", result: data, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	};

	getRatesChart = async (req: Request, res: Response) => {
		try {
			const userId = req.user?.id!;
			const period = (req.query.period as string) || "weekly";
			const data = await cached(
				`user:${userId}:dashboard:rates-chart:${period}`,
				CacheTTL.SHORT,
				() => dashboardService.getRatesChart(userId, period as any),
			);
			res.json({ message: "Rates Chart", result: data, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	};

	getSubscribers = async (req: Request, res: Response) => {
		try {
			const userId = req.user?.id!;
			const limit = Math.min(Number(req.query.limit) || 10, 100);
			const data = await cached(
				`user:${userId}:dashboard:subscribers:${limit}`,
				CacheTTL.BRIEF,
				() => dashboardService.getRecentSubscribers(userId, limit),
			);
			res.json({ message: "Recent Subscribers", result: data, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	};

	/**
	 * GET /dashboard/recent-notifications?limit=10&project_id=<project unique_id>
	 * Latest notifications sent across the user's projects (or a single project).
	 */
	getRecentNotifications = async (req: Request, res: Response) => {
		try {
			const userId = req.user?.id!;
			const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
			const projectId =
				typeof req.query.project_id === "string" && req.query.project_id.trim()
					? req.query.project_id.trim()
					: undefined;
			const data = await notificationInboxService.getRecentForUser(userId, limit, projectId);
			res.json({ message: "Recent Notifications", result: data, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	};
}

export default new DashboardController();
