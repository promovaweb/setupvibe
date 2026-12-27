/**
 * The physical disks and the pools of Proxmox in the web (spec 0105): what a
 * disk takes in its state, the rules of the form, the requests and what a plan
 * says. A path such as `/dev/sdb` may be of another disk after a restart, so
 * every write carries the serial number the page showed, one for each disk and
 * in their order. The service has the last word: here the rules only spare a
 * trip to it. Its warnings come in English: the known ones are said in the
 * language of the page, and another one stays as it came.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { api } from "../../lib/api.ts";
import type { OperationRequest, OperationView, ProxmoxConnection, ProxmoxDisk, ProxmoxDiskIdentity, ProxmoxDiskPool, ProxmoxDiskPoolKind } from "../../lib/types.ts";
import { disksMessages } from "./disks-messages.ts";
import type { Translate } from "./network.ts";

addWebMessages(disksMessages);

/** The four reads of the section; the stories give their own. */
export interface ReadDisks {
  disks: typeof api.proxmoxDisks;
  disk: typeof api.proxmoxDisk;
  pools: typeof api.proxmoxDiskPools;
  pool: typeof api.proxmoxDiskPool;
}
/** Nodes of the server and the names its storages already have. */
export type DiskPlaces = Pick<ProxmoxConnection, "nodes" | "storage">;

export const POOL_KINDS = ["lvm", "lvmthin", "zfs", "directory"] as const satisfies readonly ProxmoxDiskPoolKind[];
export const RAID_LEVELS = ["single", "mirror", "raid10", "raidz", "raidz2", "raidz3"] as const;
export type RaidLevel = (typeof RAID_LEVELS)[number];
export const COMPRESSIONS = ["on", "off", "lz4", "zstd", "gzip", "lzjb", "zle"] as const;
export const ASHIFTS = [9, 10, 11, 12, 13, 14, 15, 16] as const;
export const FILESYSTEMS = ["ext4", "xfs"] as const;
const RAID_MINIMUM: Record<RaidLevel, number> = { single: 1, mirror: 2, raid10: 4, raidz: 3, raidz2: 4, raidz3: 5 };

export const diskKey = (connection: string, { node, path }: Pick<ProxmoxDisk, "node" | "path">) => `${connection}/${node}${path}`;
export const poolKey = (connection: string, { node, kind, volumeGroup, name }: Pick<ProxmoxDiskPool, "node" | "kind" | "volumeGroup" | "name">) => [connection, node, kind, ...(volumeGroup ? [volumeGroup] : []), name].join("/");
export const ownerText = ({ kind, name }: Pick<ProxmoxDiskPool, "kind" | "name">, t: Translate) => t(`pve.dk.owner.${kind}`, { name });

/* ------------------------------------------------------------------ State */

export const usageText = (disk: ProxmoxDisk, t: Translate) => (disk.pool ? ownerText(disk.pool, t) : disk.unused ? t("pve.dk.free") : (disk.used ?? t("pve.dk.inUse")));
export const healthTone = (healthy: boolean | null): Tone => (healthy === null ? "off" : healthy ? "ok" : "error");
export const healthText = (healthy: boolean | null, t: Translate) => t(healthy === null ? "pve.dk.untold" : healthy ? "pve.dk.good" : "pve.dk.bad");
/** The service asks for attention from 90%; from 75% the disk is worth watching. */
export const wearTone = ({ wearoutUsedPercent: used, attention }: Pick<ProxmoxDisk, "wearoutUsedPercent" | "attention">): Tone => (used === null ? "off" : attention.includes("wearout") ? "error" : used >= 75 ? "warn" : "ok");

