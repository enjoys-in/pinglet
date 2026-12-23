import { NotificationLogEntity } from "@/factory/entities/notifications-log.entity";
import { NotificationEntity } from "@/factory/entities/notifications.entity";
import {
	PLAN_LIMITS,
	type PlanLimits,
	PlanType,
} from "@/factory/entities/plan.entity";
import { ProjectEntity } from "@/factory/entities/project.entity";
import { TemplatesEntity } from "@/factory/entities/templates.entity";
import { UserEntity } from "@/factory/entities/users.entity";
import { WebhookEntity } from "@/factory/entities/webhook.entity";
import { WidgetEntity } from "@/factory/entities/widget.entity";
import { InjectRepository } from "@/factory/typeorm";
import { Cache } from "@/utils/services/redis/cacheService";
import { cached } from "@/utils/helpers/cache";
import { CacheKeys, CacheTTL } from "@/utils/types/cache";
import { ANALYTICS_EVENTS } from "@/utils/services/kafka/topics";
import type { Repository } from "typeorm";

class PlanService {
	constructor(
		private readonly userRepo: Repository<UserEntity>,
		private readonly widgetRepo: Repository<WidgetEntity>,
		private readonly webhookRepo: Repository<WebhookEntity>,
		private readonly notificationRepo: Repository<NotificationEntity>,
		private readonly templateRepo: Repository<TemplatesEntity>,
		private readonly projectRepo: Repository<ProjectEntity>,
		private readonly notificationLogRepo: Repository<NotificationLogEntity>,
	) {}

	/**
	 * Get plan limits for a user by their plan_type column.
	 */
	getLimitsForPlan(planType: PlanType): PlanLimits {
		return PLAN_LIMITS[planType] ?? PLAN_LIMITS[PlanType.FREE];
	}

	/**
	 * Get the user's current plan type. Falls back to FREE.
	 */
	async getUserPlanType(userId: number): Promise<PlanType> {
		// Cache the raw plan + expiry (not the resolved type) so an expired paid
		// plan downgrades to FREE the moment it expires, not up to 24h later.
		const plan = await cached<{ plan_type: PlanType | null; plan_expires_at: string | null } | null>(
			CacheKeys.userPlanType(userId),
			CacheTTL.LONG,
			async () => {
				const user = await this.userRepo.findOne({
					where: { id: userId },
					select: { id: true, plan_type: true, plan_expires_at: true },
				});
				if (!user) return null;
				return {
					plan_type: user.plan_type ?? null,
					plan_expires_at: user.plan_expires_at ? new Date(user.plan_expires_at).toISOString() : null,
				};
			},
		);
		if (!plan || !plan.plan_type) return PlanType.FREE;
		if (plan.plan_expires_at && new Date(plan.plan_expires_at).getTime() <= Date.now()) {
			return PlanType.FREE;
		}
		return Object.values(PlanType).includes(plan.plan_type) ? plan.plan_type : PlanType.FREE;
	}

