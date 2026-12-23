import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Session replay stitching.
 *
 * The SDK (v0.0.3) posts one session as several chunks that share a
 * `session_id` (+ `chunk_index`; only chunk 0 holds the full rrweb snapshot).
 * Previously every chunk became its own recording. Now:
 *  - session_recordings gets session_id (+ counters) and is unique per
 *    (project_id, session_id); legacy rows keep session_id NULL (NULLs never
 *    collide in a unique index) and their inline `events`.
 *  - session_recording_chunks stores each chunk once (PK recording_id +
 *    chunk_index => duplicates are ignored), merged in order on replay.
 *
 * Constraint/index names match the entity decorators so `synchronize` (DEV)
 * sees no drift.
 */
export class SessionChunks1766400300000 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE session_recordings
			 ADD COLUMN IF NOT EXISTS session_id varchar(64) NULL,
			 ADD COLUMN IF NOT EXISTS chunk_count integer NOT NULL DEFAULT 0,
			 ADD COLUMN IF NOT EXISTS size_bytes integer NOT NULL DEFAULT 0,
			 ADD COLUMN IF NOT EXISTS first_event_at bigint NULL,
			 ADD COLUMN IF NOT EXISTS last_event_at bigint NULL,
			 ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP`,
		);
		await queryRunner.query(
			`CREATE UNIQUE INDEX IF NOT EXISTS "uq_session_recordings_project_session"
			 ON session_recordings (project_id, session_id)`,
		);
		await queryRunner.query(
			`CREATE TABLE IF NOT EXISTS session_recording_chunks (
				recording_id uuid NOT NULL,
				chunk_index integer NOT NULL,
				events jsonb NOT NULL,
				event_count integer NOT NULL DEFAULT 0,
				size_bytes integer NOT NULL DEFAULT 0,
				created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
				CONSTRAINT "pk_session_recording_chunks" PRIMARY KEY (recording_id, chunk_index),
				CONSTRAINT "fk_session_recording_chunks_recording" FOREIGN KEY (recording_id)
					REFERENCES session_recordings (id) ON DELETE CASCADE
			)`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE IF EXISTS session_recording_chunks`);
		await queryRunner.query(`DROP INDEX IF EXISTS "uq_session_recordings_project_session"`);
		await queryRunner.query(
			`ALTER TABLE session_recordings
			 DROP COLUMN IF EXISTS updated_at,
			 DROP COLUMN IF EXISTS last_event_at,
			 DROP COLUMN IF EXISTS first_event_at,
			 DROP COLUMN IF EXISTS size_bytes,
			 DROP COLUMN IF EXISTS chunk_count,
			 DROP COLUMN IF EXISTS session_id`,
		);
	}
}
