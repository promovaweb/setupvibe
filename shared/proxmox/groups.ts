/**
 * Proxmox VE resource pools, guest tags and group selection (spec 0108,
 * FR-001, NFR-001, NFR-002).
 *
 * Reads pools with their members and summed usage, tags in use with datacenter
 * rules (`tag-style`, `user-tag-access`, `registered-tags`), and resolves a
 * group selector (`tag`, `pool`, `node`, `type`, `vmid`) by intersection.
 * Templates are never eligible for bulk actions and are reported in `excluded`.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { maskText } from "./node.ts";
import { configSchema, flag, listGuests, listNodes, num, read, text, type GuestStatus, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { guestsHidden } from "./storage.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

/* --------------------------------------------------------------- Constants */

/** Resource pool name accepted on creation; nested pools with `/` are read as returned by Proxmox. */
export const POOL_NAME_PATTERN = /^[A-Za-z0-9._-]+$/;
/** Guest tag: lowercase letters, digits, hyphens, underscores, dots and plus signs, starting with a letter or digit. */
export const TAG_PATTERN = /^[a-z0-9][a-z0-9_.+-]*$/;
export const CONTROL_CHAR = /[\x00-\x1f\x7f]/;

export const BULK_ACTIONS = ["start", "shutdown", "stop", "reboot", "suspend"] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number];

export const NODE_GUEST_ACTIONS = ["start", "stop", "migrate"] as const;
export type NodeGuestAction = (typeof NODE_GUEST_ACTIONS)[number];

export const BULK_PARALLEL_DEFAULT = 2;
export const BULK_PARALLEL_MAX = 8;
export const NODE_GUESTS_TIMEOUT_MS = 600_000;

export const POOL_AUDIT = "Pool.Audit on /";
export const POOL_ALLOCATE = "Pool.Allocate on /pool/<poolid>";
export const VM_AUDIT = "VM.Audit on /vms";
export const VM_OPTIONS = "VM.Config.Options on /vms/<vmid>";
export const VM_POWER = "VM.PowerMgmt on /vms/<vmid>";
export const NODE_POWER_ALL = "VM.PowerMgmt on /";
export const NODE_MIGRATE_ALL = "VM.Migrate on /";

export const HIDDEN_GUESTS_WARNING = "This token does not see every guest (it lacks VM.Audit on /vms), so other guests may match this selection.";

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

/** Runs `work` with Proxmox messages masked and names the missing privilege on 403. */
export async function guardedGroup<T>(needs: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([k, v]) => [k, typeof v === "string" ? maskText(v) : v]));
    const named = e.kind === "forbidden" && !e.message.includes("This needs the privilege") ? ` This needs the privilege ${needs}.` : "";
    throw new ProxmoxError(e.kind, `${maskText(e.message)}${named}`, details);
  }
}

export function validatePoolName(poolid: string): void {
  if (!POOL_NAME_PATTERN.test(poolid)) {
    throw error.usage(`Invalid pool name "${poolid}". Use letters, digits, dots, underscores and hyphens without spaces.`, { argument: "pool" });
  }
}

export function validateTagName(tag: string): void {
  if (!TAG_PATTERN.test(tag)) {
    throw error.usage(`Invalid tag "${tag}". Use lowercase letters, digits, hyphens, underscores, dots and plus signs, starting with a letter or digit.`, { argument: "tag" });
  }
}

export function validateComment(comment: string | undefined): void {
  if (comment === undefined) return;
  if (CONTROL_CHAR.test(comment)) throw error.usage("Invalid --comment: it has a line break or a control character.", { option: "--comment" });
  if (comment.length > 4096) throw error.usage("Invalid --comment: it has up to 4096 characters.", { option: "--comment" });
}

/* ------------------------------------------------------------------- Pools */

export interface PoolSummary {
  poolid: string;
  comment: string | null;
  vms: number;
  containers: number;
  storages: number;
}

export interface PoolGuestMember {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  template: boolean;
  cpu: number | null;
  cores: number | null;
  memUsedBytes: number | null;
  memTotalBytes: number | null;
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
  tags: string[];
}

export interface PoolStorageMember {
  storage: string;
  node: string;
  type: string | null;
  status: string | null;
  usedBytes: number | null;
  totalBytes: number | null;
}

export interface PoolUsage {
  cpuUsed: number | null;
  cores: number;
  memUsedBytes: number;
  memTotalBytes: number;
  diskUsedBytes: number;
  diskTotalBytes: number;
}

export interface PoolDetail {
  poolid: string;
  comment: string | null;
  guests: PoolGuestMember[];
  storages: PoolStorageMember[];
  usage: PoolUsage;
}

