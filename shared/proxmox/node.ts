/**
 * Administration of a Proxmox node (spec 0106): its state, services, pending
 * updates, DNS, time, certificates, system log, tasks and power.
 *
 * What is here may cut the connection or the cluster, so:
 *
 * - a service the connection depends on is never stopped, with any option, and
 *   its restart and reload need `allowEssential`;
 * - the power of a node needs its name typed again, and `allowQuorumLoss` when
 *   the cluster would be left without quorum; what cannot be read about the
 *   quorum refuses it;
 * - the guide of the updates only reads: a person installs them on the node;
 * - every line of a log goes through `maskLines`, with a limit of lines.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection. Every route here takes an API token. The power of
 * a node has no task in Proxmox, so there is nothing to follow after it.
 */
import { isIP } from "node:net";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { maskSecrets } from "../state/log.ts";
import { waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { getClusterOptions, getClusterStatus, listHaResources, type ClusterStatus } from "./cluster.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { flag, listGuests, listNodes, num, read, text, type GuestType, type ProxmoxNode } from "./resources.ts";
import { sendTask } from "./snapshots.ts";
import { clean, guestsHidden } from "./storage.ts";
import { refuseThisMachine } from "./this-machine.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

export const SERVICE_ACTIONS = ["start", "stop", "restart", "reload"] as const;
export type ServiceAction = (typeof SERVICE_ACTIONS)[number];
export const POWER_ACTIONS = ["reboot", "shutdown"] as const;
export type PowerAction = (typeof POWER_ACTIONS)[number];

/** Limit of the refresh of the list of packages, which goes to every repository. */
export const REFRESH_TIMEOUT_MS = 600_000;
export const LOG_LINES = 100;
export const LOG_LINES_MAX = 5000;
export const TASK_LIMIT = 50;
export const TASK_LIMIT_MAX = 500;
/** Days left from which a certificate asks for attention. */
export const CERTIFICATE_DAYS = 30;
/** The same as the `apt full-upgrade` of the manual of Proxmox, which warns that `apt upgrade` may leave a node half updated. */
export const UPDATE_COMMAND = "apt update && apt dist-upgrade";

/** Without them, SetupVibe loses the API, the cluster or the way in to fix it. Newer systems name the unit of sshd `ssh`. */
const ESSENTIAL = new Set(["pveproxy", "pvedaemon", "pve-cluster", "corosync", "sshd", "ssh"]);
export const isEssential = (service: string): boolean => ESSENTIAL.has(service);

const DAY = 86_400;
const audit = (node: string) => `Sys.Audit on /nodes/${node}`;
const modify = (node: string) => `Sys.Modify on /nodes/${node}`;
const syslog = (node: string) => `Sys.Syslog on /nodes/${node}`;
const power = (node: string) => `Sys.PowerMgmt on /nodes/${node}`;

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const iso = (epoch: number | null) => (epoch === null ? null : new Date(epoch * 1000).toISOString());
const epochOf = (now: Date) => Math.floor(now.getTime() / 1000);
const sentences = (parts: Array<string | null | false>) => parts.filter(Boolean).join(" ") || null;

/* ----------------------------------------------------------------- Secrets */

/** Names whose value is a secret, also inside a longer name such as `DB_PASSWORD`. */
const SECRET_WORD = "[\\w-]*(?:pass(?:word|wd|phrase)?|secret|token|credentials?|(?:api|access|auth|private|encryption)[_-]?key)";
const SECRET_VALUE = `("[^"]*"|'[^']*'|[^\\s,;&]+)`;
const SECRETS: Array<[RegExp, string]> = [
  // The user and the password of an address, up to its last @.
  [/\b([a-z][a-z\d+.-]*:\/\/)[^\s"']*@/gi, "$1***@"],
  [/\b(Authorization\\?["']?\s*[=:]\s*\\?["']?(?:[A-Za-z]+\s+)?)[^\s"'\\]+/gi, "$1***"],
  [/\b(Bearer\s+)[^\s"',\\]+/gi, "$1***"],
  [new RegExp(`\\b(${SECRET_WORD}\\\\?["']?\\s*[=:]\\s*)${SECRET_VALUE}`, "gi"), "$1***"],
  // An option of a command, which sudo and cron write to the log.
  [new RegExp(`(--?${SECRET_WORD}\\s+)(?!-)${SECRET_VALUE}`, "gi"), "$1***"],
  [/\b(PVE\w*:[^\s:]+:[\dA-F]{8}::)[\w+/=]+/g, "$1***"],
  [/\b(tskey-|gh[pousr]_|github_pat_|glpat-|xox[a-z]-|sk-)[\w-]{6,}/g, "$1***"],
];

/** Takes the secrets out of one text of Proxmox. */
export const maskText = (source: string): string => SECRETS.reduce((value, [pattern, mask]) => value.replace(pattern, mask), clean(maskSecrets(source)));

/** `Dec 27 11:58:00 pve1 pveproxy[10]: `, with who wrote the line. */
const LINE_START = /^\w{3} [ \d]\d \d\d:\d\d:\d\d \S+ ([^\s:[]+)[^:]*: ?/;
/** Longest private key that is waited to end: one that never does would hide the rest of the log. */
const KEY_LINES = 120;

/** Takes the secrets out of the lines of a log. A private key takes many, and the first ones may have been left out. */
export function maskLines(lines: string[]): string[] {
  const out: string[] = [];
  const hidden = (line: string) => `${line.match(LINE_START)?.[0] ?? ""}***`;
  let left = 0;
  for (const line of lines) {
    const ends = /-----END [A-Z\d ]*PRIVATE KEY-----/.test(line);
    if (left > 0) {
      out.push(hidden(line));
      left = ends ? 0 : left - 1;
      continue;
    }
    if (/-----BEGIN [A-Z\d ]*PRIVATE KEY-----/.test(line)) {
      out.push(hidden(line));
      left = ends ? 0 : KEY_LINES;
      continue;
    }
    if (ends) {
      for (let i = out.length - 1; i >= 0 && /^[A-Za-z\d+/=]{16,}$/.test(out[i]!.replace(LINE_START, "")); i--) out[i] = hidden(out[i]!);
      out.push(hidden(line));
      continue;
    }
    out.push(maskText(line));
  }
  return out;
}

/** Runs `work` with every message of Proxmox masked, and the privilege named when it is what is missing. */
async function guarded<T>(needs: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? maskText(value) : value]));
    const named = e.kind === "forbidden" && !e.message.includes("This needs the privilege") ? ` This needs the privilege ${needs}.` : "";
    throw new ProxmoxError(e.kind, `${maskText(e.message)}${named}`, details);
  }
}

/** Reads one route of a node. */
const readOf = <S extends z.ZodType>(transport: ProxmoxTransport, schema: S, node: string, route: string, params?: Record<string, string>, needs = audit(node)) =>
  guarded(needs, () => read(transport, schema, `/nodes/${node}/${route}`, params));

/** Reads what only refines the answer: a failure becomes a note. */
async function optional<T>(what: string, notes: string[], work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    notes.push(`The ${what} could not be read: ${e.message}`);
    return null;
  }
}

/** A node that exists and is not offline; without a name, the only one there is. */
async function nodeOf(transport: ProxmoxTransport, name: string | undefined): Promise<ProxmoxNode> {
  const nodes = await guarded("Sys.Audit on /", () => listNodes(transport));
  if (name === undefined && nodes.length > 1) throw error.usage(`Choose the node with --node: ${nodes.map((n) => n.name).join(", ")}.`, { option: "--node" });
  const node = name === undefined ? nodes[0] : nodes.find((n) => n.name === name);
  if (!node) throw unknownNode(name ?? "", nodes);
  if (node.status === "offline") throw offlineError(node.name);
  return node;
}

/* ------------------------------------------------------------------- State */

export interface Usage {
  usedBytes: number | null;
  totalBytes: number | null;
}

export interface NodeSubscription {
  /** `active`, `notfound`, `new`, `invalid`, `expired` or `suspended`. The key and the id of the server never come out. */
  status: string;
  level: string | null;
  product: string | null;
  nextDue: string | null;
  message: string | null;
}

export interface NodeRepository {
  file: string;
  enabled: boolean;
  types: string[];
  uris: string[];
  suites: string[];
  components: string[];
  comment: string | null;
  /** Only answers a node with a subscription. */
  enterprise: boolean;
}

export interface NodeDetail {
  name: string;
  status: ProxmoxNode["status"];
  /** Of Proxmox VE. */
  version: string | null;
  /** The one that runs. */
  kernel: string | null;
  /** The newest one that is installed. */
  newestKernel: string | null;
  /** Whether a newer kernel waits for a restart; null when it cannot be known. */
  rebootPending: boolean | null;
  cpu: { model: string | null; sockets: number | null; cores: number | null; threads: number | null; used: number | null };
  /** Of 1, 5 and 15 minutes. */
  load: number[];
  memory: Usage;
  swap: Usage;
  rootDisk: Usage;
  uptimeSeconds: number | null;
  bootMode: "efi" | "legacy-bios" | null;
  /** Null when the node did not start by EFI. */
  secureBoot: boolean | null;
  subscription: NodeSubscription | null;
  repositories: NodeRepository[] | null;
  warning: string | null;
  /** What could not be read, in sentences. */
  notes: string[];
}

const usageSchema = z.object({ used: num, total: num }).nullish();
const statusSchema = z.object({
  pveversion: text, kversion: text, "current-kernel": z.object({ release: text }).nullish(), uptime: num, cpu: num, loadavg: z.array(num).nullish(),
  cpuinfo: z.object({ model: text, sockets: num, cores: num, cpus: num }).nullish(), memory: usageSchema, swap: usageSchema, rootfs: usageSchema,
  "boot-info": z.object({ mode: text, secureboot: flag }).nullish(),
});
const versionsSchema = z.array(z.object({ Package: z.string(), CurrentState: text, RunningKernel: text }));
const subscriptionSchema = z.object({ status: text, level: text, productname: text, nextduedate: text, message: text });
const words = z.array(z.string()).nullish().transform((v) => v ?? []);
const repositoriesSchema = z.object({
  files: z.array(z.object({ path: text, repositories: z.array(z.object({ Types: words, URIs: words, Suites: words, Components: words, Enabled: flag, Comment: text })).nullish() })).nullish(),
  errors: z.array(z.object({ path: text, error: text })).nullish(),
});

const usageOf = (raw: z.output<typeof usageSchema>): Usage => ({ usedBytes: raw?.used ?? null, totalBytes: raw?.total ?? null });

/** Compares two versions by their numbers: `6.8.12-10-pve` comes after `6.8.12-4-pve`. */
function compareKernels(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.match(/\d+/g)?.map(Number) ?? []);
  for (let i = 0; i < Math.max(x!.length, y!.length); i++) {
    const difference = (x![i] ?? 0) - (y![i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Package of one kernel, such as `proxmox-kernel-6.8.12-4-pve-signed`; the ones that only follow a series are out. */
const KERNEL_PACKAGE = /^(?:pve|proxmox)-kernel-(\d+(?:\.\d+)+-\d+-pve)(?:-signed)?$/;

const readSubscription = async (transport: ProxmoxTransport, node: string): Promise<NodeSubscription> => {
  const raw = await readOf(transport, subscriptionSchema, node, "subscription");
  return { status: raw.status ?? "unknown", level: raw.level, product: raw.productname, nextDue: raw.nextduedate, message: raw.message === null ? null : maskText(raw.message) };
};

async function readRepositories(transport: ProxmoxTransport, node: string, notes: string[]): Promise<NodeRepository[]> {
  const raw = await readOf(transport, repositoriesSchema, node, "apt/repositories");
  for (const { path, error: reason } of raw.errors ?? []) notes.push(`Proxmox could not read ${path ?? "a file of repositories"}: ${maskText(reason ?? "unknown error")}`);
  return (raw.files ?? []).flatMap(({ path, repositories }) => (repositories ?? []).map((r): NodeRepository => ({
    file: path ?? "", enabled: r.Enabled, types: r.Types, uris: r.URIs.map(maskText), suites: r.Suites, components: r.Components, comment: r.Comment === null ? null : maskText(r.Comment),
    enterprise: r.URIs.some((uri) => /^https?:\/\/(?:[^/]*@)?enterprise\.proxmox\.com(?:[:/]|$)/i.test(uri)),
  })));
}

const ENTERPRISE = "An enterprise repository is on without an active subscription: the refresh of the list of packages fails on it. In the web interface of Proxmox, in Updates, Repositories of the node, turn it off and add the no-subscription one.";
/** The warning of the repositories; null when all is right or when it cannot be told. */
const enterpriseWarning = (subscription: NodeSubscription | null, repositories: NodeRepository[] | null) =>
  subscription && subscription.status !== "active" && repositories?.some((r) => r.enabled && r.enterprise) ? ENTERPRISE : null;

async function readEnterprise(transport: ProxmoxTransport, node: string, notes: string[]): Promise<string | null> {
  const [subscription, repositories] = await Promise.all([
    optional("subscription", notes, () => readSubscription(transport, node)),
    optional("repositories", notes, () => readRepositories(transport, node, notes)),
  ]);
  return enterpriseWarning(subscription, repositories);
}

/** The whole state of a node. What only refines it goes to `notes` when it cannot be read. */
export async function readNode(transport: ProxmoxTransport, name: string): Promise<NodeDetail> {
  const { status } = await nodeOf(transport, name);
  const raw = await readOf(transport, statusSchema, name, "status");
  const notes: string[] = [];
  const [versions, subscription, repositories] = await Promise.all([
    optional("installed kernels", notes, () => readOf(transport, versionsSchema, name, "apt/versions")),
    optional("subscription", notes, () => readSubscription(transport, name)),
    optional("repositories", notes, () => readRepositories(transport, name, notes)),
  ]);
  const kernel = raw["current-kernel"]?.release ?? raw.kversion?.match(/^Linux (\S+)/)?.[1] ?? null;
  const installed = (versions ?? []).filter((v) => v.CurrentState === "Installed").flatMap((v) => v.Package.match(KERNEL_PACKAGE)?.[1] ?? []).sort(compareKernels);
  const newestKernel = installed.at(-1) ?? null;
  const boot = raw["boot-info"];
  const bootMode = boot?.mode === "efi" || boot?.mode === "legacy-bios" ? boot.mode : null;
  return {
    name, status,
    version: raw.pveversion?.split("/")[1] ?? raw.pveversion,
    // A kernel that is not of Proxmox cannot be compared with its packages.
    kernel, newestKernel, rebootPending: newestKernel === null || !kernel?.endsWith("-pve") ? null : compareKernels(newestKernel, kernel) > 0,
    cpu: { model: raw.cpuinfo?.model ?? null, sockets: raw.cpuinfo?.sockets ?? null, cores: raw.cpuinfo?.cores ?? null, threads: raw.cpuinfo?.cpus ?? null, used: raw.cpu },
    load: (raw.loadavg ?? []).filter((v): v is number => v !== null),
    memory: usageOf(raw.memory), swap: usageOf(raw.swap), rootDisk: usageOf(raw.rootfs), uptimeSeconds: raw.uptime,
    bootMode, secureBoot: bootMode === "efi" ? boot!.secureboot : null,
    subscription, repositories, warning: enterpriseWarning(subscription, repositories), notes,
  };
}

/* ---------------------------------------------------------------- Services */

export interface NodeService {
  name: string;
  description: string;
  state: "running" | "stopped" | "failed" | "changing" | "unknown";
  /** As systemd tells it, such as `dead` or `auto-restart`. */
  detail: string | null;
  /** Whether it starts with the node; null when systemd decides it another way, as for a static unit. */
  enabled: boolean | null;
  /** As systemd tells it, such as `enabled`, `static`, `masked` or `not-found`. */
  unitState: string | null;
  /** The connection or the cluster depends on it. */
  essential: boolean;
}

const servicesSchema = z.array(z.object({ service: text, name: text, desc: text, state: text, "active-state": text, "unit-state": text }));

function serviceState(active: string | null, state: string | null): NodeService["state"] {
  switch (active) {
    case "active": case "reloading": case "refreshing": return "running";
    case "inactive": return "stopped";
    case "failed": return "failed";
    case "activating": case "deactivating": return "changing";
  }
  // Older servers only send the detail.
  if (state === "running" || state === "exited") return "running";
  return state === "dead" ? "stopped" : state === "failed" ? "failed" : "unknown";
}

export async function listNodeServices(transport: ProxmoxTransport, name: string): Promise<NodeService[]> {
  await nodeOf(transport, name);
  return readServices(transport, name);
}

async function readServices(transport: ProxmoxTransport, node: string): Promise<NodeService[]> {
  const rows = await readOf(transport, servicesSchema, node, "services");
  return rows.map((r): NodeService => {
    const service = r.service ?? r.name ?? "";
    const unit = r["unit-state"];
    return {
      name: service, description: r.desc ?? "", state: serviceState(r["active-state"], r.state), detail: r.state,
      enabled: unit?.startsWith("enabled") ? true : unit === "disabled" || unit === "masked" || unit === "not-found" ? false : null, unitState: unit, essential: isEssential(service),
    };
  }).sort((a, b) => byName(a.name, b.name));
}

export interface ServiceRequest {
  connection: string;
  node?: string;
  service: string;
  action: ServiceAction;
  /** Accepts the restart and the reload of an essential service; it never allows its stop. */
  allowEssential?: boolean;
}

export interface ServicePlan extends InstantRequest {
  connection: string;
  node: string;
  action: ServiceAction;
  service: NodeService;
  /** It is already as asked: nothing would be sent. */
  noop: boolean;
  /** Why it is not sent as it was asked; null when it is. */
  refusal: string | null;
  warning: string | null;
}

/** What an action on a service would do. Never writes. */
export async function planServiceAction(transport: ProxmoxTransport, { connection, node: asked, service: name, action, allowEssential = false }: ServiceRequest): Promise<ServicePlan> {
  const where = { argument: "service" };
  if (!SERVICE_ACTIONS.includes(action)) throw error.usage(`Unknown action "${action}". Use ${SERVICE_ACTIONS.join(", ")}.`, { action });
  const neverStops = () => error.usage(`SetupVibe never stops ${name}, with any option: the connection with the node or the cluster depends on it. If it has to stop, do it on the node, with \`proxmox node console\`.`, { ...where, reason: "essential" });
  // Refused by the name alone, before anything is read.
  if (action === "stop" && isEssential(name)) throw neverStops();
  const { name: node } = await nodeOf(transport, asked);
  const services = await readServices(transport, node);
  const service = services.find((s) => s.name === name);
  if (!service) throw new ProxmoxError("not-found", `No service "${maskText(name)}" on ${node}. Existing: ${services.map((s) => s.name).join(", ")}.`, { node });
  if (action !== "stop" && (service.unitState === "not-found" || service.unitState === "masked")) {
    throw error.usage(`${name} cannot ${action}: it is ${service.unitState === "masked" ? "masked" : "not installed"} on ${node}.`, where);
  }
  if (action === "reload" && service.state !== "running") throw error.usage(`${name} is not running, and Proxmox does nothing with a reload of it: use start.`, where);
  const disturbs = service.essential && (action === "restart" || action === "reload");
  return {
    connection, node, action, service,
    noop: (action === "start" && service.state === "running") || (action === "stop" && service.state === "stopped"),
    refusal: disturbs && !allowEssential ? `The connection or the cluster depends on ${name}. To ${action} it anyway, pass --allow-essential.` : null,
    warning: sentences([
      disturbs && `The connection may drop for some seconds: it, or the cluster, depends on ${name}.`,
      action === "reload" && "A service that cannot reload is restarted.",
    ]),
    method: "POST", path: `/nodes/${node}/services/${name}/${action}`, params: {},
  };
}

export function requireServiceAllowed({ refusal }: ServicePlan): void {
  if (refusal) throw error.usage(refusal, { option: "--allow-essential", reason: "essential" });
}

export interface ServiceResult {
  plan: ServicePlan;
  changed: boolean;
  upid?: string;
  exitStatus?: string;
  /** False when the connection dropped before the end of the task was known. */
  followed: boolean;
}

/** Runs the action and follows its task, whose end may be lost with an essential service. */
export async function runServiceAction(transport: ProxmoxTransport, request: ServiceRequest, options: GuestActionOptions = {}): Promise<ServiceResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planServiceAction(transport, request);
    if (plan.noop) return { plan, changed: false, followed: true };
    requireServiceAllowed(plan);
    let upid: string | undefined;
    try {
      const task = await guarded(modify(plan.node), () => sendTask(transport, { method: "POST", path: plan.path, params: {}, node: plan.node }, { ...options, onTask: (id) => {
        upid = id;
        options.onTask?.(id);
      } }));
      return { plan, changed: true, ...task, followed: true };
    } catch (e) {
      if (upid === undefined || !plan.service.essential || !(e instanceof ProxmoxError) || e.kind === "task-failed") throw e;
      return { plan, changed: true, upid, exitStatus: "not followed", followed: false };
    }
  });
}

/* ----------------------------------------------------------------- Updates */

export interface NodeUpdate {
  package: string;
  title: string | null;
  /** Null on a package that comes new. */
  installed: string | null;
  version: string;
  origin: string | null;
  /** A kernel or a microcode, which only works after a restart. */
  reboot: boolean;
}

export interface NodeUpdates {
  updates: NodeUpdate[];
  /** End of the last refresh that worked; null when Proxmox no longer has its task. */
  refreshedAt: string | null;
}

const updatesSchema = z.array(z.object({ Package: z.string(), Title: text, OldVersion: text, Version: text, Origin: text }));
const KERNEL_UPDATE = /^(?:pve|proxmox)-kernel-\d|^proxmox-default-kernel$/;

async function readUpdates(transport: ProxmoxTransport, node: string): Promise<NodeUpdate[]> {
  const rows = await readOf(transport, updatesSchema, node, "apt/update");
  // A new package that two others need comes twice.
  return [...new Map(rows.map((r) => [r.Package, r])).values()].map((r): NodeUpdate => ({
    package: r.Package, title: r.Title, installed: r.OldVersion || null, version: r.Version ?? "", origin: r.Origin === "unknown" ? null : r.Origin,
    reboot: KERNEL_UPDATE.test(r.Package) || /^(?:intel|amd64)-microcode$/.test(r.Package),
  })).sort((a, b) => byName(a.package, b.package));
}

/** The daily refresh of Proxmox has the same task. Only refines the answer. */
async function readRefreshed(transport: ProxmoxTransport, node: string): Promise<string | null> {
  try {
    const [last] = await readOf(transport, tasksSchema, node, "tasks", { typefilter: "aptupdate", statusfilter: "ok", limit: "1" });
    return iso(last?.endtime ?? last?.starttime ?? null);
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    return null;
  }
}

/** Packages that would be updated, as of the last refresh of the list. */
export async function listNodeUpdates(transport: ProxmoxTransport, name: string): Promise<NodeUpdates> {
  await nodeOf(transport, name);
  const [updates, refreshedAt] = await Promise.all([readUpdates(transport, name), readRefreshed(transport, name)]);
  return { updates, refreshedAt };
}

export interface PackageChangelog {
  node: string;
  package: string;
  version: string;
  changelog: string;
}

/** Notes of the new version of a package. Proxmox asks for Sys.Modify to read them. */
export async function readPackageChangelog(transport: ProxmoxTransport, { node: asked, package: name }: { node?: string; package: string }): Promise<PackageChangelog> {
  const { name: node } = await nodeOf(transport, asked);
  const update = (await readUpdates(transport, node)).find((u) => u.package === name);
  if (!update) throw new ProxmoxError("not-found", `The package "${maskText(name)}" has no update on ${node}. See the ones that do with \`proxmox node update list ${node}\`.`, { node });
  const notes = await readOf(transport, z.string(), node, "apt/changelog", { name, version: update.version }, modify(node));
  // Proxmox answers a failure of apt as if it were the notes, with its code at the end.
  const code = notes.match(/(?:^|\n)RC: (\d+)\s*$/)?.[1];
  if (code !== undefined) throw new ProxmoxError("unexpected-response", `The notes of ${name} could not be read (apt-get ended with ${code}): ${maskText(notes.replace(/\n?RC: \d+\s*$/, "").trim()) || "no reason given"}`, { node });
  return { node, package: name, version: update.version, changelog: notes };
}

export interface RefreshPlan extends InstantRequest {
  connection: string;
  node: string;
  warning: string | null;
}

/** What a refresh of the list of packages would do. Never writes. */
export async function planUpdateRefresh(transport: ProxmoxTransport, { connection, node: asked }: { connection: string; node?: string }): Promise<RefreshPlan> {
  const { name: node } = await nodeOf(transport, asked);
  return { connection, node, warning: await readEnterprise(transport, node, []), method: "POST", path: `/nodes/${node}/apt/update`, params: {} };
}

export interface RefreshResult {
  plan: RefreshPlan;
  changed: true;
  upid: string;
  exitStatus: string;
  /** Packages that wait for an update; null when the list could not be read after it. */
  pending: number | null;
}

/** Lines of `apt-get update` that tell what failed. */
const APT_FAILURE = /^(?:E:|Err:)/;

/** Reads the list of every repository again. It installs nothing. */
export async function runUpdateRefresh(transport: ProxmoxTransport, request: { connection: string; node?: string }, options: GuestActionOptions = {}): Promise<RefreshResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planUpdateRefresh(transport, request);
    const { node } = plan;
    let upid = "";
    try {
      const task = await guarded(modify(node), () => sendTask(transport, { method: "POST", path: plan.path, params: {}, node }, { ...options, timeoutMs: options.timeoutMs ?? REFRESH_TIMEOUT_MS, onTask: (id) => {
        upid = id;
        options.onTask?.(id);
      } }));
      const pending = await readUpdates(transport, node).then((u) => u.length, (e: unknown) => {
        if (!(e instanceof ProxmoxError)) throw e;
        return null;
      });
      return { plan, changed: true, ...task, pending };
    } catch (e) {
      if (!(e instanceof ProxmoxError) || e.kind !== "task-failed") throw e;
      // The task only tells the code of apt-get: the reason is in its log.
      const log = await readTaskLog(transport, node, upid, LOG_LINES).catch(() => null);
      const reasons = (log?.lines ?? []).filter((l) => APT_FAILURE.test(l)).slice(-3);
      throw new ProxmoxError(e.kind, [e.message, ...reasons, ...(plan.warning ? [plan.warning] : [])].join("\n"), e.details);
    }
  });
}

