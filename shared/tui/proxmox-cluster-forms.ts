/**
 * Forms of the cluster of Proxmox (spec 0103, FR-007): the fields of a machine
 * and of a group of the high availability, of a move, of the options of the
 * datacenter, of a new cluster and of the guide to join one, what is wrong with
 * what was typed, and the job each one becomes. A change only sends what is
 * different, and an emptied field goes as an empty value.
 *
 * No form asks for the credential of another node: `pvecm add` asks for it in
 * the terminal of the node itself. The rules of the values are the ones of
 * `proxmox/cluster.ts`, checked here before any request; the command checks them
 * again.
 */
import { isIP } from "node:net";
import type { Options } from "../core/cli/registry.ts";
import { CLUSTER_OPTION_NAMES, CONSOLE_VIEWERS, groupNodesText, HA_SHUTDOWN_POLICIES, HA_STATES, MIGRATION_TYPES, type ClusterNode, type ClusterOption, type ClusterOptionName, type HaGroup, type HaResource } from "../proxmox/cluster.ts";
import { fit } from "./model.ts";
import { tr, type TextKey } from "./i18n.ts";
import { defaultText, machineName, namedJob, optionText, resourceJob, stateWord, type ClusterJob } from "./proxmox-cluster.ts";
import { problem } from "./proxmox-create.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

const KEYBOARDS = ["da", "de", "de-ch", "en-gb", "en-us", "es", "fi", "fr", "fr-be", "fr-ca", "fr-ch", "hu", "is", "it", "ja", "lt", "mk", "nl", "no", "pl", "pt", "pt-br", "sl", "sv", "tr"];
const LANGUAGES = ["ar", "ca", "da", "de", "en", "es", "eu", "fa", "fr", "he", "hr", "it", "ja", "ka", "kr", "nb", "nl", "nn", "pl", "pt_BR", "ru", "sl", "sv", "tr", "ukr", "zh_CN", "zh_TW"];
const COMMENT_MAX = 256;
/** Columns of the label of a field, less the space after it. */
const LABEL = 22;

const text = (values: FormValues, field: string) => (values[field] ?? "").trim();
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
const unchanged = (options: Options, field: string): FormProblem | undefined => (Object.keys(options).length ? undefined : problem(field, "px.e.unchanged"));
const comment = (now: string | null | undefined): FormField => ({ id: "comment", label: "px.clu.comment", maxLength: Math.max(COMMENT_MAX, now?.length ?? 0), help: () => tr("px.clu.h.comment") });
const onOff = (id: string, label: TextKey, help: TextKey): FormField => ({ id, label, options: yesNo, help: () => tr(help) });
const isWhole = (value: string) => /^\d{1,6}$/.test(value);

/* ------------------------------------------------------------- Resources */

/** `guests` are the machines that can go in, and `groups` is null on a server that has none any more. */
export interface ResourceForm { connection: string; guests: ReadonlyArray<{ vmid: number; name: string; node: string }>; groups: readonly string[] | null; row?: HaResource }

export const resourceValues = (row?: HaResource): FormValues => ({ vmid: "", state: row?.state ?? "started", group: row?.group ?? "", maxRestart: String(row?.maxRestart ?? 1), maxRelocate: String(row?.maxRelocate ?? 1), comment: oneLine(row?.comment ?? "") });

export function resourceFields({ guests, groups, row }: ResourceForm): FormField[] {
  const names = groups && [...new Set([...groups, ...(row?.group ? [row.group] : [])])].sort();
  return [
    ...(row ? [] : [{ id: "vmid", label: "px.clu.machine", search: true, ask: "px.ac.choose", none: "px.clu.noMachines", list: () => guests.map((guest) => ({ value: String(guest.vmid), label: machineName(guest), note: clean(guest.node) })), help: () => tr("px.clu.h.machine") } satisfies FormField]),
    { id: "state", label: "px.clu.requested", options: () => [...new Set([...HA_STATES, ...(row ? [row.state] : [])])].map((value) => ({ value, label: stateWord(value) })), help: ({ state }) => tr(`px.clu.sh.${(HA_STATES as readonly string[]).includes(state ?? "") ? (state as (typeof HA_STATES)[number]) : "started"}`) },
    ...(names ? [{ id: "group", label: "px.clu.group", options: () => [{ value: "", label: tr("px.clu.noGroup") }, ...names.map((value) => ({ value, label: clean(value) }))], help: () => tr("px.clu.h.group") } satisfies FormField] : []),
    { id: "maxRestart", label: "px.clu.restarts", maxLength: 6, help: () => tr("px.clu.h.restarts") },
    { id: "maxRelocate", label: "px.clu.relocates", maxLength: 6, help: () => tr("px.clu.h.relocates") },
    comment(row?.comment),
  ];
}