const memberRowSchema = z.object({
  id: text,
  type: text,
  vmid: num,
  name: text,
  node: text,
  status: text,
  lock: text,
  storage: text,
  plugintype: text,
  pool: text,
  tags: text,
  template: flag,
  cpu: num,
  maxcpu: num,
  mem: num,
  maxmem: num,
  disk: num,
  maxdisk: num,
});

const poolsListSchema = z.array(z.object({
  poolid: z.string(),
  comment: text,
  members: z.array(memberRowSchema).optional(),
}));

const poolDetailSchema = z.union([
  z.object({ comment: text, members: z.array(memberRowSchema).nullish().transform((v) => v ?? []) }),
  z.array(z.object({ poolid: text, comment: text, members: z.array(memberRowSchema).nullish().transform((v) => v ?? []) })),
]);

const resourcesListSchema = z.array(memberRowSchema);

const parseTags = (value: string | null) => (value ?? "").split(/[;,\s]+/).filter(Boolean).sort();

function normalizeGuestStatus(status: string | null, lock: string | null): GuestStatus {
  if (status === "stopped") return lock === "suspended" ? "suspended" : "stopped";
  if (status === "running" || status === "paused" || status === "suspended") return status;
  return "unknown";
}

function toPoolGuest(r: z.output<typeof memberRowSchema>): PoolGuestMember {
  const status = normalizeGuestStatus(r.status, r.lock);
  return {
    vmid: r.vmid ?? 0,
    name: r.name ?? "",
    type: r.type === "lxc" ? "lxc" : "vm",
    node: r.node ?? "",
    status,
    template: r.template,
    cpu: status === "unknown" ? null : r.cpu,
    cores: r.maxcpu,
    memUsedBytes: status === "unknown" ? null : r.mem,
    memTotalBytes: r.maxmem,
    diskUsedBytes: status === "unknown" ? null : r.disk,
    diskTotalBytes: r.maxdisk,
    tags: parseTags(r.tags),
  };
}

function toPoolStorage(r: z.output<typeof memberRowSchema>): PoolStorageMember {
  return {
    storage: r.storage ?? r.id?.split("/").at(-1) ?? "",
    node: r.node ?? "",
    type: r.plugintype,
    status: r.status,
    usedBytes: r.disk,
    totalBytes: r.maxdisk,
  };
}

function sumPoolUsage(guests: PoolGuestMember[]): PoolUsage {
  let cpuUsed: number | null = null;
  let cores = 0;
  let memUsedBytes = 0;
  let memTotalBytes = 0;
  let diskUsedBytes = 0;
  let diskTotalBytes = 0;
  for (const g of guests) {
    if (g.cpu !== null) cpuUsed = (cpuUsed ?? 0) + g.cpu * (g.cores ?? 1);
    cores += g.cores ?? 0;
    memUsedBytes += g.memUsedBytes ?? 0;
    memTotalBytes += g.memTotalBytes ?? 0;
    diskUsedBytes += g.diskUsedBytes ?? 0;
    diskTotalBytes += g.diskTotalBytes ?? 0;
  }
  return { cpuUsed, cores, memUsedBytes, memTotalBytes, diskUsedBytes, diskTotalBytes };
}

/** Lists all resource pools with member counts (VMs, containers and storages). */
export async function listPools(transport: ProxmoxTransport): Promise<PoolSummary[]> {
  const pools = await guardedGroup(POOL_AUDIT, () => read(transport, poolsListSchema, "/pools"));
  if (!pools.length) return [];
  const needsResources = pools.some((p) => p.members === undefined);
  const resources = needsResources
    ? await guardedGroup(VM_AUDIT, () => read(transport, resourcesListSchema, "/cluster/resources")).catch(() => [])
    : [];

  return pools.map((p): PoolSummary => {
    const members = p.members ?? resources.filter((r) => r.pool === p.poolid);
    let vms = 0;
    let containers = 0;
    let storages = 0;
    for (const m of members) {
      if (m.type === "qemu") vms += 1;
      else if (m.type === "lxc") containers += 1;
      else if (m.type === "storage") storages += 1;
    }
    return { poolid: p.poolid, comment: p.comment === null ? null : maskText(p.comment), vms, containers, storages };
  }).sort((a, b) => byName(a.poolid, b.poolid));
}

