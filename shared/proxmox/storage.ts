/**
 * Defined storages of Proxmox (spec 0100): what `/storage` has, the use per
 * node and who uses each one, and the creation, change and removal of the
 * definition of seven types. The others are only read.
 *
 * Only the definition is written here: no disk is formatted, no volume group
 * or pool is created, and a removal leaves the data where it is. `local`, the
 * storage of the system, is neither removed nor turned off, one with disks of
 * machines is not removed, and taking one away from running machines needs an
 * explicit permission.
 *
 * The password goes to Proxmox in the body of the request and comes out
 * nowhere: the plans only say that there is one, and every text of Proxmox
 * goes through `clean`. Proxmox itself never answers it.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection.
 */
import { isIP } from "node:net";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock } from "./actions.ts";
import { listBackupJobs, retentionOf, retentionText } from "./backup-jobs.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { maskSession } from "./console.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { configSchema, disksOf, flag, guestPath, isCloudInit, listGuests, listNodes, num, read, text, unusedDisksOf, type GuestStatus, type GuestType, type ProxmoxNode } from "./resources.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

export const EDITABLE_STORAGE_TYPES = ["dir", "nfs", "cifs", "pbs", "lvm", "lvmthin", "zfspool"] as const;
export type EditableStorageType = (typeof EDITABLE_STORAGE_TYPES)[number];
/** `other` is what is only read: Ceph, iSCSI, BTRFS and the rest. */
export const STORAGE_TYPES = [...EDITABLE_STORAGE_TYPES, "other"] as const;
export type StorageType = (typeof STORAGE_TYPES)[number];
/** `none` is a storage that takes nothing. */
export const STORAGE_CONTENTS = ["images", "rootdir", "iso", "vztmpl", "backup", "snippets", "import", "none"] as const;
export const SMB_VERSIONS = ["default", "2.0", "2.1", "3", "3.0", "3.11"] as const;

/** The storage every node has, on its own disk; Proxmox writes it again when it is missing. */
const SYSTEM_STORAGE = "local";

/** Fields that belong to a type, in the order they are shown. */
export interface StorageFields {
  path?: string | null;
  server?: string | null;
  export?: string | null;
  share?: string | null;
  datastore?: string | null;
  namespace?: string | null;
  username?: string | null;
  domain?: string | null;
  smbVersion?: string | null;
  fingerprint?: string | null;
  mountOptions?: string | null;
  vgname?: string | null;
  thinpool?: string | null;
  pool?: string | null;
  pruneBackups?: string | null;
}
type Field = keyof StorageFields;

/** Option and parameter of Proxmox of each field. */
const FIELDS: Record<Field, { option: string; param: string }> = {
  path: { option: "--path", param: "path" },
  server: { option: "--server", param: "server" },
  export: { option: "--export", param: "export" },
  share: { option: "--share", param: "share" },
  datastore: { option: "--datastore", param: "datastore" },
  namespace: { option: "--namespace", param: "namespace" },
  username: { option: "--username", param: "username" },
  domain: { option: "--domain", param: "domain" },
  smbVersion: { option: "--smb-version", param: "smbversion" },
  fingerprint: { option: "--fingerprint", param: "fingerprint" },
  mountOptions: { option: "--mount-options", param: "options" },
  vgname: { option: "--vgname", param: "vgname" },
  thinpool: { option: "--thinpool", param: "thinpool" },
  pool: { option: "--pool", param: "pool" },
  pruneBackups: { option: "--prune-backups", param: "prune-backups" },
};
const FIELD_NAMES = Object.keys(FIELDS) as Field[];

export interface TypeRules {
  /** Needed to create it, and fixed afterwards. */
  fixed: readonly Field[];
  optional: readonly Field[];
  contents: readonly string[];
  defaults: readonly string[];
  note: string | null;
}

const FILE_CONTENTS = ["images", "rootdir", "iso", "vztmpl", "backup", "snippets", "import"];
const DISK_CONTENTS = ["images", "rootdir"];
const mustExist = (what: string) => `The ${what} must already exist on the node: nothing is created or formatted.`;

/** From the plugins of `pve-storage`. */
const TYPES: Record<EditableStorageType, TypeRules> = {
  dir: { fixed: ["path"], optional: ["pruneBackups"], contents: [...FILE_CONTENTS, "none"], defaults: DISK_CONTENTS, note: "If the folder is where a disk is mounted, mount it first: Proxmox creates a folder that does not exist, on the disk of the system." },
  nfs: { fixed: ["server", "export"], optional: ["mountOptions", "pruneBackups"], contents: FILE_CONTENTS, defaults: ["images"], note: null },
  cifs: { fixed: ["server", "share"], optional: ["username", "domain", "smbVersion", "mountOptions", "pruneBackups"], contents: FILE_CONTENTS, defaults: ["images"], note: null },
  pbs: { fixed: ["server", "datastore"], optional: ["namespace", "username", "fingerprint", "pruneBackups"], contents: ["backup", "none"], defaults: ["backup"], note: null },
  lvm: { fixed: ["vgname"], optional: [], contents: DISK_CONTENTS, defaults: ["images"], note: mustExist("volume group") },
  lvmthin: { fixed: ["vgname", "thinpool"], optional: [], contents: DISK_CONTENTS, defaults: DISK_CONTENTS, note: mustExist("volume group and its thin pool") },
  zfspool: { fixed: ["pool"], optional: [], contents: DISK_CONTENTS, defaults: DISK_CONTENTS, note: mustExist("ZFS pool") },
};
/** Types that take a password. */
export const takesPassword = (type: StorageType) => type === "cifs" || type === "pbs";
/** What a type takes, for the forms. */
export const storageRules = (type: EditableStorageType): TypeRules => TYPES[type];
const fieldsOf = (type: EditableStorageType) => FIELD_NAMES.filter((f) => TYPES[type].fixed.includes(f) || TYPES[type].optional.includes(f));

