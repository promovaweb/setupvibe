/**
 * One node of Proxmox in the web (spec 0106): the tone and the words of each
 * state, the requests of its commands and what a plan says. The service has
 * the last word: here the rules only spare a trip to it. Its sentences come in
 * English: the known ones are said in the language of the page, and another
 * one stays as it came.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { ApiError, type api } from "../../lib/api.ts";
import type { Language } from "../../lib/i18n.ts";
import type { OperationRequest, OperationView, ProxmoxNodeCertificate, ProxmoxNodeDetail, ProxmoxNodeGuest, ProxmoxNodeService, ProxmoxNodeTask } from "../../lib/types.ts";
import { failureKey, failureKind } from "./model.ts";
import type { Translate } from "./network.ts";
import { nodeMessages } from "./node-messages.ts";

addWebMessages(nodeMessages);

/** The one read of every tab; the mockup and the stories give their own. */
export type ReadNode = typeof api.proxmoxNodeRead;

export const NODE_TABS = ["summary", "history", "services", "updates", "network", "certificates", "log", "tasks"] as const;
export type NodeTab = (typeof NODE_TABS)[number];
export type ServiceAction = "start" | "stop" | "restart" | "reload";
export type PowerAction = "reboot" | "shutdown";

/* --------------------------------------------------------------- Failures */

export const isMissing = (cause: unknown) => (cause instanceof ApiError && (cause.status === 404 || cause.status === 400)) || failureKind(cause) === "not-found";
/** Why a read of the node failed and what to do; `need` is the privilege of that read. */
export function nodeFailure(cause: unknown, node: string, need: string, t: Translate, whole = false): { title: string; hint: string } {
  const kind = failureKind(cause);
  if (kind === "forbidden") return { title: t(whole ? "pve.nd.forbidden" : "pve.nd.forbiddenPart"), hint: t("pve.nd.forbiddenFix", { need, name: node }) };
  if (kind === "unreachable" || kind === "timeout") return { title: t("pve.nd.offline", { name: node }), hint: t("pve.nd.offlineFix") };
  const key = failureKey(kind);
  return key === "pve.err.other" ? { title: t("pve.nd.failed"), hint: "" } : { title: t(key), hint: t(`${key}.fix`) };
}

/* ------------------------------------------------------------------ State */

export const serviceTone = (state: ProxmoxNodeService["state"]): Tone => ({ running: "ok", stopped: "off", failed: "error", changing: "warn", unknown: "off" } as const)[state];
export const taskTone = (state: ProxmoxNodeTask["state"]): Tone => ({ running: "off", ok: "ok", warning: "warn", failed: "error", unknown: "off" } as const)[state];
export const certificateTone = (state: ProxmoxNodeCertificate["state"]): Tone => ({ ok: "ok", expiring: "warn", expired: "error", unknown: "off" } as const)[state];
export function certificateText({ state, daysLeft }: Pick<ProxmoxNodeCertificate, "state" | "daysLeft">, t: Translate): string {
  if (state !== "expiring" || daysLeft === null) return t(`pve.nd.c.${state === "expiring" ? "unknown" : state}`);
  return daysLeft === 0 ? t("pve.nd.c.today") : daysLeft === 1 ? t("pve.nd.c.day") : t("pve.nd.c.expiring", { n: daysLeft });
}
/** Actions that make sense in the state of a service, in the order of the row. */
export const actionsOf = ({ state }: ProxmoxNodeService): ServiceAction[] => (state === "running" ? ["restart", "reload", "stop"] : state === "changing" || state === "unknown" ? ["start", "restart", "stop"] : ["start"]);

export function subscriptionText(subscription: ProxmoxNodeDetail["subscription"], t: Translate): string {
  if (!subscription) return t("pve.nd.unread");
  const { status, nextDue } = subscription;
  if (status === "active") return nextDue ? t("pve.nd.sub.activeUntil", { date: nextDue }) : t("pve.nd.sub.active");
  return status === "notfound" || status === "expired" ? t(`pve.nd.sub.${status}`) : status;
}
/** `/C=US/O=Let's Encrypt/CN=R12` as `Let's Encrypt, R12`. */
export function nameOf(line: string | null): string | null {
  if (!line) return null;
  const parts = new Map(line.split("/").flatMap((part) => (part.includes("=") ? [[part.slice(0, part.indexOf("=")).trim(), part.slice(part.indexOf("=") + 1)] as const] : [])));
  return [parts.get("O"), parts.get("CN")].filter(Boolean).join(", ") || line;
}
/** The clock of the node, which comes without a zone, in the form of the language. */
export function wallClock(local: string | null, language: Language): string | undefined {
  const date = local ? new Date(`${local.replace(" ", "T")}Z`) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString(language, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) : (local ?? undefined);
}

