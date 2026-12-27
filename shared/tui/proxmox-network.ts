/**
 * Network of a node in the Proxmox screen (spec 0099, FR-007): the changes of
 * an interface and of what waits to be applied, the command each one runs, the
 * words of the plan and of the result, and the fields of the forms with the
 * rules checked before the plan.
 *
 * As in `proxmox-jobs.ts`, the command (`shared/proxmox/network.ts`) checks
 * everything again: the rules here only keep the form open on the field that
 * has to change. Creating, changing and removing only save the change; the
 * network in use changes when the person applies it. Nothing here draws.
 */
import { isIPv4, isIPv6 } from "node:net";
import type { Options } from "../core/cli/registry.ts";
import { BOND_MODES, EDITABLE_NETWORK_TYPES, type NetworkInterface, type NetworkList, type NetworkPendingPlan, type NetworkType, type NetworkUse, type NewNetworkType, type NodeNetworkState } from "../proxmox/network.ts";
import { tr, type TextKey } from "./i18n.ts";
import { problem, type Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure, StateLook } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { guestNames, oneLine } from "./proxmox-jobs.ts";
import { yesNo } from "./proxmox-lifecycle.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** A change of the network. `name` is what the plan and the result show: the interface, or the node for what waits. */
export type NetworkJob = { connection: string; node: string; name: string } & (
  | { kind: "netCreate" | "netSet"; options: Options }
  | { kind: "netRemove" | "netApply" | "netRevert" }
);

/** Keys of the panel. `panel` opens it from anywhere in the screen; no letter is free there. The others act inside it. */
export const NETWORK_KEYS = { panel: ";", create: "n", edit: "i", remove: "d", apply: "a", revert: "x", type: "f" } as const;

const KINDS: Record<NetworkJob["kind"], { key: string; action: string }> = {
  netCreate: { key: NETWORK_KEYS.create, action: "create" },
  netSet: { key: NETWORK_KEYS.edit, action: "set" },
  netRemove: { key: NETWORK_KEYS.remove, action: "remove" },
  netApply: { key: NETWORK_KEYS.apply, action: "apply" },
  netRevert: { key: NETWORK_KEYS.revert, action: "revert" },
};

export const isNetworkJob = (job: { kind: string }): job is NetworkJob => job.kind in KINDS;
/** These two act on everything that waits in the node. */
export const isPendingJob = (job: { kind: string }): boolean => job.kind === "netApply" || job.kind === "netRevert";
export const networkKeyOf = (job: NetworkJob): string => KINDS[job.kind].key;
export const networkTitle = (job: NetworkJob): string => tr(`px.a.${job.kind}`);

/** What the screen reads of the plan of any of the five. */
export interface NetworkPlanData extends Partial<Pick<NetworkPendingPlan, "pending" | "pendingDigest" | "touchesManagement">> {
  values?: Array<{ field: string; value: string }>;
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  interface?: NetworkInterface;
  usedBy?: NetworkUse;
}

/** Whether the plan says that there is nothing to send. */
export const networkNoop = (job: { kind: string }, plan: NetworkPlanData | undefined): boolean => isPendingJob(job) && plan?.pending === null;

/** Text to type before a change that may leave the node out of reach: its name. */
export const networkTyped = (job: NetworkJob, plan: NetworkPlanData | undefined): string | undefined => ((job.kind === "netSet" || job.kind === "netApply") && plan?.touchesManagement ? job.node : undefined);

/**
 * The command of the change. With the plan that is on the screen, it takes the
 * digest of its difference and, when the name of the node was asked, the
 * permission that the typed name gives.
 */
export function networkRequest(job: NetworkJob, plan?: NetworkPlanData): CommandRequest {
  const { connection, node, name, kind } = job;
  return {
    path: ["network", KINDS[kind].action], args: kind === "netSet" || kind === "netRemove" ? [name] : [],
    options: {
      connection, node, ...("options" in job ? job.options : {}),
      ...(isPendingJob(job) && plan?.pendingDigest ? { expect: plan.pendingDigest } : {}),
      ...(networkTyped(job, plan) === undefined ? {} : { "allow-management": true }),
      yes: true,
    },
  };
}

