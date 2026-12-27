/**
 * Rules of the cloud-init of a VM that need no screen (spec 0097): the values
 * of the form, what they accept, the requests and the names of the fields. As
 * in `model.ts`, they mirror the command, which has the last word. A key that
 * is refused is never repeated, as it may be a private one, and no value here
 * is a password: the form can only take out the stored one.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { OperationRequest, OperationView, ProxmoxCloudInit, ProxmoxCloudInitPart } from "../../lib/types.ts";
import { cloudInitMessages } from "./cloudinit-messages.ts";
import { customParts, PART_LABELS, PARTS } from "./files.ts";
import { ADDRESS, failureKey } from "./model.ts";

addWebMessages(cloudInitMessages);

type Translate = (key: string, values?: Record<string, string | number>) => string;
type Network = ProxmoxCloudInit["networks"][number];

export type Family = "v4" | "v6";
export const ADDRESS_MODES = { v4: ["none", "dhcp", "fixed"], v6: ["none", "auto", "dhcp", "fixed"] } as const;
export type AddressMode = (typeof ADDRESS_MODES)["v6"][number];

export interface AddressValues {
  mode: AddressMode;
  address: string;
  gateway: string;
}

export interface CloudInitValues {
  user: string;
  /** Public keys, one per line. */
  keys: string;
  /** By card, such as `net0`. */
  cards: Record<string, Record<Family, AddressValues>>;
  nameserver: string;
  searchdomain: string;
  upgrade: boolean;
  clearPassword: boolean;
  /** The file that takes the place of each generated part (spec 0104); empty for none. */
  custom: Record<ProxmoxCloudInitPart, string>;
}

function addressValues(address: string | null, gateway: string | null): AddressValues {
  if (address === null) return { mode: "none", address: "", gateway: "" };
  if (address === "dhcp" || address === "auto") return { mode: address, address: "", gateway: "" };
  return { mode: "fixed", address, gateway: gateway ?? "" };
}

export const cloudInitValues = (cloudInit: ProxmoxCloudInit): CloudInitValues => ({
  user: cloudInit.user ?? "",
  keys: cloudInit.sshKeys.flatMap(({ key }) => key ?? []).join("\n"),
  cards: Object.fromEntries(cloudInit.networks.map((card) => [card.net, { v4: addressValues(card.ip, card.gateway), v6: addressValues(card.ip6, card.gateway6) }])),
  nameserver: cloudInit.nameserver ?? "",
  searchdomain: cloudInit.searchdomain ?? "",
  upgrade: cloudInit.upgrade,
  clearPassword: false,
  custom: customParts(cloudInit),
});

/* ---------------------------------------------------------------- Accepted */

