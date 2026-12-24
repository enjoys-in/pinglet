import { AbstractOAuth2Provider } from "../abstract";

import { google } from "googleapis";
import type { ID_TOKEN } from "@/utils/interfaces/provider.interface";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

export class GoogleAuthProvider extends AbstractOAuth2Provider {
	private client() {
		return new google.auth.OAuth2(
			this.clientId,
			this.clientSecret,
			this.redirectUri,
		);
	}

	getAuthUrl(state?: string): string {
		const scopes = [
			"openid",
			"https://www.googleapis.com/auth/userinfo.profile",
			"https://www.googleapis.com/auth/userinfo.email",
		];
		return this.client().generateAuthUrl({
			access_type: "offline",
			scope: scopes,
			prompt: "select_account",
			...(state ? { state } : {}),
		});
	}

	async handleCallback<T>(code: string): Promise<T> {
		// Google's token endpoint expects application/x-www-form-urlencoded.
		const response = await fetch(GOOGLE_TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				client_id: this.clientId,
				client_secret: this.clientSecret,
				code,
				redirect_uri: this.redirectUri,
				grant_type: "authorization_code",
			}),
		});
		const data = await response.json();
		if (!response.ok) {
			throw new Error(
				data?.error_description || data?.error || "Google token exchange failed",
			);
		}
		return data as T;
	}

	/**
	 * Verifies the id_token signature, issuer, audience and expiry against
	 * Google's public keys and returns its payload. Never trust a decoded but
	 * unverified token.
	 */
	async verifyIdToken(idToken: string): Promise<ID_TOKEN> {
		const ticket = await this.client().verifyIdToken({
			idToken,
			audience: this.clientId,
		});
		const payload = ticket.getPayload();
		if (!payload?.email) {
			throw new Error("Google account has no email");
		}
		return payload as unknown as ID_TOKEN;
	}

	async refreshToken<T>(refresh_token: string): Promise<T> {
		const response = await fetch(GOOGLE_TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				client_id: this.clientId,
				client_secret: this.clientSecret,
				refresh_token,
				grant_type: "refresh_token",
			}),
		});
		const data = await response.json();
		return data as T;
	}
}
