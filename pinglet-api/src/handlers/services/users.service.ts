import { UserSettingsEntity } from "@/factory/entities/user-settings.entity";
import { UserEntity } from "@/factory/entities/users.entity";
import { InjectRepository } from "@/factory/typeorm";
import type { DeepPartial, FindManyOptions, Repository } from "typeorm";

/** Shape returned by GET /auth/profile. */
export interface UserProfile {
	id: number;
	email: string;
	first_name: string | null;
	last_name: string | null;
	plan_type: string;
	created_at: Date;
	email_verified: boolean;
	email_verified_at: Date | null;
	has_password: boolean;
}

/** Editable notification preferences (user_settings columns). */
export const NOTIFICATION_PREFERENCE_KEYS = [
	"is_notification_enabled",
	"email_weekly_report",
	"email_on_quota_warning",
	"email_on_webhook_failure",
] as const;
export type NotificationPreferenceKey = (typeof NOTIFICATION_PREFERENCE_KEYS)[number];
export type NotificationPreferences = Record<NotificationPreferenceKey, boolean>;

class UserService {
	constructor(private readonly userRepo: Repository<UserEntity>) {
		this.userRepo = userRepo;
	}

	findUser(id: number): Promise<UserEntity | null>;
	findUser(email: string): Promise<UserEntity | null>;

	/**
	 * Finds a user by their id or email.
	 * @param payload The user id or email to search for.
	 * @returns A promise that resolves to the user if found, null otherwise.
	 */
	findUser(payload: number | string): Promise<UserEntity | null> {
		if (typeof payload === "number") {
			return this.userRepo.findOneBy({ id: payload });
		}
		return this.userRepo.findOneBy({ email: payload });
	}
	getUserBy(opts: FindManyOptions<UserEntity>) {
		return this.userRepo.findOne(opts);
	}
	getAllUsers() {
		return this.userRepo.find();
	}
	getAllUsersFilterBy(opts: FindManyOptions<UserEntity>) {
		return this.userRepo.find(opts);
	}
	deleteUser(id: number): Promise<any>;
	deleteUser(email: string): Promise<any>;
	deleteUser(payload: number | string): Promise<any> {
		if (typeof payload === "number") {
			return this.userRepo.softDelete({ id: payload });
		}
		return this.userRepo.softDelete({ email: payload });
	}
	createUser(user: DeepPartial<UserEntity>) {
		const newUser = this.userRepo.create(user);
		return this.userRepo.save(newUser);
	}
	exists(email: string): Promise<boolean> {
		return this.userRepo.exists({ where: { email } });
	}
	async updateUserPassword(
		email: string,
		newPassword: string,
	): Promise<UserEntity | null> {
		const user = await this.findUser(email);
		if (!user) {
			return null;
		}
		user.password = newPassword;
		return this.userRepo.save(user);
	}
	updateUser(id: number, data: Partial<UserEntity>) {
		return this.userRepo.update(id, data);
	}

	/** Columns needed for the profile response (never the password hash). */
	getProfile(id: number): Promise<UserEntity | null> {
		return this.userRepo.findOne({
			where: { id },
			select: {
				id: true,
				email: true,
				first_name: true,
				last_name: true,
				plan_type: true,
				created_at: true,
				is_active: true,
				email_verified_at: true,
				password_set_at: true,
			},
		});
	}

	toProfile(user: UserEntity): UserProfile {
		return {
			id: user.id,
			email: user.email,
			first_name: user.first_name ?? null,
			last_name: user.last_name ?? null,
			plan_type: user.plan_type,
			created_at: user.created_at,
			email_verified: !!user.email_verified_at,
			email_verified_at: user.email_verified_at ?? null,
			has_password: !!user.password_set_at,
		};
	}

	/** User row including the password hash (select: false by default). */
	getUserWithPassword(id: number): Promise<UserEntity | null> {
		return this.userRepo.findOne({
			where: { id },
			select: {
				id: true,
				email: true,
				password: true,
				password_set_at: true,
				is_active: true,
			},
		});
	}

	/** Stores a new password hash and records that the user chose it. */
	setPasswordHash(id: number, hash: string) {
		return this.userRepo.update(id, { password: hash, password_set_at: new Date() });
	}

	markEmailVerified(id: number) {
		return this.userRepo.update(id, { email_verified_at: new Date() });
	}

	// ── Notification preferences (user_settings, one row per user) ──

	private get settingsRepo(): Repository<UserSettingsEntity> {
		return this.userRepo.manager.getRepository(UserSettingsEntity);
	}

	private toPreferences(row: UserSettingsEntity): NotificationPreferences {
		return {
			is_notification_enabled: row.is_notification_enabled,
			email_weekly_report: row.email_weekly_report,
			email_on_quota_warning: row.email_on_quota_warning,
			email_on_webhook_failure: row.email_on_webhook_failure,
		};
	}

	/** Returns the user's preferences, creating the row with defaults on first read. */
	async getSettings(userId: number): Promise<NotificationPreferences> {
		const existing = await this.settingsRepo.findOne({ where: { id: userId } });
		if (existing) return this.toPreferences(existing);
		// ON CONFLICT DO NOTHING: two concurrent first reads must not fail.
		await this.settingsRepo
			.createQueryBuilder()
			.insert()
			.into(UserSettingsEntity)
			.values({ id: userId, user: { id: userId } })
			.orIgnore()
			.execute();
		const created = await this.settingsRepo.findOneOrFail({ where: { id: userId } });
		return this.toPreferences(created);
	}

	async updateSettings(
		userId: number,
		patch: Partial<NotificationPreferences>,
	): Promise<NotificationPreferences> {
		await this.getSettings(userId); // ensure the row exists
		if (Object.keys(patch).length > 0) {
			await this.settingsRepo.update({ id: userId }, patch);
		}
		return this.getSettings(userId);
	}
}

export const userService = new UserService(InjectRepository(UserEntity));