export function networkFailure(failure: Failure): Failure {
  if (failure.kind === "forbidden") return { ...failure, kind: "forbidden-network" };
  // The command says these in English.
  if (/changed since the plan|no longer the ones shown/.test(failure.message)) return { ...failure, kind: "network-stale" };
  return /ifupdown2/.test(failure.message) ? { ...failure, kind: "network-ifupdown2" } : failure;
}

/* ----------------------------------------------------------------- Texts */

/** Order of the types on the list: what is changed the most comes first. */
export const TYPE_ORDER: readonly NetworkType[] = ["bridge", "bond", "vlan", "eth", "other"];
const byType = (a: NetworkInterface, b: NetworkInterface) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);

export const nodeRows = (list: NetworkList | undefined, node: string): NetworkInterface[] => (list?.interfaces ?? []).filter((row) => row.node === node).sort(byType);
export const nodeState = (list: NetworkList | undefined, node: string): NodeNetworkState | undefined => list?.nodes.find((state) => state.node === node);

export const typeWord = (type: NetworkType): string => tr(`px.nt.type.${type}`);
const typeText = (row: NetworkInterface) => (row.type === "other" && row.rawType ? clean(row.rawType) : typeWord(row.type));
export const interfaceState = (row: NetworkInterface): StateLook => (row.active ? { symbol: "●", word: tr("px.nt.active"), tone: "ok" } : { symbol: "○", word: tr("px.nt.inactive"), tone: "dim" });

const FAMILIES = [
  { label: "IPv4", address: "address", gateway: "gateway", method: "method", cidr: "cidr", bits: 32, valid: isIPv4, help: "px.nt.addressHelp", gatewayHelp: "px.nt.gatewayHelp", wrong: "px.e.ntAddress", wrongGateway: "px.e.ntGateway" },
  { label: "IPv6", address: "address6", gateway: "gateway6", method: "method6", cidr: "cidr6", bits: 128, valid: (text: string) => isIPv6(text) && !text.includes("%"), help: "px.nt.address6Help", gatewayHelp: "px.nt.gateway6Help", wrong: "px.e.ntAddress6", wrongGateway: "px.e.ntGateway6" },
] as const;
type Family = (typeof FAMILIES)[number];

/** Whether the network gives the address of a family: any change through the API asks for a fixed one. */
const given = (row: NetworkInterface | undefined, { cidr, method }: Family) => row !== undefined && row[cidr] === null && (row[method] === "dhcp" || row[method] === "auto");
/** Address of a family; one that the network gives is told by how. */
const addressText = (row: NetworkInterface, family: Family) => row[family.cidr] ?? (given(row, family) ? tr(row[family.method] === "dhcp" ? "px.nt.dhcp" : "px.nt.auto", { family: family.label }) : null);

/** What a row says under the name, in the group of its type: addresses, and ports, members or what a VLAN is on. */
export function interfaceParts(row: NetworkInterface): string[] {
  const type = row.type === "vlan" && row.vlanDevice ? tr("px.nt.onVlan", { id: row.vlanId ?? "?", device: clean(row.vlanDevice) }) : row.type === "other" ? typeText(row) : null;
  return [type, ...FAMILIES.map((family) => addressText(row, family)), [...row.ports, ...row.members].join(", ")].filter((part) => part !== null).map(clean).filter(Boolean);
}

/** Marks of a row, each one with a symbol and a word. */
export const interfaceMarks = (row: NetworkInterface): Array<{ text: string; tone: Tone }> => [
  ...(row.management ? [{ text: tr("px.nt.management"), tone: undefined }] : []),
  ...(row.pending ? [{ text: tr("px.nt.pending"), tone: "warn" as const }] : []),
  ...(row.editable ? [] : [{ text: tr("px.nt.readOnly"), tone: "dim" as const }]),
];

