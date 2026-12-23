import crypto from "node:crypto";
import { __CONFIG__ } from "@/app/config";
import { Logging } from "@/logs";
import helpers from "@/utils/helpers";
import { MailService } from "@/utils/services/mail/mailService";
import { Cache } from "@/utils/services/redis/cacheService";
import { userService } from "./users.service";

const VERIFY_TOKEN_PREFIX = "verify-email:";
const VERIFY_TOKEN_TTL = 24 * 60 * 60; // 24 hours

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest();
const keyFor = (email: string) => `${VERIFY_TOKEN_PREFIX}${email.toLowerCase()}`;

/**
 * The link uses /verify-email (not /auth/verify-email): the dashboard proxy
 * redirects signed-in users away from /auth/*, and most people click the link
 * while still signed in.
 */
function verificationUrl(token: string, email: string) {
	return `${__CONFIG__.APP.DASHBOARD_URL}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
}

/**
 * Issues a fresh single-use token (24h) and emails the link. Only a SHA-256
 * of the token is stored. Never throws: a missing/broken SMTP setup must not
 * break registration — the failure is logged and `false` returned.
 */
export async function sendVerificationEmail(email: string): Promise<boolean> {
	try {
		const token = helpers.GenerateToken();
		await Cache.cache.set(keyFor(email), sha256(token).toString("hex"), { EX: VERIFY_TOKEN_TTL });

		if (!__CONFIG__.SMTP_SETTINGS.SMTP_HOST) {
			Logging.dev(`[verify-email] SMTP is not configured; verification email for ${email} not sent`, "error");
			return false;
		}
		const url = verificationUrl(token, email);
		await MailService.createInstance().SendMail({
			to: email,
			subject: "Verify your email address",
			html: `
				<p>Hello,</p>
				<p>Please confirm that this is your email address for your Pinglet account:</p>
				<p><a href="${url}">Verify email address</a></p>
				<p>This link expires in 24 hours. If you did not create a Pinglet account, you can ignore this email.</p>
				<p>Thank you,</p>
				<p>The Pinglet Team - Powered by ENJOYS</p>
			`,
		});
		return true;
	} catch (error: any) {
		Logging.dev(`[verify-email] could not send verification email to ${email}: ${error?.message || error}`, "error");
		return false;
	}
}

export type VerifyResult = "verified" | "already_verified" | "invalid";

/** Checks the token (constant time), marks the user verified and burns the token. */
export async function verifyEmailToken(email: string, token: string): Promise<VerifyResult> {
	const key = keyFor(email);
	const stored = await Cache.cache.get(key);
	if (!stored) return "invalid";

	const expected = Buffer.from(stored, "hex");
	const actual = sha256(token);
	if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
		return "invalid";
	}

	const user = await userService.getUserBy({
		where: { email },
		select: { id: true, email: true, email_verified_at: true },
	});
	// Single use: burn the token whether or not the account still exists.
	await Cache.cache.del(key);
	if (!user) return "invalid";
	if (user.email_verified_at) return "already_verified";
	await userService.markEmailVerified(user.id);
	return "verified";
}

/** Drops any pending verification token (e.g. on account deletion). */
export async function clearVerificationToken(email: string) {
	await Cache.cache.del(keyFor(email)).catch(() => 0);
}
