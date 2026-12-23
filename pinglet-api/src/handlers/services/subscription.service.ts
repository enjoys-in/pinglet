import { PushSubscriptionEntity } from "@/factory/entities/pushSubscription.entity";
import { InjectRepository } from "@/factory/typeorm";
import {
	deriveBrowser,
	deriveDeviceType,
	deriveOs,
	derivePushService,
	shortenEndpoint,
} from "@/utils/helpers/user-agent";
import type {
	DeepPartial,
	FindManyOptions,
	FindOptionsSelectByString,
	Repository,
} from "typeorm";

/** Dashboard-safe subscriber row: never includes `keys` (p256dh/auth) or the full endpoint. */
export interface SubscriberRow {
	id: number;
	project_id: string;
	endpoint: string;
	push_service: string;
	browser: string;
	os: string;
	device_type: string;
	user_agent: string | null;
	expiration_time: string | null;
	subscribed_at: Date;
	updated_at: Date;
}

/** Columns the dashboard may see (explicitly excludes `keys`). */
export const SAFE_SUBSCRIPTION_SELECT = {
	id: true,
	project_id: true,
	endpoint: true,
	expirationTime: true,
	info: true,
	created_at: true,
	updated_at: true,
} as const;

export function toSubscriberRow(s: Pick<PushSubscriptionEntity, "id" | "project_id" | "endpoint" | "expirationTime" | "info" | "created_at" | "updated_at">): SubscriberRow {
	return {
		id: s.id,
		project_id: s.project_id,
		endpoint: shortenEndpoint(s.endpoint),
		push_service: derivePushService(s.endpoint),
		browser: deriveBrowser(s.endpoint, s.info),
		os: deriveOs(s.info),
		device_type: deriveDeviceType(s.info),
		user_agent: s.info ?? null,
		expiration_time: s.expirationTime ?? null,
		subscribed_at: s.created_at,
		updated_at: s.updated_at,
	};
}

class PushSubscriptionService {
	constructor(private readonly subsRepo: Repository<PushSubscriptionEntity>) {
		this.subsRepo = subsRepo;
	}

	addNewSubscription(data: DeepPartial<PushSubscriptionEntity>) {
		const newSubscription = this.subsRepo.create(data);
		return this.subsRepo.save(newSubscription);
	}
	handleSubscription(data: DeepPartial<PushSubscriptionEntity>) {
		const newSubscription = this.subsRepo.create(data);
		return this.subsRepo.upsert(newSubscription, {
			conflictPaths: ["endpoint", "project_id"],
			skipUpdateIfNoValuesChanged: true,
		});
	}

	getSubscriptionById(id: number) {
		return this.subsRepo.findOneBy({ id });
	}
	getSubscriptions(opts: FindManyOptions<PushSubscriptionEntity>) {
		return this.subsRepo.find(opts);
	}
	getSubscriptionsByProjectId(
		id: string,
		select: FindOptionsSelectByString<PushSubscriptionEntity> = [],
	) {
		return this.subsRepo.find({
			where: { project_id: id },
			select,
		});
	}
	/**
	 * Owner-scoped, paginated subscriber list for the dashboard (newest first).
	 * Only projects owned by `userId` are visible; `keys` are never selected.
	 */
	async listForOwner(
		userId: number,
		opts: { projectUniqueId?: string; limit: number; offset: number },
	): Promise<{ items: SubscriberRow[]; total: number }> {
		const qb = this.subsRepo
			.createQueryBuilder("s")
			.innerJoin("s.project", "p")
			.innerJoin("p.user", "u")
			.where("u.id = :userId", { userId })
			.select([
				"s.id",
				"s.project_id",
				"s.endpoint",
				"s.expirationTime",
				"s.info",
				"s.created_at",
				"s.updated_at",
			])
			.orderBy("s.created_at", "DESC")
			.addOrderBy("s.id", "DESC")
			// many-to-one joins never duplicate rows, so plain LIMIT/OFFSET is safe here
			.limit(opts.limit)
			.offset(opts.offset);
		if (opts.projectUniqueId) qb.andWhere("s.project_id = :pid", { pid: opts.projectUniqueId });
		const [rows, total] = await qb.getManyAndCount();
		return { items: rows.map(toSubscriberRow), total };
	}

	/** Subscriber count per owned project (for filter badges / totals). */
	async countsByProjectForOwner(userId: number): Promise<Array<{ project_id: string; count: number }>> {
		const rows = await this.subsRepo
			.createQueryBuilder("s")
			.innerJoin("s.project", "p")
			.innerJoin("p.user", "u")
			.where("u.id = :userId", { userId })
			.select("s.project_id", "project_id")
			.addSelect("COUNT(*)", "count")
			.groupBy("s.project_id")
			.getRawMany<{ project_id: string; count: string }>();
		return rows.map((r) => ({ project_id: r.project_id, count: Number(r.count) || 0 }));
	}

	deleteSubscription(project_id: string, endpoint: string) {
		return this.subsRepo.delete({ project_id: project_id, endpoint });
	}
}
export const pushSubscriptionService = new PushSubscriptionService(
	InjectRepository(PushSubscriptionEntity),
);
