import crypto from "node:crypto";
import { isIP } from "node:net";
import { __CONFIG__ } from "@/app/config";
import type { NextFunction, Request, Response } from "express";

/**
 * The dashboard serves the API from its own origin (pinglet-dashboard
 * app/api/v1/[...path]/route.ts) so the session cookie is first-party there.
 * Every proxied request then reaches us from the dashboard server's IP, which
 * would make IP-keyed rate limits (login, password reset, …) shared by all users.
 *
 * The proxy forwards the real client IP in `x-pinglet-client-ip` together with
 * the shared `x-pinglet-proxy-secret`. Only when the secret matches do we adopt
 * that IP as `req.ip`; otherwise the headers are ignored, so callers cannot spoof
 * their address. Must run before any rate limiter.
 */
export const PROXY_SECRET_HEADER = "x-pinglet-proxy-secret";
export const CLIENT_IP_HEADER = "x-pinglet-client-ip";

function secretMatches(provided: string, expected: string): boolean {
	const a = Buffer.from(provided);
	const b = Buffer.from(expected);
	return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function trustDashboardProxy(req: Request, _res: Response, next: NextFunction) {
	const expected = __CONFIG__.SECRETS.DASHBOARD_PROXY_SECRET;
	const provided = req.headers[PROXY_SECRET_HEADER];
	const clientIp = req.headers[CLIENT_IP_HEADER];
	delete req.headers[PROXY_SECRET_HEADER];
	delete req.headers[CLIENT_IP_HEADER];

	if (
		expected &&
		typeof provided === "string" &&
		typeof clientIp === "string" &&
		isIP(clientIp.trim()) &&
		secretMatches(provided, expected)
	) {
		// req.ip is a prototype getter; shadow it on this request only.
		Object.defineProperty(req, "ip", { value: clientIp.trim(), configurable: true, enumerable: true });
	}
	next();
}