/** Reads one resource pool with all guest and storage members and summed usage. */
export async function getPool(transport: ProxmoxTransport, poolid: string): Promise<PoolDetail> {
  const pools = await guardedGroup(POOL_AUDIT, () => read(transport, poolsListSchema, "/pools"));
  const exists = pools.find((p) => p.poolid === poolid);
  if (!exists) {
    const names = pools.map((p) => p.poolid).sort(byName).join(", ") || "none";
    throw new ProxmoxError("not-found", `Pool "${poolid}" does not exist. Existing: ${names}.`, { poolid });
  }
  const path = poolid.includes("/") ? "/pools" : `/pools/${encodeURIComponent(poolid)}`;
  const params = poolid.includes("/") ? { poolid } : undefined;
  const raw = await guardedGroup(`Pool.Audit on /pool/${poolid}`, () => read(transport, poolDetailSchema, path, params));
  const detail = Array.isArray(raw) ? (raw.find((r) => r.poolid === poolid) ?? raw[0]) : raw;
  const members = detail?.members ?? [];
  const guests = members.filter((m) => m.type === "qemu" || m.type === "lxc").map(toPoolGuest).sort((a, b) => a.vmid - b.vmid);
  const storages = members.filter((m) => m.type === "storage").map(toPoolStorage).sort((a, b) => byName(a.node, b.node) || byName(a.storage, b.storage));
  const comment = detail?.comment ?? exists.comment ?? null;
  return { poolid, comment: comment === null ? null : maskText(comment), guests, storages, usage: sumPoolUsage(guests) };
}

/* -------------------------------------------------------------------- Tags */

export interface TagColor {
  background: string;
  text: string | null;
}

export interface TagSummary {
  tag: string;
  count: number;
  color: TagColor | null;
  registered: boolean;
}

export interface TagRules {
  registeredTags: string[];
  userAllow: "free" | "list" | "existing" | "none";
  userAllowList: string[];
  ordering: "alphabetical" | "config";
  caseSensitive: boolean;
  shape: string | null;
  allowedTags: string[] | null;
}

export interface TagListResult {
  tags: TagSummary[];
  rules: TagRules;
  warning: string | null;
}

export interface TagDetail {
  tag: string;
  color: TagColor | null;
  registered: boolean;
  guests: ProxmoxGuest[];
}

function parseKeyPairs(value: unknown): Record<string, string> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, String(v)]));
  }
  if (typeof value !== "string") return {};
  return Object.fromEntries(value.split(",").filter(Boolean).map((part) => {
    const at = part.indexOf("=");
    return at < 0 ? [part, ""] : [part.slice(0, at), part.slice(at + 1)];
  }));
}