const RESOURCE_OPTIONS = { state: "state", group: "group", maxRestart: "max-restart", maxRelocate: "max-relocate", comment: "comment" } as const;
function resourceOptions({ row, groups }: ResourceForm, values: FormValues): Options {
  const before = resourceValues(row);
  return Object.fromEntries(Object.entries(RESOURCE_OPTIONS).filter(([field]) => (field !== "group" || groups) && (row ? text(values, field) !== before[field] : text(values, field))).map(([field, option]) => [option, text(values, field)]));
}
export function checkResource(form: ResourceForm, values: FormValues): FormProblem | undefined {
  if (!form.row && !values.vmid) return problem("vmid", "px.clu.e.machine");
  const bad = ["maxRestart", "maxRelocate"].find((field) => !isWhole(text(values, field)));
  if (bad) return problem(bad, "px.clu.e.whole");
  return form.row ? unchanged(resourceOptions(form, values), "state") : undefined;
}
export function resourceFormJob(form: ResourceForm, values: FormValues): ClusterJob {
  const machine = form.row ?? form.guests.find((guest) => String(guest.vmid) === values.vmid)!;
  return resourceJob(form.row ? "haSet" : "haAdd", form.connection, machine, resourceOptions(form, values));
}

/** Where a machine may go: another node that is online and, in a restricted group, one of the group. */
export const targetsOf = (row: HaResource, nodes: readonly ClusterNode[], group: HaGroup | undefined): string[] =>
  nodes.filter(({ name, online }) => online && name !== row.node && (!group?.restricted || group.nodes.some((member) => member.node === name))).map(({ name }) => name);
export const moveFields = (kind: "haMigrate" | "haRelocate", targets: readonly string[]): FormField[] => [{ id: "target", label: "px.clu.target", options: () => targets.map((value) => ({ value, label: clean(value) })), help: () => tr(kind === "haMigrate" ? "px.clu.about.migrate" : "px.clu.h.relocate") }];

/* ---------------------------------------------------------------- Groups */

export interface GroupForm { connection: string; nodes: readonly ClusterNode[]; taken: readonly string[]; row?: HaGroup }
const priorityOf = (node: string) => `priority-${node}`;
const chosen = (values: FormValues) => (values.nodes ?? "").split(",").filter(Boolean);

