/**
 * Managed SSH machines repository, validation and module links
 * (spec 0118, FR-001, FR-002, FR-014, FR-015).
 *
 * Rows live in `service.db` (`machines` and `machine_origins`, migration 0011)
 * without any secret column: only connection metadata, the path to a local
 * private key (never its bytes), confirmed host fingerprints and the latest
 * status snapshot.
 */
import type { Database } from "bun:sqlite";
import { existsSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { currentEditionId } from "../core/app/edition.ts";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { homedir } from "../system/home.ts";

export const ORIGIN_KINDS = ["manual", "ssh-config", "tailscale", "swarm", "ansible", "proxmox"] as const;
export type OriginKind = (typeof ORIGIN_KINDS)[number];

/** Fixed web routes under `/machines/*` that cannot be used as machine names (DEC-018). */
export const RESERVED_MACHINE_NAMES = new Set(["keys", "import", "new", "tailscale", "runs"]);

export const MACHINE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const LINUX_USER_PATTERN = /^[a-z_][a-z0-9_.-]{0,31}\$?$/;
const HOSTNAME_OR_IPV4_PATTERN = /^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$/;
const IPV6_PATTERN = /^[0-9a-fA-F:]+(?:%[A-Za-z0-9._-]+)?$/;
const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

export interface MachineOrigin {
  machine: string;
  kind: OriginKind;
  ref: string;
  importedAt: string;
}

export type MachineLink =
  | { kind: "swarm"; ref: string; nodeId: string; webPath: string }
  | { kind: "ansible"; ref: string; project: string; environment: string; host: string; webPath: string }
  | { kind: "proxmox"; ref: string; connection: string; node: string; vmid: number; webPath: string }
  | { kind: "tailscale"; ref: string; nodeId: string; webPath: string };

export interface Machine {
  name: string;
  address: string;
  user: string;
  port: number;
  keyPath: string | null;
  sshAlias: string | null;
  tags: string[];
  hostFingerprint: string | null;
  previousAddress: string | null;
  lastState: Record<string, unknown> | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
  origins: MachineOrigin[];
  links: MachineLink[];
  warnings?: string[];
}

export interface MachinesStoreDeps {
  db?: Database;
  home?: string;
  now?: () => Date;
}

interface MachineRow {
  name: string;
  address: string;
  user: string;
  port: number;
  key_path: string | null;
  ssh_alias: string | null;
  tags: string;
  host_fingerprint: string | null;
  previous_address: string | null;
  last_state: string | null;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

interface OriginRow {
  machine: string;
  kind: OriginKind;
  ref: string;
  imported_at: string;
}

export function normalizeAddress(address: string): string {
  return address.trim().toLowerCase().replace(/\.$/, "");
}

export function expandTilde(filePath: string, home = homedir()): string {
  if (filePath === "~") return home;
  if (filePath.startsWith("~/")) return join(home, filePath.slice(2));
  return filePath;
}

/* -------------------------------------------------------------- Validation */

export function validateMachineName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.startsWith("-")) {
    throw error.usage(`Invalid machine name "${name}": name cannot be empty or start with "-".`, { field: "name" });
  }
  if (RESERVED_MACHINE_NAMES.has(trimmed)) {
    throw error.usage(`Invalid machine name "${trimmed}": this name is reserved for a web route.`, { field: "name", reason: "reserved" });
  }
  if (!MACHINE_NAME_PATTERN.test(trimmed)) {
    throw error.usage(`Invalid machine name "${trimmed}". Use up to 63 lower-case letters, digits and hyphens, starting with a letter or digit.`, { field: "name" });
  }
  return trimmed;
}

export function validateAddress(address: string): string {
  const trimmed = address.trim();
  if (!trimmed || trimmed.startsWith("-")) {
    throw error.usage(`Invalid address "${address}": address cannot be empty or start with "-".`, { field: "address" });
  }
  const bare = trimmed.startsWith("[") && trimmed.endsWith("]") ? trimmed.slice(1, -1) : trimmed;
  const isV6 = bare.includes(":") && IPV6_PATTERN.test(bare);
  const isHostOrV4 = !bare.includes(":") && HOSTNAME_OR_IPV4_PATTERN.test(bare) && !bare.includes("..");
  if (!isV6 && !isHostOrV4) {
    throw error.usage(`Invalid address "${address}". Use a host name, IPv4 or IPv6 address.`, { field: "address" });
  }
  return bare;
}

