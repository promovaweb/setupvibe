/** Values, checks and what is sent of the forms of the cluster of Proxmox (spec 0103, T030). An edit sends only what changed, and an emptied field goes as an empty value. */
import type { ProxmoxClusterNode, ProxmoxClusterOption, ProxmoxClusterOptionName, ProxmoxHaGroup, ProxmoxHaResource } from "../../lib/types.ts";
import type { AccessErrors } from "./access.ts";
import { groupNodesText } from "./cluster.ts";

export const KEYBOARDS = ["da", "de", "de-ch", "en-gb", "en-us", "es", "fi", "fr", "fr-be", "fr-ca", "fr-ch", "hu", "is", "it", "ja", "lt", "mk", "nl", "no", "pl", "pt", "pt-br", "sl", "sv", "tr"];
export const LANGUAGES = ["ar", "ca", "da", "de", "en", "es", "eu", "fa", "fr", "he", "hr", "it", "ja", "ka", "kr", "nb", "nl", "nn", "pl", "pt_BR", "ru", "sl", "sv", "tr", "ukr", "zh_CN", "zh_TW"];
export const HA_STATES = ["started", "stopped", "disabled", "ignored"] as const;

/** Only the fields that are wrong, each with the key of its sentence. */
const wrong = (checks: Record<string, string | false>): AccessErrors => Object.fromEntries(Object.entries(checks).filter((entry): entry is [string, string] => entry[1] !== false));

const V4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const V6 = /^(?=(?:.*:){2})[\da-f:]+(?:\.\d+)*$/i;
const isAddress = (value: string) => V4.test(value) || V6.test(value);
function isNetwork(value: string): boolean {
  const [address = "", bits = "", ...rest] = value.split("/");
  return isAddress(address) && !rest.length && /^\d{1,3}$/.test(bits) && Number(bits) <= (V4.test(address) ? 32 : 128);
}

/* ------------------------------------------------------- Resources and groups */

export interface ResourceValues {
  vmid: string;
  state: string;
  group: string;
  maxRestart: string;
  maxRelocate: string;
  comment: string;
}
export const resourceValues = (row?: ProxmoxHaResource): ResourceValues => ({ vmid: row ? String(row.vmid) : "", state: row?.state ?? "started", group: row?.group ?? "", maxRestart: String(row?.maxRestart ?? 1), maxRelocate: String(row?.maxRelocate ?? 1), comment: row?.comment ?? "" });
const whole = (value: string) => !/^\d{1,6}$/.test(value.trim()) && "pve.clu.e.whole";
export const validateResource = (values: ResourceValues): AccessErrors => wrong({ vmid: !values.vmid && "pve.clu.e.machine", maxRestart: whole(values.maxRestart), maxRelocate: whole(values.maxRelocate) });

/** Fields of a resource and the option of each. */
const RESOURCE_OPTIONS = { state: "state", group: "group", maxRestart: "max-restart", maxRelocate: "max-relocate", comment: "comment" } as const;
const trimmed = (values: ResourceValues) => Object.entries(RESOURCE_OPTIONS).map(([key, option]) => ({ key: key as keyof typeof RESOURCE_OPTIONS, option, value: values[key as keyof typeof RESOURCE_OPTIONS].trim() }));
export const resourceAddOptions = (values: ResourceValues): Record<string, string> => Object.fromEntries(trimmed(values).filter(({ value }) => value).map(({ option, value }) => [option, value]));
export function resourceSetOptions(row: ProxmoxHaResource, values: ResourceValues): Record<string, string> | undefined {
  const start = resourceValues(row);
  const changed = trimmed(values).filter(({ key, value }) => value !== start[key]);
  return changed.length ? Object.fromEntries(changed.map(({ option, value }) => [option, value])) : undefined;
}

export interface GroupValues {
  name: string;
  /** Priority of each chosen node, as it was typed. */
  nodes: Record<string, string>;
  restricted: boolean;
  nofailback: boolean;
  comment: string;
}
export const groupValues = (row?: ProxmoxHaGroup): GroupValues => ({ name: row?.group ?? "", nodes: Object.fromEntries((row?.nodes ?? []).map(({ node, priority }) => [node, priority ? String(priority) : ""])), restricted: row?.restricted ?? false, nofailback: row?.nofailback ?? false, comment: row?.comment ?? "" });
export const nodesOf = (values: GroupValues): string => groupNodesText(Object.entries(values.nodes).map(([node, priority]) => ({ node, priority: Number(priority) })));
export const validateGroup = (values: GroupValues, editing: boolean): AccessErrors =>
  wrong({
    name: !editing && !/^[a-z][a-z\d_-]+$/i.test(values.name.trim()) && "pve.clu.e.group",
    nodes: !Object.keys(values.nodes).length && "pve.clu.e.nodes",
    ...Object.fromEntries(Object.entries(values.nodes).map(([node, priority]) => [`priority-${node}`, !/^\d{0,6}$/.test(priority.trim()) && "pve.clu.e.whole"])),
  });
