import type { Request, Response } from "express";
import { createHash } from "node:crypto";
import { visitorActivityService } from "@handlers/services/visitor-activity.service";
import { SESSION_LIMITS, sessionRecordingService } from "@handlers/services/session-recording.service";
import { findOwnedProject } from "@/utils/helpers/ownership";

class ActivityController {
	/**
	 * POST /api/v1/track/activity — public endpoint for SDK to send activity events
	 */
	ingestActivity = async (req: Request, res: Response) => {
		try {
			const { project_id, visitor_id, events } = req.body;
			if (!project_id || !visitor_id || !Array.isArray(events)) {
				res.status(400).json({ message: "Missing project_id, visitor_id, or events", success: false });
				return;
			}

			const ua = req.headers["user-agent"] || "";
			const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";
			const ipStr = Array.isArray(ip) ? ip[0] : ip;
			const ipHash = createHash("sha256").update(ipStr).digest("hex").slice(0, 16);

			const records = events.slice(0, 50).map((evt: any) => ({
				project_id,
				visitor_id,
				event_type: evt.event_type || "custom",
				page_url: evt.page_url,
				page_title: evt.page_title,
				referrer: evt.referrer,
				duration_ms: evt.duration_ms || 0,
				metadata: evt.metadata,
				user_agent: ua,
				ip_hash: ipHash,
			}));

			await visitorActivityService.trackBatch(records);
			res.json({ message: "OK", success: true }).end();
		} catch (error) {
			res.json({ message: "Failed to track activity", success: false }).end();
		}
	};

	/**
	 * POST /api/v1/notifications/track/session — public endpoint for the SDK to save session recordings.
	 *
	 * SDK v0.0.3+ sends a session in chunks: every POST carries the same `session_id`
	 * plus an increasing `chunk_index` (only chunk 0 has the full rrweb snapshot).
	 * Chunks are stitched into one recording per (project, session_id); duplicates are
	 * ignored and out-of-order chunks are merged by chunk_index on replay.
	 * Requests without `session_id` (older SDKs) are stored as standalone recordings.
	 */
	ingestSession = async (req: Request, res: Response) => {
		try {
			const { project_id, visitor_id, events, page_url, duration_ms, session_id, chunk_index } = req.body ?? {};
			if (
				typeof project_id !== "string" || !project_id ||
				typeof visitor_id !== "string" || !visitor_id ||
				!Array.isArray(events)
			) {
				res.status(400).json({ message: "Missing required fields", success: false });
				return;
			}
			if (project_id.length > 255 || visitor_id.length > 255) {
				res.status(400).json({ message: "Invalid project_id or visitor_id", success: false });
				return;
			}
			const pageUrl = typeof page_url === "string" ? page_url.slice(0, 2048) : null;
			const userAgent = String(req.headers["user-agent"] || "").slice(0, 1024);

			if (session_id === undefined || session_id === null || session_id === "") {
				// Legacy (pre-chunking) SDK: one POST = one recording.
				await sessionRecordingService.saveRecording({
					project_id,
					visitor_id,
					events: events.slice(0, SESSION_LIMITS.MAX_EVENTS_PER_CHUNK), // cap at 5000 rrweb events
					duration_ms: Number.isFinite(Number(duration_ms)) ? Math.max(0, Math.min(Math.trunc(Number(duration_ms)), 2147483647)) : 0,
					page_url: pageUrl as string,
					user_agent: userAgent,
					event_count: Math.min(events.length, SESSION_LIMITS.MAX_EVENTS_PER_CHUNK),
				});
				res.json({ message: "OK", success: true }).end();
				return;
			}

			const index = chunk_index === undefined || chunk_index === null ? 0 : Number(chunk_index);
			if (
				typeof session_id !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(session_id) ||
				!Number.isInteger(index) || index < 0 || index >= SESSION_LIMITS.MAX_CHUNK_INDEX
			) {
				res.status(400).json({ message: "Invalid session_id or chunk_index", success: false });
				return;
			}

			const status = await sessionRecordingService.ingestChunk({
				project_id,
				visitor_id,
				session_id,
				chunk_index: index,
				events,
				page_url: pageUrl,
				user_agent: userAgent,
			});
			if (status === "rejected") {
				res.status(409).json({ message: "Session belongs to another visitor", success: false });
				return;
			}
			// "duplicate" and "capped" are acknowledged so the SDK doesn't retry.
			res.json({ message: "OK", success: true, result: { status } }).end();
		} catch (error) {
			res.json({ message: "Failed to save session", success: false }).end();
		}
	};

	/**
	 * GET /activity/stats?projectId=xxx — protected, get activity stats
	 */
	getActivityStats = async (req: Request, res: Response) => {
		try {
			let projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
			if (!projectId) {
				res.status(400).json({ message: "Missing projectId", success: false });
				return;
			}
			// Owner check; continue with the canonical unique_id (callers may pass the numeric id).
			const owned = await findOwnedProject(projectId, req.user?.id, { select: { id: true, unique_id: true } });
			if (!owned) {
				res.status(404).json({ message: "Project not found", success: false });
				return;
			}
			projectId = owned.unique_id;

			const [stats, topPages, avgDuration, uniqueVisitors] = await Promise.all([
				visitorActivityService.getActivityStats(projectId),
				visitorActivityService.getTopPages(projectId),
				visitorActivityService.getAvgSessionDuration(projectId),
				visitorActivityService.getUniqueVisitors(projectId, new Date(Date.now() - 7 * 86400_000)),
			]);

			res.json({
				message: "OK",
				success: true,
				result: { stats, topPages, avgDuration, uniqueVisitors },
			});
		} catch (error) {
			res.json({ message: "Failed to get stats", success: false }).end();
		}
	};