export interface UpdateGuide {
  node: string;
  updates: NodeUpdate[];
  refreshedAt: string | null;
  /** Version of the kernel that comes; null without one. */
  kernel: string | null;
  reboot: boolean;
  /** Machines that are on in the node. */
  guests: NodeGuest[];
  /** What a person runs on the node. */
  command: string;
  /** Opens the shell where it runs. */
  console: string;
  warning: string | null;
  notes: string[];
}

/** How to install the updates. It only reads: a person runs the command on the node. */
export async function readUpdateGuide(transport: ProxmoxTransport, name: string): Promise<UpdateGuide> {
  await nodeOf(transport, name);
  const notes: string[] = [];
  const [updates, refreshedAt, enterprise, guests, hidden] = await Promise.all([
    readUpdates(transport, name), readRefreshed(transport, name), readEnterprise(transport, name, notes), guestsOn(transport, name), guestsHidden(transport),
  ]);
  return {
    node: name, updates, refreshedAt, kernel: updates.find((u) => KERNEL_UPDATE.test(u.package))?.version ?? null, reboot: updates.some((u) => u.reboot), guests,
    command: UPDATE_COMMAND, console: `proxmox node console ${name}`, warning: sentences([enterprise, hidden && HIDDEN]), notes,
  };
}

/* ------------------------------------------------------------ DNS and time */