const KINDS = Object.keys(nodeMessages.en).flatMap((key) => key.match(/^pve\.nd\.k\.(.+)$/)?.[1] ?? []);
export const taskKind = (type: string, t: Translate) => (KINDS.includes(type) ? t(`pve.nd.k.${type}`) : type);
export const taskName = ({ type, target }: Pick<ProxmoxNodeTask, "type" | "target">, t: Translate) => [taskKind(type, t), target].filter(Boolean).join(" ");
/** The process and the moment it started, which are enough to tell a task from another; the whole one is in the detail. */
export function shortUpid(upid: string): string {
  const [, , pid = upid, , started = ""] = upid.split(":");
  return [pid, started].filter(Boolean).join(":");
}
export function durationText(seconds: number | null): string {
  if (seconds === null) return "—";
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), Math.floor(seconds % 60)];
  return h ? `${h} h ${m} min` : m ? `${m} min ${s} s` : `${s} s`;
}

/* --------------------------------------------------------------- Requests */

const base = (command: string, args: string[], options: Record<string, string | true>): OperationRequest => ({ command: ["proxmox", "node", ...command.split(" ")], args, options, fixed: ["--yes"] });
export const serviceRequest = (connection: string, node: string, service: string, action: ServiceAction) => base(`service ${action}`, [service], { connection, node });
export const refreshRequest = (connection: string, node: string) => base("update refresh", [node], { connection });
/** The name goes along from the plan on, as both have to be the same request; the page holds the button until it is typed. */
export const powerRequest = (connection: string, node: string, action: PowerAction): OperationRequest => ({ ...base(`power ${action}`, [node], { connection, "confirm-name": node }), fixed: [] });
export const timezoneRequest = (connection: string, node: string, timezone: string) => base("time set", [node], { connection, timezone });
export interface DnsValues {
  servers: readonly string[];
  search: string;
}
/** Only what changed; the servers go as the whole list, which takes the place of the present one. */
export function dnsRequest(connection: string, node: string, current: DnsValues, next: DnsValues): OperationRequest {
  const servers = filled(next.servers);
  return base("dns set", [node], {
    connection,
    ...(servers.join("\n") === filled(current.servers).join("\n") ? {} : { server: servers.join("\n") }),
    ...(next.search.trim() === current.search ? {} : { search: next.search.trim() }),
  });
}
const filled = (servers: readonly string[]) => servers.map((server) => server.trim()).filter(Boolean);
export const dnsChanged = (current: DnsValues, next: DnsValues) => filled(current.servers).join("\n") !== filled(next.servers).join("\n") || next.search.trim() !== current.search;

