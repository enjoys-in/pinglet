import { ProjectEntity } from "@/factory/entities/project.entity";
import { TemplatesEntity } from "@/factory/entities/templates.entity";
import { InjectRepository } from "@/factory/typeorm";
import { type FindManyOptions, type FindOneOptions, In, IsNull, type Repository } from "typeorm";
class TemplateService {
	constructor(private readonly templateRepo: Repository<TemplatesEntity>) {
		this.templateRepo = templateRepo;
	}
	getAllTemplates(opts?: FindManyOptions<TemplatesEntity>) {
		return this.templateRepo.find(opts);
	}
	getAllTemplatesByCategory(id: number) {
		return this.templateRepo.find({ where: { category: { id } } });
	}
	getTemplateById(id: number) {
		return this.templateRepo.findOne({
			where: { id },
			relations: {
				category: true,
			},
		});
	}
	getTemplateByOpts(opts: FindOneOptions<TemplatesEntity>) {
		return this.templateRepo.findOne(opts);
	}
	createTemplate(data: Partial<TemplatesEntity>) {
		const i = this.templateRepo.create(data);
		return this.templateRepo.save(i);
	}
	updateTemplate(id: number, data: Partial<TemplatesEntity>) {
		const i = this.templateRepo.create(data);
		return this.templateRepo.update(id, i);
	}
	/** Owner-scoped update (never changes `user`); check `.affected`. */
	updateTemplateForUser(id: number, userId: number, data: Partial<TemplatesEntity>) {
		const { user: _ignored, id: _id, ...rest } = data as any;
		const i = this.templateRepo.create(rest as Partial<TemplatesEntity>);
		return this.templateRepo.update({ id, user: { id: userId } }, i as any);
	}
	/** Owner-scoped delete; check `.affected`. System templates (user IS NULL) can't be deleted. */
	deleteTemplateForUser(id: number, userId: number) {
		return this.templateRepo.delete({ id, user: { id: userId } });
	}
	exists(id: number) {
		return this.templateRepo.existsBy({ id });
	}
	/** Of the given template ids, returns those owned by the user or system-owned (user IS NULL). */
	async filterVisibleIds(ids: number[], userId: number): Promise<number[]> {
		if (ids.length === 0) return [];
		const rows = await this.templateRepo.find({
			where: [
				{ id: In(ids), user: { id: userId } },
				{ id: In(ids), user: IsNull() },
			],
			select: { id: true },
		});
		return rows.map((r) => r.id);
	}
	/**
	 * The user's projects whose SDK caches can contain templates of these
	 * categories (loadConfig/loadTemplates only serve the project's category).
	 */
	async getSdkCacheTargets(userId: number, categoryIds: number[]): Promise<Array<{ unique_id: string; domains: string[] }>> {
		const ids = [...new Set(categoryIds.filter((c) => Number.isInteger(c) && c > 0))];
		if (ids.length === 0) return [];
		const projects = await InjectRepository(ProjectEntity).find({
			where: { user: { id: userId }, category: { id: In(ids) } },
			select: { id: true, unique_id: true, website: { id: true, domain: true } },
			relations: { website: true },
			withDeleted: true,
		});
		return projects.map((p) => ({ unique_id: p.unique_id, domains: p.website?.domain ? [p.website.domain] : [] }));
	}
	/** True if the template is the user's own or a system template (user IS NULL). */
	existsFor(id: number, userId: number) {
		return this.templateRepo.exists({
			where: [
				{ id, user: { id: userId } },
				{ id, user: IsNull() },
			],
		});
	}
}
export const templateService = new TemplateService(
	InjectRepository(TemplatesEntity),
);