export function validateUser(user: string): string {
  const trimmed = user.trim();
  if (!trimmed || trimmed.startsWith("-")) {
    throw error.usage(`Invalid user "${user}": user cannot be empty or start with "-".`, { field: "user" });
  }
  if (!LINUX_USER_PATTERN.test(trimmed)) {
    throw error.usage(`Invalid user "${user}". Use a valid Linux login name.`, { field: "user" });
  }
  return trimmed;
}

export function validatePort(port: number | string): number {
  const raw = typeof port === "string" ? port.trim() : String(port);
  if (!/^[1-9]\d{0,4}$/.test(raw)) {
    throw error.usage(`Invalid port "${port}". Use a number from 1 to 65535.`, { field: "port" });
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw error.usage(`Invalid port "${port}". Use a number from 1 to 65535.`, { field: "port" });
  }
  return value;
}

export function validateTag(tag: string): string {
  const trimmed = tag.trim();
  if (!TAG_PATTERN.test(trimmed)) {
    throw error.usage(`Invalid tag "${tag}". Use up to 64 letters, digits, ".", "_", ":" or "-".`, { field: "tag" });
  }
  return trimmed;
}

/**
 * Validates that a key path lives inside `~/.ssh` and has both the private key
 * file and its matching `.pub` file. Never reads the private key content.
 */
export function validateKeyPath(rawPath: string, home = homedir()): string {
  const sshDir = resolve(join(home, ".ssh"));
  const expanded = expandTilde(rawPath.trim(), home);
  const candidate = expanded.endsWith(".pub") ? expanded.slice(0, -4) : expanded;
  const resolved = resolve(candidate);

  if (!resolved.startsWith(sshDir + sep)) {
    throw error.usage(`Invalid key "${rawPath}": key must be inside ${sshDir}.`, { field: "key" });
  }
  if (!existsSync(resolved) || !statSync(resolved).isFile()) {
    throw error.usage(`Invalid key "${rawPath}": private key file was not found in ~/.ssh.`, { field: "key" });
  }
  const pubPath = `${resolved}.pub`;
  if (!existsSync(pubPath) || !statSync(pubPath).isFile()) {
    throw error.usage(`Invalid key "${rawPath}": matching .pub file is missing; a complete key pair is required.`, { field: "key" });
  }
  return resolved;
}

export function validateSshAlias(alias: string): string {
  const trimmed = alias.trim();
  if (!trimmed || trimmed.startsWith("-") || /[\s*?!/]/.test(trimmed)) {
    throw error.usage(`Invalid SSH config alias "${alias}".`, { field: "sshAlias" });
  }
  return trimmed;
}

/* ------------------------------------------------------------------- Links */

export function linksFromOrigins(origins: readonly MachineOrigin[]): MachineLink[] {
  const links: MachineLink[] = [];
  for (const origin of origins) {
    if (origin.kind === "swarm") {
      links.push({ kind: "swarm", ref: origin.ref, nodeId: origin.ref, webPath: `/docker/nodes/${encodeURIComponent(origin.ref)}` });
    } else if (origin.kind === "tailscale") {
      links.push({ kind: "tailscale", ref: origin.ref, nodeId: origin.ref, webPath: `/tailscale/machines/${encodeURIComponent(origin.ref)}` });
    } else if (origin.kind === "ansible") {
      const [project, environment, ...rest] = origin.ref.split("/");
      const host = rest.join("/");
      if (project && environment && host) {
        links.push({
          kind: "ansible",
          ref: origin.ref,
          project,
          environment,
          host,
          webPath: `/ansible/${encodeURIComponent(project)}/${encodeURIComponent(environment)}/hosts/${encodeURIComponent(host)}`,
        });
      }
    } else if (origin.kind === "proxmox") {
      const [connection, node, vmidRaw] = origin.ref.split("/");
      const vmid = Number(vmidRaw);
      if (connection && node && Number.isInteger(vmid)) {
        links.push({
          kind: "proxmox",
          ref: origin.ref,
          connection,
          node,
          vmid,
          webPath: `/proxmox/${encodeURIComponent(connection)}/${encodeURIComponent(node)}/${vmid}`,
        });
      }
    }
  }
  return links;
}

/* ------------------------------------------------------------- Repository */

const hasTable = (db: Database) => Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'machines'").get());