/** Label of a value and how it reads; the names are the ones of the plans. */
const FIELDS: Record<string, { label: TextKey; words?: (value: string) => string }> = {
  ports: { label: "px.nt.ports", words: (value) => value.split(/\s+/).join(", ") },
  vlanAware: { label: "px.nt.vlanAware", words: (value) => tr(value === "yes" ? "px.yes" : "px.no") },
  members: { label: "px.nt.members", words: (value) => value.split(/\s+/).join(", ") },
  bondMode: { label: "px.nt.mode" }, bondPrimary: { label: "px.nt.primary" }, vlanDevice: { label: "px.nt.device" }, vlanId: { label: "px.nt.vlanId" },
  address: { label: "px.nt.address" }, gateway: { label: "px.nt.gateway" }, address6: { label: "px.nt.address6" }, gateway6: { label: "px.nt.gateway6" },
  mtu: { label: "px.nt.mtu" },
  autostart: { label: "px.nt.boot", words: (value) => tr(value === "yes" ? "px.yes" : "px.no") },
  comment: { label: "px.jb.comment" },
};

function valueLine(field: string, value: string | null, from?: string | null): Line {
  const { label, words = clean } = FIELDS[field] ?? { label: clean(field) as TextKey };
  const read = (text: string | null) => (text ? words(oneLine(text)) : tr(field === "mtu" ? "px.nt.mtuDefault" : "px.nt.none"));
  return { label, value: read(value), ...(from === undefined ? {} : { from: read(from) }) };
}

/** The fields of an interface, only the ones it has. */
export function interfaceLines(row: NetworkInterface): Line[] {
  const { label, words } = { label: "px.d.type" as TextKey, words: typeText(row) };
  const only = (field: string, value: string | number | null) => (value === null || value === "" ? [] : [valueLine(field, String(value))]);
  return [
    { label, value: words },
    ...FAMILIES.flatMap((family) => [...only(family.address, addressText(row, family)), ...only(family.gateway, row[family.gateway])]),
    ...(row.type === "bridge" ? [valueLine("ports", row.ports.join(" ")), valueLine("vlanAware", row.vlanAware ? "yes" : "no")] : only("ports", row.ports.join(" "))),
    ...(row.type === "bond" ? [valueLine("members", row.members.join(" ")), ...only("bondMode", row.bondMode), ...only("bondPrimary", row.bondPrimary)] : []),
    ...only("vlanDevice", row.vlanDevice), ...only("vlanId", row.vlanId),
    valueLine("mtu", row.mtu === null ? null : String(row.mtu)), valueLine("autostart", row.autostart ? "yes" : "no"),
    ...only("comment", row.comment),
  ];
}

const uniqueGuests = (use: NetworkUse) => use.guests.filter((guest, i, all) => all.findIndex((other) => other.vmid === guest.vmid) === i);

/** Who uses an interface. */
export function useLines(use: NetworkUse): Line[] {
  const lines: Line[] = [
    ...(use.guests.length ? [{ label: "px.nt.guests" as const, value: guestNames(uniqueGuests(use)) }] : []),
    ...(use.parent ? [{ label: "px.nt.parent" as const, value: clean(use.parent) }] : []),
    ...(use.vlans.length ? [{ label: "px.nt.vlans" as const, value: use.vlans.map(clean).join(", ") }] : []),
    ...(use.guestsNotRead.length ? [{ label: "px.nt.unread" as const, value: use.guestsNotRead.join(", "), tone: "warn" as const }] : []),
  ];
  return lines.length ? lines : [{ label: "px.nt.usedBy", value: tr("px.nt.unused"), tone: "dim" }];
}

/** Why an interface is not removed here; undefined when it is. */
export function removalRefusal(row: NetworkInterface): string | undefined {
  if (!row.editable) return tr("px.nt.why.other");
  if (row.type === "eth") return tr("px.nt.why.eth");
  return row.management ? tr("px.nt.why.management", { node: clean(row.node) }) : undefined;
}

/** Why an interface is not changed here. A physical one with an address from the network has no field for a fixed one. */
export function changeRefusal(row: NetworkInterface): string | undefined {
  if (!row.editable) return tr("px.nt.why.other");
  return row.type === "eth" && FAMILIES.some((family) => given(row, family)) ? tr("px.nt.why.dhcp") : undefined;
}