function normalizeHex(raw: string | undefined): string | null {
  if (!raw) return null;
  const clean = raw.replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean.toLowerCase()}` : null;
}

function parseColorMap(raw: string | undefined): Map<string, TagColor> {
  const map = new Map<string, TagColor>();
  if (!raw) return map;
  for (const entry of raw.split(";").filter(Boolean)) {
    const [tag, bg, fg] = entry.split(":");
    const background = normalizeHex(bg);
    if (tag && background) map.set(tag, { background, text: normalizeHex(fg) });
  }
  return map;
}

function parseTagList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") return value.split(/[;,\s]+/).filter(Boolean);
  return [];
}

/** Reads datacenter tag rules and color map from `/cluster/options`; returns defaults if unreadable. */
export async function readTagConfig(transport: ProxmoxTransport): Promise<{ rules: TagRules; colors: Map<string, TagColor>; warning: string | null }> {
  let raw: Record<string, unknown> = {};
  let warning: string | null = null;
  try {
    raw = await read(transport, configSchema, "/cluster/options");
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    warning = `Datacenter tag rules could not be read (${e.kind}).`;
  }
  const style = parseKeyPairs(raw["tag-style"]);
  const access = parseKeyPairs(raw["user-tag-access"]);
  const allow = access["user-allow"];
  const userAllow: TagRules["userAllow"] = allow === "list" || allow === "existing" || allow === "none" ? allow : "free";
  const ordering: TagRules["ordering"] = style.ordering === "config" ? "config" : "alphabetical";
  const rules: TagRules = {
    registeredTags: parseTagList(raw["registered-tags"]),
    userAllow,
    userAllowList: parseTagList(access["user-allow-list"]),
    ordering,
    caseSensitive: style["case-sensitive"] === "1" || style["case-sensitive"] === "true",
    shape: style.shape || null,
    allowedTags: raw["allowed-tags"] !== undefined ? parseTagList(raw["allowed-tags"]) : null,
  };
  return { rules, colors: parseColorMap(style["color-map"]), warning };
}

/** Lists every tag currently in use across guests, with guest count, datacenter color and rules. */
export async function listTags(transport: ProxmoxTransport): Promise<TagListResult> {
  const [guests, { rules, colors, warning }] = await Promise.all([
    guardedGroup(VM_AUDIT, () => listGuests(transport)),
    readTagConfig(transport),
  ]);
  const counts = new Map<string, number>();
  for (const g of guests) {
    for (const tag of g.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const registered = new Set(rules.registeredTags);
  const tags: TagSummary[] = [...counts.entries()].map(([tag, count]) => ({
    tag, count, color: colors.get(tag) ?? null, registered: registered.has(tag),
  }));
  if (rules.ordering === "alphabetical") tags.sort((a, b) => byName(a.tag, b.tag));
  return { tags, rules, warning };
}

/** Lists all guests carrying a specific tag. Fails with not-found if no guest uses it. */
export async function getTag(transport: ProxmoxTransport, tag: string): Promise<TagDetail> {
  const [guests, { rules, colors }] = await Promise.all([
    guardedGroup(VM_AUDIT, () => listGuests(transport, { tag })),
    readTagConfig(transport),
  ]);
  if (!guests.length) throw new ProxmoxError("not-found", `No guest uses tag "${tag}".`, { tag });
  return { tag, color: colors.get(tag) ?? null, registered: rules.registeredTags.includes(tag), guests };
}

/* --------------------------------------------------------------- Selection */

export interface GroupSelector {
  tags?: string[];
  pool?: string;
  node?: string;
  type?: GuestType;
  vmids?: number[];
}

export interface SelectionGuest {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  tags: string[];
  pool: string | null;
  lock: string | null;
  template: boolean;
}

export interface ExcludedGuest {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  reason: "template" | "already-in-state" | "locked" | "unsupported-type" | "unreachable" | "this-machine";
  detail: string;
}

export interface SelectionResult {
  selector: GroupSelector;
  guests: SelectionGuest[];
  excluded: ExcludedGuest[];
  hiddenWarning: string | null;
}

export function hasSelector(s: GroupSelector): boolean {
  return Boolean((s.tags && s.tags.length > 0) || s.pool || s.node || s.type || (s.vmids && s.vmids.length > 0));
}

/** Resolves guests matching all criteria in `selector` (intersection). Templates are excluded by default. */
export async function resolveSelection(
  transport: ProxmoxTransport,
  selector: GroupSelector,
  options: { includeTemplates?: boolean } = {},
): Promise<SelectionResult> {
  if (!hasSelector(selector)) {
    throw error.usage("Specify at least one selector: --tag, --pool, --node, --type or --vmid.", { option: "--tag" });
  }
  const poolVmids = selector.pool ? new Set((await getPool(transport, selector.pool)).guests.map((g) => g.vmid)) : null;
  const [rows, nodes, hidden] = await Promise.all([
    guardedGroup(VM_AUDIT, () => read(transport, resourcesListSchema, "/cluster/resources", { type: "vm" })),
    listNodes(transport).catch(() => []),
    guestsHidden(transport),
  ]);
  const offline = new Set(nodes.filter((n) => n.status === "offline").map((n) => n.name));
  const vmidSet = selector.vmids?.length ? new Set(selector.vmids) : null;
  // A vmid that was typed and does not exist is a mistake to point out, not a guest left out.
  const known = new Set(rows.map((r) => r.vmid));
  const unknown = [...(vmidSet ?? [])].filter((vmid) => !known.has(vmid));
  if (unknown.length) {
    throw new ProxmoxError("not-found", `${unknown.length === 1 ? `Guest ${unknown[0]} does` : `Guests ${unknown.join(", ")} do`} not exist or this token does not see it.`, { vmids: unknown });
  }

  const matched: SelectionGuest[] = [];
  const excluded: ExcludedGuest[] = [];

  for (const r of rows) {
    if (r.type !== "qemu" && r.type !== "lxc") continue;
    const vmid = r.vmid ?? 0;
    const type: GuestType = r.type === "lxc" ? "lxc" : "vm";
    const node = r.node ?? "";
    const status: GuestStatus = offline.has(node) ? "unknown" : normalizeGuestStatus(r.status, r.lock);
    const tags = parseTags(r.tags);

    if (selector.tags?.length && !selector.tags.every((t) => tags.includes(t))) continue;
    if (poolVmids && !poolVmids.has(vmid) && r.pool !== selector.pool) continue;
    if (selector.node && node !== selector.node) continue;
    if (selector.type && type !== selector.type) continue;
    if (vmidSet && !vmidSet.has(vmid)) continue;

    const guest: SelectionGuest = {
      vmid, name: r.name ?? "", type, node, status, tags, pool: r.pool, lock: r.lock, template: r.template,
    };
    if (guest.template && !options.includeTemplates) {
      excluded.push({ vmid, name: guest.name, type, node, status, reason: "template", detail: "Template guests never enter bulk actions" });
    } else {
      matched.push(guest);
    }
  }

  matched.sort((a, b) => a.vmid - b.vmid);
  excluded.sort((a, b) => a.vmid - b.vmid);

  if (!matched.length && !excluded.length) {
    throw new ProxmoxError("not-found", "No guest matches the selection.", { selector });
  }
  return { selector, guests: matched, excluded, hiddenWarning: hidden ? HIDDEN_GUESTS_WARNING : null };
}