export interface Block {
  key: string;
  values?: Record<string, string>;
}
/** Who has the disk, when Proxmox would take neither a GPT nor a wipe. */
function owned(disk: ProxmoxDisk, t: Translate): Block | undefined {
  if (disk.system) return { key: "pve.dk.why.system" };
  if (disk.pool) return { key: "pve.dk.why.pool", values: { owner: ownerText(disk.pool, t) } };
  if (disk.mounted || disk.partitions.some((partition) => partition.mounted)) return { key: "pve.dk.why.mounted" };
  if (/ceph|linux_raid_member|device ?mapper/i.test(disk.used ?? "")) return { key: "pve.dk.why.used", values: { use: disk.used! } };
  return undefined;
}
/** Why the disk takes no wipe; undefined when it does. What an old use left is what a wipe is for. */
export const wipeBlock = owned;
export function initBlock(disk: ProxmoxDisk, t: Translate): Block | undefined {
  const owner = owned(disk, t);
  if (owner) return owner;
  if (!disk.unused) return { key: "pve.dk.why.leftover", values: { use: disk.used ?? t("pve.dk.partitions").toLowerCase() } };
  return disk.gpt ? { key: "pve.dk.why.gpt" } : undefined;
}

/* --------------------------------------------------------------- New pool */

export interface PoolValues {
  node: string;
  kind: ProxmoxDiskPoolKind;
  name: string;
  /** Paths, in the order they were chosen. */
  devices: readonly string[];
  addStorage: boolean;
  raid: RaidLevel;
  compression: string;
  ashift: number;
  filesystem: string;
}
export const newPool = (node: string): PoolValues => ({ node, kind: "lvmthin", name: "", devices: [], addStorage: true, raid: "mirror", compression: "on", ashift: 12, filesystem: "ext4" });
export type PoolErrors = Partial<Record<"name" | "devices" | "raid", { key: string; values?: Record<string, string | number> }>>;

/** The disks a new pool may take on a node; never one of the system. */
export const freeDisks = (disks: readonly ProxmoxDisk[], node: string) => disks.filter((disk) => disk.node === node && disk.unused && !disk.system);

export function validatePool({ kind, name, devices, raid }: PoolValues, taken: readonly string[], t: Translate): PoolErrors {
  const errors: PoolErrors = {};
  if (!/^[a-z][a-z0-9\-_.]*[a-z0-9]$/i.test(name)) errors.name = { key: "pve.dk.e.name" };
  else if (kind === "zfs" && /^(?:mirror|raidz|draid|spare)|^log$/.test(name)) errors.name = { key: "pve.dk.e.reserved" };
  else if (taken.includes(name)) errors.name = { key: "pve.dk.e.taken" };
  if (!devices.length) errors.devices = { key: "pve.dk.pickHelp" };
  if (kind === "zfs") {
    const n = devices.length;
    const min = RAID_MINIMUM[raid];
    if (n < min) errors.raid = { key: n === 1 ? "pve.dk.e.few" : "pve.dk.e.fewMany", values: { level: t(`pve.dk.level.${raid}`), min, n } };
    else if (raid === "single" && n > 1) errors.raid = { key: "pve.dk.e.one", values: { n } };
    else if (raid === "raid10" && n % 2) errors.raid = { key: "pve.dk.e.odd", values: { n } };
  }
  return errors;
}

/** Usable size of a ZFS pool, by the smallest disk of each group; null while the level does not fit the disks or a size is unknown. */
export function estimateZfs(raid: RaidLevel, sizes: ReadonlyArray<number | null>): number | null {
  const known = sizes.filter((size): size is number => size !== null);
  if (!known.length || known.length !== sizes.length || known.length < RAID_MINIMUM[raid] || (raid === "single" && known.length > 1) || (raid === "raid10" && known.length % 2)) return null;
  const smallest = Math.min(...known);
  if (raid === "single" || raid === "mirror") return smallest;
  // The pairs are made in the order the disks were chosen.
  if (raid === "raid10") return known.reduce((sum, size, index) => (index % 2 ? sum + Math.min(size, known[index - 1]!) : sum), 0);
  return (known.length - { raidz: 1, raidz2: 2, raidz3: 3 }[raid]) * smallest;
}

