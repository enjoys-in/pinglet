import { TemplateCategoryEntity } from "@/factory/entities/template-category.entity";
import { WebsiteEntity } from "@/factory/entities/website.entity";
import { InjectRepository } from "@/factory/typeorm";
import { planService } from "@/handlers/services/plan.service";
import { projectService } from "@/handlers/services/project.service";
import { cached, invalidateCache } from "@/utils/helpers/cache";
import {
	HttpError,
	NotFoundError,
	parseIntId,
	pick,
	requireUserId,
	sendError,
} from "@/utils/helpers/ownership";
import { CacheInvalidation, CacheKeys, CacheTTL } from "@/utils/types/cache";
import { AppEvents } from "@/utils/services/Events";
import type { Request, Response } from "express";
import { IsNull } from "typeorm";

/** Fields a user may set on create/update. Everything else (id, unique_id, user, secret_key, …) is ignored. */
const PROJECT_WRITABLE_FIELDS = [
	"name",
	"description",
	"logo",
	"banner",
	"config",
	"is_active",
	"quiet_hours",
	"fallback_channels",
	"rate_limit",
] as const;

/** Resolves `{ website: { id } }` / `{ category: { id } }` from the body, verifying the caller may use them. */
async function resolveRelations(body: any, userId: number) {
	const out: { website?: { id: number }; category?: { id: number } | null } = {};
	if (body?.website !== undefined) {
		const websiteId = parseIntId(body.website?.id ?? body.website);
		if (!websiteId) throw new HttpError(400, "Invalid website");
		const owned = await InjectRepository(WebsiteEntity).exists({
			where: { id: websiteId, user: { id: userId } },
		});
		if (!owned) throw new NotFoundError("Website not found");
		out.website = { id: websiteId };
	}
	if (body?.category !== undefined) {
		if (body.category === null || body.category?.id === null || body.category?.id === undefined) {
			out.category = null;
		} else {
			const categoryId = parseIntId(body.category?.id ?? body.category);
			if (!categoryId) throw new HttpError(400, "Invalid category");
			// System categories have no user; custom ones must belong to the caller.
			const usable = await InjectRepository(TemplateCategoryEntity).exists({
				where: [
					{ id: categoryId, user: IsNull() },
					{ id: categoryId, user: { id: userId } },
				],
			});
			if (!usable) throw new NotFoundError("Template category not found");
			out.category = { id: categoryId };
		}
	}
	return out;
}

class ProjectController {
	async getAllProjects(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);

			const projects = await cached(
				CacheKeys.userProjects(userId),
				CacheTTL.SHORT,
				() => projectService.getAllProjectWithSubsAndNotificationCount(userId),
			);
			res
				.json({
					message: "All Projects",
					result: projects,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async getProject(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Project not found");
			const project = await cached(
				CacheKeys.project(userId, id),
				CacheTTL.MEDIUM,
				() => projectService.getProjectById(id, userId),
			);
			if (!project) throw new NotFoundError("Project not found");
			res
				.json({
					message: "Project Details",
					result: project,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async createNewProject(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const body = req.body ?? {};
			if (typeof body.name !== "string" || !body.name.trim()) {
				throw new HttpError(400, "Project name is required");
			}
			const relations = await resolveRelations(body, userId);
			const project = await projectService.createNewProject({
				...pick(body, PROJECT_WRITABLE_FIELDS),
				...relations,
				user: {
					id: userId,
				},
			} as any);
			await invalidateCache(CacheInvalidation.project(userId));
			AppEvents.emit("invalidateNtfyCache", { projectId: project.unique_id });
			res
				.json({
					message: "Project Created",
					result: {
						id: project.id,
					},
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async deleteProject(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Project not found");
			const existing = await projectService.getSelectedProjects({
				where: { id, user: { id: userId } },
				select: { id: true, unique_id: true },
			});
			if (!existing) throw new NotFoundError("Project not found");
			await projectService.deleteProject(id, userId);
			await invalidateCache(CacheInvalidation.project(userId, id));
			AppEvents.emit("invalidateNtfyCache", { projectId: existing.unique_id });
			res
				.json({
					message: "Project Deleted",
					result: null,
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}
	async updateProject(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Project not found");
			const body = req.body ?? {};

			const existing = await projectService.getSelectedProjects({
				where: { id, user: { id: userId } },
				select: { id: true, unique_id: true },
			});
			if (!existing) throw new NotFoundError("Project not found");

			// White-label gate: prevent non-Enterprise users from hiding/replacing branding
			if (body.config?.branding) {
				const brandingChanged = body.config.branding.show === false || body.config.branding.html;
				if (brandingChanged) {
					const hasWhiteLabel = await planService.hasFeature(userId, "white_label");
					if (!hasWhiteLabel) {
						res.status(403).json({
							message: "White-label branding customization requires an Enterprise plan",
							result: null,
							success: false,
						}).end();
						return;
					}
				}
			}

			const data: Record<string, any> = {
				...pick(body, PROJECT_WRITABLE_FIELDS),
				...(await resolveRelations(body, userId)),
			};
			// logo/banner are image URLs in varchar(255) columns: never write objects
			// (e.g. a serialized FileList) or over-long values into them.
			for (const key of ["logo", "banner"] as const) {
				if (!(key in data)) continue;
				const v = data[key];
				if (v === null || v === "") data[key] = null;
				else if (typeof v !== "string" || v.length > 255 || !/^https?:\/\/\S+$/i.test(v.trim())) {
					throw new HttpError(400, `${key} must be an http(s) URL of at most 255 characters`);
				} else data[key] = v.trim();
			}
			if (Object.keys(data).length > 0) {
				const result = await projectService.updateProject(id, userId, data as any);
				if (!result.affected) throw new NotFoundError("Project not found");
			}
			await invalidateCache(CacheInvalidation.project(userId, id));
			AppEvents.emit("invalidateNtfyCache", { projectId: existing.unique_id });
			res
				.json({
					message: "Project Updated",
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

	/** GET /project/:id/secret — owner-only: returns the project's server-side secret key. */
	async getProjectSecret(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Project not found");
			const secret = await projectService.getSecretKey(id, userId);
			if (!secret) throw new NotFoundError("Project not found");
			res.setHeader("Cache-Control", "no-store");
			res.json({ message: "Project secret key", result: secret, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/** POST /project/:id/secret/rotate — owner-only: replaces the key; the old one stops working immediately. */
	async rotateProjectSecret(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const id = parseIntId(req.params.id);
			if (!id) throw new NotFoundError("Project not found");
			const secret = await projectService.rotateSecretKey(id, userId);
			if (!secret) throw new NotFoundError("Project not found");
			// The hot-path send lookup caches the key — drop it so the old key is rejected now.
			await invalidateCache([
				...CacheInvalidation.project(userId, id),
				...CacheInvalidation.ntfyProject(secret.unique_id),
			]);
			res.setHeader("Cache-Control", "no-store");
			res.json({ message: "Project secret key rotated", result: secret, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}
}

export default new ProjectController();
