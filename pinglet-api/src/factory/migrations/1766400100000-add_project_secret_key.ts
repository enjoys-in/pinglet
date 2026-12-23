import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Adds projects.secret_key (server-side key for POST /notifications/send) and
 * backfills every existing project with `pk_live_` + 48 hex chars.
 * Uses md5(random() || clock_timestamp()) so pgcrypto is not required.
 */
export class AddProjectSecretKey1766400100000 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE projects
			 ADD COLUMN IF NOT EXISTS secret_key varchar(64) NULL`,
		);
		await queryRunner.query(
			`UPDATE projects
			 SET secret_key = 'pk_live_' || substr(
				md5(random()::text || clock_timestamp()::text || id::text) ||
				md5(random()::text || clock_timestamp()::text || unique_id),
				1, 48)
			 WHERE secret_key IS NULL`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE projects
			 DROP COLUMN IF EXISTS secret_key`,
		);
	}
}
