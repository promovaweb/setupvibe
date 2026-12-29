/**
 * Addresses of a tailnet when the DNS of the system does not know them.
 *
 * Another program may overwrite `/etc/resolv.conf` (dhcpcd and NetworkManager do),
 * and then a name ending in `.ts.net` is not found although Tailscale is up. In
 * that case the resolver of Tailscale is asked directly and the request goes to
 * the address it gives, with the same name in `Host` and in the TLS handshake:
 * the certificate is still checked against the name, not against the address.
 */
import { lookup, Resolver } from "node:dns/promises";

/** Resolver of MagicDNS, the same in every tailnet. */
const MAGIC_DNS = "100.100.100.100";
const LOOKUP_MS = 2000;

export interface TailnetDeps {
  /** Asks the system; rejects when the name is not found. */
  system?: (host: string) => Promise<unknown>;
  /** Asks Tailscale. */
  magic?: (host: string) => Promise<string[]>;
}

const askSystem = (host: string) => lookup(host);

function askMagic(host: string): Promise<string[]> {
  const resolver = new Resolver({ timeout: LOOKUP_MS, tries: 1 });
  resolver.setServers([MAGIC_DNS]);
  return resolver.resolve4(host);
}

/** 100.64.0.0/10, the range Tailscale gives to its machines. */
function isTailnetAddress(address: string): boolean {
  const parts = /^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(address);
  return parts !== null && Number(parts[1]) >= 64 && Number(parts[1]) <= 127;
}

/** Address to use in the place of a `.ts.net` name, or null when the system finds it or nobody does. */
export async function tailnetAddress(host: string, deps: TailnetDeps = {}): Promise<string | null> {
  if (!/\.ts\.net$/i.test(host)) return null;
  try {
    await (deps.system ?? askSystem)(host);
    return null;
  } catch {
    // An answer from outside the tailnet is not from Tailscale: the token would go to a stranger.
    const found = await (deps.magic ?? askMagic)(host).catch(() => []);
    return found.find(isTailnetAddress) ?? null;
  }
}

interface Target {
  headers: Record<string, string>;
  tls?: { rejectUnauthorized?: boolean; serverName?: string };
}

/** The same request, pointed at the address when only Tailscale knows the name. */
export async function throughTailnet<T extends Target>(url: string, init: T, deps: TailnetDeps = {}): Promise<{ url: string; init: T }> {
  const target = new URL(url);
  const { host, hostname } = target;
  const address = await tailnetAddress(hostname, deps);
  if (address === null) return { url, init };
  target.hostname = address;
  return { url: target.href, init: { ...init, headers: { ...init.headers, Host: host }, tls: { ...init.tls, serverName: hostname } } };
}