/* ----------------------------------------------------------------- Secrets */

const SECRET_PAIR = /((?:\bpass(?:word|wd)?\d?|encryption-key|keyring|master-pubkey)["']?\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;&]+)/gi;
/** `user=name%password`, which the CIFS mount also takes. */
const USER_PAIR = /(\buser(?:name)?=[^,%\s]*%)[^,\s]+/gi;

/** Takes the password that was sent, in every form it may come back, and any other secret out of a text. */
export function clean(source: string, secret?: string): string {
  const forms = secret === undefined ? [] : [secret, new URLSearchParams([["", secret]]).toString().slice(1)];
  return maskSession(source, forms).replace(SECRET_PAIR, "$1***").replace(USER_PAIR, "$1***");
}

/** Whether mount options have a password in them: the surfaces that store what they receive refuse it before that. */
export const carriesSecret = (options: string): boolean => clean(options) !== options;

/** Runs `work` with every message of Proxmox masked, and the privilege named when it is the one missing. */
async function guarded<T>(privilege: "Datastore.Audit" | "Datastore.Allocate", secret: string | undefined, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? clean(value, secret) : value]));
    const needs = e.kind === "forbidden" && !e.message.includes(privilege) ? ` This needs the privilege ${privilege} on /storage.` : "";
    throw new ProxmoxError(e.kind, `${clean(e.message, secret)}${needs}`, details);
  }
}

/* ------------------------------------------------------------------- Reads */

export interface StorageUsage {
  node: string;
  /** Whether the node reaches it. */
  active: boolean;
  /** Bytes; null while it is not active. */
  total: number | null;
  used: number | null;
  available: number | null;
}

export interface StorageDefinition {
  name: string;
  type: StorageType;
  /** Type as Proxmox writes it, such as `rbd`. */
  rawType: string;
  content: string[];
  /** Nodes it is for; null is every node. */
  nodes: string[] | null;
  shared: boolean;
  enabled: boolean;
  /** False on a type that is only read. */
  editable: boolean;
  /** `local`, which is neither removed nor turned off. */
  system: boolean;
  /**
   * Proxmox does not tell whether a password is saved: it is said of the ones
   * that need it, a Proxmox Backup Server and a CIFS with a user.
   */
  hasPassword: boolean;
  hasEncryptionKey: boolean;
  /** The ones of its type; null is not set. */
  fields: StorageFields;
  /** One row per node that is online, of the ones it is for. */
  usage: StorageUsage[];
}

export interface StorageList {
  storages: StorageDefinition[];
  offlineNodes: string[];
  /** Nodes that are online and did not answer. */
  nodesNotRead: string[];
}

export interface StorageGuest {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  running: boolean;
}

export interface StorageUse {
  /** Volumes per node; a shared storage is read from one node only. */
  nodes: Array<{ node: string; disks: number; images: number; backups: number; snippets: number }>;
  /** Nodes whose volumes could not be read. */
  nodesNotRead: string[];
  /** Machines with a disk in it, also a detached one. */
  guests: StorageGuest[];
  /** Machines whose configuration could not be read. */
  guestsNotRead: number[];
  /** Backup jobs that save to it; null when they could not be read. */
  jobs: Array<{ id: string; schedule: string | null; enabled: boolean }> | null;
}

export interface StorageDetail extends StorageDefinition {
  usedBy: StorageUse;
}

const definitionSchema = z.looseObject({
  storage: z.string(), type: z.string(), content: text, nodes: text, shared: flag, disable: flag, digest: text,
  "prune-backups": z.union([z.string(), z.record(z.string(), z.union([z.string(), z.number()]))]).nullish(),
});
const usageSchema = z.array(z.object({ storage: z.string(), active: flag, enabled: flag, total: num, used: num, avail: num }));
const volumesSchema = z.array(z.object({ volid: z.string(), content: text }));

/** A definition with what only this module needs; `values` are as Proxmox has them, not masked. */
interface Row {
  definition: StorageDefinition;
  values: StorageFields;
  digest: string | null;
}

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const words = (value: string | null | undefined) => [...new Set((value ?? "").split(/[;,\s]+/).filter(Boolean))].sort(byName);

function rowOf(raw: z.output<typeof definitionSchema>): Row {
  const type = EDITABLE_STORAGE_TYPES.find((t) => t === raw.type) ?? "other";
  const retention = retentionOf(raw["prune-backups"]);
  const valueOf = (field: Field) => (field === "pruneBackups" ? retention && retentionText(retention) : text.safeParse(raw[FIELDS[field].param]).data || null);
  const values: StorageFields = {};
  // Of a type that is only read, just what it has: its fields are not known here.
  for (const field of type === "other" ? FIELD_NAMES.filter((f) => valueOf(f) !== null) : fieldsOf(type)) values[field] = valueOf(field);
  const present = (key: string) => raw[key] !== undefined && raw[key] !== null && raw[key] !== "";
  return {
    values, digest: raw.digest,
    definition: {
      name: raw.storage, type, rawType: raw.type, content: words(raw.content), nodes: raw.nodes ? words(raw.nodes) : null,
      shared: raw.shared || type === "nfs" || takesPassword(type), enabled: !raw.disable, editable: type !== "other", system: raw.storage === SYSTEM_STORAGE,
      hasPassword: present("password") || type === "pbs" || (type === "cifs" && values.username !== null), hasEncryptionKey: present("encryption-key"),
      fields: Object.fromEntries(Object.entries(values).map(([field, value]) => [field, typeof value === "string" ? clean(value) : value])), usage: [],
    },
  };
}

