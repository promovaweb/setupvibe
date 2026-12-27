/**
 * Rules of the network of a node that need no screen (spec 0099): what the
 * forms offer and accept, the requests and the pieces of text. As in
 * `model.ts`, they mirror the command, which has the last word. A change is
 * only saved by the node; `apply` puts it in use.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { OperationRequest, OperationView, ProxmoxInterface, ProxmoxInterfaceData, ProxmoxNetworkData, ProxmoxNodeNetwork } from "../../lib/types.ts";
import { isAddress, isNetwork } from "./cloudinit.ts";
import { oneLine } from "./model.ts";
import { networkMessages } from "./network-messages.ts";

addWebMessages(networkMessages);

export type Translate = (key: string, values?: Record<string, string | number>) => string;
export type NewType = "bridge" | "vlan" | "bond";
export type InterfaceUse = ProxmoxInterfaceData["interface"]["usedBy"];

export const NEW_TYPES: readonly NewType[] = ["bridge", "vlan", "bond"];
export const BOND_MODES = ["balance-rr", "active-backup", "balance-xor", "broadcast", "802.3ad", "balance-tlb", "balance-alb"] as const;
export const FAMILIES = [
  { family: "v4", label: "IPv4", address: "address", gateway: "gateway", method: "method", cidr: "cidr", sample: ["10.0.1.1/24", "10.0.1.254"] },
  { family: "v6", label: "IPv6", address: "address6", gateway: "gateway6", method: "method6", cidr: "cidr6", sample: ["fd00:1::1/64", "fd00:1::fe"] },
] as const;

/** Address of an interface in the page: names repeat between nodes and servers. */
export const interfaceId = (connection: string, row: Pick<ProxmoxInterface, "node" | "name">) => `${connection}/${row.node}/${row.name}`;

/** The addresses of an interface, one per family; one the network gives is told by how. */
export function addressLines(row: ProxmoxInterface, t: Translate): string[] {
  const v4 = row.cidr ?? (row.method === "dhcp" ? t("pve.nw.dhcp") : null);
  const v6 = row.cidr6 ?? (row.method6 === "dhcp" ? t("pve.nw.dhcp6") : row.method6 === "auto" ? t("pve.nw.auto6") : null);
  return [v4, v6].filter((line) => line !== null);
}

/** Ports of a bridge, members of a bond or what a VLAN is on. */
export function partsText(row: ProxmoxInterface, t: Translate): string {
  const parts = [...row.ports, ...row.members];
  if (parts.length) return parts.join(", ");
  return row.vlanDevice === null ? "" : t("pve.nw.onVlan", { id: row.vlanId ?? "?", device: row.vlanDevice });
}

export const typeText = (row: ProxmoxInterface, t: Translate) => (row.type === "other" ? (row.rawType ?? t("pve.nw.type.other")) : t(`pve.nw.type.${row.type}`));

/** Why an interface is not removed here; undefined when it can be. */
export function removeBlock(row: ProxmoxInterface): "management" | "eth" | "other" | undefined {
  if (row.type === "other" || !row.editable) return "other";
  if (row.type === "eth") return "eth";
  return row.management ? "management" : undefined;
}

/* ------------------------------------------------------------------- Forms */

export interface NetworkValues {
  node: string;
  type: NewType;
  /** Undefined while the suggested one stays. */
  name?: string;
  ports: string[];
  vlanAware: boolean;
  members: string[];
  bondMode: string;
  bondPrimary: string;
  vlanDevice: string;
  vlanId: string;
  address: string;
  gateway: string;
  address6: string;
  gateway6: string;
  mtu: string;
  autostart: boolean;
  comment: string;
  /** The person knows the node may become unreachable. */
  allow: boolean;
}

export const newValues = (node: string): NetworkValues => ({
  node, type: "bridge", ports: [], vlanAware: false, members: [], bondMode: "balance-rr", bondPrimary: "", vlanDevice: "", vlanId: "",
  address: "", gateway: "", address6: "", gateway6: "", mtu: "", autostart: true, comment: "", allow: false,
});

