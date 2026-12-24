import crypto from "node:crypto";
import { __CONFIG__ } from "@/app/config";
import { sendVerificationEmail, verifyEmailToken } from "@/handlers/services/email-verification.service";
import { userService } from "@/handlers/services/users.service";
import utils from "@/utils";
import helpers from "@/utils/helpers";
import { GoogleAuthProvider } from "@/app/modules/oauth2/provider/GoogleAuthProvider";
import type { GoogleAuthProviderResponse } from "@/utils/interfaces/provider.interface";
import { MailService } from "@/utils/services/mail/mailService";
import { Cache } from "@/utils/services/redis/cacheService";
import { clearSessionCookie, issueSessionCookie, revokeUserSessions } from "@/utils/helpers/auth-session";
import { Logging } from "@/logs";
import type { Request, Response } from "express";
const emailSvc = MailService.createInstance();
/**
 * Google sign-in provider, or null when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
 * are not set (the Google endpoints then answer 503 instead of sending users to
 * Google with fake credentials).
 */
const googleConfig = __CONFIG__.OAUTH.GOOGLE;
const googleProvider =
	googleConfig.CLIENT_ID && googleConfig.CLIENT_SECRET
		? new GoogleAuthProvider(googleConfig.CLIENT_ID, googleConfig.CLIENT_SECRET, googleConfig.CALLBACK_URL)
		: null;
if (!googleProvider) {
	Logging.dev("[auth] Google sign-in disabled: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set", "alert");
}

function googleUnavailable(res: Response): boolean {
	if (googleProvider) return false;
	res.status(503).json({ message: "Google sign-in is not configured", result: null, success: false }).end();
	return true;
}

