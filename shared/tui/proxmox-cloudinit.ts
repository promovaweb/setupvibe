/**
 * Cloud-init of a VM in the Proxmox screen (spec 0097, FR-008): the jobs, the
 * command each one runs, the actions that fit the state of the VM, the lines of
 * its fields, of a plan and of a result, and the two forms with the rules
 * checked before the plan.
 *
 * As in `proxmox-media.ts`, the command (`shared/proxmox/cloudinit.ts`) checks
 * everything again: the rules here only keep the form open on the field that has
 * to change. A form that changes nothing says so and runs no command. Nothing
 * here draws.
 *
 * There is no field for the password: the screen says that there is one and
 * offers to take it out. A key that is refused is never repeated in a message,
 * as it may be a private one.
 */
import { isIPv4, isIPv6 } from "node:net";
import type { Options } from "../core/cli/registry.ts";
import { customPartsOf, type CloudInitDrivePlan, type CloudInitDriveResult, type CloudInitDumpType, type CloudInitKeysValue, type CloudInitRegeneratePlan, type CloudInitSetPlan, type CloudInitSetResult, type CloudInitValue } from "../proxmox/cloudinit.ts";
import { parseSshKey, type CloudInit, type CloudInitKey } from "../proxmox/resources.ts";
import { tr, type TextKey } from "./i18n.ts";
import { problem, type Line } from "./proxmox-create.ts";
import type { CommandRequest, ConnectionView, Failure, GuestRow } from "./proxmox-data.ts";
import { CLOUDINIT_CUSTOM_PARTS, partField, partLabel, type SnippetChoices } from "./proxmox-files.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { guestStorages, yesNo } from "./proxmox-lifecycle.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** Keys that come in and go out with a change, in words: the plan only has their fingerprints. */
export interface KeyChange { enters: string[]; leaves: string[] }

export type CloudJob = { row: GuestRow; options: Options } & (
  | { kind: "cloudDrive" | "cloudRemove" | "cloudRegenerate" }
  | { kind: "cloudSet"; keys: KeyChange }
);

/** Key of the screen with the focus on the guests, and of the confirmation of its plans. No letter is free there. */
export const CLOUD_KEY = ",";

const PATHS: Record<CloudJob["kind"], string[]> = {
  cloudSet: ["guest", "cloudinit", "set"],
  cloudDrive: ["guest", "cloudinit", "drive"],
  cloudRemove: ["guest", "cloudinit", "drive"],
  cloudRegenerate: ["guest", "cloudinit", "regenerate"],
};

export const isCloudJob = (job: { kind: string }): job is CloudJob => job.kind in PATHS;
export const cloudTitle = (job: CloudJob): string => tr(`px.a.${job.kind}`);
export const cloudRequest = ({ kind, row, options }: CloudJob): CommandRequest => ({ path: PATHS[kind], args: [String(row.vmid)], options: { connection: row.connection, ...options, yes: true } });
export const dumpRequest = (row: GuestRow, type: CloudInitDumpType): CommandRequest => ({ path: ["guest", "cloudinit", "dump"], args: [String(row.vmid)], options: { connection: row.connection, type } });

export function cloudFailure(failure: Failure): Failure {
  // The command says this in English, before the cause.
  if (failure.message.startsWith("The configuration was saved, but")) return { ...failure, kind: "image-not-made" };
  return failure.kind === "forbidden" ? { ...failure, kind: "forbidden-cloudinit" } : failure;
}

/** Why a guest has no cloud-init to show. */
export const cloudRefusal = (row: GuestRow): Failure | undefined => (row.type === "vm" ? undefined : { kind: "vm-only-cloudinit", message: tr("px.err.vm-only-cloudinit") });

/* --------------------------------------------------------------- Actions */

export type CloudAction = "edit" | "add" | "regenerate" | "dump" | "remove";

