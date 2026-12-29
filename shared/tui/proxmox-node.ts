/**
 * One node of the Proxmox screen (spec 0106, FR-008): its parts, the words of
 * each state, the actions of the services, of the updates, of the DNS, of the
 * time zone and of the power, their requests and what a plan says.
 *
 * The commands have the last word. Their sentences come in English: the known
 * ones are said here in the language of the screen, and another one stays as
 * it came. Nothing here draws, and `proxmox-node-panel.ts` has the panel.
 */
import type { NodeCertificate, NodeChangePlan, NodeDetail, NodeDns, NodeLog, NodeService, NodeTask, NodeTaskDetail, NodeTime, NodeUpdates, PackageChangelog, PowerAction, PowerPlan, ServiceAction, ServicePlan, UpdateGuide } from "../proxmox/node.ts";
import { hasText, tr, type TextKey } from "./i18n.ts";
import type { CommandRequest, Failure, StateLook } from "./proxmox-data.ts";
import type { Line } from "./proxmox-create.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** `panel` opens the node from the tab; the others only act inside it. The refresh and the restart are of different parts, and so are the guide and the DNS. */
export const NODE_KEYS = { panel: "`", node: "o", start: "s", stop: "x", restart: "r", reload: "e", refresh: "r", guide: "i", dns: "i", timezone: "z", only: "f", filter: "/", reboot: "b", shutdown: "d", guestsStart: "S", guestsStop: "x", guestsMigrate: "m" } as const;

export const NODE_PARTS = ["summary", "services", "updates", "network", "certificates", "log", "tasks"] as const;
export type NodePart = (typeof NODE_PARTS)[number];
/** Privilege that each part asks for, on the node. */
export const PART_NEEDS: Record<NodePart, string> = { summary: "Sys.Audit", services: "Sys.Audit", updates: "Sys.Audit", network: "Sys.Audit", certificates: "Sys.Audit", log: "Sys.Syslog", tasks: "Sys.Audit" };

export interface LogFilter { lines: string; since: string; service: string }
/** What the summary says of the other parts, and the ones that could not be read. */
export interface NodeNotices { services: NodeService[]; updates: number; certificates: NodeCertificate[]; unread: NodePart[] }
/** The answer of each part; `notices` completes the summary, and `guide` the updates. */
export interface NodeReads {
  summary: NodeDetail;
  notices: NodeNotices;
  services: NodeService[];
  updates: NodeUpdates;
  guide: UpdateGuide;
  network: { dns?: NodeDns; dnsFailure?: Failure; time?: NodeTime; timeFailure?: Failure };
  certificates: NodeCertificate[];
  log: NodeLog;
  tasks: NodeTask[];
}
/** What the detail of a line needs and its list does not bring. */
export interface NodeMore { changelog?: PackageChangelog; task?: NodeTaskDetail }

/* --------------------------------------------------------------- Actions */

interface Target { connection: string; node: string; name: string }
/** `allow` is the choice that a person makes over a plan that was refused: the essential service, or the quorum. */
export type NodeJob = Target & (
  | { kind: "nodeService"; action: ServiceAction; allow: boolean }
  | { kind: "nodeRefresh" }
  | { kind: "nodeDns"; options: { server?: string; search?: string } }
  | { kind: "nodeTime"; timezone: string }
  | { kind: "nodePower"; action: PowerAction; allow: boolean }
);

const JOBS: Record<NodeJob["kind"], true> = { nodeService: true, nodeRefresh: true, nodeDns: true, nodeTime: true, nodePower: true };
export const isNodeJob = (job: { kind: string }): job is NodeJob => job.kind in JOBS;
export const nodeKeyOf = (job: NodeJob): string => (job.kind === "nodeService" || job.kind === "nodePower" ? NODE_KEYS[job.action] : job.kind === "nodeRefresh" ? NODE_KEYS.refresh : job.kind === "nodeDns" ? NODE_KEYS.dns : NODE_KEYS.timezone);
export const nodeTitle = (job: NodeJob): string => tr(job.kind === "nodeService" || job.kind === "nodePower" ? `px.nd.a.${job.action}` : job.kind === "nodeRefresh" ? "px.nd.a.refresh" : job.kind === "nodeDns" ? "px.nd.a.dns" : "px.nd.a.time");
/** The power asks for the name of the node: Enter or a letter is not enough. */
export const nodeTyped = (job: NodeJob): string | undefined => (job.kind === "nodePower" ? job.node : undefined);