function reading<T>(deps: MachinesStoreDeps, empty: T, read: (db: Database) => T): T {
  if (deps.db) return hasTable(deps.db) ? read(deps.db) : empty;
  if (!existsSync(serviceDbPath())) return empty;
  const db = openServiceDb({ readonly: true });
  try {
    return hasTable(db) ? read(db) : empty;
  } finally {
    db.close();
  }
}

function writing<T>(deps: MachinesStoreDeps, write: (db: Database) => T): T {
  if (deps.db) return write(deps.db);
  const db = openServiceDb();
  try {
    return write(db);
  } finally {
    db.close();
  }
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function parseJsonObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function fromRow(row: MachineRow, origins: MachineOrigin[]): Machine {
  return {
    name: row.name,
    address: row.address,
    user: row.user,
    port: row.port,
    keyPath: row.key_path,
    sshAlias: row.ssh_alias,
    tags: parseJsonArray(row.tags),
    hostFingerprint: row.host_fingerprint,
    previousAddress: row.previous_address,
    lastState: parseJsonObject(row.last_state),
    lastCheckedAt: row.last_checked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    origins,
    links: linksFromOrigins(origins),
  };
}

/** Attaches duplicate SSH host fingerprint warnings across machines (FR-004, AC-009). */
function attachFingerprintWarnings(machines: Machine[]): Machine[] {
  const byFp = new Map<string, string[]>();
  for (const m of machines) {
    if (!m.hostFingerprint) continue;
    const list = byFp.get(m.hostFingerprint) ?? [];
    list.push(m.name);
    byFp.set(m.hostFingerprint, list);
  }
  return machines.map((m) => {
    if (!m.hostFingerprint) return m;
    const peers = (byFp.get(m.hostFingerprint) ?? []).filter((n) => n !== m.name);
    if (!peers.length) return m;
    const warnings = peers.map((peer) => `same SSH identity as ${peer}`);
    return { ...m, warnings };
  });
}

export function listMachines(deps: MachinesStoreDeps = {}): Machine[] {
  return reading(deps, [], (db) => {
    const rows = db.query("SELECT * FROM machines ORDER BY name").all() as MachineRow[];
    const originRows = db.query("SELECT * FROM machine_origins ORDER BY imported_at, kind, ref").all() as OriginRow[];
    const byMachine = new Map<string, MachineOrigin[]>();
    for (const o of originRows) {
      const list = byMachine.get(o.machine) ?? [];
      list.push({ machine: o.machine, kind: o.kind, ref: o.ref, importedAt: o.imported_at });
      byMachine.set(o.machine, list);
    }
    return attachFingerprintWarnings(rows.map((r) => fromRow(r, byMachine.get(r.name) ?? [])));
  });
}

export function getMachine(name: string, deps: MachinesStoreDeps = {}): Machine | undefined {
  return listMachines(deps).find((m) => m.name === name);
}

export function requireMachine(name: string, deps: MachinesStoreDeps = {}): Machine {
  const machine = getMachine(name, deps);
  if (!machine) throw error.notFound(`No machine "${name}".`, { machine: name });
  return machine;
}

export interface AddMachineInput {
  name: string;
  address: string;
  user: string;
  port?: number | string;
  keyPath?: string | null;
  sshAlias?: string | null;
  tags?: string[];
  origin?: { kind: OriginKind; ref: string };
}

export function addMachine(input: AddMachineInput, deps: MachinesStoreDeps = {}): Machine {
  const name = validateMachineName(input.name);
  const address = validateAddress(input.address);
  const user = validateUser(input.user);
  const port = input.port === undefined ? 22 : validatePort(input.port);
  const home = deps.home ?? homedir();
  const keyPath = input.keyPath ? validateKeyPath(input.keyPath, home) : null;
  const sshAlias = input.sshAlias ? validateSshAlias(input.sshAlias) : null;
  const tags = [...new Set((input.tags ?? []).map(validateTag))];
  const now = (deps.now?.() ?? new Date()).toISOString();
  const origin = input.origin ?? { kind: "manual" as OriginKind, ref: "manual" };

  writing(deps, (db) => {
    const exists = db.query("SELECT 1 FROM machines WHERE name = ?").get(name);
    if (exists) {
      throw error.usage(
        `Machine "${name}" already exists. Update it with: ${manifest.bin} ${currentEditionId()} machines edit ${name}`,
        { field: "name", reason: "exists" },
      );
    }
    db.transaction(() => {
      db.query(
        `INSERT INTO machines (name, address, user, port, key_path, ssh_alias, tags, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(name, address, user, port, keyPath, sshAlias, JSON.stringify(tags), now, now);
      db.query(
        `INSERT INTO machine_origins (machine, kind, ref, imported_at) VALUES (?, ?, ?, ?)`,
      ).run(name, origin.kind, origin.ref, now);
    })();
  });

  return requireMachine(name, deps);
}

export interface EditMachineInput {
  address?: string;
  user?: string;
  port?: number | string;
  keyPath?: string | null;
  sshAlias?: string | null;
  addTags?: string[];
  removeTags?: string[];
  previousAddress?: string | null;
}

export function editMachine(name: string, change: EditMachineInput, deps: MachinesStoreDeps = {}): Machine {
  const existing = requireMachine(name, deps);
  const home = deps.home ?? homedir();
  const address = change.address === undefined ? existing.address : validateAddress(change.address);
  const user = change.user === undefined ? existing.user : validateUser(change.user);
  const port = change.port === undefined ? existing.port : validatePort(change.port);
  const keyPath = change.keyPath === undefined ? existing.keyPath : change.keyPath === null ? null : validateKeyPath(change.keyPath, home);
  const sshAlias = change.sshAlias === undefined ? existing.sshAlias : change.sshAlias === null ? null : validateSshAlias(change.sshAlias);
  const addressChanged = address !== existing.address;
  const portChanged = port !== existing.port;
  const previousAddress =
    change.previousAddress !== undefined
      ? change.previousAddress
      : addressChanged
        ? existing.address
        : existing.previousAddress;
  const hostFingerprint = addressChanged || portChanged ? null : existing.hostFingerprint;

  const tagSet = new Set(existing.tags);
  for (const t of change.addTags ?? []) tagSet.add(validateTag(t));
  for (const t of change.removeTags ?? []) tagSet.delete(t.trim());
  const tags = [...tagSet];
  const now = (deps.now?.() ?? new Date()).toISOString();

  writing(deps, (db) => {
    db.query(
      `UPDATE machines
       SET address = ?, user = ?, port = ?, key_path = ?, ssh_alias = ?, tags = ?, host_fingerprint = ?, previous_address = ?, updated_at = ?
       WHERE name = ?`,
    ).run(address, user, port, keyPath, sshAlias, JSON.stringify(tags), hostFingerprint, previousAddress, now, name);
  });

  return requireMachine(name, deps);
}

export function removeMachine(name: string, confirmName: string | undefined, deps: MachinesStoreDeps = {}): Machine {
  const existing = requireMachine(name, deps);
  if (confirmName !== name) {
    throw error.usage(
      `Refusing to remove "${name}" without confirmation. Pass --confirm-name ${name}. Neither the remote machine nor known_hosts will be touched.`,
      { option: "--confirm-name", expected: name },
    );
  }
  writing(deps, (db) => {
    db.query("DELETE FROM machines WHERE name = ?").run(name);
  });
  return existing;
}

export function addMachineOrigin(machineName: string, kind: OriginKind, ref: string, deps: MachinesStoreDeps = {}): void {
  requireMachine(machineName, deps);
  const now = (deps.now?.() ?? new Date()).toISOString();
  writing(deps, (db) => {
    db.query(
      `INSERT OR IGNORE INTO machine_origins (machine, kind, ref, imported_at) VALUES (?, ?, ?, ?)`,
    ).run(machineName, kind, ref, now);
  });
}

export function setMachineHostFingerprint(machineName: string, fingerprint: string, deps: MachinesStoreDeps = {}): Machine {
  requireMachine(machineName, deps);
  const now = (deps.now?.() ?? new Date()).toISOString();
  writing(deps, (db) => {
    db.query(`UPDATE machines SET host_fingerprint = ?, updated_at = ? WHERE name = ?`).run(fingerprint, now, machineName);
  });
  return requireMachine(machineName, deps);
}

export function updateMachineState(
  machineName: string,
  state: Record<string, unknown>,
  checkedAt?: string,
  deps: MachinesStoreDeps = {},
): Machine {
  requireMachine(machineName, deps);
  const now = checkedAt ?? (deps.now?.() ?? new Date()).toISOString();
  writing(deps, (db) => {
    db.query(`UPDATE machines SET last_state = ?, last_checked_at = ?, updated_at = ? WHERE name = ?`).run(
      JSON.stringify(state),
      now,
      now,
      machineName,
    );
  });
  return requireMachine(machineName, deps);
}