/** What each action is called and what it does. */
export const CLOUD_ACTIONS: Record<CloudAction, { label: TextKey; body: TextKey }> = {
  edit: { label: "px.ci.edit", body: "px.ci.editBody" },
  add: { label: "px.a.cloudDrive", body: "px.about.cloudDrive" },
  regenerate: { label: "px.a.cloudRegenerate", body: "px.about.cloudRegenerate" },
  dump: { label: "px.ci.dump", body: "px.ci.dumpBody" },
  remove: { label: "px.a.cloudRemove", body: "px.about.cloudRemove" },
};

/** The image and its text only exist with a drive. */
export const cloudActions = (cloud: CloudInit): CloudAction[] => (cloud.drive ? ["edit", "regenerate", "dump", "remove"] : ["edit", "add"]);

/* ----------------------------------------------------------------- Words */

const keyWords = ({ type, comment }: Pick<CloudInitKey, "type" | "comment">) => [type, comment].filter(Boolean).map((part) => clean(part!)).join(" ");
const storedKey = (key: CloudInitKey) => (key.key === null ? tr("px.ci.unreadKey") : keyWords(key));
const countWords = (n: number) => (n ? tr("px.ci.keyCount", { n }) : tr("px.ci.noKeys"));

interface Addresses { ip: string | null; gateway: string | null; ip6: string | null; gateway6: string | null }

function networkWords({ ip, gateway, ip6, gateway6 }: Addresses): string {
  const via = (address: string | null) => (address === null ? [] : [tr("px.ci.gateway", { address: clean(address) })]);
  const v4 = ip === null ? [] : [ip === "dhcp" ? "IPv4 DHCP" : clean(ip)];
  const v6 = ip6 === null ? [] : [ip6 === "auto" ? tr("px.ci.auto6") : ip6 === "dhcp" ? "IPv6 DHCP" : clean(ip6)];
  return [...v4, ...via(gateway), ...v6, ...via(gateway6)].join(" · ") || tr("px.ci.noNetwork");
}

/** Reads the text of a card in a plan: `ip=192.168.1.10/24,gw=192.168.1.1`. */
function addressesOf(text: string): Addresses {
  const parts = Object.fromEntries(text.split(",").map((part) => [part.slice(0, part.indexOf("=")), part.slice(part.indexOf("=") + 1)]));
  return { ip: parts.ip ?? null, gateway: parts.gw ?? null, ip6: parts.ip6 ?? null, gateway6: parts.gw6 ?? null };
}

const netLabel = (net: string) => tr("px.ci.network", { net }) as TextKey;
const upgradeWords = (on: boolean) => tr(on ? "px.ci.upgradeOn" : "px.ci.upgradeOff");

/** Name of a field as Proxmox and the plans call it. */
function fieldLabel(field: string): TextKey {
  if (field.startsWith("network:")) return netLabel(clean(field.slice(8)));
  if (field.startsWith("custom:")) return partLabel(field.slice(7));
  const names: Record<string, TextKey> = { user: "px.ci.user", password: "px.ci.password", sshKeys: "px.ci.keys", nameserver: "px.ci.dns", searchdomain: "px.ci.domain", upgrade: "px.ci.packages" };
  return names[field] ?? (clean(field) as TextKey);
}
const fieldNames = (fields: readonly string[]) => fields.map((field) => tr(fieldLabel(field))).join(", ");
const pendingLine = (pending: string[] | null): Line => (pending === null ? { label: "px.ci.pending", value: tr("px.ci.pendingUnread"), tone: "warn" } : pending.length ? { label: "px.ci.pending", value: fieldNames(pending), tone: "warn" } : { label: "px.ci.pending", value: tr("px.ci.pendingNone"), tone: "dim" });