export const groupValues = (row?: HaGroup): FormValues => ({
  group: "", nodes: (row?.nodes ?? []).map(({ node }) => node).join(","), ...Object.fromEntries((row?.nodes ?? []).map(({ node, priority }) => [priorityOf(node), priority ? String(priority) : ""])),
  restricted: row?.restricted ? "yes" : "", nofailback: row?.nofailback ? "yes" : "", comment: oneLine(row?.comment ?? ""),
});
export function groupFields({ nodes, row }: GroupForm): FormField[] {
  // A node that left the cluster may still be in the group.
  const names = [...new Set([...nodes.map(({ name }) => name), ...(row?.nodes ?? []).map(({ node }) => node)])];
  return [
    ...(row ? [] : [{ id: "group", label: "px.clu.name", maxLength: 128, help: () => tr("px.clu.h.groupName") } satisfies FormField]),
    { id: "nodes", label: "px.clu.tab.nodes", multi: () => names.map((value) => ({ value, label: clean(value) })), none: "px.clu.noNodes", help: () => tr("px.clu.h.nodes") },
    ...names.map((node): FormField => ({ id: priorityOf(node), label: fit(tr("px.clu.priorityOf", { name: clean(node) }), LABEL).trimEnd() as TextKey, maxLength: 6, when: (values) => chosen(values).includes(node), help: () => tr("px.clu.h.priority") })),
    onOff("restricted", "px.clu.restricted", "px.clu.h.restricted"), onOff("nofailback", "px.clu.nofailback", "px.clu.h.nofailback"), comment(row?.comment),
  ];
}
/** The nodes as the command takes them: the preferred one first. */
const nodesOf = (values: FormValues) => groupNodesText(chosen(values).map((node) => ({ node, priority: Number(text(values, priorityOf(node)) || 0) })).sort((a, b) => b.priority - a.priority || a.node.localeCompare(b.node, "en", { numeric: true })));
function groupOptions({ row }: GroupForm, values: FormValues): Options {
  const [nodes, said] = [nodesOf(values), text(values, "comment")];
  const marks = (["restricted", "nofailback"] as const).filter((mark) => Boolean(values[mark]) !== (row?.[mark] ?? false));
  const before = groupValues(row);
  return {
    ...(row && nodes === nodesOf(before) ? {} : { nodes }), ...Object.fromEntries(marks.map((mark) => [values[mark] ? mark : `no-${mark}`, true])),
    ...(said === (before.comment ?? "") ? {} : { comment: said }),
  };
}
export function checkGroup(form: GroupForm, values: FormValues): FormProblem | undefined {
  const name = text(values, "group");
  if (!form.row && !/^[a-z][a-z\d_-]+$/i.test(name)) return problem("group", "px.clu.e.group");
  if (!form.row && form.taken.includes(name)) return problem("group", "px.clu.r.groupExists", { name });
  if (!chosen(values).length) return problem("nodes", "px.clu.e.nodes");
  const bad = chosen(values).find((node) => !/^\d{0,6}$/.test(text(values, priorityOf(node))));
  if (bad) return problem(priorityOf(bad), "px.clu.e.whole");
  return form.row ? unchanged(groupOptions(form, values), "nodes") : undefined;
}
export const groupFormJob = (form: GroupForm, values: FormValues): ClusterJob => namedJob(form.row ? "haGroupSet" : "haGroupCreate", form.connection, form.row?.group ?? text(values, "group"), groupOptions(form, values));

/* --------------------------------------------------------------- Options */

export interface OptionsForm { connection: string; options: readonly ClusterOption[] }
/** A note with more than one line is one line in its field, and only goes when it is changed. */
export const optionValues = ({ options }: OptionsForm): FormValues => Object.fromEntries(options.map(({ name, value }) => [name, oneLine(value ?? "")]));

const CHOICES: Partial<Record<ClusterOptionName, readonly string[]>> = { keyboard: KEYBOARDS, language: LANGUAGES, console: CONSOLE_VIEWERS, migrationType: MIGRATION_TYPES, haShutdownPolicy: HA_SHUTDOWN_POLICIES };
/** The migration first, then what new machines get, then how the datacenter works. */
const ORDER: readonly ClusterOptionName[] = ["migrationType", "migrationNetwork", "bwlimit", "keyboard", "language", "console", "macPrefix", "haShutdownPolicy", "maxWorkers", "emailFrom", "httpProxy", "description"];

export function optionFields({ options }: OptionsForm): FormField[] {
  return ORDER.filter((name) => CLUSTER_OPTION_NAMES.includes(name)).map((name): FormField => {
    const { value = null, default: fallback = "" } = options.find((option) => option.name === name) ?? {};
    const lines = name === "description" && (value ?? "").trim().includes("\n");
    const base = { id: name, label: `px.clu.o.${name}` as const, help: () => tr(lines ? "px.clu.oh.descriptionLines" : `px.clu.oh.${name}`) };
    const choices = CHOICES[name];
    if (!choices) return { ...base, maxLength: Math.max(COMMENT_MAX, value?.length ?? 0) };
    // One that is set and is not on the list stays what it is.
    const all = value && !choices.includes(value) ? [value, ...choices] : choices;
    return { ...base, options: () => [{ value: "", label: tr("px.clu.useDefault", { value: defaultText(name, fallback) }) }, ...all.map((choice) => ({ value: choice, label: optionText(name, choice) }))] };
  });
}

