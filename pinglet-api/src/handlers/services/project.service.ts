import { ProjectEntity, generateProjectSecretKey } from "@/factory/entities/project.entity";
import { InjectRepository } from "@/factory/typeorm";
import type {
	DeepPartial,
	FindManyOptions,
	FindOneOptions,
	Repository,
} from "typeorm";
type RestorePayload =
	| { unique_id: string }
	| { id: number }
	| {
			website: {
				domain: string;
			};
	  }
	| {
			website: {
				id: number;
			};
	  };
class ProjectService {
	constructor(private readonly projectRepository: Repository<ProjectEntity>) {}
	createNewProject(project: DeepPartial<ProjectEntity>) {
		const newProject = this.projectRepository.create(project);
		return this.projectRepository.save(newProject);
	}
	getAllProjects(opts?: FindManyOptions<ProjectEntity>) {
		return this.projectRepository.find(opts);
	}
	getSelectedProjects(opts: FindOneOptions<ProjectEntity>) {
		return this.projectRepository.findOne(opts);
	}
	/**
	 * Owner-scoped project lookup for the dashboard. The website relation is
	 * returned WITHOUT pinglet_id.privateKey (VAPID private key never leaves the server).
	 */
	async getProjectById(id: number, userId: number) {
		const project = await this.projectRepository.findOne({
			where: { id, user: { id: userId } },
			relations: {
				website: true,
				category: true,
			},
		});
		if (project?.website?.pinglet_id) {
			project.website.pinglet_id = {
				publicKey: project.website.pinglet_id.publicKey,
			} as typeof project.website.pinglet_id;
		}
		return project;
	}
	/** Returns the project's secret key (owner-scoped), or null when not found. */
	async getSecretKey(id: number, userId: number) {
		const row = await this.projectRepository.findOne({
			where: { id, user: { id: userId } },
			select: { id: true, unique_id: true, secret_key: true },
		});
		return row ? { unique_id: row.unique_id, secret_key: row.secret_key } : null;
	}
	/** Generates and stores a new secret key (owner-scoped); null when not found. */
	async rotateSecretKey(id: number, userId: number) {
		const row = await this.projectRepository.findOne({
			where: { id, user: { id: userId } },
			select: { id: true, unique_id: true },
		});
		if (!row) return null;
		const secret_key = generateProjectSecretKey();
		await this.projectRepository.update({ id: row.id }, { secret_key });
		return { unique_id: row.unique_id, secret_key };
	}
	getProjectsByUserId(id: number) {
		return this.projectRepository.find({
			where: { website: { user: { id: id } } },
		});
	}
	getProjectsByWebsiteId(id: number) {
		return this.projectRepository.findOne({
			where: {
				website: { id: id },
			},
		});
	}
	getProjectsByWebsite(domain: string) {
		return this.projectRepository.findOne({
			where: {
				website: { domain, is_active: true },
			},
		});
	}
	/** Owner-scoped update; check `.affected` on the result. */
	updateProject(id: number, userId: number, data: DeepPartial<ProjectEntity>) {
		return this.projectRepository.update({ id, user: { id: userId } }, data as any);
	}
	/** Owner-scoped soft delete; check `.affected` on the result. */
	deleteProject(id: number, userId: number) {
		return this.projectRepository.softDelete({ id, user: { id: userId } });
	}
	deleteProjectByWebsiteId(id: number) {
		return this.projectRepository.softDelete({ website: { id: id } });
	}
	restoreProject(data: RestorePayload) {
		return this.projectRepository.restore(data);
	}
	getAllProjectWithSubsAndNotificationCount(userId: number) {
		return this.projectRepository
			.createQueryBuilder("project")
			.leftJoinAndSelect("project.website", "website")
			.leftJoinAndSelect("project.category", "category")
			.leftJoin("notifications", "n", "n.project_id = project.unique_id")
			.select([
				"project.id as id",
				"project.unique_id as unique_id",
				"project.name as name",
				"project.created_at as created_at",
				"project.logo as logo",
				"project.is_active as is_active",
				"website.id as website_id",
				"website.name as website_name",
				"website.domain as website_domain",
				"category.name as category_name",
				"category.slug as category_slug",
			])
			.addSelect((subQuery) => {
				return subQuery
					.select("COUNT(*)::int", "count")
					.from("push_subscriptions", "ps")
					.where("ps.project_id = project.unique_id");
			}, "subscriptions")
			.addSelect("COALESCE(n.total_sent, 0)::int", "sent_notifications")
			.addSelect("COALESCE(n.total_clicked, 0)::int", "total_clicked")

			.where("project.user_id = :userId", { userId })
			.getRawMany();
	}
}

export const projectService = new ProjectService(
	InjectRepository(ProjectEntity),
);