/** The line of the detail of a guest; undefined on a VM that has nothing of cloud-init. */
export function cloudSummary(cloud: CloudInit | null): string | undefined {
  if (!cloud) return undefined;
  const { drive, user, passwordSet, sshKeys, networks, nameserver, searchdomain } = cloud;
  if (!drive && !user && !passwordSet && !sshKeys.length && !networks.some((n) => n.configured) && !nameserver && !searchdomain) return undefined;
  return [drive ? drive.id : tr("px.ci.noDrive"), user ? clean(user) : "", sshKeys.length ? countWords(sshKeys.length) : ""].filter(Boolean).join(" · ");
}

/** What asks for attention, before the fields. */
export function cloudNotices({ drive, pending, custom }: CloudInit): string[] {
  return [
    ...(drive ? [] : [tr("px.ci.noDriveBody")]),
    ...(pending?.length ? [tr("px.ci.notInImage", { fields: fieldNames(pending) })] : []),
    ...(custom ? [tr("px.ci.custom", { files: clean(custom) })] : []),
  ].map((text) => `! ${text}`);
}

export function cloudLines(cloud: CloudInit): Line[] {
  const { drive, user, passwordSet, sshKeys, networks, nameserver, searchdomain, upgrade, pending } = cloud;
  /** A field that is not set says what the VM uses instead, dimmed. */
  const or = (label: TextKey, value: string | null, unset: TextKey): Line => (value ? { label, value: clean(value) } : { label, value: tr(unset), tone: "dim" });
  return [
    drive ? { label: "px.ci.drive", value: `${drive.id}  ${clean(drive.volume)}` } : { label: "px.ci.drive", value: tr("px.ci.noDrive"), tone: "dim" },
    or("px.ci.user", user, "px.ci.imageUser"),
    { label: "px.ci.password", value: tr(passwordSet ? "px.ci.passwordSet" : "px.ci.noPassword"), ...(passwordSet ? {} : { tone: "dim" as Tone }) },
    ...(sshKeys.length ? sshKeys.map((key, i): Line => ({ label: i ? (" " as TextKey) : "px.ci.keys", value: storedKey(key), ...(key.key === null ? { tone: "warn" as Tone } : {}) })) : [or("px.ci.keys", null, "px.ci.noKeys")]),
    ...(networks.length ? networks.map((n): Line => ({ label: netLabel(n.net), value: networkWords(n), ...(n.configured ? {} : { tone: "dim" as Tone }) })) : [{ label: "px.d.networks" as TextKey, value: tr("px.ci.noCards"), tone: "dim" as Tone }]),
    or("px.ci.dns", nameserver, "px.ci.ofNode"),
    or("px.ci.domain", searchdomain, "px.ci.ofNode"),
    { label: "px.ci.packages", value: upgradeWords(upgrade) },
    ...customPartsOf(cloud.custom).map(({ part, volume }): Line => ({ label: partLabel(part), value: clean(volume) })),
    ...(drive ? [pendingLine(pending)] : []),
  ];
}

/* ------------------------------------------------------- Plan and result */

/** What the action does or, after `!`, what it loses or leaves for later. */
export function cloudAbout(job: CloudJob, data: unknown): string {
  const { status, regenerates } = (data ?? {}) as { status?: string; regenerates?: boolean };
  const on = status !== "stopped";
  const drives = job.kind === "cloudDrive" || job.kind === "cloudRemove";
  const warnings: TextKey[] = [
    ...(job.kind === "cloudRemove" ? ["px.about.cloudRemove" as const] : []),
    ...(job.kind === "cloudSet" && ((data ?? {}) as Partial<CloudInitSetPlan>).changes?.some(({ field, to }) => field === "custom:user" && to !== null) ? ["px.fl.replacesUser" as const] : []),
    ...(job.kind === "cloudSet" && !regenerates ? ["px.ci.noDriveBody" as const] : []),
    ...(on ? [drives ? "px.ci.waits" as const : "px.ci.nextStart" as const] : []),
  ];
  return warnings.length ? `! ${warnings.map((key) => tr(key)).join(" ")}` : tr(`px.about.${job.kind}`);
}