	/**
	 * Notifications sent by the user's projects in the current calendar month (UTC).
	 * Source: notification_logs rows with event = notification.sent; `triggered_at`
	 * holds the send time as a unix-ms string (13 digits until year 2286, so a
	 * string comparison is order-correct — same approach as dashboard.service).
	 * Rows without triggered_at are not counted.
	 */
	private async countSentThisMonth(userId: number): Promise<number> {
		const now = new Date();
		const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1).toString();
		return this.notificationLogRepo
			.createQueryBuilder("log")
			.innerJoin("projects", "project", "project.unique_id = log.project_id")
			.where("project.user_id = :userId", { userId })
			.andWhere("log.event = :event", { event: ANALYTICS_EVENTS.NOTIFICATION_SENT })
			.andWhere("log.triggered_at >= :monthStart", { monthStart })
			.getCount();
	}

	/**
	 * Get the full plan limits for a specific user.
	 */
	async getUserLimits(userId: number): Promise<PlanLimits> {
		const planType = await this.getUserPlanType(userId);
		return this.getLimitsForPlan(planType);
	}

	/**
	 * Check if the user can create another widget.
	 */
	async canCreateWidget(userId: number): Promise<{ allowed: boolean; current: number; max: number }> {
		const limits = await this.getUserLimits(userId);
		if (limits.max_widgets === -1) return { allowed: true, current: 0, max: -1 };

		const count = await this.widgetRepo.count({
			where: { user: { id: userId } },
		});
		return { allowed: count < limits.max_widgets, current: count, max: limits.max_widgets };
	}

	/**
	 * Check if the user can create another webhook.
	 */
	async canCreateWebhook(userId: number): Promise<{ allowed: boolean; current: number; max: number }> {
		const limits = await this.getUserLimits(userId);
		if (limits.max_webhooks === -1) return { allowed: true, current: 0, max: -1 };

		const count = await this.webhookRepo.count({
			where: { user_id: userId },
		});
		return { allowed: count < limits.max_webhooks, current: count, max: limits.max_webhooks };
	}

	/**
	 * Check if notifications can be sent for a project (monthly quota).
	 * Counts notification.sent log rows for the user's projects in the current
	 * UTC calendar month (see countSentThisMonth).
	 */
	async canSendNotification(userId: number): Promise<{ allowed: boolean; current: number; max: number }> {
		const limits = await this.getUserLimits(userId);
		if (limits.max_notifications_per_month === -1) return { allowed: true, current: 0, max: -1 };

		const current = await this.countSentThisMonth(userId);
		return {
			allowed: current < limits.max_notifications_per_month,
			current,
			max: limits.max_notifications_per_month,
		};
	}

	/**
	 * Single-shot check for send permissions: quota + feature flags.
	 * Fetches the plan type ONCE and caches the monthly count in Redis (60s TTL).
	 * Eliminates redundant DB round-trips for repeated hasFeature / canSendNotification calls.
	 */
	async checkSendPermissions(
		userId: number,
		features: (keyof PlanLimits["features"])[],
	): Promise<{
		quota: { allowed: boolean; current: number; max: number };
		features: Record<string, boolean>;
	}> {
		// 1 DB call for plan type
		const planType = await this.getUserPlanType(userId);
		const limits = this.getLimitsForPlan(planType);

		// Feature flags — purely in-memory lookup, zero DB calls
		const featureResults: Record<string, boolean> = {};
		for (const f of features) featureResults[f] = limits.features[f] ?? false;

		// Quota check with Redis cache
		if (limits.max_notifications_per_month === -1) {
			return { quota: { allowed: true, current: 0, max: -1 }, features: featureResults };
		}

		const month = new Date().toISOString().slice(0, 7);
		const cacheKey = `notif-quota:${userId}:${month}`;
		let current: number;

		try {
			const cached = await Cache.cache.get(cacheKey);
			if (cached !== null) {
				current = Number.parseInt(cached, 10);
			} else {
				current = await this.countSentThisMonth(userId);
				await Cache.cache.set(cacheKey, String(current), { EX: 60 });
			}
		} catch {
			// Redis down — fall through to DB
			current = await this.countSentThisMonth(userId);
		}

		return {
			quota: {
				allowed: current < limits.max_notifications_per_month,
				current,
				max: limits.max_notifications_per_month,
			},
			features: featureResults,
		};
	}

	/**
	 * Check if the user can create another project.
	 */
	async canCreateProject(userId: number): Promise<{ allowed: boolean; current: number; max: number }> {
		const limits = await this.getUserLimits(userId);
		if (limits.max_projects === -1) return { allowed: true, current: 0, max: -1 };

		// Count the user's (non-deleted) projects directly — the old inner join on
		// notifications skipped every project that had never sent anything.
		const count = await this.projectRepo.count({ where: { user: { id: userId } } });
		return { allowed: count < limits.max_projects, current: count, max: limits.max_projects };
	}

	/**
	 * Check if the user can create another template.
	 */
	async canCreateTemplate(userId: number): Promise<{ allowed: boolean; current: number; max: number }> {
		const limits = await this.getUserLimits(userId);
		if (limits.max_templates === -1) return { allowed: true, current: 0, max: -1 };

		const count = await this.templateRepo.count({
			where: { user: { id: userId } },
		});
		return { allowed: count < limits.max_templates, current: count, max: limits.max_templates };
	}

	/**
	 * Check if a user has access to a specific feature.
	 */
	async hasFeature(userId: number, feature: keyof PlanLimits["features"]): Promise<boolean> {
		const limits = await this.getUserLimits(userId);
		return limits.features[feature] ?? false;
	}

	/**
	 * Get full plan summary for the user (for dashboard display).
	 */
	async getUserPlanSummary(userId: number) {
		const planType = await this.getUserPlanType(userId);
		const limits = this.getLimitsForPlan(planType);
		const [widgetCheck, webhookCheck, notifCheck, projectCheck] =
			await Promise.all([
				this.canCreateWidget(userId),
				this.canCreateWebhook(userId),
				this.canSendNotification(userId),
				this.canCreateProject(userId),
			]);

		return {
			plan: planType,
			limits,
			usage: {
				widgets: { current: widgetCheck.current, max: widgetCheck.max },
				webhooks: { current: webhookCheck.current, max: webhookCheck.max },
				notifications_this_month: { current: notifCheck.current, max: notifCheck.max },
				projects: { current: projectCheck.current, max: projectCheck.max },
			},
		};
	}
}

export const planService = new PlanService(
	InjectRepository(UserEntity),
	InjectRepository(WidgetEntity),
	InjectRepository(WebhookEntity),
	InjectRepository(NotificationEntity),
	InjectRepository(TemplatesEntity),
	InjectRepository(ProjectEntity),
	InjectRepository(NotificationLogEntity),
);