const RESET_TOKEN_PREFIX = "reset-token:";
const RESET_TOKEN_TTL = 15 * 60; // 15 minutes
const OAUTH_STATE_COOKIE = "oauth_state";
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
class AuthController {
	async ResetPassword(req: Request, res: Response) {
		try {
			const { password, confirmPassword, token, email } = req.body;

			if (!password || !confirmPassword || password !== confirmPassword) {
				res.status(400).json({ message: "Passwords do not match or are invalid.", result: null, success: false });
				return;
			}

			if (typeof password !== "string" || password.length < 8) {
				res.status(400).json({ message: "Password must be at least 8 characters.", result: null, success: false });
				return;
			}

			if (!token || !email) {
				res.status(400).json({ message: "Invalid reset link.", result: null, success: false });
				return;
			}

			const storedToken = await Cache.cache.get(`${RESET_TOKEN_PREFIX}${email}`);
			if (!storedToken) {
				res.status(400).json({ message: "Invalid or expired token.", result: null, success: false });
				return;
			}

			// Timing-safe comparison to prevent timing attacks
			const tokenBuf = Buffer.from(String(token));
			const storedBuf = Buffer.from(storedToken);
			if (tokenBuf.length !== storedBuf.length || !crypto.timingSafeEqual(tokenBuf, storedBuf)) {
				res.status(400).json({ message: "Invalid or expired token.", result: null, success: false });
				return;
			}

			const user = await userService.getUserBy({
				where: { email: String(email) },
				select: { id: true, email: true },
			});
			if (!user) {
				res.status(400).json({ message: "Invalid or expired token.", result: null, success: false });
				return;
			}

			await userService.setPasswordHash(user.id, await utils.HashPassword(password));

			// Invalidate the token after successful reset
			await Cache.cache.del(`${RESET_TOKEN_PREFIX}${email}`);
			// Sign out every existing session: whoever knew the old password is locked out.
			await revokeUserSessions(user.id);

			res.json({
				result: null,
				success: true,
				message: "Password reset successfully.",
			});
		} catch (error: any) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}
	async ForgotPassword(req: Request, res: Response) {
		try {
			const email = req.body?.email as string;
			if (!email || typeof email !== "string") {
				res.status(400).json({ message: "Email is required", result: null, success: false });
				return;
			}

			// Always return same message to prevent user enumeration
			const successMsg = "If an account with that email exists, a reset link has been sent.";

			const is_user = await userService.exists(email);
			if (!is_user) {
				res.json({ message: successMsg, result: null, success: true });
				return;
			}

			const token = helpers.GenerateToken();
			await Cache.cache.set(`${RESET_TOKEN_PREFIX}${email}`, token, { EX: RESET_TOKEN_TTL });

			// The reset page lives on the dashboard, not the API.
			const resetUrl = `${__CONFIG__.APP.DASHBOARD_URL}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
			await emailSvc.SendMail({
				to: email,
				subject: "Reset Your Password",
				html: `
					<p>Hello,</p>
					<p>You have requested to reset your password. Click the link below to set a new password:</p>
					<p><a href="${resetUrl}">Reset Password</a></p>
					<p>This link expires in 15 minutes. If you did not request this, please ignore this email.</p>
					<p>Thank you,</p>
					<p>The Pinglet Team - Powered by ENJOYS</p>
				`,
			});

			res.json({ message: successMsg, result: null, success: true });
		} catch (error: any) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}

	async Login(req: Request, res: Response) {
		try {
			const email = req.body?.email;
			const password = req.body?.password;
			// Without this, a missing email becomes `where: { email: undefined }`,
			// which TypeORM drops — findOne would then return the FIRST user.
			if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
				res.status(400).json({ message: "Email and password are required", result: null, success: false }).end();
				return;
			}
			const is_user = await userService.getUserBy({
				where: {
					email,
				},
				select: {
					id: true,
					email: true,
					first_name: true,
					last_name: true,
					password: true,
				},
			});
			// Accounts created via Google have no password.
			if (!is_user || !is_user.password) {
				throw new Error("Invalid Credentials");
			}
			const isMatch = await utils.ComparePassword(
				is_user.password,
				password,
			);
			if (!isMatch) {
				throw new Error("Invalid Credentials");
			}
			const tokenBody = {
				id: is_user.id,
				email: is_user.email,
			};
			issueSessionCookie(res, tokenBody);

			res
				.json({
					message: "Logged In",
					result: {
						id: tokenBody.id,
						email: is_user.email,
						first_name: is_user.first_name,
						last_name: is_user.last_name,
					},
					success: true,
				})
				.end();
		} catch (error: any) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}
	async Register(req: Request, res: Response) {
		try {
			const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
			const password = req.body?.password;
			if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
				res.status(400).json({ message: "A valid email is required", result: null, success: false }).end();
				return;
			}
			if (typeof password !== "string" || password.length < 8) {
				res.status(400).json({ message: "Password must be at least 8 characters.", result: null, success: false }).end();
				return;
			}
			const is_user = await userService.exists(email);
			if (is_user) {
				throw new Error("Email already exists");
			}
			const createUser = await userService.createUser({
				email,
				password: await utils.HashPassword(password),
				password_set_at: new Date(),
			});
			const tokenBody = {
				id: createUser.id,
				email,
			};
			issueSessionCookie(res, tokenBody);
			// Fire-and-forget: never fails (logs instead) and must not delay or break sign-up.
			void sendVerificationEmail(email);

			res
				.json({
					message: "Logged In",
					result: {
						id: tokenBody.id,
						email: createUser.email,
						first_name: createUser.first_name || null,
						last_name: createUser.last_name || null,
					},
					success: true,
				})
				.end();
		} catch (error: any) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}
	/**
	 * Step 1 of Google sign-in: hand the client a Google consent URL.
	 * A random `state` is bound to an httpOnly cookie so the callback can
	 * reject forged/CSRF'd authorization responses. No user is authenticated
	 * here — identity is only established in Callback from a verified id_token.
	 */
	async GoogleLogin(req: Request, res: Response) {
		if (googleUnavailable(res)) return;
		try {
			const state = crypto.randomBytes(24).toString("hex");
			res.cookie(OAUTH_STATE_COOKIE, state, {
				httpOnly: true,
				maxAge: OAUTH_STATE_TTL_MS,
				secure: __CONFIG__.APP.APP_ENV !== "DEV",
				sameSite: "lax",
			});
			res
				.json({
					message: "Initiate Login",
					result: { redirect_uri: googleProvider!.getAuthUrl(state) },
					success: true,
				})
				.end();
		} catch (error: any) {
			res
				.json({
					message: error instanceof Error ? error.message : "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}
	/**
	 * Step 2 of Google sign-in: exchange the code, verify the id_token with
	 * Google's keys, then find-or-create the user and issue our session cookie.
	 */
	async Callback(req: Request, res: Response) {
		if (googleUnavailable(res)) return;
		try {
			const code = req.query?.code;
			const state = req.query?.state;
			if (!code || typeof code !== "string") {
				throw new Error("Auth Code not found");
			}
			const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
			res.clearCookie(OAUTH_STATE_COOKIE);
			if (!expectedState || typeof state !== "string" || state !== expectedState) {
				throw new Error("Invalid or expired login attempt. Please try again.");
			}
			const token = await googleProvider!.handleCallback<GoogleAuthProviderResponse>(code);
			if (!token?.id_token) {
				throw new Error("Google did not return an identity token");
			}
			const profile = await googleProvider!.verifyIdToken(
				token.id_token,
			);
			if (!profile.email_verified) {
				throw new Error("Your Google email address is not verified");
			}
			const email = profile.email.toLowerCase();
			const is_user = await userService.findUser(email);
			const tokenBody = {
				id: 0,
				email,
			};
			let first_name = profile.given_name || profile.name || null;
			let last_name = profile.family_name || null;
			if (is_user) {
				tokenBody.id = is_user.id;
				first_name = is_user.first_name ?? first_name;
				last_name = is_user.last_name ?? last_name;
				// Google verified this address (checked above).
				if (!is_user.email_verified_at) {
					await userService.markEmailVerified(is_user.id);
				}
			} else {
				const user = await userService.createUser({
					first_name: first_name ?? undefined,
					last_name: last_name ?? undefined,
					email,
					// OAuth-only account: random, never-disclosed password.
					// password_set_at stays NULL so the user may set a first password later.
					password: await utils.HashPassword(crypto.randomBytes(32).toString("hex")),
					email_verified_at: new Date(),
				});
				tokenBody.id = user.id;
			}

			issueSessionCookie(res, tokenBody);
			res
				.json({
					message: "OK",
					result: {
						id: tokenBody.id,
						email,
						first_name,
						last_name,
					},
					success: true,
				})
				.end();
		} catch (error: any) {
			res
				.json({
					message: error instanceof Error ? error.message : "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}
	/** POST /auth/verify-email { token, email } — public, single-use link token. */
	async VerifyEmail(req: Request, res: Response) {
		try {
			const token = req.body?.token;
			const email = req.body?.email;
			if (typeof token !== "string" || !token || token.length > 256 || typeof email !== "string" || !email || email.length > 255) {
				res.status(400).json({ message: "Invalid or expired verification link.", result: null, success: false }).end();
				return;
			}
			const outcome = await verifyEmailToken(email, token);
			if (outcome === "invalid") {
				res
					.status(400)
					.json({ message: "Invalid or expired verification link.", result: { status: "invalid" }, success: false })
					.end();
				return;
			}
			res
				.json({
					message: outcome === "verified" ? "Email verified." : "Email already verified.",
					result: { status: outcome },
					success: true,
				})
				.end();
		} catch (error: any) {
			Logging.dev(`[verify-email] ${error?.message || error}`, "error");
			res.status(500).json({ message: "Could not verify email", result: null, success: false }).end();
		}
	}
	async Logout(req: Request, res: Response) {
		try {
			// Must match the options used when setting it, or browsers keep the cookie.
			clearSessionCookie(res);
			res
				.json({
					message: "OK",
					result: null,
					success: true,
				})
				.end();
		} catch (error: any) {
			if (error instanceof Error) {
				res
					.json({ message: error.message, result: null, success: false })
					.end();
				return;
			}
			res
				.json({
					message: "Something went wrong",
					result: null,
					success: false,
				})
				.end();
		}
	}
}

export default new AuthController();