function isNetwork(value: string): boolean {
  const [address = "", bits = "", ...rest] = value.split("/");
  const version = isIP(address);
  return version > 0 && !rest.length && /^\d{1,3}$/.test(bits) && Number(bits) <= (version === 4 ? 32 : 128);
}
function isBandwidth(value: string): boolean {
  const parts = value.split(",");
  return parts.every((part) => /^(?:default|restore|migration|clone|move)=\d+(?:\.\d+)?$/.test(part)) && new Set(parts.map((part) => part.split("=")[0])).size === parts.length;
}
const OPTION_CHECKS = {
  migrationNetwork: isNetwork,
  bwlimit: isBandwidth,
  macPrefix: (value: string) => /^[A-F\d][02468ACE](?::[A-F\d]{2}){0,2}(?::[A-F\d]?)?$/i.test(value),
  emailFrom: (value: string) => /^[\w+~-]+(?:\.[\w+~-]+)*@[A-Za-z\d-]+(?:\.[A-Za-z\d-]+)*$/.test(value),
  httpProxy: (value: string) => /^http:\/\/(?:\[[A-Fa-f\d:.]+\]|[\w.-]+)(?::\d{1,5})?\/?$/.test(value),
  maxWorkers: (value: string) => /^[1-9]\d{0,3}$/.test(value),
};
const changedOptions = (form: OptionsForm, values: FormValues) => { const before = optionValues(form); return ORDER.filter((name) => name in before && text(values, name) !== before[name]); };
/** Only what changed is checked: a value that is already set stays as it is. */
export function checkOptions(form: OptionsForm, values: FormValues): FormProblem | undefined {
  const changed = changedOptions(form, values);
  const bad = (Object.keys(OPTION_CHECKS) as Array<keyof typeof OPTION_CHECKS>).find((name) => changed.includes(name) && text(values, name) && !OPTION_CHECKS[name](text(values, name)));
  return bad ? problem(bad, `px.clu.e.${bad}`) : changed.length ? undefined : problem(ORDER[0]!, "px.e.unchanged");
}
export const optionsJob = (form: OptionsForm, values: FormValues): ClusterJob => ({
  kind: "clusterOptions", connection: form.connection, name: tr("px.clu.datacenter"), args: [],
  options: Object.fromEntries(changedOptions(form, values).map((name) => [name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`), text(values, name)])),
});

/* ------------------------------------------------------- Create and join */

const link = (): FormField => ({ id: "link", label: "px.clu.link", maxLength: 64, help: () => tr("px.clu.h.link") });
const checkLink = (values: FormValues): FormProblem | undefined => (text(values, "link") && !isIP(text(values, "link")) ? problem("link", "px.clu.e.address") : undefined);
const linkOption = (values: FormValues): Options => (text(values, "link") ? { link0: text(values, "link") } : {});

export const createFields = (): FormField[] => [{ id: "name", label: "px.clu.clusterName", maxLength: 64, help: () => tr("px.clu.h.clusterName") }, link()];
export function checkCreateCluster(values: FormValues): FormProblem | undefined {
  const name = text(values, "name");
  return name.length > 15 || !/^[A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?$/.test(name) ? problem("name", "px.clu.e.cluster") : checkLink(values);
}
export const createClusterJob = (connection: string, values: FormValues): ClusterJob => namedJob("clusterCreate", connection, text(values, "name"), linkOption(values));

export const joinFields = (): FormField[] => [
  { id: "hostname", label: "px.clu.hostname", maxLength: 253, help: () => tr("px.clu.h.hostname") },
  { id: "fingerprint", label: "px.clu.fingerprint", maxLength: 128, help: () => tr("px.clu.h.fingerprint") }, link(),
];
const HOST = /^(?=.{1,253}$)[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i;
export function checkJoin(values: FormValues): FormProblem | undefined {
  const host = text(values, "hostname");
  if (!isIP(host) && !HOST.test(host)) return problem("hostname", "px.clu.e.host");
  return /^(?:[A-F\d]{2}:){31}[A-F\d]{2}$/i.test(text(values, "fingerprint")) ? checkLink(values) : problem("fingerprint", "px.clu.e.fingerprint");
}
export const joinJob = (connection: string, values: FormValues): ClusterJob => ({ kind: "clusterJoin", connection, name: text(values, "hostname"), args: [], options: { hostname: text(values, "hostname"), fingerprint: text(values, "fingerprint"), ...linkOption(values) } });
