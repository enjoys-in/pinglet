import type { Request, Response } from "express";
import {
	cancelScheduled,
	isScheduledJobId,
	listScheduled,
} from "@/handlers/services/scheduled-notification.service";
import { findOwnedProject, requireUserId, sendError } from "@/utils/helpers/ownership";

/** Owner-only management of scheduled sends (created via POST /project/:id/send with `scheduleAt`). */
class ScheduledNotificationController {
	/** GET /scheduled-notifications?projectId= — pending scheduled sends, soonest first. */
	list = async (req: Request, res: Response) => {
		try {
			const userId = requireUserId(req.user?.id);
			const raw = typeof req.query.projectId === "string" ? req.query.projectId.trim() : "";
			let projectFilter: string | undefined;
			if (raw) {
				const project = await findOwnedProject(raw, userId, { select: { id: true, unique_id: true } });
				if (!project) {
					res.status(404).json({ message: "Project not found", result: null, success: false }).end();
					return;
				}
				projectFilter = project.unique_id;
			}
			const items = await listScheduled(userId, projectFilter);
			res.json({ message: "Scheduled notifications", result: items, success: true }).end();
		} catch (error) {
			sendError(res, error, 500);
		}
	};

	/** DELETE /scheduled-notifications/:jobId — cancels a pending scheduled send. */
	cancel = async (req: Request, res: Response) => {
		try {
			const userId = requireUserId(req.user?.id);
			const jobId = req.params.jobId;
			if (!isScheduledJobId(jobId)) {
				res.status(404).json({ message: "Scheduled notification not found", result: null, success: false }).end();
				return;
			}
			const outcome = await cancelScheduled(userId, jobId);
			if (outcome === "not_found") {
				res.status(404).json({ message: "Scheduled notification not found", result: null, success: false }).end();
				return;
			}
			if (outcome === "not_pending") {
				res.status(409).json({ message: "This notification is already being sent", result: null, success: false }).end();
				return;
			}
			res.json({ message: "Scheduled notification cancelled", result: { id: jobId }, success: true }).end();
		} catch (error) {
			sendError(res, error, 500);
		}
	};
}

export default new ScheduledNotificationController();
