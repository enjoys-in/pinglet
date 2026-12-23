import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * - notification_logs.created_at (the flusher has always set it; the column was missing)
 * - notifications.total_dismissed / total_delivered / total_queued counters
 *   (those lifecycle events were counted in Redis but dropped by the flusher upsert)
 * - make sure the event enum knows every analytics event
 * - clean non-numeric triggered_at values (they break CAST(triggered_at AS BIGINT))
 */
export class AddNotificationLogTracking1766400000000 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE notification_logs
			 ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP`,
		);
		await queryRunner.query(
			`ALTER TABLE notifications
			 ADD COLUMN IF NOT EXISTS total_dismissed int NOT NULL DEFAULT 0,
			 ADD COLUMN IF NOT EXISTS total_delivered int NOT NULL DEFAULT 0,
			 ADD COLUMN IF NOT EXISTS total_queued int NOT NULL DEFAULT 0`,
		);
		// ALTER TYPE … ADD VALUE inside a transaction needs PostgreSQL >= 12; on older
		// servers the inner block swallows the error and the existing enum is kept.
		await queryRunner.query(
			`DO $$
			 DECLARE v text;
			 BEGIN
			   IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_logs_event_enum') THEN
			     FOREACH v IN ARRAY ARRAY[
			       'notification.request','notification.sent','notification.failed',
			       'notification.clicked','notification.closed','notification.dropped',
			       'notification.queued','notification.delivered','notification.dismissed'
			     ] LOOP
			       BEGIN
			         EXECUTE format('ALTER TYPE notification_logs_event_enum ADD VALUE IF NOT EXISTS %L', v);
			       EXCEPTION WHEN others THEN
			         RAISE NOTICE 'could not add enum value %: %', v, SQLERRM;
			       END;
			     END LOOP;
			   END IF;
			 END $$`,
		);
		await queryRunner.query(
			`UPDATE notification_logs
			 SET triggered_at = NULL
			 WHERE triggered_at IS NOT NULL AND triggered_at !~ '^[0-9]{1,15}$'`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE notifications
			 DROP COLUMN IF EXISTS total_dismissed,
			 DROP COLUMN IF EXISTS total_delivered,
			 DROP COLUMN IF EXISTS total_queued`,
		);
		await queryRunner.query(
			`ALTER TABLE notification_logs DROP COLUMN IF EXISTS created_at`,
		);
		// Enum values cannot be removed in PostgreSQL; the triggered_at cleanup is not reversible.
	}
}
