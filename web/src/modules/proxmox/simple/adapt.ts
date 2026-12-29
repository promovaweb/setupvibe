/**
 * From `GET /api/v1/proxmox` to the view model of the simple screens (spec
 * 0121). The service says the one state of each server, read from the
 * permissions of its own token; an older service without it falls back to
 * "unreachable" on an error and "connected" otherwise, as before. Templates
 * are not machines to turn on, so they stay out of the simple list (the page
 * of the server keeps them in its full list).
 */
import type { ProxmoxConnection, ProxmoxGuest } from "../../../lib/types.ts";
import type { GuestStatus, ServerState, SimpleGuest, SimpleNode, SimpleServer } from "./model.ts";

const STATUSES: readonly GuestStatus[] = ["running", "stopped", "paused", "suspended", "unknown"];

export function stateOf(connection: Pick<ProxmoxConnection, "state" | "error">): ServerState {
  return connection.state ?? (connection.error ? "unreachable" : "connected");
}

export function simpleGuest(guest: ProxmoxGuest, server: string): SimpleGuest {
  const running = guest.status === "running";
  return {
    vmid: guest.vmid,
    name: guest.name || String(guest.vmid),
    kind: guest.type === "vm" ? "vm" : "ct",
    status: (STATUSES as readonly string[]).includes(guest.status) ? (guest.status as GuestStatus) : "unknown",
    node: guest.node,
    server,
    cores: guest.cores ?? 0,
    ...(running && guest.cpu !== null ? { cpu: guest.cpu } : {}),
    ...(running && guest.memUsedBytes !== null ? { memUsedBytes: guest.memUsedBytes } : {}),
    memTotalBytes: guest.memTotalBytes ?? 0,
    ...(guest.diskUsedBytes !== null ? { diskUsedBytes: guest.diskUsedBytes } : {}),
    diskTotalBytes: guest.diskTotalBytes ?? 0,
    addresses: [],
    ...(guest.thisMachine ? { thisMachine: true, ...(guest.mac ? { mac: guest.mac } : {}) } : {}),
    ...(guest.uptimeSeconds !== null ? { uptimeSeconds: guest.uptimeSeconds } : {}),
  };
}

/** Words of a failure that is not "no answer" (a token refused, a certificate that does not pass). */
export type DescribeFailure = (error: NonNullable<ProxmoxConnection["error"]>) => { cause: string; fix?: string };

export function simpleServer(connection: ProxmoxConnection, describe?: DescribeFailure): SimpleServer {
  const state = stateOf(connection);
  const access = connection.access ?? null;
  const nodes: SimpleNode[] = connection.nodes.map((node) => ({
    name: node.name,
    online: node.status === "online",
    cores: node.cores ?? 0,
    cpu: node.cpu ?? 0,
    memUsedBytes: node.memUsedBytes ?? 0,
    memTotalBytes: node.memTotalBytes ?? 0,
    diskUsedBytes: node.diskUsedBytes ?? 0,
    diskTotalBytes: node.diskTotalBytes ?? 0,
  }));
  const kind = connection.error?.kind;
  return {
    name: connection.name,
    url: connection.url ?? "",
    version: connection.version,
    testedAt: connection.testedAt,
    state,
    ...(state === "unreachable" ? { failure: kind === "timeout" ? { kind: "timeout" as const, seconds: 10 } : kind === "unreachable" || !connection.error || !describe ? { kind: "refused" as const } : { kind: "other" as const, ...describe(connection.error) } } : {}),
    ...(state === "no-permission" && access?.tokenId ? { permission: { tokenId: access.tokenId, user: access.user ?? "", userMissing: access.userMissing, privsep: access.privsep } } : {}),
    // Unknown means it was not checked: the screen offers what it offered before.
    canCreate: state === "connected" && (access?.canCreate ?? true),
    canPower: access?.canPower ?? true,
    mode: connection.mode,
    tls: connection.tls ?? { verify: connection.tlsVerify, validCertificate: null },
    nodes,
    guests: connection.guests.filter((guest) => !guest.template).map((guest) => simpleGuest(guest, connection.name)),
    storage: connection.storage.map((entry) => ({ name: entry.name, type: entry.type, usedBytes: entry.usedBytes ?? 0, totalBytes: entry.totalBytes ?? 0, content: entry.content })),
  };
}
