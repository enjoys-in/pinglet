import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	type Relation,
	UpdateDateColumn,
} from "typeorm";
import { ProjectEntity } from "./project.entity";

/**
 * One row per recorded session. The SDK (v0.0.3+) posts a session in chunks
 * (`session_id` + `chunk_index`); each chunk's events live in
 * session_recording_chunks and are merged in chunk order on replay. Rows from
 * older SDKs (no session_id) keep their events inline in `events`.
 * See migration 1766400300000-session-chunks.
 */
@Entity("session_recordings")
@Index("uq_session_recordings_project_session", ["project_id", "session_id"], { unique: true })
export class SessionRecordingEntity {
	@PrimaryGeneratedColumn("uuid")
	id!: string;

	@ManyToOne(() => ProjectEntity, (p) => p.unique_id, { onDelete: "CASCADE" })
	@JoinColumn({ name: "project_id", referencedColumnName: "unique_id" })
	project!: Relation<ProjectEntity>;

	@Column()
	@Index()
	project_id!: string;

	@Column()
	@Index()
	visitor_id!: string;

	/** SDK-generated id shared by every chunk of a session (null for legacy single-post rows). */
	@Column({ type: "varchar", length: 64, nullable: true })
	session_id!: string | null;

	/** Inline events for legacy rows; empty for chunked sessions (see chunks table). */
	@Column("jsonb")
	events!: Record<string, any>[];

	@Column({ type: "int", default: 0 })
	chunk_count!: number;

	/** Sum of stored chunk payload sizes (bytes), used to cap a session. */
	@Column({ type: "int", default: 0 })
	size_bytes!: number;

	/** rrweb timestamps (ms) of the first / last stored event. */
	@Column({ type: "bigint", nullable: true })
	first_event_at!: string | null;

	@Column({ type: "bigint", nullable: true })
	last_event_at!: string | null;

	@Column({ type: "int", default: 0 })
	duration_ms!: number;

	@Column({ nullable: true })
	page_url!: string;

	@Column({ nullable: true })
	user_agent!: string;

	@Column({ type: "int", default: 0 })
	event_count!: number;

	@CreateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
	created_at!: Date;

	/** Last time a chunk was appended. */
	@UpdateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
	updated_at!: Date;
}
