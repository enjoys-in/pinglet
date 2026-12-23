import { __CONFIG__ } from "@/app/config";
import { userService } from "@/handlers/services/users.service";
import { isSessionRevoked } from "@/utils/helpers/auth-session";
import type { IUser } from "@/utils/interfaces/user.interface";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

type DecodedToken = IUser & { iat?: number; exp?: number };

class AuthError extends Error {}

/**
 * Reads the session token (cookie, or `Authorization: JWT <token>` / raw token
 * header for server-side calls), verifies it and applies session revocation.
 * Throws AuthError with a user-facing message on failure.
 */
async function authenticate(req: Request): Promise<DecodedToken> {
	const authHeader =
		req.cookies?.access_token || (req.headers.authorization as string) || null;
	if (!authHeader) throw new AuthError("Authorization header is missing");

	const token = String(authHeader).replace("JWT ", "");
	if (!token) throw new AuthError("Authorization Token is missing");

	let decoded: DecodedToken;
	try {
		decoded = jwt.verify(token, __CONFIG__.SECRETS.JWT_SECRET_TOKEN) as DecodedToken;
	} catch (error: any) {
		throw new AuthError(error?.name === "TokenExpiredError" ? "Session expired" : "Invalid Token");
	}
	if (!decoded || typeof decoded !== "object" || typeof decoded.id !== "number") {
		throw new AuthError("Invalid Token");
	}
	// Signed out everywhere / password changed / account deleted after this token was issued.
	if (await isSessionRevoked(decoded.id, decoded.iat)) {
		throw new AuthError("Session expired");
	}
	return decoded;
}

export class JwtAuth {
	/**
	 * Validates the user's session token and sets `req.user`.
	 * Responds 401 so the dashboard can detect an expired/missing session.
	 */
	static async validateUser(req: Request, res: Response, next: NextFunction) {
		try {
			req.user = await authenticate(req);
		} catch (error: any) {
			const message = error instanceof AuthError ? error.message : "Invalid Token";
			res.status(401).json({ message, result: null, success: false }).end();
			return;
		}
		next();
	}

	/**
	 * GET /auth/profile — session check that returns the current user row.
	 * 401 when the token is missing/invalid/revoked or the account no longer exists.
	 */
	static async Me(req: Request, res: Response) {
		try {
			const decoded = await authenticate(req);
			const user = await userService.getProfile(decoded.id);
			if (!user || !user.is_active) {
				res.status(401).json({ message: "Session expired", result: null, success: false }).end();
				return;
			}
			res
				.json({
					message: "Validated Token",
					result: userService.toProfile(user),
					success: true,
				})
				.end();
		} catch (error: any) {
			if (error instanceof AuthError) {
				res.status(401).json({ message: error.message, result: null, success: false }).end();
				return;
			}
			res
				.status(500)
				.json({ message: "Could not load profile", result: null, success: false })
				.end();
		}
	}
}