/** Every definition, by name. The list needs less privilege than the read of one, and also brings the digest. */
async function readRows(transport: ProxmoxTransport): Promise<Row[]> {
  const rows = (await read(transport, z.array(definitionSchema), "/storage")).map(rowOf);
  // Proxmox always has `local`: it leaves out what the token may not see, without a refusal.
  if (!rows.length) throw new ProxmoxError("forbidden", "Proxmox showed no storage, not even local: the API token may not read them.");
  return rows.sort((a, b) => byName(a.definition.name, b.definition.name));
}

function requireRow(rows: Row[], name: string): Row {
  const row = rows.find((r) => r.definition.name === name);
  if (!row) throw new ProxmoxError("not-found", `No storage "${name}". Existing: ${rows.map((r) => r.definition.name).join(", ")}.`, { storage: name });
  return row;
}

const isFor = ({ nodes }: Pick<StorageDefinition, "nodes">, node: string) => nodes === null || nodes.includes(node);

/** Adds the use of each node to the definitions; returns the nodes that did not answer. */
async function addUsage(transport: ProxmoxTransport, rows: Row[], nodes: string[]): Promise<string[]> {
  const notRead: string[] = [];
  const answers = await Promise.all(nodes.map(async (node) => {
    try {
      return { node, found: await read(transport, usageSchema, `/nodes/${node}/storage`) };
    } catch (e) {
      if (!(e instanceof ProxmoxError) || e.kind === "forbidden") throw e;
      notRead.push(node);
      return { node, found: [] };
    }
  }));
  for (const { definition } of rows) {
    definition.usage = answers.flatMap(({ node, found }) => {
      const use = isFor(definition, node) ? found.find((u) => u.storage === definition.name && u.enabled) : undefined;
      if (!use) return [];
      const live = (value: number | null) => (use.active ? value : null);
      return [{ node, active: use.active, total: live(use.total), used: live(use.used), available: live(use.avail) }];
    });
  }
  return notRead.sort(byName);
}

const online = (nodes: ProxmoxNode[]) => nodes.filter((n) => n.status === "online").map((n) => n.name);

/** Defined storages with their use, of one node or of every node that is online. */
export async function listStorages(transport: ProxmoxTransport, { type, content, node }: { type?: StorageType; content?: string; node?: string } = {}): Promise<StorageList> {
  return guarded("Datastore.Audit", undefined, async () => {
    const [rows, nodes] = await Promise.all([readRows(transport), listNodes(transport)]);
    if (node !== undefined) {
      const known = nodes.find((n) => n.name === node);
      if (!known) throw unknownNode(node, nodes);
      if (known.status === "offline") throw offlineError(node);
    }
    const chosen = rows.filter(({ definition: d }) => (type === undefined || d.type === type) && (content === undefined || d.content.includes(content)) && (node === undefined || isFor(d, node)));
    const nodesNotRead = await addUsage(transport, chosen, node === undefined ? online(nodes) : [node]);
    return { storages: chosen.map((r) => r.definition), offlineNodes: node === undefined ? nodes.filter((n) => n.status !== "online").map((n) => n.name) : [], nodesNotRead };
  });
}

/* ------------------------------------------------------------------ In use */

/** Volumes of each node by the content Proxmox gives them. */
interface Volumes {
  nodes: Array<{ node: string; counts: Record<string, number> }>;
  notRead: string[];
}

/** Counts the volumes. Best effort: a server that is gone is a reason to change or remove its storage. */
async function countVolumes(transport: ProxmoxTransport, { name, shared, usage }: StorageDefinition): Promise<Volumes> {
  const active = usage.filter((u) => u.active);
  const inactive = usage.filter((u) => !u.active).map((u) => u.node);
  const volumes: Volumes = { nodes: [], notRead: shared && active.length ? [] : inactive };
  await Promise.all((shared ? active.slice(0, 1) : active).map(async ({ node }) => {
    try {
      const counts: Record<string, number> = {};
      for (const { content } of await read(transport, volumesSchema, `/nodes/${node}/storage/${name}/content`)) counts[content ?? "unknown"] = (counts[content ?? "unknown"] ?? 0) + 1;
      volumes.nodes.push({ node, counts });
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      volumes.notRead.push(node);
    }
  }));
  volumes.nodes.sort((a, b) => byName(a.node, b.node));
  volumes.notRead.sort(byName);
  return volumes;
}

/** How many volumes of these contents there are, on every node. */
const total = ({ nodes }: Volumes, ...contents: string[]) => nodes.reduce((sum, { counts }) => sum + contents.reduce((n, c) => n + (counts[c] ?? 0), 0), 0);

async function guestsOf(transport: ProxmoxTransport, definition: StorageDefinition): Promise<Pick<StorageUse, "guests" | "guestsNotRead">> {
  const found: Pick<StorageUse, "guests" | "guestsNotRead"> = { guests: [], guestsNotRead: [] };
  const candidates = (await listGuests(transport)).filter((g) => isFor(definition, g.node));
  await Promise.all(candidates.map(async (guest) => {
    try {
      const config = await read(transport, configSchema, `${guestPath(guest)}/config`);
      // The cloud-init drive is a CD, but its volume is a disk of the machine.
      const disks = disksOf(config, guest.type).filter((d) => !d.cdrom || isCloudInit(d)).map((d) => d.source);
      if (![...disks, ...unusedDisksOf(config).map((d) => d.volume)].some((volume) => volume.startsWith(`${definition.name}:`))) return;
      const { vmid, name, type, node, status } = guest;
      found.guests.push({ vmid, name, type, node, status, running: status === "running" || status === "paused" });
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      found.guestsNotRead.push(guest.vmid);
    }
  }));
  found.guests.sort((a, b) => a.vmid - b.vmid);
  found.guestsNotRead.sort((a, b) => a - b);
  return found;
}