	/**
	 * GET /activity/events?projectId=xxx&limit=50&offset=0
	 */
	getActivityEvents = async (req: Request, res: Response) => {
		try {
			let projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
			const limit = Math.min(Number(req.query.limit) || 50, 100);
			const offset = Number(req.query.offset) || 0;
			if (!projectId) {
				res.status(400).json({ message: "Missing projectId", success: false });
				return;
			}
			// Owner check; continue with the canonical unique_id (callers may pass the numeric id).
			const owned = await findOwnedProject(projectId, req.user?.id, { select: { id: true, unique_id: true } });
			if (!owned) {
				res.status(404).json({ message: "Project not found", success: false });
				return;
			}
			projectId = owned.unique_id;

			const events = await visitorActivityService.getActivityByProject(projectId, limit, offset);
			res.json({ message: "OK", success: true, result: events });
		} catch (error) {
			res.json({ message: "Failed to get events", success: false }).end();
		}
	};

	/**
	 * GET /activity/visitor?projectId=xxx&visitorId=yyy
	 */
	getVisitorActivity = async (req: Request, res: Response) => {
		try {
			let projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
			const visitorId = typeof req.query.visitorId === "string" ? req.query.visitorId : "";
			if (!projectId || !visitorId) {
				res.status(400).json({ message: "Missing projectId or visitorId", success: false });
				return;
			}
			// Owner check; continue with the canonical unique_id (callers may pass the numeric id).
			const owned = await findOwnedProject(projectId, req.user?.id, { select: { id: true, unique_id: true } });
			if (!owned) {
				res.status(404).json({ message: "Project not found", success: false });
				return;
			}
			projectId = owned.unique_id;

			const events = await visitorActivityService.getActivityByVisitor(projectId, visitorId);
			res.json({ message: "OK", success: true, result: events });
		} catch (error) {
			res.json({ message: "Failed to get visitor activity", success: false }).end();
		}
	};

	/**
	 * GET /sessions?projectId=xxx
	 */
	getSessionRecordings = async (req: Request, res: Response) => {
		try {
			let projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
			const limit = Math.min(Math.max(Math.trunc(Number(req.query.limit)) || 20, 1), 50);
			const offset = Math.max(Math.trunc(Number(req.query.offset)) || 0, 0);
			if (!projectId) {
				res.status(400).json({ message: "Missing projectId", success: false });
				return;
			}
			// Owner check; continue with the canonical unique_id (callers may pass the numeric id).
			const owned = await findOwnedProject(projectId, req.user?.id, { select: { id: true, unique_id: true } });
			if (!owned) {
				res.status(404).json({ message: "Project not found", success: false });
				return;
			}
			projectId = owned.unique_id;

			const [recordings, count] = await Promise.all([
				sessionRecordingService.getRecordings(projectId, limit, offset),
				sessionRecordingService.getRecordingCount(projectId),
			]);
			res.json({ message: "OK", success: true, result: { recordings, total: count } });
		} catch (error) {
			res.json({ message: "Failed to get recordings", success: false }).end();
		}
	};

	/**
	 * GET /sessions/:id — get full session recording for replay
	 */
	getSessionRecording = async (req: Request, res: Response) => {
		try {
			// Owner check first (cheap meta lookup): the recording's project must belong to the caller.
			const meta = await sessionRecordingService.getRecordingMeta(req.params.id);
			if (!meta || !(await findOwnedProject(meta.project_id, req.user?.id, { select: { id: true } }))) {
				res.status(404).json({ message: "Recording not found", success: false });
				return;
			}
			// Merged events of every stitched chunk, in chunk_index order.
			const recording = await sessionRecordingService.getRecordingForReplay(meta.id);
			if (!recording) {
				res.status(404).json({ message: "Recording not found", success: false });
				return;
			}
			res.json({ message: "OK", success: true, result: recording });
		} catch (error) {
			res.json({ message: "Failed to get recording", success: false }).end();
		}
	};

	/**
	 * DELETE /sessions/:id — delete a session recording
	 */
	deleteSessionRecording = async (req: Request, res: Response) => {
		try {
			const recording = await sessionRecordingService.getRecordingMeta(req.params.id);
			if (!recording || !(await findOwnedProject(recording.project_id, req.user?.id, { select: { id: true } }))) {
				res.status(404).json({ message: "Recording not found", success: false });
				return;
			}
			await sessionRecordingService.deleteRecording(recording.id);
			res.json({ message: "OK", success: true });
		} catch (error) {
			res.json({ message: "Failed to delete recording", success: false }).end();
		}
	};
}

export default new ActivityController();