export interface NodeDns {
  /** Up to three, in the order they are asked. */
  servers: string[];
  search: string | null;
}

const dnsSchema = z.object({ search: text, dns1: text, dns2: text, dns3: text });

async function readDns(transport: ProxmoxTransport, node: string): Promise<NodeDns> {
  const raw = await readOf(transport, dnsSchema, node, "dns");
  return { servers: [raw.dns1, raw.dns2, raw.dns3].filter((s): s is string => !!s), search: raw.search || null };
}

export async function readNodeDns(transport: ProxmoxTransport, name: string): Promise<NodeDns> {
  await nodeOf(transport, name);
  return readDns(transport, name);
}

/** A plan that changes values of the node. */
export interface NodeChangePlan extends InstantRequest {
  connection: string;
  node: string;
  changes: FieldChange[];
  warning: string | null;
}

export interface NodeChangeResult {
  plan: NodeChangePlan;
  changed: boolean;
}

export interface DnsRequest {
  connection: string;
  node: string;
  /** Takes the place of the whole present list. */
  servers?: string[];
  search?: string;
}

const DOMAIN = /^(?=.{1,253}$)[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i;

/** Everything a change of the DNS can refuse without a request. */
function checkDns({ servers, search }: DnsRequest): void {
  if (servers === undefined && search === undefined) throw error.usage("Nothing to change: pass --server, --search or both.", { option: "--server" });
  const where = { option: "--server" };
  if (servers && servers.length > 3) throw error.usage(`A node takes three DNS servers at most, and ${servers.length} came.`, where);
  for (const server of servers ?? []) {
    // Proxmox drops 0.0.0.0 in silence and takes no zone.
    if (!isIP(server) || server.includes("%") || server === "0.0.0.0") throw error.usage(`Invalid address of a DNS server "${server}". Use an IPv4 or an IPv6, such as 1.1.1.1.`, where);
  }
  const twice = servers?.find((s, i) => servers.findIndex((o) => o.toLowerCase() === s.toLowerCase()) !== i);
  if (twice) throw error.usage(`The DNS server ${twice} was given twice.`, where);
  if (search !== undefined && !DOMAIN.test(search)) throw error.usage(`Invalid search domain "${search}". Use one domain, such as example.lan.`, { option: "--search" });
}

/** The DNS that would change. Never writes. */
export async function planNodeDns(transport: ProxmoxTransport, request: DnsRequest): Promise<NodeChangePlan> {
  checkDns(request);
  const { connection } = request;
  const { name: node } = await nodeOf(transport, request.node);
  const current = await readDns(transport, node);
  const servers = request.servers ?? current.servers;
  const search = request.search ?? current.search;
  const list = (values: string[]) => values.join(", ");
  const changes: FieldChange[] = [
    ...(list(servers).toLowerCase() === list(current.servers).toLowerCase() ? [] : [{ field: "servers", current: list(current.servers) || null, next: list(servers) }]),
    ...(search === current.search ? [] : [{ field: "search", current: current.search, next: search }]),
  ];
  // Proxmox writes the file again with what comes, so a server that is left out is erased.
  const params: ProxmoxParams = { search: search ?? "", ...Object.fromEntries(servers.map((s, i) => [`dns${i + 1}`, s])) };
  return { connection, node, changes, warning: changes.some((c) => c.field === "servers") ? "If these servers do not answer, the node stops finding names, as the ones of its repositories." : null, method: "PUT", path: `/nodes/${node}/dns`, params };
}

/** Plans again inside the lock and sends the one request of the plan, when something changes. */
const change = (transport: ProxmoxTransport, connection: string, make: () => Promise<NodeChangePlan>): Promise<NodeChangeResult> => withConnectionLock(connection, async () => {
  const plan = await make();
  if (!plan.changes.length) return { plan, changed: false };
  await guarded(modify(plan.node), () => sendInstant(transport, plan));
  return { plan, changed: true };
});

export const runNodeDns = (transport: ProxmoxTransport, request: DnsRequest) => change(transport, request.connection, () => planNodeDns(transport, request));

export interface NodeTime {
  timezone: string | null;
  utc: string | null;
  /** On the clock of the node, without a zone. */
  local: string | null;
}

const timeSchema = z.object({ timezone: text, time: num, localtime: num });

export async function readNodeTime(transport: ProxmoxTransport, name: string): Promise<NodeTime> {
  await nodeOf(transport, name);
  const raw = await readOf(transport, timeSchema, name, "time");
  return { timezone: raw.timezone, utc: iso(raw.time), local: iso(raw.localtime)?.slice(0, 19).replace("T", " ") ?? null };
}

export interface TimezoneRequest {
  connection: string;
  node: string;
  timezone?: string;
}

/** Refuses a time zone that does not exist. The list has one name of each: an old one, such as Asia/Kolkata, is only known by its use. */
function checkTimezone(timezone: string | undefined): string {
  const where = { option: "--timezone" };
  if (!timezone) throw error.usage("Tell the time zone with --timezone, such as --timezone America/Sao_Paulo.", where);
  const known = Intl.supportedValuesOf("timeZone");
  if (timezone === "UTC" || known.includes(timezone)) return timezone;
  // The node looks for a file with this name, so the case counts.
  const right = known.find((k) => k.toLowerCase() === timezone.toLowerCase());
  if (right === undefined && /^[A-Z][A-Za-z_]+(?:\/[A-Za-z\d_+-]+)+$/.test(timezone)) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      return timezone;
    } catch {
      // It does not exist: told below.
    }
  }
  throw error.usage(`Unknown time zone "${timezone}".${right ? ` Did you mean ${right}?` : " Use a name such as America/Sao_Paulo, or UTC."}`, where);
}

