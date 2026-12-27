/**
 * Forms of one node of the Proxmox screen (spec 0106, FR-008): the DNS, the
 * time zone and what is read of the log. The first two come with the values of
 * now and send only what changed. Nothing here draws.
 */
import { LOG_LINES_MAX, type NodeDns } from "../proxmox/node.ts";
import { tr } from "./i18n.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import type { LogFilter, NodeJob } from "./proxmox-node.ts";

const SERVERS = ["server1", "server2", "server3"] as const;
const typedServers = (values: FormValues) => SERVERS.map((id) => (values[id] ?? "").trim());

export const dnsFields = (): FormField[] => [
  ...SERVERS.map((id, i): FormField => ({ id, label: `px.nd.${id}`, help: () => tr(i ? "px.nd.h.more" : "px.nd.h.server"), maxLength: 45 })),
  { id: "search", label: "px.nd.search", help: () => tr("px.nd.h.search"), maxLength: 253 },
];
export const dnsValues = ({ servers, search }: NodeDns): FormValues => ({ ...Object.fromEntries(SERVERS.map((id, i) => [id, servers[i] ?? ""])), search: search ?? "" });

const V4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|$)){4}$/;
/** Enough to spare a trip: what passes here and is not an address is refused by the command. */
const isAddress = (text: string) => (V4.test(text) && text !== "0.0.0.0") || (text.includes(":") && /^[\da-f:.]{2,45}$/i.test(text) && !/:::/.test(text) && text.split("::").length <= 2);
const DOMAIN = /^(?=.{1,253}$)[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i;

/** Only what changed; the servers go as the whole list, which takes the place of the one of now. */
function dnsChanges(current: NodeDns, values: FormValues): { server?: string; search?: string } {
  const servers = typedServers(values).filter(Boolean).join("\n");
  const search = (values.search ?? "").trim();
  return { ...(servers === current.servers.join("\n") ? {} : { server: servers }), ...(search === (current.search ?? "") ? {} : { search }) };
}
export function checkDns(current: NodeDns, values: FormValues): FormProblem | undefined {
  const servers = typedServers(values);
  for (const [i, server] of servers.entries()) {
    if (server && !isAddress(server)) return { field: SERVERS[i]!, message: tr("px.nd.e.address") };
    if (server && servers.indexOf(server) < i) return { field: SERVERS[i]!, message: tr("px.nd.e.twice") };
  }
  if (!servers.some(Boolean)) return { field: "server1", message: tr("px.nd.e.first") };
  const search = (values.search ?? "").trim();
  if (search ? !DOMAIN.test(search) : current.search) return { field: "search", message: tr(search ? "px.nd.e.domain" : "px.nd.e.keep") };
  return Object.keys(dnsChanges(current, values)).length ? undefined : { field: "server1", message: tr("px.nd.e.same") };
}
export const dnsJob = (connection: string, node: string, current: NodeDns, values: FormValues): NodeJob => ({ kind: "nodeDns", connection, node, name: node, options: dnsChanges(current, values) });

/** Every time zone that this machine knows, UTC and the one of now, which may have an old name. */
export function zoneFields(current: string | null): FormField[] {
  const zones = [...new Set([...(current ? [current] : []), "UTC", ...Intl.supportedValuesOf("timeZone")])].sort((a, b) => a.localeCompare(b, "en"));
  return [{ id: "timezone", label: "px.nd.timezone", help: () => tr("px.nd.h.time"), list: () => zones.map((value) => ({ value, label: value })), search: true, none: "px.nd.noZone" }];
}
export const checkZone = (current: string | null, values: FormValues): FormProblem | undefined => (!values.timezone ? { field: "timezone", message: tr("px.nd.noZone") } : values.timezone === current ? { field: "timezone", message: tr("px.nd.e.same") } : undefined);
export const zoneJob = (connection: string, node: string, values: FormValues): NodeJob => ({ kind: "nodeTime", connection, node, name: node, timezone: values.timezone! });

const PERIODS = ["", "15m", "1h", "6h", "1d", "7d"] as const;
export const periodText = (since: string) => tr(`px.nd.since.${(PERIODS as readonly string[]).includes(since) && since ? (since as "1h") : "all"}`);
export const logFields = (): FormField[] => [
  { id: "lines", label: "px.nd.lines", help: () => tr("px.nd.h.lines", { max: LOG_LINES_MAX }), maxLength: 4 },
  { id: "since", label: "px.nd.since", help: () => tr("px.nd.h.since"), options: () => PERIODS.map((value) => ({ value, label: periodText(value) })) },
  { id: "service", label: "px.nd.service", help: () => tr("px.nd.h.service"), maxLength: 64 },
];
export function checkLog(values: FormValues): FormProblem | undefined {
  const lines = (values.lines ?? "").trim();
  if (!/^\d+$/.test(lines) || Number(lines) < 1 || Number(lines) > LOG_LINES_MAX) return { field: "lines", message: tr("px.nd.e.lines", { max: LOG_LINES_MAX }) };
  return /^[\w.@-]*$/.test((values.service ?? "").trim()) ? undefined : { field: "service", message: tr("px.nd.e.service") };
}
export const logFilter = (values: FormValues): LogFilter => ({ lines: String(Number(values.lines)), since: values.since ?? "", service: (values.service ?? "").trim() });