function valueWords(field: string, value: CloudInitValue): string {
  if (field === "password") return tr(value ? "px.ci.passwordSet" : "px.ci.noPassword");
  if (field === "upgrade") return upgradeWords(value === true);
  if (field.startsWith("custom:")) return value === null ? tr("px.fl.noFile") : clean(String(value));
  if (field === "sshKeys") return countWords((value as CloudInitKeysValue).count);
  if (field.startsWith("network:")) return value === null ? tr("px.ci.noNetwork") : networkWords(addressesOf(String(value)));
  return value === null ? tr(field === "user" ? "px.ci.imageUser" : "px.ci.ofNode") : clean(String(value));
}

export function cloudPlanLines(job: CloudJob, data: unknown): Line[] {
  if (job.kind === "cloudSet") {
    const rows = (label: TextKey, values: string[]) => values.map((value, i): Line => ({ label: i ? (" " as TextKey) : label, value }));
    return (data as CloudInitSetPlan).changes.flatMap(({ field, from, to }) => [
      { label: fieldLabel(field), from: valueWords(field, from), value: valueWords(field, to) },
      ...(field === "sshKeys" ? [...rows("px.ci.enters", job.keys.enters), ...rows("px.ci.leaves", job.keys.leaves)] : []),
    ]);
  }
  if (job.kind === "cloudRegenerate") {
    const { drive, pending } = data as CloudInitRegeneratePlan;
    return [{ label: "px.ci.drive", value: drive }, pendingLine(pending)];
  }
  const { drive, storage, volume } = data as CloudInitDrivePlan;
  return [
    { label: "px.ci.drive", value: drive },
    ...(volume === null ? [{ label: "px.cl.storage" as const, value: clean(storage ?? "") }] : [{ label: "px.d.volume" as const, value: clean(volume) }]),
  ];
}

/** What the finished change left. */
export function cloudResult(job: CloudJob, data: unknown): Line[] {
  const made: Line = { label: "px.ci.image", value: tr("px.ci.imageMade"), tone: "ok" };
  if (job.kind === "cloudRegenerate") return [made];
  if (job.kind === "cloudSet") {
    const { plan, regenerated } = data as CloudInitSetResult;
    return [...cloudPlanLines(job, plan), ...(regenerated ? [made] : [])];
  }
  const { plan, drive, destroyed } = data as CloudInitDriveResult;
  if (plan.action === "remove") {
    const volume = clean(plan.volume ?? "");
    return destroyed ? [{ label: "px.d.erased", value: volume }] : [{ label: "px.d.volume", value: volume }, { label: " " as TextKey, value: tr("px.ci.volumeWaits"), tone: "warn" }];
  }
  return [{ label: "px.ci.drive", value: plan.drive }, drive ? { label: "px.d.volume", value: clean(drive.volume) } : { label: "px.d.volume", value: tr("px.dk.unread"), tone: "warn" }];
}

/* --------------------------------------------------------------- Edition */

/** Each stored key with a value that stays the same when the list is read again; a repeated key counts its turns. */
function keyItems({ sshKeys }: CloudInit): Array<{ value: string; key: CloudInitKey }> {
  const seen = new Map<string, number>();
  return sshKeys.map((key) => {
    const id = key.fingerprint ?? "unread";
    const turn = (seen.get(id) ?? 0) + 1;
    seen.set(id, turn);
    return { value: `${id}#${turn}`, key };
  });
}

type Family = 4 | 6;
const FAMILIES = [4, 6] as const;
const modeOf = (address: string | null) => (address === null ? "" : address === "dhcp" || address === "auto" ? address : "fixed");
const fieldIds = (family: Family, net: string) => ({ mode: `mode${family} ${net}`, address: `address${family} ${net}`, gateway: `gateway${family} ${net}` });