/** The time zone that would change. Never writes. */
export async function planNodeTimezone(transport: ProxmoxTransport, request: TimezoneRequest): Promise<NodeChangePlan> {
  const timezone = checkTimezone(request.timezone);
  const { name: node } = await nodeOf(transport, request.node);
  const current = (await readOf(transport, timeSchema, node, "time")).timezone;
  return {
    connection: request.connection, node, changes: current === timezone ? [] : [{ field: "timezone", current, next: timezone }],
    warning: "The scheduled jobs of the node, such as the backups, follow its new local time.", method: "PUT", path: `/nodes/${node}/time`, params: { timezone },
  };
}

export const runNodeTimezone = (transport: ProxmoxTransport, request: TimezoneRequest) => change(transport, request.connection, () => planNodeTimezone(transport, request));

/* ------------------------------------------------------------ Certificates */

export interface NodeCertificate {
  file: string;
  issuer: string | null;
  subject: string | null;
  names: string[];
  notBefore: string | null;
  notAfter: string | null;
  /** Whole days; negative after it expired. */
  daysLeft: number | null;
  fingerprint: string | null;
  state: "ok" | "expiring" | "expired" | "unknown";
}

const certificatesSchema = z.array(z.object({ filename: text, issuer: text, subject: text, san: words, notbefore: num, notafter: num, fingerprint: text }));