const permissionsSchema = z.record(z.string(), z.record(z.string(), z.unknown()));

/** Whether this token is known to lack a privilege on a path. When the permissions cannot be read, the answer is no. */
export async function lacksPrivilege(transport: ProxmoxTransport, path: string, privilege: string): Promise<boolean> {
  try {
    const permissions = await read(transport, permissionsSchema, "/access/permissions", { path });
    return !permissions[path]?.[privilege];
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    return false;
  }
}

/**
 * Whether this token is known not to see every machine. Without VM.Audit on /vms Proxmox
 * leaves machines out of the list without an error, and a disk of one of them would look
 * like a leftover.
 */
export const guestsHidden = (transport: ProxmoxTransport): Promise<boolean> => lacksPrivilege(transport, "/vms", "VM.Audit");

export const HIDDEN_GUESTS = "this token does not see every machine (it has no VM.Audit on /vms), so the machines that use them cannot be told";

async function useOf(transport: ProxmoxTransport, definition: StorageDefinition): Promise<{ usedBy: StorageUse; volumes: Volumes }> {
  const [volumes, guests, jobs] = await Promise.all([
    countVolumes(transport, definition),
    guestsOf(transport, definition),
    // Another privilege, Sys.Audit: without it the rest still comes.
    listBackupJobs(transport).catch((e: unknown) => {
      if (!(e instanceof ProxmoxError)) throw e;
      return null;
    }),
  ]);
  return {
    volumes,
    usedBy: {
      nodes: volumes.nodes.map(({ node, counts }) => {
        const count = (...contents: string[]) => contents.reduce((sum, c) => sum + (counts[c] ?? 0), 0);
        return { node, disks: count("images", "rootdir"), images: count("iso", "vztmpl", "import"), backups: count("backup"), snippets: count("snippets") };
      }),
      nodesNotRead: volumes.notRead,
      ...guests,
      jobs: jobs && jobs.filter((j) => j.storage === definition.name).map(({ id, schedule, enabled }) => ({ id, schedule, enabled })),
    },
  };
}

/** One storage with its use and who uses it. */
async function readDetail(transport: ProxmoxTransport, row: Row): Promise<{ detail: StorageDetail; volumes: Volumes }> {
  const { definition } = row;
  const nodes = (await listNodes(transport)).filter((n) => isFor(definition, n.name));
  const missing = await addUsage(transport, [row], online(nodes));
  // Proxmox reads nothing of a storage that is off, and one that is not shared has its own files on each offline node.
  if (!definition.enabled) missing.push(...nodes.map((n) => n.name));
  else if (!definition.shared) missing.push(...nodes.filter((n) => n.status !== "online").map((n) => n.name));
  const { usedBy, volumes } = await useOf(transport, definition);
  usedBy.nodesNotRead = [...new Set([...usedBy.nodesNotRead, ...missing])].sort(byName);
  return { detail: { ...definition, usedBy }, volumes };
}

/** One storage with who uses it. */
export async function getStorage(transport: ProxmoxTransport, name: string): Promise<StorageDetail> {
  return guarded("Datastore.Audit", undefined, async () => (await readDetail(transport, requireRow(await readRows(transport), name.trim()))).detail);
}

/* ------------------------------------------------------------------ Values */

/** Values as they are typed; on a change, an empty text takes the value out. Lists have commas. */
export type StorageValues = Partial<Record<Field, string>> & {
  content?: string;
  nodes?: string;
  /** Goes to Proxmox and to nothing else. */
  password?: string;
};

/** How the command takes the password; the API replaces it with its own way. */
export const PASSWORD_WAYS = "Give it with --password-stdin, or with --password-env and the name of an environment variable.";
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const SAFE = String.raw`[A-Za-z0-9_][\w.-]*`;
const LVM_NAME = /^[a-z0-9][\w.-]*[a-z0-9]$/i;
const FIELD_RULES: Partial<Record<Field, { pattern: RegExp; help: string }>> = {
  path: { pattern: /^\/[-/\w.@]+$/, help: "Use an absolute path of letters, digits and - _ . @ /, such as /mnt/data." },
  export: { pattern: /^\/[^;()\s]*$/, help: "Use the absolute path the server exports, such as /volume1/pve." },
  datastore: { pattern: new RegExp(`^${SAFE}$`), help: "Use the name of the datastore: letters, digits and - _ ." },
  namespace: { pattern: new RegExp(`^${SAFE}(?:/${SAFE}){0,7}$`), help: "Use names separated by /, without one at the start or at the end, such as lab/web." },
  fingerprint: { pattern: /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/i, help: "It is the SHA-256 of the certificate: 32 pairs of hexadecimal digits separated by colons, as the dashboard of the Proxmox Backup Server shows it." },
  mountOptions: { pattern: /^\S+$/, help: "Separate the options with commas, without spaces." },
  vgname: { pattern: LVM_NAME, help: "Use the name of a volume group: letters, digits and - _ ." },
  thinpool: { pattern: LVM_NAME, help: "Use the name of a thin pool: letters, digits and - _ ." },
  pool: { pattern: /^[A-Za-z][\w.:-]*(?:\/[\w.:-]+)*$/, help: "Use a pool or a dataset of ZFS, such as tank or tank/vm." },
};
const RETENTION = /^keep-(?:all=[01]|(?:last|hourly|daily|weekly|monthly|yearly)=\d{1,9})(?:,\s*keep-(?:last|hourly|daily|weekly|monthly|yearly)=\d{1,9})*$/;

