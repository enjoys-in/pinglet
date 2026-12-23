import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/**
 * SSRF guard for outbound requests to user-supplied URLs (webhooks, flow HTTP
 * nodes, …). Only http(s) URLs whose host resolves exclusively to public
 * addresses are allowed: loopback, private, CGNAT, link-local (incl. the
 * 169.254.169.254 cloud metadata endpoint), multicast, reserved and
 * documentation ranges are rejected for both IPv4 and IPv6.
 *
 * Residual risk: the address is re-resolved by fetch() after the check (DNS
 * rebinding window). Redirects are re-validated hop by hop in `safeFetch`.
 */

export class SsrfBlockedError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "SsrfBlockedError";
	}
}

// Separate lists: Node's BlockList matches IPv4 addresses against IPv6 rules too
// (via IPv4-mapped/compatible forms), so ::ffff:0:0/96 would otherwise block every IPv4.
const blockedV4 = new BlockList();
const blockedV6 = new BlockList();

// ── IPv4 ──
for (const [net, prefix] of [
	["0.0.0.0", 8], // "this" network
	["10.0.0.0", 8], // private
	["100.64.0.0", 10], // CGNAT
	["127.0.0.0", 8], // loopback
	["169.254.0.0", 16], // link-local + cloud metadata (169.254.169.254)
	["172.16.0.0", 12], // private
	["192.0.0.0", 24], // IETF protocol assignments
	["192.0.2.0", 24], // TEST-NET-1
	["192.88.99.0", 24], // 6to4 relay anycast
	["192.168.0.0", 16], // private
	["198.18.0.0", 15], // benchmarking
	["198.51.100.0", 24], // TEST-NET-2
	["203.0.113.0", 24], // TEST-NET-3
	["224.0.0.0", 4], // multicast
	["240.0.0.0", 4], // reserved + broadcast
] as const) {
	blockedV4.addSubnet(net, prefix, "ipv4");
}

// ── IPv6 ──
blockedV6.addAddress("::", "ipv6"); // unspecified
blockedV6.addAddress("::1", "ipv6"); // loopback
for (const [net, prefix] of [
	["::ffff:0:0", 96], // IPv4-mapped (e.g. ::ffff:127.0.0.1)
	["::", 96], // IPv4-compatible (deprecated)
	["64:ff9b::", 96], // NAT64 (embeds IPv4)
	["64:ff9b:1::", 48], // local-use NAT64
	["100::", 64], // discard-only
	["2001:db8::", 32], // documentation
	["2002::", 16], // 6to4 (embeds IPv4)
	["fc00::", 7], // unique local (incl. fd00:ec2::254 metadata)
	["fe80::", 10], // link-local
	["fec0::", 10], // site-local (deprecated)
	["ff00::", 8], // multicast
] as const) {
	blockedV6.addSubnet(net, prefix, "ipv6");
}

/** True when the IP literal is not a public unicast address. Non-IPs return true. */
export function isPrivateOrReservedIp(ip: string): boolean {
	const addr = ip.replace(/^\[|\]$/g, "").split("%")[0];
	const family = isIP(addr);
	if (family === 4) return blockedV4.check(addr, "ipv4");
	if (family === 6) return blockedV6.check(addr, "ipv6");
	return true;
}

/**
 * Validate a user-supplied outbound URL. Resolves the hostname (all records)
 * and rejects it if any address is private/reserved.
 * @throws SsrfBlockedError
 */
export async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
	let url: URL;
	try {
		url = new URL(rawUrl);
	} catch {
		throw new SsrfBlockedError("Invalid URL");
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		throw new SsrfBlockedError(`Protocol ${url.protocol} is not allowed`);
	}

	const host = url.hostname.replace(/^\[|\]$/g, "");
	if (!host) throw new SsrfBlockedError("Missing host");
	const lowered = host.toLowerCase();
	if (lowered === "localhost" || lowered.endsWith(".localhost")) {
		throw new SsrfBlockedError("Host is not allowed");
	}

	if (isIP(host)) {
		if (isPrivateOrReservedIp(host)) throw new SsrfBlockedError(`Address ${host} is not allowed`);
		return url;
	}

	let addresses: { address: string; family: number }[];
	try {
		addresses = await lookup(host, { all: true, verbatim: true });
	} catch {
		throw new SsrfBlockedError(`Could not resolve host ${host}`);
	}
	if (addresses.length === 0) throw new SsrfBlockedError(`Could not resolve host ${host}`);
	for (const { address } of addresses) {
		if (isPrivateOrReservedIp(address)) {
			throw new SsrfBlockedError(`Host ${host} resolves to a non-public address`);
		}
	}
	return url;
}

/**
 * fetch() for user-supplied URLs: validates the URL and every redirect hop.
 * @throws SsrfBlockedError when the target (or a redirect) is not allowed
 */
export async function safeFetch(
	rawUrl: string,
	init: RequestInit = {},
	maxRedirects = 3,
): Promise<Response> {
	let current = rawUrl;
	let options: RequestInit = { ...init, redirect: "manual" };
	for (let hop = 0; hop <= maxRedirects; hop++) {
		const url = await assertSafeOutboundUrl(current);
		const resp = await fetch(url, options);
		if (resp.status < 300 || resp.status >= 400 || resp.status === 304) return resp;
		const location = resp.headers.get("location");
		if (!location) return resp;
		current = new URL(location, url).href;
		// 303 (and historically 301/302 for POST) switch to GET without a body
		if (resp.status === 303 || ((resp.status === 301 || resp.status === 302) && options.method && options.method !== "GET")) {
			const { body: _body, ...rest } = options;
			options = { ...rest, method: "GET" };
		}
	}
	throw new SsrfBlockedError("Too many redirects");
}