export const interfaceValues = (row: ProxmoxInterface): NetworkValues => ({
  node: row.node, type: row.type === "vlan" || row.type === "bond" ? row.type : "bridge", name: row.name, ports: row.ports, vlanAware: row.vlanAware, members: row.members, bondMode: row.bondMode ?? "balance-rr", bondPrimary: row.bondPrimary ?? "",
  vlanDevice: row.vlanDevice ?? "", vlanId: row.vlanId === null ? "" : String(row.vlanId), address: row.cidr ?? "", gateway: row.gateway ?? "", address6: row.cidr6 ?? "", gateway6: row.gateway6 ?? "",
  mtu: row.mtu === null ? "" : String(row.mtu), autostart: row.autostart, comment: oneLine(row.comment).trim(), allow: false,
});

const nodeRows = (network: ProxmoxNetworkData, node: string) => network.interfaces.filter((row) => row.node === node);

/** The first `vmbr<n>` or `bond<n>` the node does not have. */
export function freeName(network: ProxmoxNetworkData, node: string, type: "bridge" | "bond"): string {
  const taken = new Set(nodeRows(network, node).map((row) => row.name));
  const prefix = type === "bridge" ? "vmbr" : "bond";
  let n = 0;
  while (taken.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

/** Name of what the form creates; a VLAN takes its own from the interface and the number. */
export function valueName(network: ProxmoxNetworkData, values: NetworkValues): string {
  if (values.type === "vlan") return values.vlanDevice && values.vlanId.trim() ? `${values.vlanDevice}.${values.vlanId.trim()}` : "";
  return (values.name ?? freeName(network, values.node, values.type)).trim();
}

/** Interfaces a bridge or a bond may take: in no other one and without an address; the ones it has stay. */
export function freeParts(network: ProxmoxNetworkData, node: string, field: "ports" | "members", own?: ProxmoxInterface): ProxmoxInterface[] {
  const rows = nodeRows(network, node);
  const taken = new Set(rows.filter((row) => row.name !== own?.name).flatMap((row) => [...row.ports, ...row.members]));
  const types: ReadonlyArray<ProxmoxInterface["type"]> = field === "ports" ? ["eth", "bond", "vlan"] : ["eth"];
  const given = (row: ProxmoxInterface) => addressLines(row, (key) => key).length > 0;
  return rows.filter((row) => own?.[field].includes(row.name) || (types.includes(row.type) && row.vlanDevice !== (own?.name ?? "") && !taken.has(row.name) && !given(row)));
}

/** What a VLAN may be on. */
export const vlanDevices = (network: ProxmoxNetworkData, node: string, own?: ProxmoxInterface) => nodeRows(network, node).filter((row) => row.type !== "other" && row.name !== own?.name);

/** The parts of a VLAN that its name already sets, which a change cannot move. */
export const vlanInName = (row: ProxmoxInterface) => ({ device: row.name.includes("."), id: row.name.includes(".") || /^vlan\d+$/.test(row.name) });

/** Families whose address the network gives: any change through the API asks a fixed one. */
export const dynamicFamilies = (row: ProxmoxInterface | undefined) => (row ? FAMILIES.filter(({ method, cidr }) => row[cidr] === null && (row[method] === "dhcp" || row[method] === "auto")) : []);

/** Whether the change needs the extra confirmation: it is of the management interface, takes it or may be of it. */
export function touchesManagement(network: ProxmoxNetworkData, row: ProxmoxInterface, values: NetworkValues): boolean {
  const known = network.nodes.find((entry) => entry.node === row.node)?.management ?? [];
  if (!known.length || row.management) return true;
  const added = [...values.ports, ...values.members].filter((name) => ![...row.ports, ...row.members].includes(name));
  return added.some((name) => known.includes(name) || nodeRows(network, row.node).some((entry) => entry.name === name && entry.management));
}

/** By name of the field in the form. */
export type NetworkErrors = Record<string, { key: string; values?: Record<string, string | number> }>;

const whole = (text: string, from: number, to: number) => /^\d+$/.test(text) && Number(text) >= from && Number(text) <= to;
const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((name) => b.includes(name));

/** What is wrong in the form; with `row`, only in what changed, as what the interface has is no reason to refuse another change. */
export function validateNetwork(network: ProxmoxNetworkData, values: NetworkValues, row?: ProxmoxInterface): NetworkErrors {
  const errors: NetworkErrors = {};
  const { node, type } = values;
  const before = row && interfaceValues(row);
  const text = (field: "address" | "gateway" | "address6" | "gateway6" | "mtu" | "vlanId") => values[field].trim();
  const changed = (field: Parameters<typeof text>[0]) => !before || text(field) !== before[field];
  if (text("mtu") && changed("mtu") && !whole(text("mtu"), 1280, 65520)) errors.mtu = { key: "pve.nw.e.mtu" };
  if (row?.type === "eth") return errors;

  if (!row && type !== "vlan") {
    const name = valueName(network, values);
    if (!(type === "bridge" ? /^vmbr\d{1,4}$/ : /^bond\d{1,4}$/).test(name)) errors.name = { key: `pve.nw.e.name.${type}` };
    else if (nodeRows(network, node).some((entry) => entry.name === name)) errors.name = { key: "pve.nw.e.exists", values: { name, node } };
  }
  if (type === "vlan") {
    const name = valueName(network, values);
    if (!values.vlanDevice) errors.vlanDevice = { key: "pve.nw.e.device" };
    if (changed("vlanId") && !whole(text("vlanId"), 1, 4094)) errors.vlanId = { key: "pve.nw.e.vlanId" };
    else if (!row && name.length > 15) errors.vlanId = { key: "pve.nw.e.vlanLong", values: { name } };
    else if (!row && nodeRows(network, node).some((entry) => entry.name === name)) errors.vlanId = { key: "pve.nw.e.exists", values: { name, node } };
  }
  if (type === "bond" && values.members.length < 2 && !(before && sameSet(values.members, before.members))) errors.members = { key: "pve.nw.e.members" };

  const dynamic = dynamicFamilies(row);
  for (const { family, label, address, gateway } of FAMILIES) {
    if (text(address) ? changed(address) && !isNetwork(family, text(address)) : dynamic.some((entry) => entry.family === family)) {
      errors[address] = { key: text(address) ? (family === "v4" ? "pve.e.ip" : "pve.e.ciAddress.v6") : "pve.nw.e.fixed" };
    }
    if (!text(gateway) || !(changed(gateway) || changed(address))) continue;
    const other = changed(gateway) ? nodeRows(network, node).find((entry) => entry.name !== row?.name && entry[gateway] !== null) : undefined;
    if (!isAddress(family, text(gateway))) errors[gateway] = { key: family === "v4" ? "pve.e.gateway" : "pve.e.ciGateway.v6" };
    else if (!text(address)) errors[gateway] = { key: "pve.nw.e.gatewayAlone", values: { family: label } };
    else if (other) errors[gateway] = { key: "pve.nw.e.gatewayTaken", values: { name: other.name, family: label } };
  }
  return errors;
}

/* ---------------------------------------------------------------- Requests */

type Options = Record<string, string | true>;

const request = (action: string, connection: string, node: string, options: Options, args: string[] = []): OperationRequest => ({ command: ["proxmox", "network", action], args, options: { connection, node, ...options }, fixed: ["--yes"] });

/** A new interface, with only what was filled in. */
export function networkCreateRequest(connection: string, network: ProxmoxNetworkData, values: NetworkValues): OperationRequest {
  const { type } = values;
  const options: Options = { type, name: valueName(network, values) };
  if (type === "bridge") {
    if (values.ports.length) options.ports = values.ports.join(",");
    if (values.vlanAware) options["vlan-aware"] = true;
  }
  if (type === "bond") {
    options.members = values.members.join(",");
    options["bond-mode"] = values.bondMode;
    if (values.bondMode === "active-backup" && values.bondPrimary) options["bond-primary"] = values.bondPrimary;
  }
  for (const field of ["address", "gateway", "address6", "gateway6", "mtu", "comment"] as const) if (values[field].trim()) options[field] = values[field].trim();
  if (!values.autostart) options["no-autostart"] = true;
  return request("create", connection, values.node, options);
}

/** The change with only what is different, or undefined; an emptied field goes empty, which takes the value out. */
export function networkSetRequest(connection: string, row: ProxmoxInterface, values: NetworkValues): OperationRequest | undefined {
  const before = interfaceValues(row);
  const options: Options = {};
  if (row.type === "bridge") {
    if (!sameSet(values.ports, before.ports)) options.ports = values.ports.join(",");
    if (values.vlanAware !== before.vlanAware) options[values.vlanAware ? "vlan-aware" : "no-vlan-aware"] = true;
  }
  if (row.type === "bond") {
    if (!sameSet(values.members, before.members)) options.members = values.members.join(",");
    if (values.bondMode !== before.bondMode) options["bond-mode"] = values.bondMode;
    // Another mode takes the primary out by itself.
    if (values.bondMode === "active-backup" && values.bondPrimary !== before.bondPrimary) options["bond-primary"] = values.bondPrimary;
  }
  if (row.type === "vlan") {
    if (values.vlanDevice !== before.vlanDevice) options["vlan-device"] = values.vlanDevice;
    if (values.vlanId.trim() !== before.vlanId) options["vlan-id"] = values.vlanId.trim();
  }
  if (row.type !== "eth") for (const field of ["address", "gateway", "address6", "gateway6"] as const) if (values[field].trim() !== before[field]) options[field] = values[field].trim();
  if (values.mtu.trim() !== before.mtu) options.mtu = values.mtu.trim();
  if (values.autostart !== before.autostart) options[values.autostart ? "autostart" : "no-autostart"] = true;
  if (values.comment.trim() !== before.comment) options.comment = values.comment.trim();
  if (!Object.keys(options).length) return undefined;
  if (values.allow) options["allow-management"] = true;
  return request("set", connection, row.node, options, [row.name]);
}

export const networkRemoveRequest = (connection: string, row: Pick<ProxmoxInterface, "node" | "name">): OperationRequest => request("remove", connection, row.node, {}, [row.name]);

export const networkPendingRequest = (action: "apply" | "revert", connection: string, node: string): OperationRequest => request(action, connection, node, {});

/* -------------------------------------------------------- Plan and outcome */

/** The plan of any of the five actions, in the fields the dialog reads. */
export interface NetworkPlan {
  touchesManagement?: boolean;
  warning?: string | null;
  values?: Array<{ field: string; value: string }>;
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  interface?: ProxmoxInterface;
  usedBy?: InterfaceUse;
  pending?: string | null;
  pendingDigest?: string | null;
}

export const networkPlan = (view: OperationView | undefined): NetworkPlan | undefined => (view?.plan?.data as { plan?: NetworkPlan } | null | undefined)?.plan;

/** True when the plan says the node already is as asked. */
export const changesNothing = (plan: NetworkPlan | undefined): boolean => plan?.pending === null || plan?.changes?.length === 0;

/** What a run answers, in the fields the dialog reads. */
export const networkOutcome = (view: OperationView | undefined) => (view?.result?.data as { changed?: boolean; upid?: string; exitStatus?: string; network?: ProxmoxNodeNetwork | null } | null | undefined) ?? {};

/** The run was refused because another change came after the plan. */
export const isStale = (view: OperationView | undefined): boolean => view?.status === "failed" && /changed since the plan|no longer the ones shown/.test(view.result?.error?.message ?? "");

const FIELDS: Record<string, [key: string, values?: Record<string, string>]> = {
  ports: ["pve.nw.f.ports"], vlanAware: ["pve.nw.f.vlanAware"], members: ["pve.nw.f.members"], bondMode: ["pve.nw.f.mode"], bondPrimary: ["pve.nw.f.primary"], vlanDevice: ["pve.nw.f.device"], vlanId: ["pve.nw.f.vlanId"],
  address: ["pve.nw.f.address", { family: "IPv4" }], gateway: ["pve.nw.f.gateway", { family: "IPv4" }], address6: ["pve.nw.f.address", { family: "IPv6" }], gateway6: ["pve.nw.f.gateway", { family: "IPv6" }],
  mtu: ["pve.nw.f.mtu"], autostart: ["pve.nw.boot"], comment: ["pve.nw.f.comment"],
};

/** Label of a field the service names; an unknown one is shown as it came. */
export const fieldText = (field: string, t: Translate) => (FIELDS[field] ? t(...FIELDS[field]) : field);

export function fieldValue(field: string, value: string | null, t: Translate): string {
  if (value === null || value === "") return t("pve.nw.none");
  if (field === "autostart" || field === "vlanAware") return t(value === "yes" ? "vm.d.yes" : "vm.d.no");
  return field === "ports" || field === "members" ? value.split(/[\s,]+/).filter(Boolean).join(", ") : value;
}
