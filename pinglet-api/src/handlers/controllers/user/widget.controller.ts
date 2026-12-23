import { WidgetService } from "@/handlers/services/widget.service";
import { cached, invalidateCache } from "@/utils/helpers/cache";
import {
	HttpError,
	NotFoundError,
	isNonEmptyString,
	requireUserId,
	sendError,
} from "@/utils/helpers/ownership";
import { CacheInvalidation, CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";

/**
 * Body shape (create & update, identical): the whole request body is the widget
 * content and is stored as the `data` jsonb column (text, description,
 * buttonText, link, imageUrl/imagePreview, config, …). Nothing in the body can
 * touch id / widget_id / user.
 */
function widgetData(body: any): Record<string, any> {
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		throw new HttpError(400, "Invalid widget payload");
	}
	return body;
}

class WidgetController {
	async getWidgets(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const Widgets = await cached(
				CacheKeys.userWidgets(userId),
				CacheTTL.LONG,
				() => WidgetService.getAllWidgets({
				where: { user: { id: userId } },
				select: [
					"id",
					"widget_id",
					"data",
					"style_props",
					"config",
					"is_active",
					"created_at",
					"updated_at",
				],
				order: { created_at: "DESC" },
				}),
			);
			res
				.json({
					message: "All Widgets",
					result: Widgets,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async getWidget(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			if (!isNonEmptyString(req.params?.id)) {
				throw new HttpError(400, "Invalid Widget ID");
			}
			const Widget = await WidgetService.findOwnedWidget(req.params.id, userId);
			if (!Widget) throw new NotFoundError("Widget not found");
			res
				.json({
					message: "OK",
					result: Widget,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}

	async createWidget(req: Request, res: Response) {
		try {
			const userID = requireUserId(req.user?.id);
			const createWidget = await WidgetService.createNewWidget({
				data: widgetData(req.body) as any,
				user: {
					id: userID,
				},
			});
			await invalidateCache(CacheInvalidation.widget(userID));
			res
				.json({
					message: "Widget  Created",
					result: createWidget.id,
					success: true,
				})
				.end();
			return;
		} catch (error) {
			sendError(res, error);
		}
	}
	/** PUT /widget/:id — `:id` may be the numeric id or the public widget_id token. */
	async updateWidget(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const existing = await WidgetService.findOwnedWidget(req.params.id, userId);
			if (!existing) throw new NotFoundError("Widget not found");

			const result = await WidgetService.updateWidget(existing.id, {
				data: widgetData(req.body) as any,
			});
			if (!result.affected) throw new NotFoundError("Widget not found");
			await invalidateCache(CacheInvalidation.widget(userId, existing.id, existing.widget_id));
			res
				.json({
					message: "Widget Updated",
					result: { id: existing.id, widget_id: existing.widget_id },
					success: true,
				})
				.end();
			return;
		} catch (error) {
			sendError(res, error);
		}
	}
	/** DELETE /widget/:id — `:id` may be the numeric id or the public widget_id token. */
	async deleteWidget(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const existing = await WidgetService.findOwnedWidget(req.params.id, userId);
			if (!existing) throw new NotFoundError("Widget not found");
			await WidgetService.deleteWidget(existing.id);
			await invalidateCache(CacheInvalidation.widget(userId, existing.id, existing.widget_id));
			res
				.json({
					message: "Widget Deleted",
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

export default new WidgetController();