export async function listNodeCertificates(transport: ProxmoxTransport, name: string, now = new Date()): Promise<NodeCertificate[]> {
  await nodeOf(transport, name);
  const rows = await readOf(transport, certificatesSchema, name, "certificates/info");
  return rows.map((r): NodeCertificate => {
    const left = r.notafter === null ? null : (r.notafter - epochOf(now)) / DAY;
    return {
      file: r.filename ?? "", issuer: r.issuer, subject: r.subject, names: r.san, notBefore: iso(r.notbefore), notAfter: iso(r.notafter), daysLeft: left === null ? null : Math.floor(left), fingerprint: r.fingerprint,
      state: left === null ? "unknown" : left <= 0 ? "expired" : left < CERTIFICATE_DAYS ? "expiring" : "ok",
    };
  });
}

/* -------------------------------------------------------------- System log */

/** Checks a number of lines, or of tasks, given as text. */
function checkCount(value: string | number | undefined, option: string, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (!/^[1-9]\d{0,5}$/.test(String(value)) || Number(value) > max) throw error.usage(`Invalid ${option} "${value}". Use a whole number, 1 to ${max}.`, { option });
  return Number(value);
}

/** `15m`, `2h` or `1d` before now, in seconds since 1970. */
function checkSince(value: string | undefined, now: Date): number | undefined {
  if (value === undefined) return undefined;
  const [, count, unit] = value.match(/^([1-9]\d{0,4})([mhd])$/) ?? [];
  if (!count) throw error.usage(`Invalid --since "${value}". Use a number with m, h or d, such as 15m, 2h or 1d.`, { option: "--since" });
  return Math.max(0, epochOf(now) - Number(count) * { m: 60, h: 3600, d: DAY }[unit as "m" | "h" | "d"]);
}

