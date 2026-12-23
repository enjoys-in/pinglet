import {
	Column,
	Entity,
	JoinColumn,
	OneToOne,
	PrimaryColumn,
	type Relation,
} from "typeorm";
import { UserEntity } from "./users.entity";

/** Per-user account preferences. `id` is the user's id (one row per user, created on first read). */
@Entity("user_settings")
export class UserSettingsEntity {
	@PrimaryColumn()
	id!: number;

	@OneToOne(
		() => UserEntity,
		(user) => user.settings,
	)
	@JoinColumn()
	user!: Relation<UserEntity>;

	/** Master switch for account emails/alerts. */
	@Column({ type: "boolean", default: true })
	is_notification_enabled!: boolean;

	/** Weekly analytics summary email. */
	@Column({ type: "boolean", default: false })
	email_weekly_report!: boolean;

	/** Email when a plan quota is close to its limit. */
	@Column({ type: "boolean", default: true })
	email_on_quota_warning!: boolean;

	/** Email when webhook deliveries keep failing. */
	@Column({ type: "boolean", default: true })
	email_on_webhook_failure!: boolean;
}