const V4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|$)){4}$/;
/** Enough to spare a trip: what passes here and is not an address is refused by the service. */
const isAddress = (text: string) => (V4.test(text) && text !== "0.0.0.0") || (text.includes(":") && /^[\da-f:.]{2,45}$/i.test(text) && !/:::/.test(text) && text.split("::").length <= 2);
const DOMAIN = /^(?=.{1,253}$)[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i;
export function dnsErrors(current: DnsValues, { servers, search }: DnsValues): { servers: Array<string | undefined>; search?: string } {
  const typed = servers.map((server) => server.trim());
  const errors: Array<string | undefined> = typed.map((server, index) => (!server ? undefined : !isAddress(server) ? "pve.nd.e.address" : typed.indexOf(server) < index ? "pve.nd.e.twice" : undefined));
  if (!typed.some(Boolean)) errors[0] = "pve.nd.e.first";
  const domain = search.trim();
  return { servers: errors, search: !domain ? (current.search ? "pve.nd.e.keep" : undefined) : DOMAIN.test(domain) ? undefined : "pve.nd.e.domain" };
}

let zones: string[] | undefined;
/** Every time zone the browser knows, and UTC. */
export const timezones = (): string[] => (zones ??= [...new Set(["UTC", ...Intl.supportedValuesOf("timeZone")])]);

/* ------------------------------------------------------------------ Plans */

export interface NodePlan {
  connection: string;
  node: string;
  warning: string | null;
  refusal?: string | null;
  /** Of a service. */
  service?: ProxmoxNodeService;
  noop?: boolean;
  /** Of the DNS and of the time zone. */
  changes?: Array<{ field: "servers" | "search" | "timezone"; current: string | null; next: string | null }>;
  /** Of the power. */
  guests?: Array<ProxmoxNodeGuest & { ha: boolean | null }>;
  haPolicy?: string | null;
  quorum?: { clustered: boolean; expected: number | null; needed: number | null; after: number | null; kept: boolean };
  throughNode?: boolean;
  thisMachine?: boolean;
}
export const nodePlan = (planned: OperationView | undefined) => (planned?.plan?.data as { plan?: NodePlan } | undefined)?.plan;

/** Sentences the page says by itself, from the fields of the plan, have no key. */
const WARNINGS: ReadonlyArray<readonly [pattern: RegExp, key?: string]> = [
  [/The connection may drop for some seconds: it, or the cluster, depends on (\S+?)\.(?= |$)/, "pve.nd.m.drop"],
  [/A service that cannot reload is restarted\./, "pve.nd.m.reload"],
  [/If these servers do not answer, the node stops finding names, as the ones of its repositories\./, "pve.nd.m.dns"],
  [/The scheduled jobs of the node, such as the backups, follow its new local time\./, "pve.nd.m.time"],
  [/An enterprise repository is on without an active subscription: .+? add the no-subscription one\./, "pve.nd.m.enterprise"],
  [/This token does not see every machine \([^)]*\), so others may be on\./, "pve.nd.m.hidden"],
  [/\S+ is this machine, where SetupVibe runs: it goes down .+?\.(?= |$)/],
  [/The connection \S+ goes through \S+: it drops .+?\.(?= |$)/],
  [/After it, \S+ stays off, .+?\.(?= |$)/],
  [/The cluster is left without quorum: .+?\.(?= |$)/],
];
/** The warnings of a plan, each in its own sentence. */
export function planNotes(warning: string | null | undefined, t: Translate): string[] {
  let rest = warning ?? "";
  const notes = WARNINGS.flatMap(([pattern, key]) => {
    const match = rest.match(pattern);
    if (!match) return [];
    rest = rest.replace(match[0], "");
    return key ? [t(key, { a: match[1] ?? "" })] : [];
  });
  rest = rest.replace(/\s+/g, " ").trim();
  return rest ? [...notes, rest] : notes;
}
/** What the power of the node takes with it, said from the plan. */
export function powerNotes({ connection, node, throughNode, thisMachine, warning }: NodePlan, action: PowerAction, t: Translate): string[] {
  const own = thisMachine ? t(`pve.nd.w.this.${action}`, { node }) : throughNode ? t(`pve.nd.w.through.${action}`, { connection, node }) : action === "shutdown" ? t("pve.nd.w.stays", { node }) : undefined;
  return [...(own ? [own] : []), ...planNotes(warning, t)];
}
/** What Proxmox does with the machines that are on, by the policy of the high availability. */
export function fateLines({ guests = [], haPolicy }: NodePlan, action: PowerAction, t: Translate): string[] {
  if (!guests.length) return [t("pve.nd.f.none")];
  const watched = guests.filter((guest) => guest.ha);
  const policy = haPolicy ?? "conditional";
  const how = policy === "migrate" || policy === "failover" ? policy : policy === "freeze" || (policy === "conditional" && action === "reboot") ? "freeze" : "elsewhere";
  return [
    ...(guests.length > watched.length ? [t(watched.length ? "pve.nd.f.plainOthers" : "pve.nd.f.plain"), ...(action === "reboot" ? [t("pve.nd.f.back")] : [])] : []),
    ...(watched.length ? [t(`pve.nd.f.${how}`, { ids: watched.map((guest) => guest.vmid).join(", ") })] : []),
  ];
}
export function quorumText({ node, quorum }: NodePlan, t: Translate): string {
  if (!quorum?.clustered) return t("pve.nd.q.alone");
  const { after, expected, needed, kept } = quorum;
  if (after === null) return t("pve.nd.q.unread");
  return t(kept ? "pve.nd.q.kept" : "pve.nd.q.lost", { name: node, after, expected: expected ?? "?", needed: needed ?? "?" });
}

const REFUSALS: ReadonlyArray<readonly [pattern: RegExp, key: string]> = [
  [/^SetupVibe never stops (\S+?),/, "pve.nd.r.stop"],
  [/^(\S+) is not running, and Proxmox does nothing with a reload/, "pve.nd.r.reload"],
  [/^(\S+) cannot \w+: it is (?:masked|not installed) on (\S+)\.$/, "pve.nd.r.masked"],
  [/^Node (\S+) is offline\.$/, "pve.nd.r.offline"],
  [/This needs the privilege (.+?) on (\S+)\.$/, "pve.nd.r.need"],
];
/** Why a command was refused or failed, in the words of the page when it is a known reason. */
export function nodeRefusal(message: string | undefined, t: Translate): string | undefined {
  for (const [pattern, key] of REFUSALS) {
    const match = message?.match(pattern);
    if (match) return t(key, { a: match[1]!, b: match[2] ?? "" });
  }
  return message;
}