export function nodeRequest(job: NodeJob): CommandRequest {
  const { connection, node } = job;
  switch (job.kind) {
    case "nodeService": return { path: ["node", "service", job.action], args: [job.name], options: { connection, node, ...(job.allow ? { "allow-essential": true } : {}), yes: true } };
    case "nodeRefresh": return { path: ["node", "update", "refresh"], args: [node], options: { connection, yes: true } };
    case "nodeDns": return { path: ["node", "dns", "set"], args: [node], options: { connection, ...job.options, yes: true } };
    case "nodeTime": return { path: ["node", "time", "set"], args: [node], options: { connection, timezone: job.timezone, yes: true } };
    case "nodePower": return { path: ["node", "power", job.action], args: [node], options: { connection, "confirm-name": node, ...(job.allow ? { "allow-quorum-loss": true } : {}) } };
  }
}

/** The plan can be seen and not run: it waits for one more choice. */
export const nodeWaits = (job: { kind: string }, data: unknown): boolean => job.kind in JOBS && Boolean((data as { refusal?: string | null } | undefined)?.refusal);
/** Text of that choice, on a plan that has it, made or not. */
export function nodeChoice(job: { kind: string }, data: unknown): { text: string; on: boolean } | undefined {
  if (!isNodeJob(job) || (job.kind !== "nodeService" && job.kind !== "nodePower") || (!job.allow && !nodeWaits(job, data))) return undefined;
  return { text: tr(job.kind === "nodePower" ? "px.nd.allowQuorum" : job.action === "reload" ? "px.nd.allow.reload" : "px.nd.allow.restart"), on: job.allow };
}

/* --------------------------------------------------------------- Failures */

const REFUSALS: ReadonlyArray<readonly [pattern: RegExp, key: TextKey]> = [
  [/^SetupVibe never stops (\S+?),/, "px.nd.r.stop"],
  [/^(\S+) is not running, and Proxmox does nothing with a reload/, "px.nd.r.reload"],
  [/^(\S+) cannot \w+: it is (?:masked|not installed) on (\S+)\.$/, "px.nd.r.masked"],
  [/^Node (\S+) is offline\.$/, "px.nd.err.offline"],
];
/** A failure in the words of the node: the privilege that is missing and where, or the reason of a refusal. */
export function nodeFailure(failure: Failure, need = "Sys.Audit", node = ""): Failure {
  if (failure.kind === "forbidden") {
    const [, named, path] = failure.message.match(/This needs the privilege (.+?) on (\S+)\.(?= |$)/) ?? [];
    return { ...failure, kind: "forbidden-access", fix: named ? tr("px.nd.needsAt", { need: named, path: path! }) : tr("px.nd.needs", { need, name: clean(node) }) };
  }
  for (const [pattern, key] of REFUSALS) {
    const found = failure.message.match(pattern);
    if (found) return { kind: "node", message: tr(key, { a: found[1]!, b: found[2] ?? "" }) };
  }
  return failure;
}

/* ------------------------------------------------------------------ State */

