/**
 * Cloud-init of Proxmox VMs (spec 0097): the fields, the drive, the image and
 * the generated configuration.
 *
 * The fields are keys of the configuration of the VM and stay there without a
 * drive; the system of the VM reads the image, which Proxmox makes again when
 * asked. As in the other writes, the plan never writes and the run plans again
 * inside the lock of the connection.
 *
 * The password never goes in or out: no request has it, the read only says
 * whether there is one, and every text of Proxmox goes through `maskSecrets`.
 * A key that is refused is not repeated either, as it may be a private one.
 *
 * `cicustom` (spec 0104) has up to four snippets that take the place of what
 * Proxmox generates. Only their volumes go through here, never their content.
 */
import { isIPv4, isIPv6 } from "node:net";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { requireStorage, sendInstant } from "./backups.ts";
import { isOn, label, planBase, readConfig, readGuest, type GuestConfig, type HardwarePlan } from "./guest-hardware.ts";
import { sendFollowed, type FollowedTask } from "./images.ts";
import { cloudInitDriveOf, cloudInitOf, configSchema, findGuest, guestPath, ipConfigOf, listStorage, networksOf, parseSshKey, read, readCloudInitPending, requireReachable, sshKeyLines, unusedDisksOf, type CloudInit, type CloudInitDrive, type ProxmoxGuest } from "./resources.ts";
import { HIDDEN_SNIPPETS, listSnippetFiles } from "./provision.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

/* ----------------------------------------------------------------- Secrets */

