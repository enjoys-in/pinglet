import { NotificationInboxEntity } from "@/factory/entities/notification-inbox.entity";
import { InjectRepository } from "@/factory/typeorm";
import { In, IsNull, type Repository } from "typeorm";

class NotificationInboxService {
	constructor(
		private readonly repo: Repository<NotificationInboxEntity>,
	) {}

	async addToInbox(data: Partial<NotificationInboxEntity>) {
		const entity = this.repo.create(data);
		return this.repo.save(entity);
	}

	/**
	 * `broadcastOnly` restricts to items not targeted at a specific subscriber
	 * (subscriber_id IS NULL) — used by the unauthenticated SDK endpoint.
	 */
	async getInbox(projectId: string, subscriberId?: number, limit = 30, offset = 0, broadcastOnly = false) {
		const where: any = { project_id: projectId };
		if (broadcastOnly) where.subscriber_id = IsNull();
		else if (subscriberId) where.subscriber_id = subscriberId;
		return this.repo.find({
			where,
			order: { created_at: "DESC" },
			take: limit,
			skip: offset,
		});
	}

	/** Scoped to `projectIds` (the caller's projects); check `.affected`. */
	async markAsRead(id: string, projectIds: string[]) {
		if (!id || projectIds.length === 0) return { affected: 0 };
		return this.repo.update({ id, project_id: In(projectIds) }, { is_read: true });
	}

	async markAllAsRead(projectId: string, subscriberId?: number) {
		const where: any = { project_id: projectId, is_read: false };
		if (subscriberId) where.subscriber_id = subscriberId;
		return this.repo.update(where, { is_read: true });
	}

	async getUnreadCount(projectId: string, subscriberId?: number, broadcastOnly = false) {
		const where: any = { project_id: projectId, is_read: false };
		if (broadcastOnly) where.subscriber_id = IsNull();
		else if (subscriberId) where.subscriber_id = subscriberId;
		return this.repo.count({ where });
	}

	/** Scoped to `projectIds` (the caller's projects); check `.affected`. */
	async deleteFromInbox(id: string, projectIds: string[]) {
		if (!id || projectIds.length === 0) return { affected: 0 };
		return this.repo.softDelete({ id, project_id: In(projectIds) });
	}

	/**
	 * Latest notifications stored in the inbox for projects owned by `userId`,
	 * newest first. `limit` is clamped to 1..50. `projectUniqueId` optionally
	 * narrows the result to one project (matched on projects.unique_id).
	 */
	async getRecentForUser(userId: number, limit = 10, projectUniqueId?: string) {
		const take = Math.min(Math.max(Math.trunc(Number(limit)) || 10, 1), 50);
		const qb = this.repo
			.createQueryBuilder("inbox")
			.innerJoin(
				"projects",
				"p",
				"p.unique_id = inbox.project_id AND p.user_id = :userId",
				{ userId },
			)
			.where("inbox.deleted_at IS NULL");
		if (projectUniqueId) {
			qb.andWhere("inbox.project_id = :projectUniqueId", { projectUniqueId });
		}
		return qb
			.select([
				"inbox.id AS id",
				"inbox.project_id AS project_id",
				"p.id AS project_db_id",
				"p.name AS project_name",
				"inbox.title AS title",
				"inbox.body AS body",
				"inbox.icon AS icon",
				"inbox.image AS image",
				"inbox.url AS url",
				"inbox.type AS type",
				"inbox.created_at AS created_at",
			])
			.orderBy("inbox.created_at", "DESC")
			.limit(take)
			.getRawMany<{
				id: string;
				project_id: string;
				project_db_id: number;
				project_name: string;
				title: string;
				body: string | null;
				icon: string | null;
				image: string | null;
				url: string | null;
				type: string;
				created_at: Date;
			}>();
	}
}

export const notificationInboxService = new NotificationInboxService(
	InjectRepository(NotificationInboxEntity),
);
