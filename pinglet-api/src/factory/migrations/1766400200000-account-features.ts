import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Account features:
 * - users.password_set_at: NULL = Google-created account that never chose a
 *   password (may set one without the current password). Existing rows are
 *   backfilled with created_at — we cannot tell old Google accounts from
 *   password accounts, and treating a password account as "no password" would
 *   let a hijacked session replace the password. Old Google users can still
 *   set one via "forgot password".
 * - users.email_verified_at: NULL for existing users (never verified).
 * - user_settings: notification preference flags; master switch defaults on.
 *
 * Guards with hasTable: on a fresh DEV database migrations run before
 * synchronize creates the tables, and synchronize then adds the columns itself.
 */
export class AccountFeatures1766400200000 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		if (await queryRunner.hasTable("users")) {
			const hadPasswordSetAt = await queryRunner.hasColumn("users", "password_set_at");
			await queryRunner.query(
				`ALTER TABLE users
				 ADD COLUMN IF NOT EXISTS password_set_at timestamp NULL DEFAULT NULL,
				 ADD COLUMN IF NOT EXISTS email_verified_at timestamp NULL DEFAULT NULL`,
			);
			if (!hadPasswordSetAt) {
				await queryRunner.query(
					`UPDATE users SET password_set_at = COALESCE(created_at, now())
					 WHERE password_set_at IS NULL`,
				);
			}
		}

		if (await queryRunner.hasTable("user_settings")) {
			await queryRunner.query(
				`ALTER TABLE user_settings
				 ADD COLUMN IF NOT EXISTS email_weekly_report boolean NOT NULL DEFAULT false,
				 ADD COLUMN IF NOT EXISTS email_on_quota_warning boolean NOT NULL DEFAULT true,
				 ADD COLUMN IF NOT EXISTS email_on_webhook_failure boolean NOT NULL DEFAULT true`,
			);
			await queryRunner.query(
				`ALTER TABLE user_settings
				 ALTER COLUMN is_notification_enabled SET DEFAULT true`,
			);
		}
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		if (await queryRunner.hasTable("user_settings")) {
			await queryRunner.query(
				`ALTER TABLE user_settings
				 DROP COLUMN IF EXISTS email_weekly_report,
				 DROP COLUMN IF EXISTS email_on_quota_warning,
				 DROP COLUMN IF EXISTS email_on_webhook_failure`,
			);
			await queryRunner.query(
				`ALTER TABLE user_settings
				 ALTER COLUMN is_notification_enabled SET DEFAULT false`,
			);
		}
		if (await queryRunner.hasTable("users")) {
			await queryRunner.query(
				`ALTER TABLE users
				 DROP COLUMN IF EXISTS password_set_at,
				 DROP COLUMN IF EXISTS email_verified_at`,
			);
		}
	}
}