export function serviceState({ state }: Pick<NodeService, "state">): StateLook {
  const [symbol, tone] = ({ running: ["✓", "ok"], stopped: ["○", "dim"], failed: ["✗", "error"], changing: ["…", "warn"], unknown: ["?", "dim"] } as const)[state];
  return { symbol, word: tr(`px.nd.s.${state}`), tone };
}
export function taskState({ state }: Pick<NodeTask, "state">): StateLook {
  const [symbol, tone] = ({ running: ["…", "warn"], ok: ["✓", "ok"], warning: ["!", "warn"], failed: ["✗", "error"], unknown: ["?", "dim"] } as const)[state];
  return { symbol, word: tr(`px.nd.t.${state}`), tone };
}
export function certificateState({ state, daysLeft }: Pick<NodeCertificate, "state" | "daysLeft">): StateLook {
  const [symbol, tone] = ({ ok: ["✓", "ok"], expiring: ["!", "warn"], expired: ["✗", "error"], unknown: ["?", "dim"] } as const)[state];
  const word = state !== "expiring" ? tr(`px.nd.c.${state}`) : daysLeft === null ? tr("px.nd.c.unknown") : daysLeft === 0 ? tr("px.nd.c.today") : daysLeft === 1 ? tr("px.nd.c.day") : tr("px.nd.c.expiring", { n: daysLeft });
  return { symbol, word, tone };
}

/** Actions that make sense in the state of a service. The stop of an essential one is there, to be shown off. */
export const serviceActions = ({ state }: Pick<NodeService, "state">): ServiceAction[] => (state === "running" ? ["restart", "reload", "stop"] : state === "changing" || state === "unknown" ? ["start", "restart", "stop"] : ["start"]);
export const stopRefusal = ({ name, essential }: Pick<NodeService, "name" | "essential">): string | undefined => (essential ? tr("px.nd.r.stop", { a: clean(name) }) : undefined);
export const bootText = ({ enabled, unitState }: Pick<NodeService, "enabled" | "unitState">): string => (enabled === null ? `${tr("px.nd.bySystemd")}${unitState ? ` (${clean(unitState)})` : ""}` : tr(enabled ? "px.nd.yes" : "px.nd.no"));
export function servicesMatching(services: NodeService[], text: string): NodeService[] {
  const words = text.trim().toLowerCase();
  return words ? services.filter(({ name, description }) => `${name} ${description}`.toLowerCase().includes(words)) : services;
}

export function subscriptionText({ subscription }: Pick<NodeDetail, "subscription">): { text: string; tone?: Tone } {
  if (!subscription) return { text: tr("px.nd.unread"), tone: "dim" };
  const { status, nextDue } = subscription;
  if (status === "active") return { text: nextDue ? tr("px.nd.sub.activeUntil", { date: clean(nextDue) }) : tr("px.nd.sub.active"), tone: "ok" };
  return { text: status === "notfound" || status === "expired" ? tr(`px.nd.sub.${status}`) : clean(status), tone: status === "notfound" ? "dim" : "warn" };
}

/** `/C=US/O=Let's Encrypt/CN=R12` as `Let's Encrypt, R12`. */
export function nameOf(line: string | null): string {
  if (!line) return "-";
  const parts = new Map(line.split("/").flatMap((part) => (part.includes("=") ? [[part.slice(0, part.indexOf("=")).trim(), part.slice(part.indexOf("=") + 1)] as const] : [])));
  return clean([parts.get("O"), parts.get("CN")].filter(Boolean).join(", ") || line);
}

/** Type and target of a task. A type without a name of its own stays as Proxmox says it. */
export function taskName({ type, target }: Pick<NodeTask, "type" | "target">): string {
  const key = `px.nd.k.${type}`;
  return [hasText(key) ? tr(key) : clean(type), target ? clean(target) : ""].filter(Boolean).join(" ");
}
export function spanText(seconds: number | null): string {
  if (seconds === null) return "-";
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)];
  return h ? `${h} h ${m} min` : m ? `${m} min ${s} s` : `${s} s`;
}

