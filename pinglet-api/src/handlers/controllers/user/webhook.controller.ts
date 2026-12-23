import { type WebhookEntity, WebhookEvent } from "@/factory/entities/webhook.entity";
import { webhookService } from "@/handlers/services/webhook.service";
import { cached, invalidateCache } from "@/utils/helpers/cache";
import {
	HttpError,
	NotFoundError,
	parseIntId,
	requireUserId,
	sendError,
} from "@/utils/helpers/ownership";
import { CacheInvalidation, CacheKeys, CacheTTL } from "@/utils/types/cache";
import { QueueService } from "@/utils/services/queue";
import { QUEUE_JOBS } from "@/utils/services/queue/name";
import type { Request, Response } from "express";

const triggerWebhookQueue = QueueService.createQueue("TRIGGER_WEBHOOK");

class WebhookController {
	async getAllWebhooks(req: Request, res: Response) {
		try {
			const userId = req.user?.id as number;
			const webhooks = await cached(
				CacheKeys.userWebhooks(userId),
				CacheTTL.LONG,
				() => webhookService.getWebhooksByUserId(userId),
			);
			const result = webhooks.map((wh) => {
				const total = wh.success_count + wh.failure_count;
				return {
					...wh,
					triggers: total,
					success_rate: total > 0 ? Math.round((wh.success_count / total) * 10000) / 100 : 0,
				};
			});
			res.json({ message: "All Webhooks", result, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	}

	async getWebhook(req: Request, res: Response) {
		try {
			const id = +req.params.id;
			const webhook = await webhookService.getWebhookById(id);
			if (!webhook) {
				res.json({ message: "Webhook not found", result: null, success: false }).end();
				return;
			}
			if (webhook.user_id !== (req.user?.id as number)) {
				res.json({ message: "Unauthorized", result: null, success: false }).end();
				return;
			}
			const total = webhook.success_count + webhook.failure_count;
			res.json({
				message: "Webhook Details",
				result: {
					...webhook,
					triggers: total,
					success_rate: total > 0 ? Math.round((webhook.success_count / total) * 10000) / 100 : 0,
				},
				success: true,
			}).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	}

	async createNewWebhook(req: Request, res: Response) {
		try {
			const body = req.body;
			const webhook = await webhookService.createNewWebhook({
				user_id: req.user?.id as number,
				type: body.triggerType,
				config: {
					[body.triggerType]: body.config,
				},
				triggers_on: body.eventTrigger,
				name: body.name,
				description: body?.description,
			});
			await invalidateCache(CacheInvalidation.webhook(req.user?.id as number));
			res
				.json({
					message: "Webhook Created",
					result: {
						id: webhook.id,
					},
					success: true,
				})
				.end();
		} catch (error) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}

	async updateWebhook(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Webhook not found");
			const existing = await webhookService.getOwnedWebhook(id, userId);
			if (!existing) throw new NotFoundError("Webhook not found");

			const body = req.body ?? {};
			const data: Partial<WebhookEntity> = {};
			if (typeof body.name === "string") data.name = body.name;
			if (body.description === null || typeof body.description === "string") {
				data.description = body.description;
			}
			if (typeof body.is_active === "boolean") data.is_active = body.is_active;
			const triggers = body.triggers_on ?? body.eventTrigger;
			if (triggers !== undefined) {
				const list = Array.isArray(triggers) ? triggers : [triggers];
				const allowed = Object.values(WebhookEvent) as string[];
				if (!list.every((t) => typeof t === "string" && allowed.includes(t))) {
					throw new HttpError(400, `triggers_on must only contain: ${allowed.join(", ")}`);
				}
				data.triggers_on = list as WebhookEvent[];
			}
			if (body.config !== undefined) {
				if (!body.config || typeof body.config !== "object" || Array.isArray(body.config)) {
					throw new HttpError(400, "Invalid config");
				}
				// Stored shape is { [type]: {...} } (see createNewWebhook); accept either form.
				data.config = (
					existing.type in body.config ? body.config : { [existing.type]: body.config }
				) as WebhookEntity["config"];
			}
			if (Object.keys(data).length === 0) throw new HttpError(400, "Nothing to update");

			const result = await webhookService.updateWebhookForUser(id, userId, data);
			if (!result.affected) throw new NotFoundError("Webhook not found");
			await invalidateCache(CacheInvalidation.webhook(userId, id));
			res
				.json({
					message: "Webhook Updated",
					result: {
						id,
					},
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}

	async deleteWebhook(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Webhook not found");
			const result = await webhookService.deleteWebhookForUser(id, userId);
			if (!result.affected) throw new NotFoundError("Webhook not found");
			await invalidateCache(CacheInvalidation.webhook(userId, id));
			res
				.json({
					message: "Webhook Deleted",
					result: null,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}

	async handleWebhook(req: Request, res: Response) {
		// Implement webhook handling logic here
		res.status(200).send("Webhook received successfully");
	}

	async testWebhook(req: Request, res: Response) {
		try {
			const id = +req.params.id;
			const webhook = await webhookService.getWebhookById(id);
			if (!webhook) {
				res.json({ message: "Webhook not found", result: null, success: false }).end();
				return;
			}
			if (webhook.user_id !== (req.user?.id as number)) {
				res.json({ message: "Unauthorized", result: null, success: false }).end();
				return;
			}
			await triggerWebhookQueue.add(
				QUEUE_JOBS.TRIGGER_WEBHOOK,
				{
					webhookId: webhook.id,
					webhookType: webhook.type,
					event: WebhookEvent.NOTIFICATION_SENT,
					config: webhook.config,
					projectId: "test",
					notificationType: "1",
					notificationData: { test: true, message: "This is a test webhook" },
					timestamp: Date.now(),
				},
				{
					removeOnComplete: true,
					jobId: `test-${webhook.id}-${Date.now()}`,
				},
			);
			res.json({ message: "Test webhook dispatched", result: { id }, success: true }).end();
		} catch (error) {
			if (error instanceof Error) {
				res.json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res.json({ message: "Something went wrong", result: null, success: false }).end();
		}
	}
}

export default new WebhookController();
