import { SessionRecordingChunkEntity } from "@/factory/entities/session-recording-chunk.entity";
import { SessionRecordingEntity } from "@/factory/entities/session-recording.entity";
import { InjectRepository } from "@/factory/typeorm";
import type { Repository } from "typeorm";

const isUuid = (v: unknown): v is string =>
	typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/** Limits for one stitched session (soft caps; chunks past them are dropped). */
export const SESSION_LIMITS = {
	/** rrweb events accepted per POST (unchanged from the single-post endpoint). */
	MAX_EVENTS_PER_CHUNK: 5000,
	/** The SDK flushes every 15s → 240 chunks ≈ 1h of continuous recording. */
	MAX_CHUNKS_PER_SESSION: 240,
	MAX_EVENTS_PER_SESSION: 50_000,
	/** Total stored payload per session (replay downloads all of it at once). */
	MAX_BYTES_PER_SESSION: 15 * 1024 * 1024,
	/** chunk_index must be below this. */
	MAX_CHUNK_INDEX: 10_000,
} as const;

export type ChunkIngestResult = "stored" | "duplicate" | "capped" | "rejected";

const LIST_COLUMNS: (keyof SessionRecordingEntity)[] = [
	"id",
	"project_id",
	"visitor_id",
	"session_id",
	"duration_ms",
	"page_url",
	"user_agent",
	"event_count",
	"chunk_count",
	"created_at",
	"updated_at",
];

function eventTimestampRange(events: Record<string, any>[]): { first: number | null; last: number | null } {
	let first: number | null = null;
	let last: number | null = null;
	for (const e of events) {
		const t = typeof e?.timestamp === "number" && Number.isFinite(e.timestamp) ? Math.trunc(e.timestamp) : null;
		if (t === null) continue;
		if (first === null || t < first) first = t;
		if (last === null || t > last) last = t;
	}
	return { first, last };
}

class SessionRecordingService {
	constructor(
		private readonly repo: Repository<SessionRecordingEntity>,
		private readonly chunkRepo: Repository<SessionRecordingChunkEntity>,
	) {}

	/** Legacy single-post recording (SDKs that don't send session_id). */
	async saveRecording(data: Partial<SessionRecordingEntity>) {
		const entity = this.repo.create(data);
		return this.repo.save(entity);
	}

	/**
	 * Appends one SDK chunk to the session's recording, creating the recording
	 * on first sight. Idempotent per (project, session_id, chunk_index): retries
	 * and duplicates are ignored, out-of-order chunks are fine (replay orders by
	 * chunk_index). The recording row is locked for the duration (ON CONFLICT DO
	 * UPDATE), so concurrent chunks of one session serialize and counters stay exact.
	 */
	async ingestChunk(input: {
		project_id: string;
		visitor_id: string;
		session_id: string;
		chunk_index: number;
		events: Record<string, any>[];
		page_url?: string | null;
		user_agent?: string | null;
	}): Promise<ChunkIngestResult> {
		return this.repo.manager.transaction(async (m) => {
			const rows: Array<{
				id: string;
				visitor_id: string;
				event_count: number;
				chunk_count: number;
				size_bytes: number;
			}> = await m.query(
				`INSERT INTO session_recordings
					(project_id, visitor_id, session_id, events, page_url, user_agent, event_count, duration_ms, chunk_count, size_bytes)
				 VALUES ($1, $2, $3, '[]'::jsonb, $4, $5, 0, 0, 0, 0)
				 ON CONFLICT (project_id, session_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
				 RETURNING id, visitor_id, event_count, chunk_count, size_bytes`,
				[input.project_id, input.visitor_id, input.session_id, input.page_url ?? null, input.user_agent ?? null],
			);
			const rec = rows[0];
			if (!rec) return "rejected";
			// A session belongs to one visitor; refuse chunks claiming someone else's session.
			if (rec.visitor_id !== input.visitor_id) return "rejected";

			const remainingEvents = SESSION_LIMITS.MAX_EVENTS_PER_SESSION - Number(rec.event_count);
			if (
				Number(rec.chunk_count) >= SESSION_LIMITS.MAX_CHUNKS_PER_SESSION ||
				remainingEvents <= 0 ||
				Number(rec.size_bytes) >= SESSION_LIMITS.MAX_BYTES_PER_SESSION
			) {
				return "capped";
			}

			const events = input.events.slice(0, Math.min(SESSION_LIMITS.MAX_EVENTS_PER_CHUNK, remainingEvents));
			const json = JSON.stringify(events);
			const bytes = Buffer.byteLength(json);
			if (Number(rec.size_bytes) + bytes > SESSION_LIMITS.MAX_BYTES_PER_SESSION) return "capped";

			const inserted: Array<{ chunk_index: number }> = await m.query(
				`INSERT INTO session_recording_chunks (recording_id, chunk_index, events, event_count, size_bytes)
				 VALUES ($1, $2, $3::jsonb, $4, $5)
				 ON CONFLICT (recording_id, chunk_index) DO NOTHING
				 RETURNING chunk_index`,
				[rec.id, input.chunk_index, json, events.length, bytes],
			);
			if (inserted.length === 0) return "duplicate";

			const { first, last } = eventTimestampRange(events);
			await m.query(
				`UPDATE session_recordings SET
					event_count = event_count + $2,
					chunk_count = chunk_count + 1,
					size_bytes = size_bytes + $3,
					first_event_at = LEAST(first_event_at, $4::bigint),
					last_event_at = GREATEST(last_event_at, $5::bigint),
					duration_ms = LEAST(
						COALESCE(GREATEST(last_event_at, $5::bigint) - LEAST(first_event_at, $4::bigint), 0),
						2147483647
					)::int,
					-- the landing page (chunk 0) wins; otherwise keep the first URL seen
					page_url = CASE WHEN $6::int = 0 AND $7::varchar IS NOT NULL THEN $7::varchar ELSE COALESCE(page_url, $7::varchar) END,
					updated_at = CURRENT_TIMESTAMP
				 WHERE id = $1`,
				[rec.id, events.length, bytes, first, last, input.chunk_index, input.page_url ?? null],
			);
			return "stored";
		});
	}