/** One thing that asks for attention, and the part that shows it. */
export interface Notice { text: string; tone: Tone; part?: NodePart; item?: string }
export function noticesOf(detail: NodeDetail, notices: NodeNotices | undefined): Notice[] {
  const { services = [], updates = 0, certificates = [] } = notices ?? {};
  return [
    ...services.filter((item) => item.state === "failed").map((item): Notice => ({ text: tr("px.nd.n.service", { name: clean(item.name) }), tone: "error", part: "services", item: item.name })),
    ...certificates.filter((item) => item.state === "expired" || item.state === "expiring").map((item): Notice => ({ text: item.state === "expired" ? tr("px.nd.n.expired", { name: clean(item.file) }) : tr("px.nd.n.expiring", { name: clean(item.file), when: certificateState(item).word }), tone: item.state === "expired" ? "error" : "warn", part: "certificates", item: item.file })),
    ...(detail.rebootPending ? [{ text: tr("px.nd.n.reboot", { version: clean(detail.newestKernel ?? "") }), tone: "warn" } as Notice] : []),
    ...(updates ? [{ text: updates === 1 ? tr("px.nd.n.update") : tr("px.nd.n.updates", { n: updates }), tone: "warn", part: "updates" } as Notice] : []),
    ...(detail.warning ? [{ text: tr("px.nd.n.enterprise"), tone: "warn" } as Notice] : []),
  ];
}

/* ------------------------------------------------------------------ Plans */

/** Sentences that the fields of the plan already say have no key. */
const WARNINGS: ReadonlyArray<readonly [pattern: RegExp, key?: TextKey]> = [
  [/The connection may drop for some seconds: it, or the cluster, depends on (\S+?)\.(?= |$)/, "px.nd.m.drop"],
  [/A service that cannot reload is restarted\./, "px.nd.m.reload"],
  [/If these servers do not answer, the node stops finding names, as the ones of its repositories\./, "px.nd.m.dns"],
  [/The scheduled jobs of the node, such as the backups, follow its new local time\./, "px.nd.m.time"],
  [/An enterprise repository is on without an active subscription: .+? add the no-subscription one\./, "px.nd.m.enterprise"],
  [/This token does not see every machine \([^)]*\), so others may be on\./, "px.nd.m.hidden"],
  [/\S+ is this machine, where SetupVibe runs: it goes down .+?\.(?= |$)/],
  [/The connection \S+ goes through \S+: it drops .+?\.(?= |$)/],
  [/After it, \S+ stays off, .+?\.(?= |$)/],
  [/The cluster is left without quorum: .+?\.(?= |$)/],
];
/** The warnings of a plan or of a read, each in its own sentence. */
export function warningNotes(warning: string | null | undefined): string[] {
  let rest = warning ?? "";
  const notes = WARNINGS.flatMap(([pattern, key]) => {
    const found = rest.match(pattern);
    if (!found) return [];
    rest = rest.replace(found[0], "");
    return key ? [tr(key, { a: clean(found[1] ?? "") })] : [];
  });
  rest = clean(rest).replace(/\s+/g, " ").trim();
  return rest ? [...notes, rest] : notes;
}

/** What Proxmox does with the machines that are on, by the policy of the high availability. */
function fateText({ guests, haPolicy, action }: PowerPlan): string {
  if (!guests.length) return tr("px.nd.f.none");
  const watched = guests.filter((guest) => guest.ha);
  const policy = haPolicy ?? "conditional";
  const how = policy === "migrate" || policy === "failover" ? policy : policy === "freeze" || (policy === "conditional" && action === "reboot") ? "freeze" : "elsewhere";
  return [
    ...(guests.length > watched.length ? [tr(watched.length ? "px.nd.f.plainOthers" : "px.nd.f.plain"), ...(action === "reboot" ? [tr("px.nd.f.back")] : [])] : []),
    ...(watched.length ? [tr(`px.nd.f.${how}`, { ids: watched.map((guest) => guest.vmid).join(", ") })] : []),
  ].join(" ");
}
function quorumText({ node, quorum: { clustered, after, expected, needed, kept } }: PowerPlan): string {
  if (!clustered) return tr("px.nd.q.alone");
  if (after === null) return tr("px.nd.q.unread");
  return tr(kept ? "px.nd.q.kept" : "px.nd.q.lost", { name: clean(node), after, expected: expected ?? "?", needed: needed ?? "?" });
}