/* --------------------------------------------------------------- Requests */

const base = (command: string, connection: string, node: string, args: string[], options: Record<string, string | true>): OperationRequest => ({ command: ["proxmox", "disk", ...command.split(" ")], args, options: { connection, node, ...options }, fixed: ["--yes"] });
/** The serial numbers the page showed, in the order of the disks; without one of them the service has nothing to compare. */
const expected = (disks: readonly ProxmoxDiskIdentity[]): Record<string, string> => (disks.every((disk) => disk.serial) ? { "expect-serial": disks.map((disk) => disk.serial).join("\n") } : {});

export const initRequest = (connection: string, disk: ProxmoxDisk) => base("init", connection, disk.node, [disk.path], expected([disk]));
/** The path typed again goes along from the plan on, as both have to be the same request; the page holds the button until it is typed. */
export const wipeRequest = (connection: string, disk: ProxmoxDisk): OperationRequest => ({ ...base("wipe", connection, disk.node, [disk.path], { ...expected([disk]), confirm: disk.path }), fixed: [] });
export function poolCreateRequest(connection: string, { node, kind, name, addStorage, raid, compression, ashift, filesystem }: PoolValues, disks: readonly ProxmoxDisk[]): OperationRequest {
  return base("pool create", connection, node, [name], {
    kind,
    device: disks.map((disk) => disk.path).join("\n"),
    ...expected(disks),
    ...(kind === "zfs" ? { raid, ...(compression === "on" ? {} : { compression }), ...(ashift === 12 ? {} : { ashift: String(ashift) }) } : {}),
    ...(kind === "directory" ? { filesystem } : {}),
    ...(addStorage ? {} : { "no-storage": true as const }),
  });
}
export interface Cleanup {
  config: boolean;
  disks: boolean;
}
export const poolRemoveRequest = (connection: string, { node, kind, name, volumeGroup }: ProxmoxDiskPool, cleanup: Cleanup): OperationRequest => ({
  ...base("pool remove", connection, node, [name], { kind, ...(volumeGroup ? { "volume-group": volumeGroup } : {}), ...(cleanup.config ? { "cleanup-config": true as const } : {}), ...(cleanup.disks ? { "cleanup-disks": true as const } : {}), "confirm-name": name }),
  fixed: [],
});