/** What the change does or, after `!`, what it may cost. `state` is the one of the node on the screen. */
export function networkAbout(job: NetworkJob, plan: (NetworkPlanData & { warning?: string | null }) | undefined, state: NodeNetworkState | undefined): string {
  const node = clean(job.node);
  const unknown = state !== undefined && !state.management.length;
  const touches = plan?.touchesManagement ? [tr(unknown ? "px.nt.maybeTouches" : job.kind === "netApply" ? "px.nt.applyTouches" : "px.nt.touches", { node }), tr("px.nt.unreachable")] : [];
  if (job.kind === "netApply") return `! ${[tr("px.about.netApply", { node }), ...touches].join(" ")}`;
  if (job.kind === "netRevert") return `! ${tr("px.about.netRevert", { node })}`;
  const saved = tr("px.nt.onlySaved");
  const use = plan?.usedBy;
  const warnings = job.kind === "netRemove" ? [
    ...(unknown ? [tr("px.nt.maybeTouches", { node }), tr("px.nt.unreachable")] : []),
    ...(use?.guests.length ? [tr("px.nt.loseGuests", { names: guestNames(uniqueGuests(use)) })] : []),
    ...(use?.guestsNotRead.length ? [tr("px.nt.loseUnread", { ids: use.guestsNotRead.join(", ") })] : []),
    ...(use?.vlans.length ? [tr("px.nt.loseVlans", { names: use.vlans.map(clean).join(", ") })] : []),
    ...(use?.parent ? [tr("px.nt.loseParent", { name: clean(use.parent) })] : []),
  ] : job.kind === "netCreate" && plan?.warning ? [tr("px.nt.takes", { node })] : touches;
  return warnings.length ? `! ${[...warnings, saved].join(" ")}` : saved;
}

/** What the plan sets, changes or takes out; the difference of what waits is drawn on its own. */
export function networkLines(job: NetworkJob, plan: NetworkPlanData): Line[] {
  if (job.kind === "netCreate") return [{ label: "px.d.type", value: typeWord(job.options.type as NetworkType) }, ...(plan.values ?? []).map(({ field, value }) => valueLine(field, value))];
  if (job.kind === "netSet") return (plan.changes ?? []).map(({ field, current, next }) => valueLine(field, next, current));
  return job.kind === "netRemove" && plan.interface ? interfaceLines(plan.interface) : [];
}

/** What a run answers, in the parts the result shows. */
export interface NetworkOutcome { changed: boolean; upid?: string; exitStatus?: string; network?: NodeNetworkState | null; log?: string }

export function networkResult(job: NetworkJob, { changed, network }: NetworkOutcome): string {
  if (!changed) return tr("px.planNoop");
  const node = clean(job.node);
  if (job.kind === "netRevert") return tr("px.nt.reverted", { node });
  if (job.kind !== "netApply") return tr("px.nt.onlySaved");
  return network === null ? `! ${tr("px.nt.appliedUnread")}` : network?.pending ? `! ${tr("px.nt.appliedMore")}` : tr("px.nt.applied", { node });
}

export const networkSteps = (job: NetworkJob): TextKey[] => (job.kind === "netApply" ? ["px.step.request", "px.step.task", "px.step.netRead"] : ["px.step.request", job.kind === "netRevert" ? "px.step.netReverted" : "px.step.netSaved"]);

/** Lines of the difference with the tone of each one; the sign at the start says the same without the color. */
export function diffLines(difference: string): Array<{ text: string; tone: Tone }> {
  return difference.replace(/\n+$/, "").split("\n").map((line) => {
    const text = clean(line.replaceAll("\t", "    "));
    return { text, tone: /^(?:---|\+\+\+|@@)/.test(text) ? "dim" : text.startsWith("+") ? "ok" : text.startsWith("-") ? "error" : undefined };
  });
}

/* ----------------------------------------------------------------- Forms */

export const networkKindFields = (): FormField[] => [
  { id: "type", label: "px.d.type", help: ({ type }) => tr(`px.nt.kind.${(type || "bridge") as NewNetworkType}`), options: () => EDITABLE_NETWORK_TYPES.map((value) => ({ value, label: typeWord(value) })) },
];

/** The first `vmbr<n>` or `bond<n>` the node does not have. */
function freeName(rows: readonly NetworkInterface[], type: "bridge" | "bond"): string {
  const prefix = type === "bridge" ? "vmbr" : "bond";
  for (let n = 0; ; n++) if (!rows.some((row) => row.name === `${prefix}${n}`)) return `${prefix}${n}`;
}