export function checkPassword(password: string | undefined): string | undefined {
  if (password === undefined) return undefined;
  const line = password.replace(/\r?\n$/, "");
  if (!line) throw error.usage(`The password is empty. ${PASSWORD_WAYS}`, { option: "--password-stdin" });
  // Proxmox keeps it in a file of one line.
  if (/[\x00-\x1f\x7f]/.test(line)) throw error.usage("The password must be one line, without control characters.", { option: "--password-stdin" });
  return line;
}

/** One value, checked on its own; null takes it out. */
function checkField(type: EditableStorageType, field: Field, raw: string): string | null {
  const { option } = FIELDS[field];
  const value = raw.trim();
  if (!value) return null;
  if (/[\x00-\x1f\x7f]/.test(value)) throw error.usage(`Invalid ${option}: it has a line break or a control character.`, { option });
  if (field === "mountOptions" && carriesSecret(value)) throw error.usage(`${option} does not take a password. ${PASSWORD_WAYS}`, { option });
  const refuse = (help: string) => error.usage(`Invalid ${option} "${value}". ${help}`, { option });
  const rule = FIELD_RULES[field];
  if (rule && !rule.pattern.test(value)) throw refuse(rule.help);
  if (field === "server" && !isIP(value) && !HOST.test(value)) throw refuse("Use the address or the name of the server, without the protocol or a path.");
  if (field === "username" && type === "pbs" && !/^[^\s:/@]+@[A-Za-z][\w.-]*(?:![\w.-]+)?$/.test(value)) throw refuse("A Proxmox Backup Server takes user@realm, such as backup@pbs, or user@realm!token.");
  if (field === "smbVersion" && !(SMB_VERSIONS as readonly string[]).includes(value)) throw refuse(`Use ${SMB_VERSIONS.join(", ")}.`);
  if (field === "domain" && value.length > 256) throw refuse("It has up to 256 characters.");
  if (field !== "pruneBackups") return value;
  const retention = RETENTION.test(value) && !(/keep-all=1/.test(value) && value.includes(",")) ? retentionOf(value.replace(/\s/g, "")) : null;
  if (!retention) throw refuse("Use rules such as keep-last=3,keep-daily=7, or keep-all=1 alone.");
  return retentionText(retention);
}

const accepts = (check: () => unknown): boolean => {
  try {
    check();
    return true;
  } catch {
    return false;
  }
};
/** The rules of a field and of a name, for a form that says in its own words what is wrong. */
export const validStorageField = (type: EditableStorageType, field: Field, value: string): boolean => accepts(() => checkField(type, field, value));
export const validStorageName = (name: string): boolean => accepts(() => checkName(name));

function checkContent(type: EditableStorageType, raw: string): string[] {
  const option = "--content";
  const content = [...new Set(raw.split(",").map((c) => c.trim()).filter(Boolean))];
  const { contents } = TYPES[type];
  if (!content.length) throw error.usage(`A storage always has a content: use ${contents.join(", ")}.`, { option });
  const unknown = content.find((c) => !(STORAGE_CONTENTS as readonly string[]).includes(c));
  if (unknown !== undefined) throw error.usage(`Invalid ${option} "${unknown}". Use ${STORAGE_CONTENTS.join(", ")}.`, { option });
  const refused = content.filter((c) => !contents.includes(c));
  if (refused.length) throw error.usage(`A storage of the type ${type} does not take ${refused.join(", ")}. It takes ${contents.join(", ")}.`, { option });
  if (content.includes("none") && content.length > 1) throw error.usage("The content none means nothing else: use it alone.", { option });
  return content;
}

interface Typed {
  fields: StorageFields;
  content?: string[];
  /** Null is every node. */
  nodes?: string[] | null;
  password?: string;
}

/** What was typed, checked without a request. What was not given is absent. */
function typedValues(type: EditableStorageType, values: StorageValues): Typed {
  const typed: Typed = { fields: {}, password: checkPassword(values.password) };
  const known = fieldsOf(type);
  for (const field of FIELD_NAMES) {
    const value = values[field];
    if (value === undefined) continue;
    const { option } = FIELDS[field];
    if (!known.includes(field)) throw error.usage(`${option} is not an option of a storage of the type ${type}, which takes ${known.map((f) => FIELDS[f].option).join(", ")}.`, { option });
    typed.fields[field] = checkField(type, field, value);
  }
  if (typed.password !== undefined && !takesPassword(type)) throw error.usage(`A storage of the type ${type} has no password: only cifs and pbs take one.`, { option: "--password-stdin" });
  if (values.content !== undefined) typed.content = checkContent(type, values.content);
  if (values.nodes !== undefined) typed.nodes = values.nodes.trim() ? words(values.nodes) : null;
  return typed;
}

async function requireNodes(transport: ProxmoxTransport, names: string[] | null | undefined): Promise<void> {
  if (!names) return;
  const nodes = await listNodes(transport);
  const missing = names.find((name) => !nodes.some((n) => n.name === name));
  if (missing !== undefined) throw unknownNode(missing, nodes);
}

/** `pvesh` takes the password as an argument, which other users of the node and the log of sudo can read. */
function requireSafeWay(transport: ProxmoxTransport, password: string | undefined): void {
  if (password === undefined || transport.origin?.url !== null) return;
  throw error.usage("This connection is local, and pvesh only takes the password as an argument, which other users of the node could read. Use a connection through the API of Proxmox for this storage.", { option: "--password-stdin" });
}

/* ------------------------------------------------------------------ Create */

interface StoragePlan extends InstantRequest {
  connection: string;
  name: string;
  /** Whether a password goes along; it is not in `params`, and its value is nowhere. */
  password: "set" | "changed" | null;
  warning: string | null;
}

