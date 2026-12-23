import { TemplateCategoryEntity } from "@/factory/entities/template-category.entity";
import type { TemplatesEntity } from "@/factory/entities/templates.entity";
import { UserEntity } from "@/factory/entities/users.entity";
import { InjectRepository } from "@/factory/typeorm";
import { getMistralCompletion } from "@/handlers/services/ai/mysteral";
import { templateService } from "@/handlers/services/template.service";
import { cached, invalidateCache, invalidateSdkProjectCaches } from "@/utils/helpers/cache";
import {
	HttpError,
	NotFoundError,
	parseIntId,
	requireUserId,
	sendError,
} from "@/utils/helpers/ownership";
import { CacheInvalidation, CacheKeys, CacheTTL } from "@/utils/types/cache";
import type { Request, Response } from "express";
import { IsNull } from "typeorm";

/** Category must be a system category (user IS NULL) or one of the caller's. Returns its id. */
async function assertUsableCategory(value: unknown, userId: number): Promise<number> {
	const categoryId = parseIntId(typeof value === "number" ? value : String(value ?? ""));
	if (!categoryId) throw new HttpError(400, "Invalid category_id");
	const ok = await InjectRepository(TemplateCategoryEntity).exists({
		where: [
			{ id: categoryId, user: IsNull() },
			{ id: categoryId, user: { id: userId } },
		],
	});
	if (!ok) throw new NotFoundError("Template category not found");
	return categoryId;
}

/** Optional parent template: must be the caller's own or a system template. Returns its id or null. */
async function assertUsableParent(value: unknown, userId: number): Promise<number | null> {
	if (value === undefined || value === null || value === "") return null;
	const raw = typeof value === "object" ? (value as any).id : value;
	const parentId = parseIntId(typeof raw === "number" ? raw : String(raw ?? ""));
	if (!parentId) throw new HttpError(400, "Invalid parent");
	const ok = await templateService.existsFor(parentId, userId);
	if (!ok) throw new NotFoundError("Parent template not found");
	return parentId;
}

/**
 * Busts the public SDK template caches (push-ntfy loadConfig / loadTemplates,
 * 24h TTL) of every project of the user that uses one of these categories.
 * Best-effort: a cache failure must never fail the write.
 */
async function invalidateSdkTemplateCachesFor(userId: number, categoryIds: number[]): Promise<void> {
	try {
		const targets = await templateService.getSdkCacheTargets(userId, categoryIds);
		await invalidateSdkProjectCaches(targets);
	} catch {
		/* ignore — cache is best-effort */
	}
}