const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`);
/** The request as the terminal takes it: an option of many values, which travels in lines, is written once for each one. */
export function shownCommand(request: OperationRequest): OperationRequest {
  const entries = Object.entries(request.options ?? {});
  const many = entries.filter(([, value]) => typeof value === "string" && value.includes("\n"));
  if (!many.length) return request;
  return { ...request, options: Object.fromEntries(entries.filter((entry) => !many.includes(entry))), fixed: [...many.flatMap(([name, value]) => (value as string).split("\n").map((one) => `--${name} ${quote(one)}`)), ...(request.fixed ?? [])] };
}
/** What wipes the disk on its node, where the serial number is checked too. */
export const wipeCommand = ({ path, node, serial }: ProxmoxDisk) => ["setupvibe proxmox disk wipe", quote(path), "--node", node, ...(serial ? ["--expect-serial", quote(serial)] : []), "--confirm", quote(path)].join(" ");

/* ------------------------------------------------------------------ Plans */

/** What the plan of each command brings, together. */
export interface DiskPlan {
  node: string;
  warning: string | null;
  disk?: ProxmoxDisk;
  refusal?: string | null;
  kind?: ProxmoxDiskPoolKind;
  name?: string;
  disks?: ProxmoxDiskIdentity[];
  addStorage?: boolean;
  raid?: RaidLevel | null;
  ashift?: number | null;
  compression?: string | null;
  estimatedBytes?: number | null;
  filesystem?: string | null;
  mountPoint?: string | null;
  volumeGroup?: string | null;
  storages?: Array<{ name: string }>;
  cleanupConfig?: boolean;
  cleanupDisks?: boolean;
}
export const diskPlan = (planned: OperationView | undefined) => (planned?.plan?.data as { plan?: DiskPlan } | undefined)?.plan;

const WARNINGS: ReadonlyArray<readonly [pattern: RegExp, key: string, value?: string]> = [
  [/All the data of this disk and its partitions are lost\./, "pve.dk.w.wipe"],
  [/The disks have different sizes: the capacity follows the smallest one\./, "pve.dk.w.sizes"],
  [/All the data of the pool are lost\./, "pve.dk.w.poolLost"],
  [/All the data of the directory are lost\./, "pve.dk.w.directoryLost"],
  [/The directory is unmounted and leaves Proxmox; its data stay on the disk\./, "pve.dk.w.directoryKept"],
  [/After it, (.+?) becomes? empty\./, "pve.dk.w.emptied", "paths"],
  [/It has 1 logical volume, which go with it\./, "pve.dk.w.volume"],
  [/It has (\d+) logical volumes, which go with it\./, "pve.dk.w.volumes", "n"],
  [/It has (\d+) disks? of machines that no longer exist\./, "pve.dk.w.orphans", "n"],
  [/It has (\d+) files?, such as backups and images\./, "pve.dk.w.files", "n"],
  [/What these storages have could not be read: (.+?)\.(?= |$)/, "pve.dk.w.contentNotRead", "names"],
  [/These storages stay defined without their pool: (.+?)\. Take them out with --cleanup-config\./, "pve.dk.w.staying", "names"],
  [/These storages stay defined without their pool: (.+?)\. Take them out with `proxmox storage remove`\./, "pve.dk.w.stayingOther", "names"],
  [/This token does not see every machine \([^)]*\), so a disk given whole to one cannot be told\./, "pve.dk.w.hiddenDisk"],
  [/This token does not see every machine \([^)]*\), so one that uses the pool directly cannot be told\./, "pve.dk.w.hiddenPool"],
  [/Proxmox does not tell which disk it is on\./, "pve.dk.w.noDisk"],
];
/** The warnings of a plan, each in its own sentence. */
export function planNotes(warning: string | null | undefined, t: Translate): string[] {
  let rest = warning ?? "";
  const notes = WARNINGS.flatMap(([pattern, key, value]) => {
    const match = rest.match(pattern);
    if (!match) return [];
    rest = rest.replace(match[0], "");
    return [t(key, value ? { [value]: match[1]! } : undefined)];
  });
  rest = rest.replace(/\s+/g, " ").trim();
  return rest ? [...notes, rest] : notes;
}

/** Why a plan was refused: in the words of the page when it is a known reason, with the machines when they are it. */
export function diskRefusal(message: string | undefined, t: Translate): { text: string | undefined; machines?: string[] } {
  const machines = message?.match(/these machines have disks in it: (.+)\. Move or remove their disks first/)?.[1];
  if (machines) return { text: t("pve.dk.r.machines"), machines: machines.split(/, (?=(?:vm|ct|lxc|qemu) \d)/).map((machine) => machine.replace(/^(\w+) (.+)$/, (_, type: string, rest: string) => t(type === "vm" || type === "qemu" ? "pve.dk.r.vm" : "pve.dk.r.ct", { rest }))) };
  const system = message?.match(/ is of the system of (\S+), or shares a disk with it/);
  if (system) return { text: t("pve.dk.r.system", { node: system[1]! }) };
  const unread = message?.match(/is not removed: the configuration of (.+?) could not be read/);
  if (unread) return { text: t("pve.dk.r.unread", { ids: unread[1]! }) };
  const changed = message?.match(/^(\S+) is not the disk of the plan: expected the serial number (.+), and found (.+?)\. Nothing was sent/);
  if (changed) return { text: t("pve.dk.r.changed", { path: changed[1]!, shown: changed[2]!, found: changed[3]! }) };
  return { text: message };
}