export interface NodeLogRequest {
  lines?: string | number;
  since?: string;
  service?: string;
}

export interface NodeLog {
  /** Oldest first, with the secrets masked. */
  lines: string[];
  /** Whether older lines of what was asked were left out by the limit. */
  truncated: boolean;
  /** What to know about a search that did not see the whole log. */
  note: string | null;
}

/** Names some services write their lines with. */
const WRITERS: Record<string, string[]> = {
  "pve-cluster": ["pmxcfs"], cron: ["CRON", "crontab"], chrony: ["chronyd"], syslog: ["rsyslogd"], sshd: ["sshd-session", "sshd-auth"], ssh: ["sshd", "sshd-session", "sshd-auth"],
};

function isOf(line: string, service: string): boolean {
  const writer = line.match(LINE_START)?.[1];
  if (writer === undefined) return false;
  if (writer === "systemd") return line.includes(`${service}.service`);
  // Postfix writes as postfix/smtp.
  return [service, ...(WRITERS[service] ?? [])].some((name) => writer === name || writer.startsWith(`${name}/`));
}

/** The reader of Proxmox puts its position before the first line and after the last one. */
const CURSOR = /^s=[\da-f]+;i=[\da-f]+;/i;

/** Last lines of the log of the system, from the oldest to the newest. */
export async function readNodeLog(transport: ProxmoxTransport, name: string, request: NodeLogRequest = {}, now = new Date()): Promise<NodeLog> {
  const limit = checkCount(request.lines, "--lines", LOG_LINES, LOG_LINES_MAX);
  const since = checkSince(request.since, now);
  const { service } = request;
  if (service !== undefined && !/^[\w@.-]{1,128}$/.test(service)) throw error.usage(`Invalid --service "${maskText(service)}". Use the name of a service, as \`proxmox node service list\` shows it.`, { option: "--service" });
  await nodeOf(transport, name);
  // Proxmox does not take a period with a number of lines, and only its newest versions filter by service.
  const asked = service === undefined ? limit : LOG_LINES_MAX;
  const raw = (await readOf(transport, z.array(z.string()), name, "journal", since === undefined ? { lastentries: String(asked) } : { since: String(since) }, syslog(name))).filter((l) => !CURSOR.test(l));
  // Masked before the cut and the filter, which could leave out the start of a private key.
  const all = maskLines(raw);
  const found = service === undefined ? all : all.filter((l) => isOf(l, service));
  const partial = service !== undefined && since === undefined && raw.length >= asked && found.length < limit;
  return {
    lines: found.slice(-limit), truncated: found.length > limit,
    note: partial ? `Only the last ${asked} lines of the node were searched for ${service}. To go further back, pass --since.` : null,
  };
}

