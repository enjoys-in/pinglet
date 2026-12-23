import { ProjectEntity } from "@/factory/entities/project.entity";
import type { WebsiteEntity } from "@/factory/entities/website.entity";
import { InjectRepository } from "@/factory/typeorm";
import type { Response } from "express";
import type { FindOptionsRelations, FindOptionsSelect, FindOptionsWhere } from "typeorm";

/**
 * Error carrying an HTTP status. Controllers catch it via `sendError`.
 * Ownership failures deliberately use 404 so a caller cannot tell
 * "exists but belongs to someone else" apart from "does not exist".
 */
export class HttpError extends Error {
	constructor(
		public readonly status: number,
		message: string,
	) {
		super(message);
		this.name = "HttpError";
	}
}

export class NotFoundError extends HttpError {
	constructor(message = "Not found") {
		super(404, message);
	}
}

/** Throws 401 if the request has no authenticated user id. */
export function requireUserId(userId: number | undefined | null): number {
	if (typeof userId !== "number" || !Number.isFinite(userId)) {
		throw new HttpError(401, "Unauthorized");
	}
	return userId;
}

/** Writes a JSON error response for HttpError (status preserved) or any other error. */
export function sendError(res: Response, error: unknown, fallbackStatus?: number) {
	if (error instanceof HttpError) {
		res.status(error.status).json({ message: error.message, result: null, success: false }).end();
		return;
	}
	const r = fallbackStatus ? res.status(fallbackStatus) : res;
	if (error instanceof Error) {
		r.json({ message: error.message, result: null, success: false }).end();
		return;
	}
	r.json({ message: "Something went wrong", result: null, success: false }).end();
}

/** Parses a strictly positive integer id (e.g. a route param); returns null otherwise. */
export function parseIntId(value: unknown): number | null {
	if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 ? value : null;
	if (typeof value !== "string" || !/^\d{1,15}$/.test(value)) return null;
	const n = Number(value);
	return n > 0 ? n : null;
}

/** True for a non-empty string (guards against TypeORM dropping `undefined` where-keys). */
export function isNonEmptyString(v: unknown): v is string {
	return typeof v === "string" && v.length > 0;
}

type ProjectLookupOptions = {
	select?: FindOptionsSelect<ProjectEntity>;
	relations?: FindOptionsRelations<ProjectEntity>;
};

/**
 * Finds a project owned by `userId` by numeric id OR unique_id.
 * Never builds a where clause from undefined values.
 */
export async function findOwnedProject(
	projectIdOrUniqueId: unknown,
	userId: number | undefined | null,
	opts: ProjectLookupOptions = {},
): Promise<ProjectEntity | null> {
	if (typeof userId !== "number") return null;
	const raw =
		typeof projectIdOrUniqueId === "number" ? String(projectIdOrUniqueId) : projectIdOrUniqueId;
	if (!isNonEmptyString(raw) || raw.length > 255) return null;

	const owner = { user: { id: userId } } as const;
	const where: FindOptionsWhere<ProjectEntity>[] = [{ unique_id: raw, ...owner }];
	const numericId = parseIntId(raw);
	if (numericId !== null) where.push({ id: numericId, ...owner });

	return InjectRepository(ProjectEntity).findOne({
		where,
		...(opts.select ? { select: opts.select } : {}),
		...(opts.relations ? { relations: opts.relations } : {}),
	});
}

/** Like findOwnedProject, but throws NotFoundError (404) when missing / not owned. */
export async function assertProjectOwner(
	projectIdOrUniqueId: unknown,
	userId: number | undefined | null,
	opts: ProjectLookupOptions = {},
): Promise<ProjectEntity> {
	const project = await findOwnedProject(projectIdOrUniqueId, userId, opts);
	if (!project) throw new NotFoundError("Project not found");
	return project;
}

/** unique_ids of every project owned by the user (for IN (...) scoping). */
export async function getOwnedProjectUniqueIds(userId: number): Promise<string[]> {
	const rows = await InjectRepository(ProjectEntity).find({
		where: { user: { id: userId } },
		select: { id: true, unique_id: true },
	});
	return rows.map((r) => r.unique_id);
}

/**
 * Copies only the allowed keys from `body` (and drops undefined values).
 * Use on every create/update so clients can never set id, unique_id, user, …
 */
export function pick<T extends Record<string, any>, K extends string>(
	body: unknown,
	allowed: readonly K[],
): Partial<Record<K, any>> & Partial<T> {
	const out: Record<string, any> = {};
	if (!body || typeof body !== "object") return out as any;
	for (const k of allowed) {
		const v = (body as Record<string, any>)[k];
		if (v !== undefined) out[k] = v;
	}
	return out as any;
}

/** Removes the VAPID private key from a website (or a project's website relation). */
export function stripWebsiteSecrets<W extends Partial<WebsiteEntity> | null | undefined>(website: W): W {
	if (!website || typeof website !== "object") return website;
	const pid = (website as any).pinglet_id;
	if (pid && typeof pid === "object") {
		return { ...website, pinglet_id: { publicKey: pid.publicKey } } as W;
	}
	return website;
}
