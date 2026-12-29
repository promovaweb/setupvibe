/**
 * View model of the simple Proxmox screens (spec 0121, mockup of lote PE2a).
 *
 * The components of this folder receive everything by props, in these
 * shapes, so the mockup and the stories draw them with fake data and the
 * pages of the service will fill them from `/api/v1/proxmox` later. One
 * server carries one state only: connected, connected without permission, or
 * without an answer. Zero VMs only means "no VM" when the token may see them.
 */

/** The one state of a server, read from the permissions of its own token. */
export type ServerState = "connected" | "no-permission" | "unreachable";

/** The role the person picks to fix a token without permission. */
export type AccessRole = "PVEAuditor" | "PVEAdmin";

/** What the token of a server cannot do, when it signs in but sees nothing. */
export interface PermissionGap {
  /** ID of the token, such as `painel@pve!setupvibe`. Not a secret: the value never reaches the web. */
  tokenId: string;
  /** User that owns the token, such as `painel@pve`. */
  user: string;
  /** True when the token is privilege separated and the user also lacks the permission. */
  userMissing: boolean;
  /** False: the token carries the rights of its user, so only the user needs the role. Null when unknown. */
  privsep?: boolean | null;
}

export interface SimpleNode {
  name: string;
  online: boolean;
  cores: number;
  /** Share of CPU in use, 0 to 1. */
  cpu: number;
  memUsedBytes: number;
  memTotalBytes: number;
  diskUsedBytes: number;
  diskTotalBytes: number;
}

/** `suspended` is a VM saved to disk; `unknown` is a guest on a node that does not answer. */
export type GuestStatus = "running" | "stopped" | "paused" | "suspended" | "unknown";

export interface SimpleGuest {
  vmid: number;
  name: string;
  kind: "vm" | "ct";
  status: GuestStatus;
  node: string;
  /** Name of the server, for the list across several servers. */
  server: string;
  cores: number;
  /** Share of CPU in use, 0 to 1; only while it runs. */
  cpu?: number;
  memUsedBytes?: number;
  memTotalBytes: number;
  diskUsedBytes?: number;
  diskTotalBytes: number;
  /** Addresses reported by the guest agent; empty while it is off. */
  addresses: string[];
  /** The VM where this SetupVibe runs, recognised by the MAC address of its network cards. */
  thisMachine?: boolean;
  /** MAC address that matched this machine. */
  mac?: string;
  uptimeSeconds?: number;
  os?: string;
}

export interface SimpleStorage {
  name: string;
  type: string;
  usedBytes: number;
  totalBytes: number;
  content: string[];
}

export interface SimpleServer {
  name: string;
  url: string;
  version: string | null;
  /** Date of the last test, ISO. */
  testedAt: string | null;
  state: ServerState;
  /** Why it did not answer, when `state` is `unreachable`. */
  failure?: { kind: "timeout" | "refused" | "other"; seconds?: number; /** Cause and fix of any other failure, in words. */ cause?: string; fix?: string };
  permission?: PermissionGap;
  /** The token may create VMs and containers. */
  canCreate: boolean;
  /** Certificate check: off, and whether the certificate passed a real check (null: unknown, nothing is claimed). */
  tls: { verify: boolean; validCertificate: boolean | null };
  /** The token may start and stop; without it the rows have no power action. */
  canPower?: boolean;
  /** `local` runs pvesh on the node itself, without a token. */
  mode?: "api" | "local";
  nodes: SimpleNode[];
  guests: SimpleGuest[];
  storage: SimpleStorage[];
}

/** The five groups of the server page; each one has its own address. */
export const SERVER_GROUPS = ["machines", "storage", "backups", "network", "advanced"] as const;
export type ServerGroup = (typeof SERVER_GROUPS)[number];

/** Path segment of each group, in Portuguese like the rest of the addresses of the mockup. */
export const GROUP_SEGMENT: Record<ServerGroup, string> = {
  machines: "",
  storage: "storage",
  backups: "backups",
  network: "network",
  advanced: "access",
};

/** The sections of today inside each group, in order; the first one is the address of the group. */
export const GROUP_SECTIONS = {
  machines: ["overview", "groups"],
  storage: ["storage", "disks", "images"],
  backups: ["backups", "jobs"],
  network: ["network", "firewall"],
  advanced: ["access", "cluster", "snippets"],
} as const satisfies Record<ServerGroup, readonly string[]>;

/** The group a section of today belongs to. */
export const groupOf = (section: string): ServerGroup => SERVER_GROUPS.find((group) => (GROUP_SECTIONS[group] as readonly string[]).includes(section)) ?? "machines";

export const serverPath = (name: string) => `/proxmox/${encodeURIComponent(name)}`;
export const groupPath = (name: string, group: ServerGroup) => (GROUP_SEGMENT[group] ? `${serverPath(name)}/${GROUP_SEGMENT[group]}` : serverPath(name));
export const guestPath = (server: string, vmid: number) => `${serverPath(server)}/guests/${vmid}`;

/** Totals of one or more servers. */
export function totals(servers: readonly SimpleServer[]) {
  const guests = servers.flatMap((server) => server.guests);
  const nodes = servers.flatMap((server) => server.nodes);
  return {
    servers: servers.length,
    answering: servers.filter((server) => server.state !== "unreachable").length,
    nodes: nodes.length,
    online: nodes.filter((node) => node.online).length,
    guests: guests.length,
    running: guests.filter((guest) => guest.status === "running").length,
  };
}

/** One figure for the whole server: the sum of its nodes. */
export function serverUse(server: SimpleServer) {
  const online = server.nodes.filter((node) => node.online);
  const sum = (pick: (node: SimpleNode) => number) => online.reduce((total, node) => total + pick(node), 0);
  const cores = sum((node) => node.cores);
  return {
    cores,
    cpu: cores ? (sum((node) => node.cpu * node.cores) / cores) * 100 : 0,
    memUsed: sum((node) => node.memUsedBytes),
    memTotal: sum((node) => node.memTotalBytes),
    diskUsed: sum((node) => node.diskUsedBytes),
    diskTotal: sum((node) => node.diskTotalBytes),
  };
}

export const share = (used: number | undefined, total: number) => (used === undefined || !total ? 0 : (used / total) * 100);

/** The command that gives the role to the token (and, when needed, to its user), on the shell of the Proxmox server. */
export function grantCommands(gap: PermissionGap, role: AccessRole): string[] {
  // Without separation the grants of the token are not used: it carries the rights of its user.
  if (gap.privsep === false) return [`pveum acl modify / --users ${gap.user} --roles ${role}`];
  const token = `pveum acl modify / --tokens '${gap.tokenId}' --roles ${role}`;
  return gap.userMissing ? [`pveum acl modify / --users ${gap.user} --roles ${role}`, token] : [token];
}