export interface StorageCreateRequest extends StorageValues {
  connection: string;
  name: string;
  type?: string;
  /** Create it off. */
  disabled?: boolean;
}

export interface StorageCreatePlan extends StoragePlan {
  type: EditableStorageType;
  content: string[];
  /** The content is the default of the type. */
  contentDefault: boolean;
  nodes: string[] | null;
  enabled: boolean;
  fields: StorageFields;
  /** What has to be ready on the node. */
  note: string | null;
}

export interface StorageCreateResult {
  plan: StorageCreatePlan;
  changed: true;
}

/** The rule of Proxmox for the name of a storage. */
function checkName(name: string): void {
  const refuse = (why: string) => error.usage(`Invalid name "${name}": ${why}.`, { argument: "storage" });
  if (!/^[a-z]/i.test(name)) throw refuse("it starts with a letter");
  if (name.length < 2) throw refuse("it has two characters or more");
  if (!/^[\w.-]*[a-z0-9]$/i.test(name)) throw refuse("it has only letters, digits, hyphens, underscores and dots, and ends with a letter or a digit");
}

async function prepareCreate(transport: ProxmoxTransport, request: StorageCreateRequest, typed: Typed, type: EditableStorageType): Promise<{ plan: StorageCreatePlan; form: ProxmoxParams }> {
  const { connection, disabled = false } = request;
  const name = request.name.trim();
  const { fields, password, nodes = null } = typed;
  const rows = await readRows(transport);
  if (rows.some((r) => r.definition.name === name)) throw error.usage(`The storage ${name} already exists: change it with \`proxmox storage set\`, or use another name.`, { argument: "storage", reason: "exists" });
  await requireNodes(transport, nodes);

  const content = typed.content ?? [...TYPES[type].defaults];
  const params: ProxmoxParams = { storage: name, type };
  for (const field of FIELD_NAMES) if (fields[field]) params[FIELDS[field].param] = fields[field]!;
  params.content = content.join(",");
  if (nodes) params.nodes = nodes.join(",");
  if (disabled) params.disable = 1;
  return {
    plan: {
      connection, name, type, content, contentDefault: typed.content === undefined, nodes, enabled: !disabled,
      fields: Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null)),
      password: password === undefined ? null : "set", note: TYPES[type].note, warning: null,
      method: "POST", path: "/storage", params,
    },
    form: { ...params, ...(password === undefined ? {} : { password }) },
  };
}

/** Everything a creation can refuse without a request. */
function checkCreate(transport: ProxmoxTransport, request: StorageCreateRequest): { typed: Typed; type: EditableStorageType } {
  checkName(request.name.trim());
  const type = EDITABLE_STORAGE_TYPES.find((t) => t === request.type);
  if (!type) throw error.usage(`${request.type === undefined ? "Give the type of the storage with --type" : `Invalid --type "${request.type}". Use one of`}: ${EDITABLE_STORAGE_TYPES.join(", ")}.`, { option: "--type" });
  const typed = typedValues(type, request);
  const missing = TYPES[type].fixed.find((f) => !typed.fields[f]);
  if (missing) throw error.usage(`A storage of the type ${type} needs ${TYPES[type].fixed.map((f) => FIELDS[f].option).join(" and ")}: ${FIELDS[missing].option} is missing.`, { option: FIELDS[missing].option });
  const { password, fields } = typed;
  if (password === undefined && type === "pbs") throw error.usage(`A Proxmox Backup Server needs the password of its user, or the secret of its token. ${PASSWORD_WAYS}`, { option: "--password-stdin" });
  if (password === undefined && fields.username) throw error.usage(`The user of a CIFS storage needs a password. ${PASSWORD_WAYS}`, { option: "--password-stdin" });
  if (password !== undefined && type === "cifs" && !fields.username) throw error.usage("The password of a CIFS storage goes with a user: give it with --username.", { option: "--username" });
  requireSafeWay(transport, password);
  return { typed, type };
}

/** What the new storage would be. Never writes. */
export async function planStorageCreate(transport: ProxmoxTransport, request: StorageCreateRequest): Promise<StorageCreatePlan> {
  const { typed, type } = checkCreate(transport, request);
  return guarded("Datastore.Audit", typed.password, async () => (await prepareCreate(transport, request, typed, type)).plan);
}

/** Defines a storage. */
export async function runStorageCreate(transport: ProxmoxTransport, request: StorageCreateRequest): Promise<StorageCreateResult> {
  const { typed, type } = checkCreate(transport, request);
  return withConnectionLock(request.connection, () => guarded("Datastore.Allocate", typed.password, async () => {
    const { plan, form } = await prepareCreate(transport, request, typed, type);
    await sendInstant(transport, { ...plan, params: form });
    return { plan, changed: true };
  }));
}

/* ----------------------------------------------------------------- Warnings */

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
const listed = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? ""));
const guestList = (guests: StorageGuest[]) => guests.map((g) => `${g.type} ${g.vmid} (${g.name || "no name"})`).join(", ");
const sentences = (parts: Array<string | null | false>) => parts.filter(Boolean).join(" ") || null;

/** Name of each content in the warnings. */
const CONTENT_NAME: Record<string, string> = { images: "VM disk", rootdir: "container disk", iso: "ISO", vztmpl: "container template", backup: "backup", snippets: "snippet", import: "import image" };

/* --------------------------------------------------------------------- Set */

export interface StorageSetRequest extends StorageValues {
  connection: string;
  name: string;
  enabled?: boolean;
  /** Go on when running machines have disks in it. */
  force?: boolean;
}

