import { randomBytes } from "node:crypto";
import { PROJECT_DEFAULT_CONFIG } from "@/handlers/services/default/constant";
import helpers from "@/utils/helpers";
import type {
	FallbackChannelsConfig,
	ProjectConfig,
	QuietHoursConfig,
	RateLimitConfig,
} from "@/utils/interfaces/project.interface";
import {
	BeforeInsert,
	Column,
	CreateDateColumn,
	DeleteDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	OneToMany,
	OneToOne,
	PrimaryGeneratedColumn,
	type Relation,
	Unique,
	UpdateDateColumn,
} from "typeorm";
import { NotificationEntity } from "./notifications.entity";
import { PushSubscriptionEntity } from "./pushSubscription.entity";
import { TemplateCategoryEntity } from "./template-category.entity";
import { UserEntity } from "./users.entity";
import { WebhookEntity } from "./webhook.entity";
import { WebsiteEntity } from "./website.entity";

/** `pk_live_` + 48 hex chars (24 random bytes). */
export const generateProjectSecretKey = () => `pk_live_${randomBytes(24).toString("hex")}`;

@Entity("projects")
@Unique(["unique_id"])
export class ProjectEntity {
	@PrimaryGeneratedColumn()
	id!: number;

	@Column({ type: "varchar", length: 255, unique: true })
	@Index()
	unique_id!: string;

	@Column({ type: "varchar", length: 255 })
	name!: string;

	@Column({ type: "text", nullable: true })
	description!: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	logo!: string;

	@Column({ type: "varchar", length: 255, nullable: true })
	banner!: string;

	@CreateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
	created_at!: Date;

	@UpdateDateColumn({
		type: "timestamp",
		default: () => "CURRENT_TIMESTAMP",
		onUpdate: "CURRENT_TIMESTAMP",
	})
	updated_at!: Date;

	@Column({ type: "jsonb", default: PROJECT_DEFAULT_CONFIG })
	config!: ProjectConfig;

	@DeleteDateColumn({ nullable: true })
	deleted_at!: Date;

	@Column({ type: "boolean", default: true })
	is_active!: boolean;

	/**
	 * Server-side API key required by POST /notifications/send
	 * (header `x-pinglet-secret` or `Authorization: Bearer <key>`).
	 * Never selected by default — request it explicitly with `select`.
	 */
	@Column({ type: "varchar", length: 64, nullable: true, select: false })
	secret_key!: string | null;

	@Column("jsonb", { nullable: true, default: null })
	quiet_hours!: QuietHoursConfig | null;

	@Column("jsonb", { nullable: true, default: null })
	fallback_channels!: FallbackChannelsConfig | null;

	@Column("jsonb", {
		nullable: true,
		default: { enabled: false, max_per_subscriber_per_hour: 10, max_per_subscriber_per_day: 50 },
	})
	rate_limit!: RateLimitConfig | null;

	@ManyToOne(
		() => WebsiteEntity,
		(website) => website.projects,
	)
	@JoinColumn({ name: "website_id" })
	website!: Relation<WebsiteEntity>;

	@ManyToOne(
		() => UserEntity,
		(u) => u.id,
	)
	@JoinColumn({ name: "user_id" })
	user!: Relation<UserEntity>;

	@OneToMany(
		() => NotificationEntity,
		(notif) => notif.project,
		{
			nullable: true,
		},
	)
	notifications!: NotificationEntity[];

	@ManyToOne(
		() => TemplateCategoryEntity,
		(p) => p.project,
		{ nullable: true, onDelete: "SET NULL" },
	)
	@JoinColumn({ name: "category_id" })
	category!: Relation<TemplateCategoryEntity>;

	@OneToMany(
		() => PushSubscriptionEntity,
		(sub) => sub.project,
	)
	subscriptions!: PushSubscriptionEntity[];

	@BeforeInsert()
	setProjectId() {
		this.unique_id = helpers.RandomToken(12);
		if (!this.secret_key) this.secret_key = generateProjectSecretKey();
	}
}