export function groupCreateOptions(values: GroupValues): Record<string, string | true> {
  const comment = values.comment.trim();
  return { nodes: nodesOf(values), ...(values.restricted ? { restricted: true as const } : {}), ...(values.nofailback ? { nofailback: true as const } : {}), ...(comment ? { comment } : {}) };
}
export function groupSetOptions(row: ProxmoxHaGroup, values: GroupValues): Record<string, string | true> | undefined {
  const options: Record<string, string | true> = {};
  const nodes = nodesOf(values);
  const comment = values.comment.trim();
  if (nodes !== groupNodesText(row.nodes)) options.nodes = nodes;
  for (const mark of ["restricted", "nofailback"] as const) if (values[mark] !== row[mark]) options[values[mark] ? mark : `no-${mark}`] = true;
  if (comment !== (row.comment ?? "")) options.comment = comment;
  return Object.keys(options).length ? options : undefined;
}

/** Where a resource may go: another node that is online and, in a restricted group, one of the group. */
export const targetsOf = (row: ProxmoxHaResource, nodes: readonly ProxmoxClusterNode[], group: ProxmoxHaGroup | undefined): string[] =>
  nodes.filter((node) => node.online && node.name !== row.node && (!group?.restricted || group.nodes.some((member) => member.node === node.name))).map((node) => node.name);

/* ------------------------------------------------------------------- Options */

export type ClusterOptionValues = Record<ProxmoxClusterOptionName, string>;
export const optionValues = (options: readonly ProxmoxClusterOption[]) => Object.fromEntries(options.map(({ name, value }) => [name, value ?? ""])) as ClusterOptionValues;

const BANDWIDTH = /^(?:default|restore|migration|clone|move)=\d+(?:\.\d+)?$/;
const isBandwidth = (value: string) => {
  const parts = value.split(",");
  return parts.every((part) => BANDWIDTH.test(part)) && new Set(parts.map((part) => part.split("=")[0])).size === parts.length;
};
const OPTION_CHECKS: Partial<Record<ProxmoxClusterOptionName, (value: string) => boolean>> = {
  migrationNetwork: isNetwork,
  bwlimit: isBandwidth,
  macPrefix: (value) => /^[A-F\d][02468ACE](?::[A-F\d]{2}){0,2}(?::[A-F\d]?)?$/i.test(value),
  emailFrom: (value) => /^[\w+~-]+(?:\.[\w+~-]+)*@[A-Za-z\d-]+(?:\.[A-Za-z\d-]+)*$/.test(value),
  httpProxy: (value) => /^http:\/\/(?:\[[A-Fa-f\d:.]+\]|[\w.-]+)(?::\d{1,5})?\/?$/.test(value),
  maxWorkers: (value) => /^[1-9]\d{0,3}$/.test(value),
};
/** Only what changed is checked: a value that is already set stays as it is. */
export const validateOptions = (now: ClusterOptionValues, values: ClusterOptionValues): AccessErrors =>
  wrong(Object.fromEntries(Object.entries(OPTION_CHECKS).map(([name, accepts]) => {
    const value = values[name as ProxmoxClusterOptionName].trim();
    return [name, value !== "" && value !== now[name as ProxmoxClusterOptionName] && !accepts(value) && `pve.clu.e.${name}`];
  })));
export function optionsSetOptions(now: ClusterOptionValues, values: ClusterOptionValues): Record<string, string> | undefined {
  const changed = (Object.keys(now) as ProxmoxClusterOptionName[]).filter((name) => values[name].trim() !== now[name].trim());
  return changed.length ? Object.fromEntries(changed.map((name) => [name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), values[name].trim()])) : undefined;
}

/* ------------------------------------------------------------ Create and join */

export interface CreateValues {
  name: string;
  link: string;
}
const link = (value: string) => value.trim() !== "" && !isAddress(value.trim()) && "pve.clu.e.address";
export const validateCreate = ({ name, link: address }: CreateValues): AccessErrors => wrong({ name: (name.trim().length > 15 || !/^[A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?$/.test(name.trim())) && "pve.clu.e.cluster", link: link(address) });

export interface JoinValues {
  hostname: string;
  fingerprint: string;
  link: string;
}
const HOST = /^(?=.{1,253}$)[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i;
export const validateJoin = ({ hostname, fingerprint, link: address }: JoinValues): AccessErrors =>
  wrong({ hostname: !isAddress(hostname.trim()) && !HOST.test(hostname.trim()) && "pve.clu.e.host", fingerprint: !/^(?:[A-F\d]{2}:){31}[A-F\d]{2}$/i.test(fingerprint.trim()) && "pve.clu.e.fingerprint", link: link(address) });