/* ------------------------------------------------------------------- Tasks */

export interface NodeTask {
  upid: string;
  node: string;
  /** Such as `vzdump`, `qmstart` or `aptupdate`. */
  type: string;
  /** Usually a vmid; null when it has none. */
  target: string | null;
  user: string | null;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  /** `unknown` is one that was cut before it could tell its end. */
  state: "running" | "ok" | "warning" | "failed" | "unknown";
  /** The end as Proxmox tells it, with the secrets masked. */
  status: string | null;
}

const taskFields = { upid: text, node: text, type: text, id: text, user: text, tokenid: text, starttime: num, endtime: num };
const tasksSchema = z.array(z.object({ ...taskFields, status: text }));
const taskSchema = z.object({ ...taskFields, status: text, exitstatus: text });

function taskOf(raw: z.output<typeof tasksSchema>[number], running: boolean): NodeTask {
  const { status, starttime, endtime } = raw;
  return {
    upid: raw.upid ?? "", node: raw.node ?? "", type: raw.type ?? "", target: raw.id || null, user: raw.user === null ? null : `${raw.user}${raw.tokenid ? `!${raw.tokenid}` : ""}`,
    startedAt: iso(starttime), endedAt: iso(endtime), durationSeconds: starttime === null || endtime === null ? null : Math.max(0, endtime - starttime),
    state: running ? "running" : status === "OK" ? "ok" : status?.startsWith("WARNINGS") ? "warning" : !status || status === "unexpected status" || status === "unknown" ? "unknown" : "failed",
    status: status === null || running ? null : maskText(status),
  };
}

export interface NodeTaskFilter {
  /** Only the ones that failed or were cut. */
  errors?: boolean;
  type?: string;
  /** Part of the name. */
  user?: string;
  since?: string;
  limit?: string | number;
  vmid?: number;
}

/** Tasks of a node, the newest first. Without Sys.Audit, Proxmox only gives the ones of the token. */
export async function listNodeTasks(transport: ProxmoxTransport, name: string, filter: NodeTaskFilter = {}, now = new Date()): Promise<NodeTask[]> {
  const { errors = false, type, user, vmid } = filter;
  const limit = checkCount(filter.limit, "--limit", TASK_LIMIT, TASK_LIMIT_MAX);
  const since = checkSince(filter.since, now);
  if (type !== undefined && !/^[\w-]{1,64}$/.test(type)) throw error.usage(`Invalid --type "${type}". Use the type of a task, such as vzdump or qmstart.`, { option: "--type" });
  if (user !== undefined && !/^[^\s:/]{1,128}$/.test(user)) throw error.usage(`Invalid --user "${user}". Use the name of a user, such as root@pam.`, { option: "--user" });
  await nodeOf(transport, name);
  const rows = await readOf(transport, tasksSchema, name, "tasks", {
    limit: String(limit),
    // Its option `errors` also brings the ones that ended with warnings, and a running one counts as failed.
    ...(errors ? { source: "archive", statusfilter: "error,unknown" } : { source: "all" }),
    ...(type === undefined ? {} : { typefilter: type }), ...(user === undefined ? {} : { userfilter: user }), ...(since === undefined ? {} : { since: String(since) }), ...(vmid === undefined ? {} : { vmid: String(vmid) }),
  });
  return rows.map((r) => taskOf(r, r.status === "RUNNING")).sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? "")).slice(0, limit);
}

export interface TaskLog {
  /** The last ones, with the secrets masked. */
  lines: string[];
  /** Lines of the whole log. */
  total: number;
}

export interface NodeTaskDetail extends NodeTask {
  log: TaskLog;
}