class TemplateController {
	async getTemplates(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			// Only the caller's own templates plus system templates (user IS NULL).
			const websites = await cached(
				CacheKeys.userTemplates(userId),
				CacheTTL.LONG,
				() => templateService.getAllTemplates({
					where: [{ user: { id: userId } }, { user: IsNull() }],
				}),
			);
			res
				.json({
					message: "All Templates",
					result: websites,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async createTemplate(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const categoryId = await assertUsableCategory(req.body?.category_id, userId);
			const parentId = await assertUsableParent(req.body?.parent, userId);
			const result = await getMistralCompletion(
				JSON.stringify(req.body.raw_text),
			);

			const parsedResult = JSON.parse(result) as {
				result: string | { function: string };
				variables: string[];
			};
			const category = new TemplateCategoryEntity();
			const userEntity = new UserEntity();
			userEntity.id = userId;
			category.id = categoryId;
			const finalResult =
				typeof parsedResult.result === "object" && parsedResult.result !== null
					? parsedResult.result.function
					: parsedResult.result;
			const newTemplate = await templateService.createTemplate({
				compiled_text: finalResult,
				raw_text: req.body.raw_text,
				category: category,
				name: req.body.name,
				user: userEntity,
				description: req.body.description,
				parent: parentId ? ({ id: parentId } as TemplatesEntity) : null,
				variables: parsedResult.variables,
			});
			await invalidateCache(CacheInvalidation.template(userId, undefined, [categoryId]));
			await invalidateSdkTemplateCachesFor(userId, [categoryId]);
			res
				.status(201)
				.json({
					message: "Template created successfully",
					result: newTemplate.id,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error, 400);
		}
	}

	async getTemplateById(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Template not found");
			const template = await cached(
				CacheKeys.template(userId, id),
				CacheTTL.LONG,
				() => templateService.getTemplateByOpts({
				where: { id, user: { id: userId } },
				select: {
					id: true,
					name: true,
					description: true,
					category: {
						id: true,
						name: true,
						description: true,
						created_at: true,
						updated_at: true,
					},
					user: {
						id: true,
						email: true,
					},
					parent: true,
					variables: true,
					raw_text: true,
					compiled_text: true,
					created_at: true,
					updated_at: true,
				},
				relations: {
					category: true,
					user: true,
				},
			}),
			);
			if (!template) {
				throw new NotFoundError("Template not found");
			}
			res
				.json({
					message: "Template found",
					result: template,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error, 400);
		}
	}

	async updateTemplate(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Template not found");
			// Only the owner may edit; system templates (user IS NULL) are read-only.
			const existing = await templateService.getTemplateByOpts({
				where: { id, user: { id: userId } },
				select: { id: true, category: { id: true } },
				relations: { category: true },
			});
			if (!existing) throw new NotFoundError("Template not found");
			const categoryId =
				req.body?.category_id !== undefined
					? await assertUsableCategory(req.body.category_id, userId)
					: existing.category?.id;
			const parentId = await assertUsableParent(req.body?.parent, userId);
			if (parentId === id) throw new HttpError(400, "A template cannot be its own parent");

			const result = await getMistralCompletion(
				JSON.stringify(req.body.raw_text),
			);

			const parsedResult = JSON.parse(result) as {
				result: string | { function: string };
				variables: string[];
			};
			const finalResult =
				typeof parsedResult.result === "object" && parsedResult.result !== null
					? parsedResult.result.function
					: parsedResult.result;

			// `user` is intentionally NOT part of the update — ownership never changes.
			const updatedTemplate = await templateService.updateTemplateForUser(id, userId, {
				name: req.body.name,
				description: req.body.description,
				...(categoryId ? { category: { id: categoryId } as TemplateCategoryEntity } : {}),
				parent: parentId ? ({ id: parentId } as TemplatesEntity) : null,
				variables: parsedResult.variables,
				raw_text: req.body.raw_text,
				compiled_text: finalResult,
			});
			if (!updatedTemplate.affected) {
				throw new NotFoundError("Template not found");
			}
			await invalidateCache(
				CacheInvalidation.template(userId, id, [existing.category?.id, categoryId].filter(Boolean) as number[]),
			);
			await invalidateSdkTemplateCachesFor(userId, [existing.category?.id, categoryId].filter(Boolean) as number[]);

			res
				.json({
					message: "Template updated successfully",
					result: updatedTemplate.affected,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error, 400);
		}
	}

	async deleteTemplate(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			const existing = id
				? await templateService.getTemplateByOpts({
						where: { id, user: { id: userId } },
						select: { id: true, category: { id: true } },
						relations: { category: true },
					})
				: null;
			const deleted = existing ? await templateService.deleteTemplateForUser(existing.id, userId) : null;
			if (!existing || !deleted?.affected) {
				res
					.status(404)
					.json({ message: "Template not found", result: null, success: false })
					.end();
				return;
			}
			await invalidateCache(
				CacheInvalidation.template(userId, existing.id, existing.category?.id ? [existing.category.id] : []),
			);
			await invalidateSdkTemplateCachesFor(userId, existing.category?.id ? [existing.category.id] : []);
			res
				.json({
					message: "Template deleted successfully",
					result: null,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error, 400);
		}
	}
}

export default new TemplateController();