/** What has to be read before the confirmation. `!` is a warning and `✗` what the choice accepts. */
export function nodeNotes(job: NodeJob, data: unknown): string[] {
  const { warning } = (data ?? {}) as { warning?: string | null };
  const said = warningNotes(warning).map((text) => `! ${text}`);
  if (job.kind === "nodeRefresh") return [tr("px.nd.refreshAbout"), ...said];
  if (job.kind !== "nodePower" || !data) return said;
  const plan = data as PowerPlan;
  const [connection, node] = [clean(plan.connection), clean(plan.node)];
  const own = plan.thisMachine ? tr(`px.nd.w.this.${job.action}`, { node }) : plan.throughNode ? tr(`px.nd.w.through.${job.action}`, { connection, node }) : job.action === "shutdown" ? tr("px.nd.w.stays", { node }) : undefined;
  return [...(plan.quorum.kept ? [] : [`✗ ${quorumText(plan)} ${tr("px.nd.q.effect")}`, tr("px.nd.allowQuorumHelp")]), ...(own ? [`! ${own}`] : []), ...said];
}

const FIELDS: Record<string, TextKey> = { servers: "px.nd.servers", search: "px.nd.search", timezone: "px.nd.timezone" };
export function nodePlanLines(job: NodeJob, data: unknown): Line[] {
  if (job.kind === "nodeService") {
    const { service } = data as ServicePlan;
    const { symbol, word, tone } = serviceState(service);
    return [{ label: "px.nd.service", value: clean(service.description || service.name) }, { label: "px.nd.state", value: `${symbol} ${word}`, tone }, ...(service.essential ? [{ label: "px.nd.essentialLabel" as const, value: `◆ ${tr("px.nd.yes")}`, tone: "warn" as const }] : [])];
  }
  if (job.kind === "nodeDns" || job.kind === "nodeTime") {
    return (data as NodeChangePlan).changes.map(({ field, current, next }) => ({ label: FIELDS[field] ?? "px.nd.state", from: clean(current ?? "-"), value: clean(next ?? "-") }));
  }
  if (job.kind !== "nodePower") return [];
  const plan = data as PowerPlan;
  return [
    { label: "px.nd.machines", value: plan.guests.map(({ vmid, name, ha }) => `${vmid} ${clean(name)}${ha ? ` (${tr("px.nd.inHa")})` : ""}`).join(", ") || "0" },
    { label: "px.nd.fate", value: fateText(plan) },
    { label: "px.nd.quorum", value: quorumText(plan), ...(plan.quorum.kept ? {} : { tone: "error" as const }) },
  ];
}

/** Only the services and the list of packages have a task in Proxmox. */
export const nodeSteps = (job: NodeJob): TextKey[] => (job.kind === "nodeService" || job.kind === "nodeRefresh" ? ["px.step.request", "px.step.task"] : ["px.step.request"]);

/** What the end of an action says. The power has no task: it only says that the request was sent. */
export function nodeResult(job: NodeJob, data: unknown): string[] {
  const { followed, pending, plan } = (data ?? {}) as { followed?: boolean; pending?: number | null; plan?: PowerPlan };
  const node = { name: clean(job.node) };
  switch (job.kind) {
    case "nodeService": return followed === false ? [`! ${tr("px.nd.notFollowed")}`, tr("px.nd.notFollowedMore")] : [tr(`px.nd.done.${job.action}`, { name: clean(job.name) })];
    case "nodeRefresh": return [tr("px.nd.refreshDone"), ...(typeof pending === "number" ? [pending ? tr(pending === 1 ? "px.nd.n.update" : "px.nd.n.updates", { n: pending }) : tr("px.nd.upToDateBody")] : [])];
    case "nodeDns": return [tr("px.nd.dnsDone", node)];
    case "nodeTime": return [tr("px.nd.timeDone", node)];
    case "nodePower": return [tr("px.nd.powerDone", node), tr(`px.nd.powerMore.${job.action}`), ...(plan?.throughNode ? [`! ${tr("px.nd.powerThrough")}`] : [])];
  }
}