/** `filled` is what the form had when its change was refused or failed: a key that left the list in the meantime is forgotten. */
export function cloudValues(cloud: CloudInit, filled?: FormValues): FormValues {
  const items = keyItems(cloud).map(({ value }) => value);
  if (filled) return { ...filled, keys: items.filter((value) => (filled.keys ?? "").split(",").includes(value)).join(",") };
  const values: FormValues = { user: cloud.user ?? "", keys: items.join(","), newKey: "", nameserver: cloud.nameserver ?? "", searchdomain: cloud.searchdomain ?? "", upgrade: cloud.upgrade ? "yes" : "", clear: "" };
  const files = customPartsOf(cloud.custom);
  for (const part of CLOUDINIT_CUSTOM_PARTS) values[partField(part)] = files.find((file) => file.part === part)?.volume ?? "";
  for (const n of cloud.networks) for (const family of FAMILIES) {
    const id = fieldIds(family, n.net);
    const [address, gateway] = family === 4 ? [n.ip, n.gateway] : [n.ip6, n.gateway6];
    values[id.mode] = modeOf(address);
    values[id.address] = modeOf(address) === "fixed" ? address! : "";
    values[id.gateway] = gateway ?? "";
  }
  return values;
}

function networkFields({ networks }: CloudInit): FormField[] {
  return networks.flatMap(({ net, bridge }) => FAMILIES.flatMap((family): FormField[] => {
    const id = fieldIds(family, net);
    const name = `IPv${family}`;
    const fixed = (values: FormValues) => values[id.mode] === "fixed";
    const modes = ["", ...(family === 6 ? ["auto"] : []), "dhcp", "fixed"];
    return [
      {
        id: id.mode, label: `${name} · ${net}` as TextKey, help: () => tr("px.ci.modeHelp", { family: name, bridge: clean(bridge ?? net) }),
        options: () => modes.map((value) => ({ value, label: value === "dhcp" ? "DHCP" : tr(value === "" ? "px.ci.mode.none" : value === "auto" ? "px.ci.mode.auto" : "px.ci.mode.fixed") })),
      },
      { id: id.address, label: tr("px.ci.address", { family: name, net }) as TextKey, help: () => tr(family === 4 ? "px.cr.ipHelp" : "px.ci.address6Help"), when: fixed },
      { id: id.gateway, label: tr("px.ci.gatewayOf", { family: name, net }) as TextKey, help: () => tr(family === 4 ? "px.cr.gatewayHelp" : "px.ci.gateway6Help"), when: fixed },
    ];
  }));
}

/** Own files (spec 0104): each part is a choice between none and the files of the node. What the machine has stays on offer, even off the list. */
function ownFileFields(cloud: CloudInit, { volumes, failed }: SnippetChoices): FormField[] {
  const files = customPartsOf(cloud.custom);
  return CLOUDINIT_CUSTOM_PARTS.map((part): FormField => {
    const present = files.find((file) => file.part === part)?.volume;
    const lost = present !== undefined && !volumes.includes(present);
    return {
      id: partField(part), label: partLabel(part), help: (values) => tr(failed ? "px.fl.partUnread" : lost && values[partField(part)] === present ? "px.fl.partMissing" : !volumes.length ? "px.fl.partNone" : `px.fl.partHelp.${part}`),
      options: () => [
        { value: "", label: tr("px.fl.noFile") },
        ...(lost ? [{ value: present, label: `${failed ? "" : "! "}${clean(present)}` }] : []),
        ...volumes.map((volume) => ({ value: volume, label: clean(volume) })),
      ],
    };
  });
}