/** Interfaces a bridge or a bond may take: in no other one and without an address; the ones it has stay. */
function freeParts(rows: readonly NetworkInterface[], field: "ports" | "members", own: NetworkInterface | undefined) {
  const taken = new Set(rows.filter((row) => row !== own).flatMap((row) => [...row.ports, ...row.members]));
  const types: readonly NetworkType[] = field === "ports" ? ["eth", "bond", "vlan"] : ["eth"];
  const mine = own?.[field] ?? [];
  const free = rows.filter((row) => row !== own && (mine.includes(row.name) || (types.includes(row.type) && !taken.has(row.name) && !(own && row.vlanDevice === own.name) && FAMILIES.every((family) => addressText(row, family) === null))));
  // What the interface has comes first, and then the physical ones. A port that is not an interface of the node, as `eno1.30`, stays: opening the form changes nothing.
  const rank = (row: NetworkInterface) => (mine.includes(row.name) ? -1 : types.indexOf(row.type));
  return [
    ...mine.filter((name) => !free.some((row) => row.name === name)).map((name) => ({ value: name, label: clean(name) })),
    ...free.sort((a, b) => rank(a) - rank(b)).map((row) => ({ value: row.name, label: clean(row.name), note: `${typeText(row)} · ${interfaceState(row).word}` })),
  ];
}

/** The parts of a VLAN that its name already sets. */
const inName = (name: string) => ({ device: name.includes("."), id: name.includes(".") || /^vlan\d+$/.test(name) });

/** What the form opens with: the values of an interface or, for a new one, the suggested name. */
export function networkValues(type: NetworkType, rows: readonly NetworkInterface[], row?: NetworkInterface): FormValues {
  if (!row) return { ...(type === "bridge" || type === "bond" ? { name: freeName(rows, type) } : {}), mode: BOND_MODES[0], autostart: "yes" };
  return {
    ports: row.ports.join(","), members: row.members.join(","), vlanAware: row.vlanAware ? "yes" : "", mode: row.bondMode ?? BOND_MODES[0], primary: row.bondPrimary ?? "",
    device: row.vlanDevice ?? "", vlanId: row.vlanId === null ? "" : String(row.vlanId), address: row.cidr ?? "", gateway: row.gateway ?? "", address6: row.cidr6 ?? "", gateway6: row.gateway6 ?? "",
    mtu: row.mtu === null ? "" : String(row.mtu), autostart: row.autostart ? "yes" : "", comment: oneLine(row.comment),
  };
}