	/** One row per session (chunks are stitched into their recording). */
	async getRecordings(projectId: string, limit = 20, offset = 0) {
		return this.repo.find({
			where: { project_id: projectId },
			order: { created_at: "DESC" },
			select: LIST_COLUMNS,
			take: limit,
			skip: offset,
		});
	}

	async getRecordingById(id: string) {
		if (!isUuid(id)) return null;
		return this.repo.findOneBy({ id });
	}

	/**
	 * Recording with all events merged for replay: legacy inline events first,
	 * then every chunk in chunk_index order. Also reports gaps so the UI can warn
	 * about missing chunks (e.g. a lost chunk 0 means no full snapshot).
	 */
	async getRecordingForReplay(id: string) {
		const recording = await this.getRecordingById(id);
		if (!recording) return null;
		const chunks = await this.chunkRepo.find({
			where: { recording_id: recording.id },
			order: { chunk_index: "ASC" },
			select: ["chunk_index", "events"],
		});
		const events: Record<string, any>[] = Array.isArray(recording.events) ? [...recording.events] : [];
		for (const c of chunks) if (Array.isArray(c.events)) for (const e of c.events) events.push(e);

		const indices = chunks.map((c) => c.chunk_index);
		const maxIndex = indices.length ? indices[indices.length - 1] : -1;
		const present = new Set(indices);
		const missing: number[] = [];
		for (let i = 0; i <= maxIndex && missing.length < 50; i++) if (!present.has(i)) missing.push(i);

		return {
			...recording,
			events,
			event_count: events.length,
			chunks_received: chunks.length,
			missing_chunks: missing,
			// rrweb EventType.FullSnapshot = 2; the player can't render without one.
			has_full_snapshot: events.some((e) => e?.type === 2),
		};
	}

	/** Lightweight lookup (no rrweb events) used for ownership checks. */
	async getRecordingMeta(id: string) {
		if (!isUuid(id)) return null;
		return this.repo.findOne({ where: { id }, select: ["id", "project_id"] });
	}

	async getRecordingsByVisitor(projectId: string, visitorId: string) {
		return this.repo.find({
			where: { project_id: projectId, visitor_id: visitorId },
			order: { created_at: "DESC" },
			select: ["id", "project_id", "visitor_id", "session_id", "duration_ms", "page_url", "event_count", "chunk_count", "created_at"],
			take: 20,
		});
	}

	async getRecordingCount(projectId: string) {
		return this.repo.count({ where: { project_id: projectId } });
	}

	/** Chunks are removed by ON DELETE CASCADE. */
	async deleteRecording(id: string) {
		return this.repo.delete({ id });
	}
}

export const sessionRecordingService = new SessionRecordingService(
	InjectRepository(SessionRecordingEntity),
	InjectRepository(SessionRecordingChunkEntity),
);