/** The identifier goes into a path, so nothing else passes. */
const UPID = /^UPID:([A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?):[\dA-F]{8}:[\dA-F]{8,9}:[\dA-F]{8}:[^:\s/]+:[^:\s/]*:[^:\s/]+:$/i;

const logSchema = z.array(z.object({ n: num, t: text }));

async function readTaskLog(transport: ProxmoxTransport, node: string, upid: string, limit: number): Promise<TaskLog> {
  // Proxmox counts from the start of the log: 0 brings all of it, and the last lines are taken here.
  const rows = await readOf(transport, logSchema, node, `tasks/${upid}/log`, { start: "0", limit: "0" });
  return { lines: maskLines(rows.map((r) => r.t ?? "")).slice(-limit), total: rows.length };
}

/** One task with its state and the last lines of its log; its node is in the identifier. */
export async function readNodeTask(transport: ProxmoxTransport, upid: string, { lines }: { lines?: string | number } = {}): Promise<NodeTaskDetail> {
  const name = upid.match(UPID)?.[1];
  if (name === undefined) throw error.usage("Invalid task identifier. It starts with UPID: and ends with a colon, as `proxmox node task list` shows it.", { argument: "upid" });
  const limit = checkCount(lines, "--lines", LOG_LINES, LOG_LINES_MAX);
  await nodeOf(transport, name);
  const raw = await readOf(transport, taskSchema, name, `tasks/${upid}/status`);
  const log = await readTaskLog(transport, name, upid, limit);
  return { ...taskOf({ ...raw, upid, node: name, status: raw.exitstatus }, raw.status === "running"), log };
}

/* ------------------------------------------------------------------- Power */

/** A machine that is on. */
export interface NodeGuest {
  vmid: number;
  name: string;
  type: GuestType;
}

const HIDDEN = "This token does not see every machine (it has no VM.Audit on /vms), so others may be on.";

async function guestsOn(transport: ProxmoxTransport, node: string): Promise<NodeGuest[]> {
  const guests = await guarded("VM.Audit on /vms", () => listGuests(transport, { node }));
  // A paused machine still has its memory to lose.
  return guests.filter((g) => g.status === "running" || g.status === "paused").map(({ vmid, name, type }) => ({ vmid, name, type }));
}

export interface PowerQuorum {
  clustered: boolean;
  /** The next four are null on a server that is in no cluster. */
  expected: number | null;
  /** Votes online now. */
  total: number | null;
  needed: number | null;
  /** Votes online without the node. */
  after: number | null;
  /** Whether the cluster keeps working without the node; true on a node alone, which has none to lose. */
  kept: boolean;
}

export interface PowerRequest {
  connection: string;
  node: string;
  action: PowerAction;
  allowQuorumLoss?: boolean;
}

export interface PowerPlan extends InstantRequest {
  connection: string;
  node: string;
  action: PowerAction;
  /** Machines that are on; `ha` is null when it could not be read. */
  guests: Array<NodeGuest & { ha: boolean | null }>;
  /** What Proxmox does with them. */
  fate: string;
  /** What the high availability does when a node goes down; null without a cluster or when it could not be read. */
  haPolicy: string | null;
  quorum: PowerQuorum;
  /** The connection goes through this node, and drops with it. */
  throughNode: boolean;
  /** It is the machine where SetupVibe runs. */
  thisMachine: boolean;
  /** Why it is not sent as it was asked; null when it is. */
  refusal: string | null;
  warning: string | null;
}

function quorumWithout({ clustered, quorate, votes, nodes }: ClusterStatus, name: string): PowerQuorum {
  if (!clustered || !votes) return { clustered, expected: null, total: null, needed: null, after: null, kept: !clustered };
  const node = nodes.find((n) => n.name === name);
  const after = votes.total - (node?.online ? (node.votes ?? 0) : 0);
  return { clustered, expected: votes.expected, total: votes.total, needed: votes.needed, after, kept: quorate === true && after >= votes.needed };
}

/** Whether the connection reaches the cluster through the node: it is the one that answers, or the one in the address. */
function goesThrough(transport: ProxmoxTransport, { nodes }: ClusterStatus, name: string): boolean {
  const node = nodes.find((n) => n.name === name);
  if (node?.local) return true;
  const url = transport.origin?.url;
  // A local connection is always on its own node; without knowing which, it counts as this one.
  if (!url) return !nodes.some((n) => n.local);
  const host = new URL(url).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return host === name.toLowerCase() || host.startsWith(`${name.toLowerCase()}.`) || host === node?.address?.toLowerCase();
}

/** What the high availability does with its machines, by its policy. */
function haFate(policy: string, action: PowerAction): string {
  if (policy === "migrate") return "are moved to another node before it goes down, and it waits, without a limit, while none takes them";
  if (policy === "freeze" || (policy === "conditional" && action === "reboot")) return "are shut down and stay frozen until the node is back";
  if (policy === "failover") return "are shut down, and start again on another node if this one does not come back soon";
  return "are shut down and start again on another node";
}

/** What a reboot or a shutdown would take down. Never writes. */
export async function planNodePower(transport: ProxmoxTransport, { connection, node: asked, action, allowQuorumLoss = false }: PowerRequest): Promise<PowerPlan> {
  if (!POWER_ACTIONS.includes(action)) throw error.usage(`Unknown action "${action}". Use ${POWER_ACTIONS.join(" or ")}.`, { action });
  const { name: node } = await nodeOf(transport, asked);
  // Spec 0121: the node that runs the VM of SetupVibe does not go down from here.
  await refuseThisMachine(transport, await guarded("VM.Audit on /vms", () => listGuests(transport, { node })), "node-power");
  // Without the state of the cluster there is no plan: what is not known is not risked.
  const status = await guarded("Sys.Audit on /", () => getClusterStatus(transport));
  const notes: string[] = [];
  const [on, hidden, resources, options] = await Promise.all([
    guestsOn(transport, node), guestsHidden(transport),
    status.clustered ? optional("high availability", notes, () => listHaResources(transport)) : null,
    status.clustered ? optional("policy of the high availability", notes, () => getClusterOptions(transport)) : null,
  ]);
  const watched = resources && new Set(resources.resources.map((r) => r.vmid));
  const guests = on.map((g) => ({ ...g, ha: status.clustered ? (watched?.has(g.vmid) ?? null) : false }));
  const policy = options?.options.find((o) => o.name === "haShutdownPolicy");
  const haPolicy = policy ? (policy.value ?? policy.default) : null;
  const inHa = guests.filter((g) => g.ha);
  const plain = guests.length > inHa.length;
  const fate = !guests.length ? "no machine is on" : [
    plain && `Proxmox shuts ${inHa.length ? "the ones outside the high availability" : "them"} down, and cuts the power of the ones that do not finish in their time limit, 180 s unless they have another.${action === "reboot" ? " Only the ones that start on boot come back with the node." : ""}`,
    inHa.length > 0 && `In the high availability, ${inHa.map((g) => g.vmid).join(", ")} ${haFate(haPolicy ?? "conditional", action)}.`,
  ].filter(Boolean).join(" ");

  const quorum = quorumWithout(status, node);
  const throughNode = goesThrough(transport, status, node);
  const thisMachine = throughNode && transport.origin?.url === null;
  const back = action === "reboot" ? "until the node is back" : "and only someone at the machine, or its remote management, turns it on again";
  return {
    connection, node, action, guests, fate, haPolicy, quorum, throughNode, thisMachine,
    refusal: quorum.kept || allowQuorumLoss ? null : `Without ${node}, the cluster would be without quorum: ${quorum.after} of ${quorum.expected} votes, and it needs ${quorum.needed}. Its configuration locks, and nodes with high availability may restart by themselves. Bring nodes back first, or pass --allow-quorum-loss.`,
    warning: sentences([
      thisMachine ? `${node} is this machine, where SetupVibe runs: it goes down ${action === "reboot" ? "and restarts" : back}.` : throughNode ? `The connection ${connection} goes through ${node}: it drops ${back}.` : action === "shutdown" && `After it, ${node} stays off, ${back}.`,
      !quorum.kept && allowQuorumLoss && "The cluster is left without quorum: its configuration locks, and nodes with high availability may restart by themselves.",
      hidden && HIDDEN,
      ...notes,
    ]),
    method: "POST", path: `/nodes/${node}/status`, params: { command: action },
  };
}

export function requirePowerAllowed({ refusal }: PowerPlan): void {
  if (refusal) throw error.usage(refusal, { option: "--allow-quorum-loss", reason: "quorum" });
}

export interface PowerResult {
  plan: PowerPlan;
  changed: true;
  /** Always false: Proxmox gives the power of a node no task. */
  followed: false;
}

/** Sends the reboot or the shutdown and does not wait; `confirm` is the name of the node typed again. */
export async function runNodePower(transport: ProxmoxTransport, request: PowerRequest & { confirm?: string }): Promise<PowerResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNodePower(transport, request);
    requirePowerAllowed(plan);
    if (request.confirm !== plan.node) throw error.usage(`This takes ${plan.node} down. To go on, pass --confirm-name ${plan.node}.`, { option: "--confirm-name" });
    await guarded(power(plan.node), async () => {
      try {
        await transport.request("POST", plan.path, plan.params);
      } catch (e) {
        if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
        throw new ProxmoxError("timeout", `${e.message} The node may be going down: see its state before repeating it.`, e.details);
      }
    });
    return { plan, changed: true, followed: false };
  });
}