export function networkFields(type: NetworkType, rows: readonly NetworkInterface[], row?: NetworkInterface): FormField[] {
  const fixed = row ? inName(row.name) : { device: false, id: false };
  const name: FormField = type === "vlan"
    ? { id: "name", label: "px.nt.name", maxLength: 15, help: ({ device, vlanId }) => tr("px.nt.vlanNameHelp", { name: `${device || "vmbr0"}.${vlanId || "30"}` }) }
    : { id: "name", label: "px.nt.name", maxLength: 15, help: () => tr(type === "bond" ? "px.nt.bondNameHelp" : "px.nt.bridgeNameHelp") };
  const own: FormField[] = type === "bridge" ? [
    { id: "ports", label: "px.nt.ports", help: () => tr("px.nt.portsHelp"), multi: () => freeParts(rows, "ports", row), none: "px.nt.noFree" },
    { id: "vlanAware", label: "px.nt.vlanAware", help: () => tr("px.nt.vlanAwareHelp"), options: yesNo },
  ] : type === "bond" ? [
    { id: "members", label: "px.nt.members", help: () => tr("px.nt.membersHelp"), multi: () => freeParts(rows, "members", row), none: "px.nt.noFree" },
    { id: "mode", label: "px.nt.mode", help: ({ mode }) => tr(`px.nt.mode.${(mode || BOND_MODES[0]) as (typeof BOND_MODES)[number]}`), list: () => [...new Set<string>([...BOND_MODES, ...(row?.bondMode ? [row.bondMode] : [])])].map((value) => ({ value, label: clean(value) })) },
    {
      id: "primary", label: "px.nt.primary", help: () => tr("px.nt.primaryHelp"), when: ({ mode }) => mode === "active-backup",
      options: ({ members = "" }) => [{ value: "", label: tr("px.nt.noPrimary") }, ...members.split(",").filter(Boolean).map((value) => ({ value, label: clean(value) }))],
    },
  ] : type === "vlan" ? [
    ...(fixed.device ? [] : [{ id: "device", label: "px.nt.device", help: () => tr("px.nt.deviceHelp"), list: () => rows.filter((r) => r !== row && r.type !== "other").map((r) => ({ value: r.name, label: clean(r.name), note: typeText(r) })) } satisfies FormField]),
    ...(fixed.id ? [] : [{ id: "vlanId", label: "px.nt.vlanId", maxLength: 4, help: () => tr("px.nt.vlanIdHelp") } satisfies FormField]),
  ] : [];
  const addresses = type === "eth" ? [] : FAMILIES.flatMap((family): FormField[] => [
    { id: family.address, label: FIELDS[family.address]!.label, maxLength: 64, help: () => (given(row, family) ? `! ${tr("px.nt.dynamic", { family: family.label })}` : tr(family.help)) },
    { id: family.gateway, label: FIELDS[family.gateway]!.label, maxLength: 64, help: () => tr(family.gatewayHelp) },
  ]);
  return [
    ...(row || type === "vlan" ? [] : [name]), ...own, ...(row || type !== "vlan" ? [] : [name]), ...addresses,
    { id: "mtu", label: "px.nt.mtu", maxLength: 5, help: () => tr("px.nt.mtuHelp") },
    { id: "autostart", label: "px.nt.boot", help: () => tr("px.nt.bootHelp"), options: () => yesNo().reverse() },
    { id: "comment", label: "px.jb.comment", maxLength: Math.max(256, row?.comment?.length ?? 0), help: () => tr(row?.comment?.trim().includes("\n") ? "px.jb.linesHelp" : "px.nt.commentHelp") },
  ];
}

/** Name of what the form creates; a VLAN without one takes it from the interface and the number. */
export const networkName = (type: NetworkType, { name = "", device = "", vlanId = "" }: FormValues): string => name || (type === "vlan" ? `${device}.${vlanId}` : "");

const whole = (text: string, from: number, to: number) => /^\d+$/.test(text) && Number(text) >= from && Number(text) <= to;
const words = (list: string | undefined) => (list ?? "").split(",").filter(Boolean);
const sameSet = (a: string | undefined, b: string | undefined) => words(a).sort().join() === words(b).sort().join();

function isNetwork({ valid, bits }: Family, text: string): boolean {
  const [address = "", mask = "", ...rest] = text.split("/");
  return valid(address) && whole(mask, 8, bits) && !rest.length;
}