const MASKED = "password: (oculta)";
const SECRET_KEY = /(^|[\s{,"'-])(?:(?:hashed_|plain_text_)?passwd|(?:ci)?password|admin_pass)["']?\s*:/i;

/** Replaces every password of a generated configuration or of a message, with the lines that belong to it. */
export function maskSecrets(source: string): string {
  const out: string[] = [];
  /** The masked value goes on in the lines further in than `indent`; `items` also takes the list items at it. */
  let masked: { indent: number; items: boolean } | null = null;
  let blanks: string[] = [];
  /** Indentation of the `chpasswd` the line is in; -1 outside one. */
  let chpasswd = -1;
  for (const line of source.split(/\r?\n/)) {
    const indent = line.search(/\S/);
    if (indent < 0) {
      if (masked) blanks.push(line);
      else out.push(line);
      continue;
    }
    if (masked) {
      if (indent > masked.indent || (masked.items && indent === masked.indent && line[indent] === "-")) {
        blanks = [];
        continue;
      }
      out.push(...blanks);
      blanks = [];
      masked = null;
    }
    if (indent <= chpasswd) chpasswd = -1;

    const [, lead, value] = line.match(/^([\s-]*)["']?chpasswd["']?\s*:\s*(.*)$/) ?? [];
    const list = chpasswd >= 0 && /^\s*["']?list["']?\s*:/.test(line);
    if (list || (value !== undefined && /^[|>]|\blist\b/.test(value))) {
      const start: number = lead?.length ?? indent;
      out.push(`${lead ?? line.slice(0, indent)}${MASKED}`);
      masked = { indent: start, items: true };
      continue;
    }
    if (value === "") chpasswd = lead!.length;

    const secret = line.match(SECRET_KEY);
    if (!secret) {
      out.push(line);
      continue;
    }
    const before = line.slice(0, secret.index! + secret[1]!.length).replace(/["']$/, "");
    out.push(`${before}${MASKED}`);
    masked = { indent: /^[\s-]*$/.test(before) ? before.length : indent, items: false };
  }
  return [...out, ...blanks].join("\n");
}

/** Runs `work` with every message of Proxmox masked. */
async function safely<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? maskSecrets(value) : value]));
    throw new ProxmoxError(e.kind, maskSecrets(e.message), details);
  }
}

/* -------------------------------------------------------------------- Read */

function onlyVm(guest: ProxmoxGuest): void {
  if (guest.type !== "vm") throw error.usage(`${guest.vmid} is a container: only VMs have cloud-init.`, { argument: "vmid" });
}

/** The fields that changed after the last image; null on a Proxmox without that route. */
async function pendingOf(transport: ProxmoxTransport, guest: ProxmoxGuest): Promise<string[] | null> {
  try {
    return await readCloudInitPending(transport, guest);
  } catch (e) {
    if (e instanceof ProxmoxError && (e.kind === "not-found" || e.details.status === 501 || /not implemented|no '\w+' handler/i.test(e.message))) return null;
    throw e;
  }
}

/** Cloud-init of a VM. */
export async function readCloudInit(transport: ProxmoxTransport, connection: string, vmid: number): Promise<CloudInit> {
  return safely(async () => {
    const guest = await findGuest(transport, connection, vmid);
    onlyVm(guest);
    requireReachable(guest);
    const cloudInit = cloudInitOf(await read(transport, configSchema, `${guestPath(guest)}/config`));
    if (!cloudInit.drive) return cloudInit;
    const pending = await pendingOf(transport, guest);
    return { ...cloudInit, pending, warning: pending === null ? "This version of Proxmox does not tell which changes are not in the image yet." : null };
  });
}

/** Parts of the configuration that a snippet can replace, in the order they are written. */
export const CLOUDINIT_CUSTOM_PARTS = ["user", "network", "meta", "vendor"] as const;
export type CloudInitCustomPart = (typeof CLOUDINIT_CUSTOM_PARTS)[number];

/** Part and volume of each file in `cicustom`. */
export function customPartsOf(raw: unknown): Array<{ part: CloudInitCustomPart; volume: string }> {
  if (typeof raw !== "string") return [];
  return raw.split(",").flatMap((pair) => {
    const at = pair.indexOf("=");
    const part = CLOUDINIT_CUSTOM_PARTS.find((p) => p === pair.slice(0, at).trim());
    return part ? [{ part, volume: pair.slice(at + 1).trim() }] : [];
  });
}

/** One own file; `exists` is null when it cannot be known. */
export interface CloudInitCustomFile {
  volume: string;
  exists: boolean | null;
}

/** Each own file apart. */
export type CloudInitCustomFiles = Record<CloudInitCustomPart, CloudInitCustomFile | null>;

/** The cloud-init with each own file apart; `custom` is null without any. */
export type CloudInitWithFiles = Omit<CloudInit, "custom"> & { custom: CloudInitCustomFiles | null };

const storageOf = (volume: string) => volume.slice(0, volume.indexOf(":"));

/** Whether a snippet is on the node. An empty list may be only what the token does not see. */
async function snippetExists(transport: ProxmoxTransport, node: string, volume: string): Promise<boolean | null> {
  const found = await listSnippetFiles(transport, { storage: storageOf(volume), node }).catch(() => null);
  if (!found || (!found.files.length && !transport.nodeCommand)) return null;
  return found.files.some((f) => f.volume === volume);
}

/** The own files of a `cicustom`, with whether each one is on the node; null without any. */
export async function customFilesOf(transport: ProxmoxTransport, node: string, raw: string | null): Promise<CloudInitCustomFiles | null> {
  const parts = customPartsOf(raw);
  if (!parts.length) return null;
  const files = await Promise.all(parts.map(async ({ part, volume }) => [part, { volume, exists: await snippetExists(transport, node, volume) }] as const));
  return { user: null, network: null, meta: null, vendor: null, ...Object.fromEntries(files) };
}

/** Cloud-init of a VM, with whether its own files exist. */
export async function readCloudInitWithFiles(transport: ProxmoxTransport, connection: string, vmid: number): Promise<CloudInitWithFiles> {
  const cloudInit = await readCloudInit(transport, connection, vmid);
  if (!customPartsOf(cloudInit.custom).length) return { ...cloudInit, custom: null };
  const { node } = await findGuest(transport, connection, vmid);
  return { ...cloudInit, custom: await customFilesOf(transport, node, cloudInit.custom) };
}

/** The VM with its configuration; refuses a container. */
async function readVm(transport: ProxmoxTransport, connection: string, vmid: number): Promise<{ guest: ProxmoxGuest; config: GuestConfig }> {
  const found = await readGuest(transport, connection, vmid);
  onlyVm(found.guest);
  return found;
}

function requireDrive(guest: ProxmoxGuest, config: GuestConfig): CloudInitDrive {
  const drive = cloudInitDriveOf(config);
  if (!drive) throw error.usage(`${label(guest)} has no cloud-init drive. Add one with \`proxmox guest cloudinit drive ${guest.vmid} --storage <storage>\`.`, { argument: "vmid" });
  return drive;
}

/* ------------------------------------------------------------------ Change */

export interface CloudInitSetRequest {
  connection: string;
  vmid: number;
  /** Empty takes it out, as in the other texts. */
  user?: string;
  /** Public keys, which replace the present ones. */
  sshKeys?: string[];
  noSshKeys?: boolean;
  /** By card: `dhcp`, or an address with its size and, after a comma, `gw=` and the gateway. */
  ip?: Record<string, string>;
  /** By card: `auto`, `dhcp`, or an address as in `ip`. */
  ip6?: Record<string, string>;
  /** Addresses separated by spaces or commas. */
  nameserver?: string;
  searchdomain?: string;
  upgrade?: boolean;
  clearPassword?: boolean;
  /** By part, the volume of a snippet that replaces what Proxmox generates; empty goes back to it. */
  custom?: Partial<Record<CloudInitCustomPart, string>>;
  /** Make the image again after the change; true when omitted. */
  regenerate?: boolean;
}

/** The keys of a change: never their whole text. */
export interface CloudInitKeysValue {
  count: number;
  /** Null for a stored key that cannot be read. */
  fingerprints: Array<string | null>;
}

/** Null is a field that is not set; `password` and `upgrade` are booleans. */
export type CloudInitValue = string | boolean | CloudInitKeysValue | null;

export interface CloudInitChange {
  /** Name of the read: `user`, `password`, `sshKeys`, `network:net0`, `nameserver`, `searchdomain`, `upgrade` or `custom:user`. */
  field: string;
  from: CloudInitValue;
  to: CloudInitValue;
}

/** `params` has the number of keys in the place of their text. */
export interface CloudInitSetPlan extends HardwarePlan {
  method: "POST";
  /** Empty when the VM already is as asked: nothing would be sent. */
  changes: CloudInitChange[];
  /** The image is made again after the change. */
  regenerates: boolean;
}

export interface CloudInitSetResult extends FollowedTask {
  plan: CloudInitSetPlan;
  changed: boolean;
  regenerated: boolean;
  /** After the change; null when it could not be read back. */
  cloudInit: CloudInit | null;
}

const USER = /^[a-z_][a-z0-9_-]{0,31}$/;
const DOMAIN = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;

function checkKeys(keys: string[]): string[] {
  const option = "--ssh-key";
  if (keys.some((key) => /PRIVATE KEY/i.test(key))) throw error.usage("That is a private key, which never leaves its machine. Give the public one, the file that ends in .pub.", { option });
  const lines = keys.flatMap((key) => key.split(/\r?\n/)).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw error.usage("Give a public key in --ssh-key, or use --no-ssh-keys to take them all out.", { option });
  const bad = lines.findIndex((line) => !parseSshKey(line));
  if (bad >= 0) throw error.usage(`Key ${bad + 1} is not an SSH public key. Use the text of a .pub file: type, key and comment, such as ssh-ed25519 AAAA... name@machine.`, { option });
  return lines;
}

const keysValue = (lines: string[]): CloudInitKeysValue => ({ count: lines.length, fingerprints: lines.map((line) => parseSshKey(line)?.fingerprint ?? null) });

/** Checks the address of one card; both parts are null on an empty one, which takes it out. */
function addressOf(option: "--ip" | "--ip6", net: string, raw: string): { address: string | null; gateway: string | null } {
  const [family, isIp, words, bits] = option === "--ip" ? ["IPv4", isIPv4, ["dhcp"], 32] as const : ["IPv6", isIPv6, ["auto", "dhcp"], 128] as const;
  const refuse = (message: string) => error.usage(`Invalid ${option} for ${net}: ${message}`, { option });
  const [address = "", ...rest] = raw.trim().split(",").map((part) => part.trim());
  if (!address && !rest.length) return { address: null, gateway: null };
  const gateway = rest[0]?.match(/^gw=(.*)$/)?.[1];
  if (rest.length > 1 || (rest.length && gateway === undefined)) throw refuse("after the address only gw=<gateway> is taken.");
  const word = (words as readonly string[]).includes(address);
  if (word && gateway !== undefined) throw refuse(`a gateway only goes with a fixed address, not with ${address}.`);
  if (word) return { address, gateway: null };
  const [host = "", size, ...more] = address.split("/");
  // A zone, as in fe80::1%eth0, only has a meaning inside the machine.
  if (!isIp(host) || host.includes("%") || more.length) throw refuse(`"${address}" is not an ${family} address. Use ${words.join(", ")} or an address with the size of its network.`);
  if (size === undefined) throw refuse(`"${address}" needs the size of the network, such as ${host}/${bits === 32 ? 24 : 64}.`);
  // The limits of Proxmox.
  if (!/^\d{1,3}$/.test(size) || Number(size) < 8 || Number(size) > bits) throw refuse(`the size of the network goes from 8 to ${bits}.`);
  if (gateway !== undefined && (!isIp(gateway) || gateway.includes("%"))) throw refuse(`the gateway "${gateway}" is not an ${family} address.`);
  return { address: `${host}/${Number(size)}`, gateway: gateway ?? null };
}

function nameserverOf(raw: string): string | null {
  const servers = raw.split(/[\s,]+/).filter(Boolean);
  const bad = servers.find((s) => (!isIPv4(s) && !isIPv6(s)) || s.includes("%"));
  if (bad !== undefined) throw error.usage(`Invalid --nameserver: "${bad}" is not an IP address.`, { option: "--nameserver" });
  return servers.join(" ") || null;
}

function wordOf(raw: string, pattern: RegExp, option: string, help: string): string | null {
  const value = raw.trim();
  if (value && !pattern.test(value)) throw error.usage(`Invalid ${option} "${value}". ${help}`, { option });
  return value || null;
}

/** What stops being used with each own file. */
const CUSTOM_WARNING: Record<CloudInitCustomPart, string> = {
  user: "The file of the part user replaces what Proxmox generates: the user, the password and the SSH keys set here stop being used.",
  network: "The file of the part network replaces what Proxmox generates: the addresses and the DNS set here stop being used.",
  meta: "The file of the part meta replaces what Proxmox generates, with the id of the instance: change it for the system to run cloud-init again.",
  vendor: "The file of the part vendor replaces what Proxmox generates for it.",
};

/** The own files that were asked, by part; null takes one out. */
function customOf(asked: Partial<Record<CloudInitCustomPart, string>>): Array<{ part: CloudInitCustomPart; volume: string | null }> {
  return CLOUDINIT_CUSTOM_PARTS.flatMap((part) => {
    const raw = asked[part];
    if (raw === undefined) return [];
    const volume = raw.trim();
    if (volume && !/^[A-Za-z][\w.-]*:snippets\/[^/\s,]+$/.test(volume)) throw error.usage(`Invalid --custom-${part}: "${volume}" is not a snippet. Use storage:snippets/file, as shown by proxmox snippet list.`, { option: `--custom-${part}` });
    return [{ part, volume: volume || null }];
  });
}

/** Refuses an own file that the node of the VM does not have. */
async function requireSnippets(transport: ProxmoxTransport, node: string, files: Array<{ volume: string | null }>): Promise<void> {
  for (const { volume } of files) {
    if (volume === null) continue;
    const { files: present } = await listSnippetFiles(transport, { storage: storageOf(volume), node });
    if (present.some((f) => f.volume === volume)) continue;
    const hidden = !present.length && !transport.nodeCommand ? ` ${HIDDEN_SNIPPETS}` : "";
    throw new ProxmoxError("not-found", `The snippet "${volume}" does not exist on node ${node}. Existing: ${present.map((f) => f.volume).join(", ") || "none"}.${hidden}`, { volume, node });
  }
}

/** The plan, and the form that is sent, which has the text of the keys. */
async function prepareSet(transport: ProxmoxTransport, request: CloudInitSetRequest): Promise<{ plan: CloudInitSetPlan; form: ProxmoxParams }> {
  const { connection, vmid, ip = {}, ip6 = {}, upgrade, noSshKeys = false, clearPassword = false, regenerate = true } = request;
  if (request.sshKeys && noSshKeys) throw error.usage("Use --ssh-key or --no-ssh-keys, not both.", { option: "--ssh-key" });
  const custom = customOf(request.custom ?? {});
  const nets = [...new Set([...Object.keys(ip), ...Object.keys(ip6)])];
  if ([request.user, request.sshKeys, request.nameserver, request.searchdomain, upgrade].every((v) => v === undefined) && !noSshKeys && !clearPassword && !nets.length && !custom.length) {
    throw error.usage(`Nothing to change in the cloud-init of ${vmid}: give at least one option, such as --user or --ssh-key.`, { argument: "vmid" });
  }
  const user = request.user === undefined ? undefined : wordOf(request.user, USER, "--user", "Use a Linux user name: lower-case letters, digits, _ and -, up to 32, starting with a letter or _.");
  const searchdomain = request.searchdomain === undefined ? undefined : wordOf(request.searchdomain, DOMAIN, "--searchdomain", "Use a domain name, such as home.lan.");
  const nameserver = request.nameserver === undefined ? undefined : nameserverOf(request.nameserver);
  const keys = noSshKeys ? [] : request.sshKeys && checkKeys(request.sshKeys);
  const addresses = nets.map((net) => ({
    net,
    v4: ip[net] === undefined ? undefined : addressOf("--ip", net, ip[net]),
    v6: ip6[net] === undefined ? undefined : addressOf("--ip6", net, ip6[net]),
  }));

  const { guest, config } = await readVm(transport, connection, vmid);
  const cards = networksOf(config).map((n) => n.id);
  const missing = nets.find((net) => !cards.includes(net));
  if (missing !== undefined) throw new ProxmoxError("not-found", `${label(guest)} has no network card "${missing}". Existing: ${cards.join(", ") || "none"}.`, { vmid, nic: missing });

  const present = cloudInitOf(config);
  const files = new Map(customPartsOf(present.custom).map(({ part, volume }) => [part, volume]));
  const newFiles = custom.filter(({ part, volume }) => volume !== (files.get(part) ?? null));
  await requireSnippets(transport, guest.node, newFiles);
  const changes: CloudInitChange[] = [];
  const form: ProxmoxParams = {};
  const gone: string[] = [];
  /** Registers one value that changes; a null text is taken out. */
  const change = (field: string, param: string, from: CloudInitValue, to: CloudInitValue, sent: string | number | null) => {
    changes.push({ field, from, to });
    if (sent === null) gone.push(param);
    else form[param] = sent;
  };
  if (user !== undefined && user !== present.user) change("user", "ciuser", present.user, user, user);
  if (clearPassword && present.passwordSet) change("password", "cipassword", true, false, null);
  const stored = sshKeyLines(config);
  // The API takes the keys already URL-encoded; the transport encodes the form over that.
  if (keys && keys.join("\n") !== stored.join("\n")) change("sshKeys", "sshkeys", keysValue(stored), keysValue(keys), keys.length ? encodeURIComponent(keys.join("\n")) : null);
  for (const { net, v4, v6 } of addresses) {
    const now = ipConfigOf(config, net);
    const text = (c: typeof now) => [["ip", c.ip], ["gw", c.gateway], ["ip6", c.ip6], ["gw6", c.gateway6]].filter(([, value]) => value !== null).map((pair) => pair.join("=")).join(",") || null;
    const next = text({ ...now, ...(v4 && { ip: v4.address, gateway: v4.gateway }), ...(v6 && { ip6: v6.address, gateway6: v6.gateway }) });
    if (next !== text(now)) change(`network:${net}`, net.replace("net", "ipconfig"), text(now), next, next);
  }
  if (nameserver !== undefined && nameserver !== present.nameserver) change("nameserver", "nameserver", present.nameserver, nameserver, nameserver);
  if (searchdomain !== undefined && searchdomain !== present.searchdomain) change("searchdomain", "searchdomain", present.searchdomain, searchdomain, searchdomain);
  if (upgrade !== undefined && upgrade !== present.upgrade) change("upgrade", "ciupgrade", present.upgrade, upgrade, upgrade ? 1 : 0);
  if (newFiles.length) {
    // One option has the four parts: the ones that were not mentioned go with it.
    for (const { part, volume } of newFiles) {
      changes.push({ field: `custom:${part}`, from: files.get(part) ?? null, to: volume });
      if (volume === null) files.delete(part);
      else files.set(part, volume);
    }
    if (files.size) form.cicustom = CLOUDINIT_CUSTOM_PARTS.flatMap((part) => (files.has(part) ? [`${part}=${files.get(part)}`] : [])).join(",");
    else gone.push("cicustom");
  }
  if (gone.length) form.delete = gone.join(",");

  const plan: CloudInitSetPlan = {
    ...planBase(connection, guest), changes, regenerates: changes.length > 0 && regenerate && present.drive !== null,
    warning: [
      ...newFiles.flatMap(({ part, volume }) => (volume === null ? [] : [CUSTOM_WARNING[part]])),
      ...(isOn(guest) ? [`${label(guest)} is ${guest.status}: its system reads the change at the next start.`] : []),
      ...(present.drive ? [] : [`${label(guest)} has no cloud-init drive: the fields are saved, but do not reach its system until there is one.`]),
    ].join(" ") || null,
    method: "POST", path: `${guestPath(guest)}/config`,
    params: { ...form, ...(form.sshkeys === undefined ? {} : { sshkeys: `(${keys!.length} public ${keys!.length === 1 ? "key" : "keys"})` }) },
  };
  return { plan, form };
}

/** What would change in the cloud-init. Never writes. */
export async function planCloudInitSet(transport: ProxmoxTransport, request: CloudInitSetRequest): Promise<CloudInitSetPlan> {
  return safely(async () => (await prepareSet(transport, request)).plan);
}

const planGuest = ({ vmid, node, type }: HardwarePlan) => ({ vmid, node, type }) as ProxmoxGuest;
const imageRequest = (guest: Pick<ProxmoxGuest, "vmid" | "node" | "type">) => ({ method: "PUT" as const, path: `${guestPath(guest)}/cloudinit`, params: {} });

/** Changes the cloud-init and makes the image again. */
export async function runCloudInitSet(transport: ProxmoxTransport, request: CloudInitSetRequest, options: GuestActionOptions = {}): Promise<CloudInitSetResult> {
  return withConnectionLock(request.connection, () => safely(async () => {
    const { plan, form } = await prepareSet(transport, request);
    if (!plan.changes.length) return { plan, changed: false, regenerated: false, cloudInit: null };
    const task = await sendFollowed(transport, { ...plan, params: form }, options);
    if (plan.regenerates) {
      try {
        await sendInstant(transport, imageRequest(planGuest(plan)));
      } catch (e) {
        if (!(e instanceof ProxmoxError)) throw e;
        throw new ProxmoxError(e.kind, `The configuration was saved, but the image was not regenerated: ${e.message}`, e.details);
      }
    }
    // The change is made: a failure to read it does not turn it into an error.
    const cloudInit = await readCloudInit(transport, plan.connection, plan.vmid).catch(() => null);
    return { plan, changed: true, regenerated: plan.regenerates, ...task, cloudInit };
  }));
}

/* ------------------------------------------------------------------- Drive */

/** Positions of the drive, in the order they are chosen. */
export const CLOUDINIT_POSITIONS = ["ide2", "ide0", "ide1", "ide3", ...Array.from({ length: 6 }, (_, n) => `sata${n}`), ...Array.from({ length: 31 }, (_, n) => `scsi${n}`)];

export interface CloudInitDriveRequest {
  connection: string;
  vmid: number;
  /** Storage of a new drive. */
  storage?: string;
  /** Position of a new drive; `ide2`, or the next free one, when omitted. */
  drive?: string;
  /** Take the drive out, with its volume. */
  remove?: boolean;
}

export interface CloudInitDrivePlan extends HardwarePlan {
  method: "POST";
  action: "create" | "remove";
  /** Position, such as `ide2`. */
  drive: string;
  storage: string | null;
  /** Volume that is deleted; null on a new drive. */
  volume: string | null;
}

export interface CloudInitDriveResult extends FollowedTask {
  plan: CloudInitDrivePlan;
  changed: true;
  /** The new drive; null after a removal, or when it could not be read back. */
  drive: CloudInitDrive | null;
  /** The volume is gone. False on a removal that a VM that is on may keep pending until it stops. */
  destroyed: boolean;
  /** Tasks in order: a removal that also deletes an unused disk has two. `upid` is the last one. */
  tasks: FollowedTask[];
}

/** What would be done with the drive. Never writes. */
export async function planCloudInitDrive(transport: ProxmoxTransport, request: CloudInitDriveRequest): Promise<CloudInitDrivePlan> {
  return safely(async () => {
    const { connection, vmid, remove = false } = request;
    const storage = request.storage?.trim() || undefined;
    const asked = request.drive?.trim() || undefined;
    if (storage && remove) throw error.usage("Use --storage or --remove, not both.", { option: "--storage" });
    if (!storage && !remove) throw error.usage("Give --storage or --remove: the storage of a new drive, or the removal of the present one.", { option: "--storage" });
    if (remove && asked) throw error.usage("--drive only goes with --storage: a VM has a single cloud-init drive, and --remove finds it.", { option: "--drive" });

    const { guest, config } = await readVm(transport, connection, vmid);
    const base = { ...planBase(connection, guest), method: "POST" as const, path: `${guestPath(guest)}/config` };
    const waits = isOn(guest) ? [`${label(guest)} is ${guest.status}: the change may stay pending until it stops.`] : [];
    if (!storage) {
      const { id, volume, storage: source } = requireDrive(guest, config);
      return {
        ...base, action: "remove", drive: id, storage: source, volume, params: { delete: id },
        warning: [`The volume ${volume} is deleted. The saved cloud-init fields stay in the configuration, but do not reach the system without a drive.`, ...waits].join(" "),
      };
    }

    const present = cloudInitDriveOf(config);
    if (present) throw error.usage(`${label(guest)} already has a cloud-init drive, ${present.id} (${present.volume}).`, { argument: "vmid" });
    if (asked && !CLOUDINIT_POSITIONS.includes(asked)) throw error.usage(`"${asked}" is not a position of the cloud-init drive. Use ide0 to ide3, sata0 to sata5 or scsi0 to scsi30.`, { option: "--drive" });
    const free = CLOUDINIT_POSITIONS.filter((id) => !(id in config));
    if (asked && !free.includes(asked)) throw error.usage(`"${asked}" is taken on ${label(guest)}. Leave --drive out to use ${free[0] ?? "a free position"}.`, { option: "--drive" });
    const drive = asked ?? free[0];
    if (!drive) throw error.usage(`${label(guest)} has no free position for the cloud-init drive.`, { argument: "vmid" });
    requireStorage(await listStorage(transport, { node: guest.node }), guest.node, storage, "images");
    return { ...base, action: "create", drive, storage, volume: null, params: { [drive]: `${storage}:cloudinit` }, warning: waits[0] ?? null };
  });
}

/** Adds the drive, or takes it out with its volume. */
export async function runCloudInitDrive(transport: ProxmoxTransport, request: CloudInitDriveRequest, options: GuestActionOptions = {}): Promise<CloudInitDriveResult> {
  return withConnectionLock(request.connection, () => safely(async () => {
    const plan = await planCloudInitDrive(transport, request);
    const first = await sendFollowed(transport, plan, options);
    if (plan.action === "create") {
      // The drive is made: a failure to read it does not turn it into an error.
      const config = await readConfig(transport, plan).catch((): GuestConfig => ({}));
      return { plan, changed: true, ...first, drive: cloudInitDriveOf(config), destroyed: false, tasks: [first] };
    }

    const { drive, volume } = plan;
    let unused: string | undefined;
    try {
      // Proxmox deletes the volume of this drive by itself; one that kept it has it as an unused disk.
      unused = unusedDisksOf(await readConfig(transport, plan)).find((d) => d.volume === volume)?.id;
      if (unused === undefined) return { plan, changed: true, ...first, drive: null, destroyed: plan.status === "stopped", tasks: [first] };
      const second = await sendFollowed(transport, { ...plan, params: { delete: unused } }, options);
      return { plan, changed: true, ...first, ...second, drive: null, destroyed: true, tasks: [first, second] };
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      throw new ProxmoxError(e.kind, `${drive} was removed, but the deletion of its volume ${volume}${unused ? `, kept as ${unused},` : ""} was not confirmed: ${e.message}`, { ...e.details, drive, volume });
    }
  }));
}

/* ------------------------------------------------------------------- Image */

export interface CloudInitRegenerateRequest {
  connection: string;
  vmid: number;
}

export interface CloudInitRegeneratePlan extends HardwarePlan {
  method: "PUT";
  drive: string;
  /** Fields that go to the image; null when Proxmox does not tell. */
  pending: string[] | null;
}

export interface CloudInitRegenerateResult {
  plan: CloudInitRegeneratePlan;
  changed: true;
  /** Whether something was waiting for the image; null when Proxmox does not tell. */
  hadPending: boolean | null;
}

/** What would go to the image. Never writes. */
export async function planCloudInitRegenerate(transport: ProxmoxTransport, { connection, vmid }: CloudInitRegenerateRequest): Promise<CloudInitRegeneratePlan> {
  return safely(async () => {
    const { guest, config } = await readVm(transport, connection, vmid);
    const { id: drive } = requireDrive(guest, config);
    const pending = await pendingOf(transport, guest);
    return { ...planBase(connection, guest), drive, pending, warning: isOn(guest) ? `${label(guest)} is ${guest.status}: its system reads the new image at the next start.` : null, ...imageRequest(guest) };
  });
}

/** Makes the image again, also without a pending change. */
export async function runCloudInitRegenerate(transport: ProxmoxTransport, request: CloudInitRegenerateRequest): Promise<CloudInitRegenerateResult> {
  return withConnectionLock(request.connection, () => safely(async () => {
    const plan = await planCloudInitRegenerate(transport, request);
    await sendInstant(transport, plan);
    return { plan, changed: true, hadPending: plan.pending && plan.pending.length > 0 };
  }));
}

export const CLOUDINIT_DUMP_TYPES = ["user", "network", "meta"] as const;
export type CloudInitDumpType = (typeof CLOUDINIT_DUMP_TYPES)[number];

export interface CloudInitDump {
  type: CloudInitDumpType;
  /** With every password masked. */
  text: string;
}

/** The configuration that Proxmox generates for the VM. */
export async function dumpCloudInit(transport: ProxmoxTransport, connection: string, vmid: number, type: CloudInitDumpType = "user"): Promise<CloudInitDump> {
  return safely(async () => {
    const guest = await findGuest(transport, connection, vmid);
    onlyVm(guest);
    requireReachable(guest);
    const path = `${guestPath(guest)}/cloudinit/dump`;
    const text = await transport.request<unknown>("GET", path, { type });
    if (typeof text !== "string") throw new ProxmoxError("unexpected-response", `Proxmox answered ${path} in an unexpected format.`, { path });
    return { type, text: maskSecrets(text) };
  });
}
