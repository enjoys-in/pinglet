import { templateCategoryService } from "@/handlers/services/template-category.service";
import { templateService } from "@/handlers/services/template.service";
import { cached } from "@/utils/helpers/cache";
import { NotFoundError, parseIntId, requireUserId, sendError } from "@/utils/helpers/ownership";
import { CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";
import { IsNull } from "typeorm";

class TemplateCategoryController {
	async getTemplateCategories(req: Request, res: Response) {
		try {
			const websites = await cached(
				CacheKeys.templateCategories(),
				CacheTTL.LONG,
				() => templateCategoryService.getAllTemplatesCategoryWithTemplatesCount(),
			);
			res
				.json({
					message: "All Templates Categories",
					result: websites,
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
	async getTemplatesByCategory(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const categoryId = parseIntId(req.params.id);
			if (!categoryId) throw new NotFoundError("Template category not found");
			const websites = await cached(
				CacheKeys.userCategoryTemplates(userId, categoryId),
				CacheTTL.LONG,
				async () => {
				const category = await templateCategoryService.getTemplateCategoryWithTemplatesById({
					where: {
						id: categoryId,
						// the category itself: system (no user) or the caller's
						user: [{ id: userId }, { id: IsNull() }],
						templates: {
							parent: IsNull(),
							// each template: system (no user) or the caller's — never another user's
							user: [{ id: userId }, { id: IsNull() }],
						},
					},
					select: {
						id: true,
						name: true,
						description: true,
						templates: {
							id: true,
							name: true,
							description: true,
							variants: true,
							parent: true,
							compiled_text: true,
							config: true,
							raw_text: true,
							is_active: true,
							is_default: true,
							type: true,
							variables: true,
							user: {
								id: true,
							},
						},
					},
					relations: {
						templates: {
							user: true,
							variants: true,
						},
					},
				});
				// Variants are loaded unfiltered by the relation; drop any that belong to other users.
				const variantIds = (category?.templates ?? []).flatMap((t) => (t.variants ?? []).map((v) => v.id));
				if (category && variantIds.length > 0) {
					const visible = new Set(await templateService.filterVisibleIds(variantIds, userId));
					for (const t of category.templates) {
						t.variants = (t.variants ?? []).filter((v) => visible.has(v.id));
					}
				}
				return category;
				},
			);
			res
				.json({
					message: "Templates By Category",
					result: websites,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
}

export default new TemplateCategoryController();