export interface StorageSetPlan extends StoragePlan {
  type: EditableStorageType;
  /** Without the password; with it null and none of these, nothing would be sent. */
  changes: FieldChange[];
  /** It would leave machines that are on without their disks. */
  needsForce: boolean;
}

export interface StorageSetResult {
  plan: StorageSetPlan;
  /** False when it already was as asked. */
  changed: boolean;
}

/** Refuses to run a plan that takes the storage away from running machines without the explicit permission. */
export function requireStorageForce(plan: StorageSetPlan, force: boolean | undefined): void {
  if (plan.needsForce && !force) throw error.usage(`${plan.warning ?? ""} To go on, pass --force.`.trim(), { option: "--force", storage: plan.name });
}

function requireEditable({ name, rawType, editable }: StorageDefinition): void {
  if (!editable) throw error.usage(`${name} is of the type ${rawType}, which is only read here: change it in Proxmox.`, { argument: "storage" });
}

async function prepareSet(transport: ProxmoxTransport, request: StorageSetRequest): Promise<{ plan: StorageSetPlan; form: ProxmoxParams }> {
  const { connection, enabled, name: _name, force: _force, ...values } = request;
  const row = requireRow(await readRows(transport), request.name.trim());
  const { definition, values: current } = row;
  const { name, system } = definition;
  requireEditable(definition);
  const type = definition.type as EditableStorageType;
  if (enabled === undefined && Object.values(values).every((v) => v === undefined)) throw error.usage(`Nothing to change in ${name}: give at least one option, such as --content or --nodes.`, { argument: "storage" });
  const typed = typedValues(type, values);
  const { fields, content, nodes, password } = typed;

  for (const field of TYPES[type].fixed) {
    if (fields[field] === undefined || fields[field] === current[field]) continue;
    throw error.usage(`Proxmox does not change ${FIELDS[field].option} of a storage after it is created. Remove ${name}, which leaves its data where it is, and create it again.`, { option: FIELDS[field].option });
  }
  if (fields.username === null && current.username) throw error.usage(`The user of ${name} is changed, not taken out: give another one, or remove the storage and create it again.`, { option: "--username" });
  const username = fields.username ?? current.username ?? null;
  if (type === "cifs" && password !== undefined && username === null) throw error.usage(`${name} has no user, so it has no password: give the user too, with --username.`, { option: "--username" });
  if (type === "cifs" && password === undefined && username !== null && !current.username) throw error.usage(`The user of a CIFS storage needs a password. ${PASSWORD_WAYS}`, { option: "--password-stdin" });
  if (system && (enabled === false || nodes)) throw error.usage(`${name} is the storage of the system, which every node has: it is not turned off or limited to some nodes.`, { argument: "storage" });
  await requireNodes(transport, nodes);

  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  const gone: string[] = [];
  /** Registers one value that changes; a null `sent` is taken out. */
  const change = (field: string, param: string, from: string | null, to: string | null, sent: string | number | null) => {
    changes.push({ field, current: from, next: to });
    if (sent === null) gone.push(param);
    else params[param] = sent;
  };
  for (const field of TYPES[type].optional) {
    const next = fields[field];
    if (next !== undefined && next !== (current[field] ?? null)) change(field, FIELDS[field].param, definition.fields[field] ?? null, next, next);
  }
  const same = (a: string[], b: string[]) => words(a.join(",")).join() === words(b.join(",")).join();
  const newContent = content !== undefined && !same(content, definition.content);
  if (newContent) change("content", "content", definition.content.join(", ") || null, content.join(", "), content.join(","));
  const every = "every node";
  const newNodes = nodes !== undefined && (nodes === null ? definition.nodes !== null : definition.nodes === null || !same(nodes, definition.nodes));
  if (newNodes) change("nodes", "nodes", definition.nodes?.join(", ") ?? every, nodes?.join(", ") ?? every, nodes?.join(",") ?? null);
  const newState = enabled !== undefined && enabled !== definition.enabled;
  if (newState) change("enabled", "disable", definition.enabled ? "yes" : "no", enabled ? "yes" : "no", enabled ? null : 1);
  if (gone.length) params.delete = gone.join(",");
  if (row.digest) params.digest = row.digest;

  const turnsOff = newState && !enabled;
  const leaves = (node: string) => turnsOff || (newNodes && nodes !== null && !nodes.includes(node));
  const removed = newContent ? definition.content.filter((c) => !content.includes(c)) : [];
  const warnings: Array<string | null> = [];
  let needsForce = false;
  if (definition.enabled && (turnsOff || removed.length || (newNodes && nodes !== null))) {
    const { detail: { usedBy }, volumes } = await readDetail(transport, row);
    if (turnsOff || newNodes) {
      const affected = usedBy.guests.filter((g) => leaves(g.node));
      // One of an offline node may be on.
      const on = affected.filter((g) => g.running || g.status === "unknown");
      const hidden = total(volumes, "images", "rootdir") > 0 && (await guestsHidden(transport));
      needsForce = on.length > 0 || usedBy.guestsNotRead.length > 0 || hidden;
      warnings.push(
        hidden ? `${name} has disks, and ${HIDDEN_GUESTS}: one that is on may lose its disk.` : null,
        on.length ? `Machines that are on have disks in ${name}: ${guestList(on)}. Without it they do not start again, and are not backed up, migrated or given snapshots.` : null,
        affected.length > on.length ? `These do not start without it: ${guestList(affected.filter((g) => !on.includes(g)))}.` : null,
        usedBy.guestsNotRead.length ? `The configuration of ${usedBy.guestsNotRead.join(", ")} could not be read, and may use it too.` : null,
        turnsOff && usedBy.jobs?.length ? `The backup jobs that save to it fail while it is off: ${usedBy.jobs.map((j) => j.id).join(", ")}.` : null,
      );
    }
    const hidden = removed.filter((c) => total(volumes, c) > 0).map((c) => plural(total(volumes, c), CONTENT_NAME[c] ?? c));
    warnings.push(
      hidden.length ? `${listed(hidden)} in ${name} will no longer appear in Proxmox; the data stays where it is.` : null,
      removed.length && usedBy.nodesNotRead.length ? `What ${name} has could not be read on ${usedBy.nodesNotRead.join(", ")}.` : null,
    );
  }
  if (type === "pbs" && password === undefined && changes.some((c) => c.field === "username")) warnings.push("The saved password stays, and goes with the new user: give the one of that user if it is another.");

  return {
    plan: { connection, name, type, changes, password: password === undefined ? null : "changed", needsForce, warning: sentences(warnings), method: "PUT", path: `/storage/${name}`, params },
    form: { ...params, ...(password === undefined ? {} : { password }) },
  };
}

