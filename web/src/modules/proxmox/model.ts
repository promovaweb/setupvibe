/**
 * Rules of the Proxmox module that need no screen (spec 0090): what the form
 * accepts, which power actions a guest takes in its state and how a state
 * reads. The rules mirror the ones of the command (`shared/proxmox/`), which
 * has the last word: here they only spare a trip to the service.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import type { ProxmoxConnection, ProxmoxGuest, ProxmoxNewConnection } from "../../lib/types.ts";

export type GuestAction = "start" | "shutdown" | "reboot" | "suspend" | "resume" | "stop";

/** A guest with the connection it came from: the list joins the guests of every server. */
export type GuestRow = ProxmoxGuest & { connection: string };

export const guestRows = (connections: readonly ProxmoxConnection[]): GuestRow[] =>
  connections.flatMap((connection) => connection.guests.map((guest) => ({ ...guest, connection: connection.name })));

export const guestHref = (connection: string, vmid: number) => `/proxmox/${encodeURIComponent(connection)}/guests/${vmid}`;

/** The actions that make sense now; a template and a guest whose node does not answer take none. */
export function actionsFor(guest: Pick<ProxmoxGuest, "type" | "status" | "template">): GuestAction[] {
  if (guest.template) return [];
  switch (guest.status) {
    case "running":
      return guest.type === "vm" ? ["shutdown", "reboot", "suspend", "stop"] : ["shutdown", "reboot", "stop"];
    case "stopped":
      return ["start"];
    case "paused":
      return guest.type === "vm" ? ["resume", "stop"] : ["stop"];
    case "suspended":
      return guest.type === "vm" ? ["resume"] : ["start"];
    default:
      return [];
  }
}

const GUEST_STATES = ["running", "stopped", "paused", "suspended", "unknown"] as const;

/** Message key of the state of a guest; a state this version does not know reads as unknown. */
export const guestStateKey = (status: string) => `pve.state.${(GUEST_STATES as readonly string[]).includes(status) ? status : "unknown"}`;
export const guestTone = (status: string): Tone => (status === "running" ? "ok" : status === "paused" || status === "suspended" ? "warn" : "off");

const FAILURES = ["unauthorized", "forbidden", "tls", "unreachable", "timeout", "not-found", "unexpected-response", "permission", "credentials"];

/** Message key of why a server could not be read. */
export const failureKey = (kind: unknown) => `pve.err.${typeof kind === "string" && FAILURES.includes(kind) ? kind : "other"}`;

/** The system as people know it: Proxmox names the ones of a VM by a code, such as "l26" and "win11". */
export function osLabel(os: string | null): string | null {
  if (!os) return null;
  if (/^l2\d$/.test(os)) return "Linux";
  if (/^(win|w2k|wxp|wvista)/.test(os)) return "Windows";
  return os === "other" ? null : os;
}

/** Part of a whole as 0 to 100, or undefined when Proxmox did not measure one of the two. */
export function share(used: number | null, total: number | null): number | undefined {
  return used === null || !total ? undefined : (used / total) * 100;
}

export interface ConnectionValues {
  name: string;
  mode: "api" | "local";
  url: string;
  tokenId: string;
  tokenSecret: string;
  insecure: boolean;
}

export type ConnectionField = "name" | "url" | "tokenId" | "tokenSecret";
export type ConnectionErrors = Partial<Record<ConnectionField, string>>;

const NAME = /^[a-z0-9][a-z0-9-]{0,31}$/;
const TOKEN_ID = /^[^\s:/!=]{1,60}@[A-Za-z][\w.-]*![A-Za-z][\w.-]*$/;
const TOKEN_SECRET = /^[\x21-\x7e]+$/;

function urlError(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "pve.e.url";
  }
  if (url.protocol !== "https:" || !url.hostname) return "pve.e.url";
  return url.username || url.password || url.pathname !== "/" || url.search || url.hash ? "pve.e.urlExtra" : undefined;
}

/** Message key of what is wrong in each field; empty when the form can go. */
export function validateConnection(values: ConnectionValues): ConnectionErrors {
  const errors: ConnectionErrors = {};
  if (!NAME.test(values.name.trim())) errors.name = "pve.e.name";
  if (values.mode === "local") return errors;
  const url = urlError(values.url.trim());
  if (url) errors.url = url;
  if (!TOKEN_ID.test(values.tokenId.trim())) errors.tokenId = "pve.e.tokenId";
  // Empty is allowed: the vault may already hold the secret of this name, and the service says when it does not.
  if (values.tokenSecret.trim() && !TOKEN_SECRET.test(values.tokenSecret.trim())) errors.tokenSecret = "pve.e.tokenSecret";
  return errors;
}

/** The body of the addition: the local mode takes only the name. */
export function connectionBody(values: ConnectionValues): ProxmoxNewConnection {
  const name = values.name.trim();
  if (values.mode === "local") return { name, mode: "local" };
  const secret = values.tokenSecret.trim();
  return { name, mode: "api", url: values.url.trim(), tokenId: values.tokenId.trim(), ...(secret ? { tokenSecret: secret } : {}), ...(values.insecure ? { insecure: true } : {}) };
}
