import { softDeleteAccount } from "@/handlers/services/account-deletion.service";
import { clearVerificationToken, sendVerificationEmail } from "@/handlers/services/email-verification.service";
import {
	NOTIFICATION_PREFERENCE_KEYS,
	type NotificationPreferences,
	userService,
} from "@/handlers/services/users.service";
import utils from "@/utils";
import { clearSessionCookie, issueSessionCookie, revokeUserSessions } from "@/utils/helpers/auth-session";
import { HttpError, requireUserId, sendError } from "@/utils/helpers/ownership";
import { Cache } from "@/utils/services/redis/cacheService";
import type { Request, Response } from "express";

const NAME_MAX = 100;
const PASSWORD_MIN = 8;

/** Trims a name field; undefined = leave unchanged, "" = clear. */
function parseName(value: unknown, label: string): string | null | undefined {
	if (value === undefined) return undefined;
	if (value === null) return null;
	if (typeof value !== "string") throw new HttpError(400, `${label} must be a string`);
	const trimmed = value.trim();
	if (trimmed.length > NAME_MAX) throw new HttpError(400, `${label} must be at most ${NAME_MAX} characters`);
	return trimmed || null;
}

/**
 * Authenticated account management (mounted behind JwtAuth.validateUser).
 * Wrong-password errors are 400/403, never 401: the dashboard treats 401 as
 * "session gone" and redirects to the login page.
 */
class AccountController {
	/** PUT /account/profile { first_name?, last_name? } */
	async updateProfile(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const first_name = parseName(req.body?.first_name, "First name");
			const last_name = parseName(req.body?.last_name, "Last name");
			const patch: Record<string, string | null> = {};
			if (first_name !== undefined) patch.first_name = first_name;
			if (last_name !== undefined) patch.last_name = last_name;
			if (Object.keys(patch).length) await userService.updateUser(userId, patch as any);

			const user = await userService.getProfile(userId);
			if (!user) throw new HttpError(401, "Session expired");
			res.json({ message: "Profile updated", result: userService.toProfile(user), success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/**
	 * POST /account/password { currentPassword?, newPassword }
	 * currentPassword is required unless the account never chose a password
	 * (Google sign-up). Revokes all other sessions and re-issues the caller's cookie.
	 */
	async changePassword(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const { currentPassword, newPassword } = req.body ?? {};
			if (typeof newPassword !== "string" || newPassword.length < PASSWORD_MIN) {
				throw new HttpError(400, `New password must be at least ${PASSWORD_MIN} characters.`);
			}

			const user = await userService.getUserWithPassword(userId);
			if (!user || !user.is_active) throw new HttpError(401, "Session expired");

			if (user.password_set_at) {
				if (typeof currentPassword !== "string" || !currentPassword) {
					throw new HttpError(400, "Current password is required.");
				}
				const ok = await utils.ComparePassword(user.password, currentPassword);
				if (!ok) throw new HttpError(403, "Current password is incorrect.");
				if (await utils.ComparePassword(user.password, newPassword)) {
					throw new HttpError(400, "New password must be different from the current one.");
				}
			}

			await userService.setPasswordHash(userId, await utils.HashPassword(newPassword));
			await revokeUserSessions(userId);
			issueSessionCookie(res, { id: user.id, email: user.email });

			res
				.json({
					message: user.password_set_at ? "Password changed" : "Password set",
					result: { has_password: true },
					success: true,
				})
				.end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/** POST /account/logout-all — revokes every session, including this one. */
	async logoutAll(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			await revokeUserSessions(userId);
			clearSessionCookie(res);
			res.json({ message: "Signed out of all devices", result: null, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/**
	 * DELETE /account { password?, confirmEmail? }
	 * Accounts with a password must send it; password-less (Google) accounts
	 * must send their email address. A confirmEmail that is sent must match.
	 */
	async deleteAccount(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const { password, confirmEmail } = req.body ?? {};
			const user = await userService.getUserWithPassword(userId);
			if (!user || !user.is_active) throw new HttpError(401, "Session expired");

			const emailMatches =
				typeof confirmEmail === "string" &&
				confirmEmail.trim().toLowerCase() === user.email.toLowerCase();
			if (confirmEmail !== undefined && !emailMatches) {
				throw new HttpError(400, "The email address does not match your account.");
			}
			if (user.password_set_at) {
				if (typeof password !== "string" || !password) {
					throw new HttpError(400, "Enter your password to delete your account.");
				}
				if (!(await utils.ComparePassword(user.password, password))) {
					throw new HttpError(403, "Password is incorrect.");
				}
			} else if (!emailMatches) {
				throw new HttpError(400, "Type your email address to confirm.");
			}

			// Revoke first: if deletion then fails the user is merely signed out,
			// never a deleted account with still-valid sessions.
			await revokeUserSessions(userId);
			await softDeleteAccount(userId);
			await Promise.all([
				clearVerificationToken(user.email),
				Cache.cache.del(`reset-token:${user.email}`).catch(() => 0),
			]);
			clearSessionCookie(res);
			res.json({ message: "Account deleted", result: null, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/** GET /account/settings — notification preferences (row created on first read). */
	async getSettings(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const result = await userService.getSettings(userId);
			res.json({ message: "OK", result, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/** PUT /account/settings — partial update of the boolean preferences. */
	async updateSettings(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const body = req.body ?? {};
			const patch: Partial<NotificationPreferences> = {};
			for (const key of NOTIFICATION_PREFERENCE_KEYS) {
				if (body[key] === undefined) continue;
				if (typeof body[key] !== "boolean") throw new HttpError(400, `${key} must be a boolean`);
				patch[key] = body[key];
			}
			const result = await userService.updateSettings(userId, patch);
			res.json({ message: "Preferences saved", result, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}

	/** POST /account/resend-verification (rate limited in the route). */
	async resendVerification(req: Request, res: Response) {
		try {
			const userId = requireUserId(req.user?.id);
			const user = await userService.getProfile(userId);
			if (!user) throw new HttpError(401, "Session expired");
			if (user.email_verified_at) {
				res.json({ message: "Email already verified", result: { status: "already_verified" }, success: true }).end();
				return;
			}
			const sent = await sendVerificationEmail(user.email);
			if (!sent) throw new HttpError(503, "Could not send the verification email. Try again later.");
			res.json({ message: `Verification email sent to ${user.email}`, result: { status: "sent" }, success: true }).end();
		} catch (error) {
			sendError(res, error);
		}
	}
}

export default new AccountController();