/** The password as it is sent, checked before anything else, and refused where it would be exposed. */
function checkSecret(transport: ProxmoxTransport, request: StorageSetRequest): string | undefined {
  const password = checkPassword(request.password);
  requireSafeWay(transport, password);
  return password;
}

/** What would change in the storage. Never writes. */
export async function planStorageSet(transport: ProxmoxTransport, request: StorageSetRequest): Promise<StorageSetPlan> {
  return guarded("Datastore.Audit", checkSecret(transport, request), async () => (await prepareSet(transport, request)).plan);
}

/** Changes the definition of a storage. */
export async function runStorageSet(transport: ProxmoxTransport, request: StorageSetRequest): Promise<StorageSetResult> {
  const password = checkSecret(transport, request);
  return withConnectionLock(request.connection, () => guarded("Datastore.Allocate", password, async () => {
    const { plan, form } = await prepareSet(transport, request);
    if (!plan.changes.length && plan.password === null) return { plan, changed: false };
    requireStorageForce(plan, request.force);
    await sendInstant(transport, { ...plan, params: form });
    return { plan, changed: true };
  }));
}

/* ------------------------------------------------------------------ Remove */

export interface StorageRemovalRequest {
  connection: string;
  name: string;
}

export interface StorageRemovalPlan extends InstantRequest {
  connection: string;
  name: string;
  storage: StorageDetail;
  note: string;
  warning: string | null;
}

export interface StorageRemovalResult {
  plan: StorageRemovalPlan;
  changed: true;
  removed: true;
}

async function prepareRemoval(transport: ProxmoxTransport, { connection, name: asked }: StorageRemovalRequest): Promise<StorageRemovalPlan> {
  const row = requireRow(await readRows(transport), asked.trim());
  const { name, system } = row.definition;
  if (system) throw error.usage(`${name} is the storage of the system, which every node has: it is not removed.`, { argument: "storage" });
  requireEditable(row.definition);
  const { detail: storage, volumes } = await readDetail(transport, row);
  const { guests, guestsNotRead, jobs, nodesNotRead } = storage.usedBy;
  if (guests.length) throw error.usage(`${name} is not removed: these machines have disks in it: ${guestList(guests)}. Move or remove their disks first.`, { argument: "storage", vmids: guests.map((g) => g.vmid) });
  if (guestsNotRead.length) throw error.usage(`${name} is not removed: the configuration of ${guestsNotRead.join(", ")} could not be read, and may have disks in it. Try again when their nodes answer.`, { argument: "storage", vmids: guestsNotRead });

  const disks = total(volumes, "images", "rootdir");
  if (disks > 0 && (await guestsHidden(transport))) {
    throw error.usage(`${name} is not removed: it has ${plural(disks, "disk")}, and ${HIDDEN_GUESTS}. Give the token VM.Audit, as the role PVEAuditor does, and try again.`, { argument: "storage" });
  }
  const files = ([["image", total(volumes, "iso", "vztmpl", "import")], ["backup", total(volumes, "backup")], ["snippet", total(volumes, "snippets")]] as const).filter(([, count]) => count > 0).map(([one, count]) => plural(count, one));
  return {
    connection, name, storage,
    note: "Only the definition leaves Proxmox: the data stays where it is.",
    warning: sentences([
      files.length > 0 && `It has ${listed(files)}, which no longer appear in Proxmox.`,
      disks > 0 && `It has ${plural(disks, "disk")} that no present configuration uses, such as one of a snapshot or a leftover.`,
      nodesNotRead.length > 0 && `What it has could not be read on ${nodesNotRead.join(", ")}.`,
      !!jobs?.length && `These backup jobs save to it: ${jobs.map((j) => j.id).join(", ")}. They stay without a destination until changed.`,
      jobs === null && "The backup jobs could not be read, and may save to it.",
      storage.hasEncryptionKey && "Proxmox deletes its copy of the encryption key: without another copy, the encrypted backups cannot be read.",
    ]),
    method: "DELETE", path: `/storage/${name}`, params: {},
  };
}

/** What the removal would take out. Never writes. */
export async function planStorageRemoval(transport: ProxmoxTransport, request: StorageRemovalRequest): Promise<StorageRemovalPlan> {
  return guarded("Datastore.Audit", undefined, () => prepareRemoval(transport, request));
}

/** Removes the definition of a storage. */
export async function runStorageRemoval(transport: ProxmoxTransport, request: StorageRemovalRequest): Promise<StorageRemovalResult> {
  return withConnectionLock(request.connection, () => guarded("Datastore.Allocate", undefined, async () => {
    const plan = await prepareRemoval(transport, request);
    await sendInstant(transport, plan);
    return { plan, changed: true, removed: true };
  }));
}
