import {
	Column,
	CreateDateColumn,
	Entity,
	JoinColumn,
	ManyToOne,
	PrimaryColumn,
	type Relation,
} from "typeorm";
import { SessionRecordingEntity } from "./session-recording.entity";

/**
 * One SDK chunk of a session recording. The composite primary key
 * (recording_id, chunk_index) makes chunk ingestion idempotent: a retried or
 * duplicated chunk is ignored. Replay concatenates chunks in chunk_index order.
 */
@Entity("session_recording_chunks")
export class SessionRecordingChunkEntity {
	@PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "pk_session_recording_chunks" })
	recording_id!: string;

	@PrimaryColumn({ type: "int", primaryKeyConstraintName: "pk_session_recording_chunks" })
	chunk_index!: number;

	@ManyToOne(() => SessionRecordingEntity, { onDelete: "CASCADE" })
	@JoinColumn({ name: "recording_id", foreignKeyConstraintName: "fk_session_recording_chunks_recording" })
	recording!: Relation<SessionRecordingEntity>;

	@Column("jsonb")
	events!: Record<string, any>[];

	@Column({ type: "int", default: 0 })
	event_count!: number;

	@Column({ type: "int", default: 0 })
	size_bytes!: number;

	@CreateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
	created_at!: Date;
}