/** What is wrong with the form. With `row`, only what changed is checked: what the interface has is no reason to refuse another change. */
export function checkNetwork(type: NetworkType, values: FormValues, rows: readonly NetworkInterface[], node: string, row?: NetworkInterface): FormProblem | undefined {
  const before = row && networkValues(type, rows, row);
  const text = (field: string) => values[field] ?? "";
  const changed = (field: string) => !before || text(field) !== (before[field] ?? "");
  if (row && !Object.keys(networkChanges(row, values)).length) return problem(networkFields(type, rows, row)[0]!.id, "px.e.unchanged");
  if (type === "vlan") {
    if (!row && !text("device")) return problem("device", "px.e.ntDevice");
    if (changed("vlanId") && !whole(text("vlanId"), 1, 4094)) return problem("vlanId", "px.e.ntVlanId");
  }
  if (!row) {
    const name = networkName(type, values);
    const own = type === "vlan" && text("name") !== "";
    const at = type === "vlan" && !own ? "vlanId" : "name";
    if (type === "bridge" && !/^vmbr\d{1,4}$/.test(name)) return problem("name", "px.e.ntBridge");
    if (type === "bond" && !/^bond\d{1,4}$/.test(name)) return problem("name", "px.e.ntBond");
    if (own && name !== `${text("device")}.${Number(text("vlanId"))}`) {
      if (!/^[a-z][a-z0-9_]+$/i.test(name) || /^(?:vmbr|bond)\d+$/.test(name)) return problem("name", "px.e.ntVlanName");
      const number = name.match(/^vlan(\d+)$/)?.[1];
      if (number !== undefined && Number(number) !== Number(text("vlanId"))) return problem("name", "px.e.ntVlanOther", { name });
    }
    if (name.length > 15) return problem(at, "px.e.ntLong", { name });
    if (rows.some((entry) => entry.name === name)) return problem(at, "px.e.ntExists", { name, node: clean(node) });
  }
  if (type === "bond" && words(text("members")).length < 2 && !(before && sameSet(text("members"), before.members))) return problem("members", "px.e.ntMembers");
  if (type !== "eth") for (const family of FAMILIES) {
    const { label, address, gateway, valid } = family;
    if (!text(address) && given(row, family)) return problem(address, "px.e.ntFixed", { family: label });
    if (text(address) && changed(address) && !isNetwork(family, text(address))) return problem(address, family.wrong);
    if (!text(gateway) || !(changed(gateway) || changed(address))) continue;
    if (!valid(text(gateway))) return problem(gateway, family.wrongGateway);
    if (!text(address)) return problem(gateway, "px.e.ntGatewayAlone", { family: label });
    const other = changed(gateway) ? rows.find((entry) => entry.name !== row?.name && entry[gateway] !== null) : undefined;
    if (other) return problem(gateway, "px.e.ntGatewayTaken", { name: clean(other.name), family: label });
  }
  return text("mtu") && changed("mtu") && !whole(text("mtu"), 1280, 65520) ? problem("mtu", "px.e.ntMtu") : undefined;
}

const TEXTS = [["address", "address"], ["gateway", "gateway"], ["address6", "address6"], ["gateway6", "gateway6"], ["mtu", "mtu"], ["comment", "comment"]] as const;

/** Options of a new interface, with only what was filled in. */
export function networkCreateOptions(type: NewNetworkType, values: FormValues): Options {
  const name = networkName(type, values);
  return {
    type, name,
    ...(type === "bridge" ? { ...(values.ports ? { ports: values.ports } : {}), ...(values.vlanAware ? { "vlan-aware": true } : {}) } : {}),
    ...(type === "bond" ? { members: values.members, "bond-mode": values.mode, ...(values.mode === "active-backup" && values.primary ? { "bond-primary": values.primary } : {}) } : {}),
    // A name as `vmbr0.30` already says both.
    ...(type === "vlan" && !name.includes(".") ? { "vlan-device": values.device, "vlan-id": values.vlanId } : {}),
    ...Object.fromEntries(TEXTS.filter(([field]) => values[field]).map(([field, option]) => [option, values[field]])),
    ...(values.autostart ? {} : { "no-autostart": true }),
  };
}

/** Options with only what is different; an emptied field goes empty, which takes the value out. */
export function networkChanges(row: NetworkInterface, values: FormValues): Options {
  const before = networkValues(row.type, [], row);
  const options: Options = {};
  const now = (field: string) => values[field] ?? "";
  const moved = (field: string) => field in values && now(field) !== before[field];
  if (row.type === "bridge") {
    if (!sameSet(now("ports"), before.ports)) options.ports = now("ports");
    if (moved("vlanAware")) options[now("vlanAware") ? "vlan-aware" : "no-vlan-aware"] = true;
  }
  if (row.type === "bond") {
    if (!sameSet(now("members"), before.members)) options.members = now("members");
    if (moved("mode")) options["bond-mode"] = now("mode");
    // Another mode takes the primary out by itself.
    if (now("mode") === "active-backup" && moved("primary")) options["bond-primary"] = now("primary");
  }
  if (row.type === "vlan") {
    if (moved("device")) options["vlan-device"] = now("device");
    if (moved("vlanId")) options["vlan-id"] = now("vlanId");
  }
  for (const [field, option] of TEXTS) if (moved(field) && (row.type !== "eth" || field === "mtu" || field === "comment")) options[option] = now(field);
  if (moved("autostart")) options[now("autostart") ? "autostart" : "no-autostart"] = true;
  return options;
}