export function cloudFields(cloud: CloudInit, choices: SnippetChoices = { volumes: [] }): FormField[] {
  const unread = cloud.sshKeys.some((key) => key.key === null);
  return [
    { id: "user", label: "px.ci.user", help: () => tr("px.ci.userHelp") },
    ...(cloud.sshKeys.length ? [{
      id: "keys", label: "px.ci.keys", help: () => (unread ? `! ${tr("px.ci.keysLost")}` : tr("px.ci.keysHelp")),
      multi: () => keyItems(cloud).map(({ value, key }) => ({ value, label: storedKey(key) })),
    } satisfies FormField] : []),
    // Longer than any public key: the end of a long comment is not cut without a sign.
    { id: "newKey", label: "px.ci.newKey", help: () => tr("px.ci.newKeyHelp"), maxLength: 16_384 },
    ...networkFields(cloud),
    { id: "nameserver", label: "px.ci.dns", help: () => tr("px.ci.dnsHelp"), maxLength: 256 },
    { id: "searchdomain", label: "px.ci.domain", help: () => tr("px.ci.domainHelp"), maxLength: 253 },
    { id: "upgrade", label: "px.ci.upgrade", help: () => tr("px.ci.upgradeHelp"), options: yesNo },
    ...(cloud.passwordSet ? [{ id: "clear", label: "px.ci.clear", help: () => tr("px.ci.clearHelp"), options: yesNo } satisfies FormField] : []),
    // The advanced ones go last: a file replaces what the fields above say.
    ...ownFileFields(cloud, choices),
  ];
}

const USER = /^[a-z_][a-z0-9_-]{0,31}$/;
const DOMAIN = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
/** Start of a public key: a field of one line joins the ones that were pasted together. */
const KEY_START = /(?:ssh-(?:ed25519|rsa)|ecdsa-sha2-nistp\d+)(?:@openssh\.com)?\s+AAAA/g;

const isHost = (family: Family, value: string) => (family === 4 ? isIPv4(value) : isIPv6(value) && !value.includes("%"));
function isAddress(family: Family, value: string): boolean {
  const [host = "", size = "", ...more] = value.split("/");
  return !more.length && isHost(family, host) && /^\d{1,3}$/.test(size) && Number(size) >= 8 && Number(size) <= (family === 4 ? 32 : 128);
}
const servers = (value = "") => value.split(/[\s,]+/).filter(Boolean);

/** Marked keys and the new one, against the ones that are stored; undefined when the list stays as it is. */
function keyList(cloud: CloudInit, { keys = "", newKey = "" }: FormValues): { lines: string[]; change: KeyChange } | undefined {
  const items = keyItems(cloud);
  const kept = items.filter(({ value }) => keys.split(",").includes(value));
  const fresh = newKey ? parseSshKey(newKey) : null;
  if (kept.length === items.length && !fresh) return undefined;
  // A key that could not be read cannot be sent back.
  const lines = [...kept.flatMap(({ key }) => (key.key === null ? [] : [key.key])), ...(fresh ? [fresh.key!] : [])];
  if (lines.length === items.length && items.every(({ key }, i) => key.key === lines[i])) return undefined;
  const has = (list: string[], key: CloudInitKey) => key.key !== null && list.includes(key.key);
  return {
    lines,
    change: {
      enters: fresh && !items.some(({ key }) => key.key === fresh.key) ? [keyWords(fresh)] : [],
      leaves: items.filter(({ key }) => !has(lines, key)).map(({ key }) => storedKey(key)),
    },
  };
}

function checkKey(cloud: CloudInit, { keys = "", newKey = "" }: FormValues): FormProblem | undefined {
  if (!newKey) return undefined;
  if ((newKey.match(KEY_START)?.length ?? 0) > 1) return problem("newKey", "px.e.ciOneKey");
  const key = parseSshKey(newKey);
  if (!key || /PRIVATE KEY/i.test(newKey)) return problem("newKey", "px.e.crKey");
  const kept = keyItems(cloud).some((item) => item.key.fingerprint === key.fingerprint && item.key.key !== null && keys.split(",").includes(item.value));
  return kept ? problem("newKey", "px.e.ciKeyTaken") : undefined;
}