const USER = /^[a-z_][a-z0-9_-]{0,31}$/;
const DOMAIN = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const PUBLIC_KEY = /^(?:ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(?:256|384|521)|sk-(?:ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com) ([A-Za-z0-9+/]{40,}={0,2})(?: .*)?$/;

const words = (text: string) => text.split(/[\s,]+/).filter(Boolean);
/** A line of key with single spaces, as the service takes it. */
const keyOf = (line: string) => line.trim().split(/\s+/).join(" ");
const keyLines = (text: string) => text.split("\n").map(keyOf).filter(Boolean);
const isKey = (line: string) => (PUBLIC_KEY.exec(line)?.[1]?.length ?? 1) % 4 === 0;

/** An IPv6 address without a zone. */
export function isIpv6(text: string): boolean {
  const halves = text.split("::");
  if (halves.length > 2) return false;
  const groups = halves.flatMap((half) => (half ? half.split(":") : []));
  const last = groups.at(-1);
  // The last 32 bits may be written as an IPv4.
  const mixed = last !== undefined && ADDRESS.test(last) && text.endsWith(last);
  if (!(mixed ? groups.slice(0, -1) : groups).every((group) => /^[0-9a-f]{1,4}$/i.test(group))) return false;
  const size = groups.length + (mixed ? 1 : 0);
  return halves.length === 2 ? size < 8 : size === 8;
}

export const isAddress = (family: Family, text: string) => (family === "v4" ? ADDRESS.test(text) : isIpv6(text));

/** An address with the size of its network, in the limits of Proxmox. */
export function isNetwork(family: Family, text: string): boolean {
  const [host = "", size = "", ...more] = text.trim().split("/");
  return !more.length && isAddress(family, host) && /^\d{1,3}$/.test(size) && Number(size) >= 8 && Number(size) <= (family === "v4" ? 32 : 128);
}

/** What the command takes for one card: `dhcp`, or an address and its gateway; empty takes it out. */
function addressText({ mode, address, gateway }: AddressValues): string {
  if (mode === "none") return "";
  if (mode !== "fixed") return mode;
  return gateway.trim() ? `${address.trim()},gw=${gateway.trim()}` : address.trim();
}

/** Name of a field of the form: `user`, `keys`, `nameserver`, `searchdomain`, `net0.v4.address`... */
export type CloudInitErrors = Record<string, { key: string; values?: Record<string, string | number> }>;

/** Label of each choice of an address. */
export const MODE_LABELS: Record<AddressMode, string> = { none: "pve.ci.mode.none", auto: "pve.ci.mode.auto", dhcp: "DHCP", fixed: "pve.cr.fixed" };

/** How many of the keys are public ones. */
export const validKeys = (text: string) => keyLines(text).filter(isKey).length;

function keysError(text: string): CloudInitErrors[string] | undefined {
  const lines = text.split("\n");
  const secret = lines.findIndex((line) => /PRIVATE KEY/i.test(line));
  if (secret >= 0) return { key: "pve.e.ciKeyPrivate", values: { n: secret + 1 } };
  const bad = lines.findIndex((line) => line.trim() !== "" && !isKey(keyOf(line)));
  return bad >= 0 ? { key: "pve.e.ciKey", values: { n: bad + 1 } } : undefined;
}

/** What is wrong in each field that changed: what the VM already has is no reason to refuse another change. */
export function validateCloudInit(before: CloudInitValues, values: CloudInitValues): CloudInitErrors {
  const errors: CloudInitErrors = {};
  const user = values.user.trim();
  const domain = values.searchdomain.trim();
  if (user && user !== before.user && !USER.test(user)) errors.user = { key: "pve.e.ciUser" };
  if (keyLines(values.keys).join("\n") !== keyLines(before.keys).join("\n")) {
    const wrong = keysError(values.keys);
    if (wrong) errors.keys = wrong;
  }
  for (const [net, card] of Object.entries(values.cards)) {
    for (const family of ["v4", "v6"] as const) {
      const now = card[family];
      const old = before.cards[net]![family];
      if (now.mode !== "fixed" || addressText(now) === addressText(old)) continue;
      if (!isNetwork(family, now.address)) errors[`${net}.${family}.address`] = { key: family === "v4" ? "pve.e.ip" : "pve.e.ciAddress.v6" };
      if (now.gateway.trim() && !isAddress(family, now.gateway.trim())) errors[`${net}.${family}.gateway`] = { key: family === "v4" ? "pve.e.gateway" : "pve.e.ciGateway.v6" };
    }
  }
  const servers = words(values.nameserver);
  if (servers.join(" ") !== words(before.nameserver).join(" ") && !servers.every((server) => ADDRESS.test(server) || isIpv6(server))) errors.nameserver = { key: "pve.e.ciNameserver" };
  if (domain && domain !== before.searchdomain && !DOMAIN.test(domain)) errors.searchdomain = { key: "pve.e.ciDomain" };
  return errors;
}

/* ---------------------------------------------------------------- Requests */

const request = (path: "set" | "drive" | "regenerate", connection: string, vmid: number, options: Record<string, string | true> = {}): OperationRequest => ({
  command: ["proxmox", "guest", "cloudinit", path],
  args: [String(vmid)],
  options: { connection, ...options },
  fixed: ["--yes"],
});

/**
 * The change with only what is different, or undefined. The options that
 * repeat (`ssh-key`, `ip` and `ip6`) go as one text with a value per line,
 * which the service takes as a list and the command shown to copy keeps whole.
 */
export function cloudInitSetRequest(connection: string, vmid: number, before: CloudInitValues, values: CloudInitValues): OperationRequest | undefined {
  const options: Record<string, string | true> = {};
  if (values.user.trim() !== before.user) options.user = values.user.trim();
  const keys = keyLines(values.keys);
  if (keys.join("\n") !== keyLines(before.keys).join("\n")) {
    if (keys.length) options["ssh-key"] = keys.join("\n");
    else options["no-ssh-keys"] = true;
  }
  for (const [option, family] of [["ip", "v4"], ["ip6", "v6"]] as const) {
    const changed = Object.entries(values.cards).filter(([net, card]) => addressText(card[family]) !== addressText(before.cards[net]![family]));
    if (changed.length) options[option] = changed.map(([net, card]) => `${net}=${addressText(card[family])}`).join("\n");
  }
  const servers = words(values.nameserver).join(" ");
  if (servers !== words(before.nameserver).join(" ")) options.nameserver = servers;
  if (values.searchdomain.trim() !== before.searchdomain) options.searchdomain = values.searchdomain.trim();
  if (values.upgrade !== before.upgrade) options.upgrade = values.upgrade ? "on" : "off";
  if (values.clearPassword) options["clear-password"] = true;
  for (const part of PARTS) if (values.custom[part] !== before.custom[part]) options[`custom-${part}`] = values.custom[part];
  return Object.keys(options).length ? request("set", connection, vmid, options) : undefined;
}

/** Adds the drive to a storage, in the position Proxmox uses, or takes it out. */
export const cloudInitDriveRequest = (connection: string, vmid: number, storage: string | null): OperationRequest => request("drive", connection, vmid, storage === null ? { remove: true } : { storage });

export const cloudInitRegenerateRequest = (connection: string, vmid: number): OperationRequest => request("regenerate", connection, vmid);

/* ------------------------------------------------------------------- Texts */

const FIELDS: Record<string, string> = { user: "pve.ci.user", password: "pve.ci.password", sshKeys: "pve.ci.keys", nameserver: "pve.ci.nameserver", searchdomain: "pve.ci.searchdomain", upgrade: "pve.ci.upgrade", type: "pve.im.kind", custom: "pve.ci.custom", name: "pve.im.name" };

/** Labels of the fields the service names, such as `network:net0`; an unknown one is shown as it came. */
export const fieldNames = (fields: readonly string[], t: Translate): string =>
  fields.map((field) => (field.startsWith("custom:") && field.slice("custom:".length) in PART_LABELS ? t("pve.fl.ownOf", { part: t(PART_LABELS[field.slice("custom:".length) as ProxmoxCloudInitPart]) }) : field.startsWith("network:") ? t("pve.ci.networkOf", { net: field.slice("network:".length) }) : FIELDS[field] ? t(FIELDS[field]) : field)).join(", ");

/** The notice of the read, which the service writes in English: the known sentence has its translation. */
export function readWarning(warning: string, t: Translate): string {
  const kind = /^The pending changes of cloud-init could not be read \(([\w-]+)\)\.$/.exec(warning)?.[1];
  return kind ? `${t("pve.ci.pendingError")} ${t(failureKey(kind))}` : warning;
}

/** The pieces of the network of a card, without the ones it does not have. */
export function networkParts(card: Network, t: Translate): string[] {
  const { v4, v6 } = { v4: addressValues(card.ip, card.gateway), v6: addressValues(card.ip6, card.gateway6) };
  const parts = ([["IPv4", v4], ["IPv6", v6]] as const).flatMap(([family, { mode, address, gateway }]) => {
    if (mode === "none") return [];
    if (mode !== "fixed") return [t(`pve.ci.is.${mode}`, { family })];
    return [address, ...(gateway ? [t("pve.nc.gatewayOf", { address: gateway })] : [])];
  });
  return parts.length ? parts : [t("pve.ci.mode.none")];
}

/** What a write of the cloud-init answers, in the fields the screens read. */
interface CloudInitResult {
  plan?: { changes?: Array<{ field: string }> };
  changed?: boolean;
  regenerated?: boolean;
  drive?: { id: string; volume: string } | null;
  destroyed?: boolean;
}

const resultOf = (view: OperationView) => (view.result?.data as CloudInitResult | null | undefined) ?? {};

/** The fields that changed and whether the image has them. */
export function setLines(view: OperationView, t: Translate): string[] {
  const { plan, changed, regenerated } = resultOf(view);
  const fields = plan?.changes?.map(({ field }) => field) ?? [];
  return [...(fields.length ? [t("pve.ci.changed", { fields: fieldNames(fields, t) })] : []), ...(changed && regenerated !== undefined ? [t(regenerated ? "pve.ci.regenerated" : "pve.ci.withoutImage")] : [])];
}

/** The volume of a new drive, or the one that stays until the VM stops. */
export function driveLines(view: OperationView, t: Translate): string[] {
  const { drive, destroyed } = resultOf(view);
  if (drive) return [t("pve.im.volume", { volume: drive.volume })];
  return destroyed === false ? [t("pve.ci.volumeWaits")] : [];
}
