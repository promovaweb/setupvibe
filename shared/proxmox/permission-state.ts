/**
 * The one state of a Proxmox server (spec 0121, FR-001 and FR-004).
 *
 * A server that answers is "connected" only when its own token may see what
 * the screens show: without `VM.Audit`, `Sys.Audit` or `Datastore.Audit` on
 * any path, zero VMs means "no permission", not "no VM". The privileges come
 * from `GET /access/permissions`, which every token may read for itself and
 * which answers a map of path to privileges, such as `{ "/": { "VM.Audit": 1 } }`.
 *
 * A privilege-separated token gets the intersection of its own grants and the
 * ones of its user, so the fix may need both; a token without separation
 * carries the rights of its user, so only the user needs the role. Whether the
 * token is separated comes from `GET /access/users/{user}/token/{name}`, which
 * a token without `User.Modify` cannot read: then it stays unknown, and the
 * fix names the user too, unless the user is `root@pam`, which has every right.
 *
 * The CLI (`proxmox connection test`), the API (`GET /api/v1/proxmox`), the
 * MCP, that reads the same command, and the TUI take the state from here.
 * The ID of the token is not a secret; its value never comes here.
 */
import { effectivePermissions } from "./access.ts";
import { read, flag } from "./resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";
import { z } from "zod";

export const SERVER_STATES = ["connected", "no-permission", "unreachable"] as const;
export type ServerState = (typeof SERVER_STATES)[number];

/** The two roles the fix offers: view only, the smallest one that lists everything, and manage. */
export const ACCESS_ROLES = ["PVEAuditor", "PVEAdmin"] as const;
export type AccessRole = (typeof ACCESS_ROLES)[number];

/**
 * What `PVEAdmin` does not have against `Administrator`, by the Proxmox VE
 * manual (chapter User Management, built-in roles): it does not power off or
 * restart a node, change its system settings (network, DNS, time, packages,
 * the firewall of the node and of the datacenter), nor change realms and
 * permissions. Those actions of SetupVibe need the root token or `Administrator`.
 */
export const ROLE_LEAVES_OUT = ["Sys.PowerMgmt", "Sys.Modify", "Realm.Allocate", "Permissions.Modify"] as const;

/** The privileges that let the screens list each thing; one held nowhere is a gap. */
const SEE = { guests: "VM.Audit", nodes: "Sys.Audit", storage: "Datastore.Audit" } as const;
const ROOT = "root@pam";

export interface TokenAccess {
  /** False when the permissions could not be read: then nothing is claimed. */
  checked: boolean;
  tokenId: string | null;
  /** Owner of the token, such as `painel@pve`. */
  user: string | null;
  /** Whether the token is privilege separated; null when the token may not tell. */
  privsep: boolean | null;
  canSeeGuests: boolean;
  canSeeNodes: boolean;
  canSeeStorage: boolean;
  /** `VM.Allocate` on `/`, `/vms` or a pool: "Nova VM" and "Novo container" show. */
  canCreate: boolean;
  /** `VM.PowerMgmt` anywhere: the rows have their power action. */
  canPower: boolean;
  /** The privileges to see that the token holds on no path. */
  missing: string[];
  /** The fix also gives the role to the user: separated or unknown, and not root. */
  userMissing: boolean;
}

/** The access of a token from the paths it holds; `null` paths is a failed read. */
export function accessOf(paths: ReadonlyArray<{ path: string; privs: readonly string[] }> | null, { tokenId, privsep }: { tokenId: string | null; privsep: boolean | null }): TokenAccess {
  const user = tokenId && tokenId.includes("!") ? tokenId.slice(0, tokenId.lastIndexOf("!")) : tokenId;
  const root = user === ROOT;
  if (paths === null) {
    return { checked: false, tokenId, user, privsep, canSeeGuests: true, canSeeNodes: true, canSeeStorage: true, canCreate: true, canPower: true, missing: [], userMissing: false };
  }
  const anywhere = (privilege: string) => paths.some((p) => p.privs.includes(privilege));
  const onGuests = (privilege: string) => paths.some((p) => (p.path === "/" || p.path === "/vms" || p.path.startsWith("/pool/") || p.path === "/pool") && p.privs.includes(privilege));
  const missing = Object.values(SEE).filter((privilege) => !anywhere(privilege));
  return {
    checked: true, tokenId, user, privsep,
    canSeeGuests: anywhere(SEE.guests), canSeeNodes: anywhere(SEE.nodes), canSeeStorage: anywhere(SEE.storage),
    canCreate: onGuests("VM.Allocate"), canPower: anywhere("VM.PowerMgmt"),
    missing,
    userMissing: missing.length > 0 && !root && privsep !== false,
  };
}

/** Built on first use: `resources.ts` and `connections.ts` import each other through this module. */
let tokenSchema: z.ZodType<{ privsep: boolean }> | undefined;
const tokenSchemaOf = () => (tokenSchema ??= z.object({ privsep: flag }).passthrough());

/** Reads the permissions of the token of the transport itself. Never throws for a Proxmox failure: the access is then unchecked. */
export async function readTokenAccess(transport: ProxmoxTransport): Promise<TokenAccess> {
  const tokenId = transport.origin?.tokenId ?? null;
  const user = tokenId ? tokenId.slice(0, tokenId.lastIndexOf("!")) : null;
  const name = tokenId ? tokenId.slice(tokenId.lastIndexOf("!") + 1) : null;
  const [paths, privsep] = await Promise.all([
    effectivePermissions(transport).then((found) => found.paths, (e: unknown) => {
      if (e instanceof ProxmoxError) return null;
      throw e;
    }),
    // A local connection runs pvesh as root@pam: there is no token to ask about.
    user && name
      ? read(transport, tokenSchemaOf(), `/access/users/${user}/token/${name}`).then((t) => t.privsep, (e: unknown) => {
        if (e instanceof ProxmoxError) return null;
        throw e;
      })
      : Promise.resolve(null),
  ]);
  return accessOf(paths, { tokenId, privsep });
}

/** One state: a failure of the read is "unreachable", a token that sees nothing is "no-permission". */
export function stateOf(failure: unknown, access: TokenAccess | null): ServerState {
  if (failure) return "unreachable";
  if (access?.checked && access.missing.length) return "no-permission";
  return "connected";
}

/** The commands that give the role, for the shell of the Proxmox server; the user first when it lacks it too. */
export function grantCommands(access: Pick<TokenAccess, "tokenId" | "user" | "privsep" | "userMissing">, role: AccessRole): string[] {
  const forUser = `pveum acl modify / --users ${access.user} --roles ${role}`;
  // Without separation the grants of the token are not used: the token has the rights of its user.
  if (access.privsep === false) return [forUser];
  const forToken = `pveum acl modify / --tokens '${access.tokenId}' --roles ${role}`;
  return access.userMissing ? [forUser, forToken] : [forToken];
}

/** The fix in words, for the CLI and the MCP: what is missing, then the command of view only. */
export function permissionText(access: TokenAccess): string {
  if (!access.checked || !access.missing.length) return "";
  return [
    `! The token ${access.tokenId} signs in but has no permission to see ${access.missing.join(", ")}: the lists come empty.`,
    "  To see everything, run on the shell of the Proxmox server:",
    ...grantCommands(access, "PVEAuditor").map((command) => `    ${command}`),
    `  To also manage, use PVEAdmin; it leaves out ${ROLE_LEAVES_OUT.join(", ")}. Then run the test again.`,
  ].join("\n");
}