export function checkCloud(cloud: CloudInit, values: FormValues): FormProblem | undefined {
  if (values.user && !USER.test(values.user)) return problem("user", "px.e.ciUser");
  const key = checkKey(cloud, values);
  if (key) return key;
  for (const { net } of cloud.networks) for (const family of FAMILIES) {
    const id = fieldIds(family, net);
    if (values[id.mode] !== "fixed") continue;
    if (!isAddress(family, values[id.address] ?? "")) return problem(id.address, family === 4 ? "px.e.crIp" : "px.e.ciAddress6");
    if (values[id.gateway] && !isHost(family, values[id.gateway]!)) return problem(id.gateway, family === 4 ? "px.e.crGateway" : "px.e.ciGateway6");
  }
  if (servers(values.nameserver).some((s) => !isHost(4, s) && !isHost(6, s))) return problem("nameserver", "px.e.ciDns");
  if (values.searchdomain && !DOMAIN.test(values.searchdomain)) return problem("searchdomain", "px.e.ciDomain");
  return Object.keys(cloudChange(cloud, values).options).length ? undefined : problem("user", "px.e.unchanged");
}

/** Only what changed is sent; a repeated option goes one value per line. */
export function cloudChange(cloud: CloudInit, values: FormValues): { options: Options; keys: KeyChange } {
  const options: Options = {};
  if ((values.user ?? "") !== (cloud.user ?? "")) options.user = values.user ?? "";
  const list = keyList(cloud, values);
  if (list) Object.assign(options, list.lines.length ? { "ssh-key": list.lines.join("\n") } : { "no-ssh-keys": true });
  const before = cloudValues(cloud);
  for (const family of FAMILIES) {
    const text = (from: FormValues, net: string) => {
      const id = fieldIds(family, net);
      const mode = from[id.mode] ?? "";
      return mode === "fixed" ? [from[id.address], from[id.gateway] ? `gw=${from[id.gateway]}` : ""].filter(Boolean).join(",") : mode;
    };
    const changed = cloud.networks.filter(({ net }) => text(values, net) !== text(before, net)).map(({ net }) => `${net}=${text(values, net)}`);
    if (changed.length) options[family === 4 ? "ip" : "ip6"] = changed.join("\n");
  }
  if (servers(values.nameserver).join(" ") !== servers(cloud.nameserver ?? "").join(" ")) options.nameserver = servers(values.nameserver).join(" ");
  if ((values.searchdomain ?? "") !== (cloud.searchdomain ?? "")) options.searchdomain = values.searchdomain ?? "";
  if ((values.upgrade === "yes") !== cloud.upgrade) options.upgrade = values.upgrade === "yes" ? "on" : "off";
  for (const part of CLOUDINIT_CUSTOM_PARTS) {
    const chosen = values[partField(part)] ?? "";
    if (chosen !== (before[partField(part)] ?? "")) options[`custom-${part}`] = chosen;
  }
  if (cloud.passwordSet && values.clear) options["clear-password"] = true;
  return { options, keys: list?.change ?? { enters: [], leaves: [] } };
}

/* ----------------------------------------------------------------- Drive */

/** Storages of the node of the VM that take the disk of a VM. */
export const driveStorages = (row: GuestRow, view: ConnectionView | undefined): string[] => guestStorages(view, row.node, "vm");

/** `view` gives the server as it was read last. */
export function driveFields(row: GuestRow, view: () => ConnectionView | undefined): FormField[] {
  const names = () => driveStorages(row, view());
  return [{ id: "storage", label: "px.cl.storage", help: () => tr("px.ci.storageHelp"), when: () => names().length > 0, list: () => names().map((name) => ({ value: name, label: clean(name) })) }];
}

export const noDriveStorage = (row: GuestRow, view: ConnectionView | undefined): { title: string; body: string; failed: boolean } | undefined =>
  (driveStorages(row, view).length ? undefined : { title: `○ ${tr("px.ci.noStorage")}`, body: tr("px.ci.noStorageBody", { node: clean(row.node) }), failed: false });
