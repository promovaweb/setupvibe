/**
 * Forms of the pools of Proxmox in the TUI (spec 0105, FR-010): a new pool over
 * unused disks and what goes with one that is removed, with the rules checked
 * before the plan. The command checks everything again: these only keep the
 * form open on the field that has to change.
 *
 * No disk comes chosen. The value of one has its node, because the same path is
 * another disk on each node: a choice never goes along when the node changes.
 */
import { DISK_FILESYSTEMS, DISK_POOL_KINDS, estimateZfs, RAID_MINIMUM, ZFS_COMPRESSIONS, ZFS_RAID_LEVELS, type DiskIdentity, type DiskInfo, type DiskPool, type DiskPoolKind, type ZfsRaidLevel } from "../proxmox/disks.ts";
import { validStorageName } from "../proxmox/storage.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr } from "./i18n.ts";
import { problem } from "./proxmox-create.ts";
import { diskId, diskModel, diskSerial, expectSerials, kindWord, sizeOf, type DisksJob, type DisksRead } from "./proxmox-disks.ts";
import type { FormField, FormItem, FormProblem, FormValues } from "./proxmox-form.ts";
import { clean } from "./virtual-details.ts";

/** What the form of a new pool chooses from; `storages` are the names Proxmox already has. */
export interface PoolForm { connection: string; read: DisksRead; storages: readonly string[] }

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
/** The disks a new pool may take on a node; never one of the system. */
const freeOn = ({ read }: PoolForm, node: string): DiskInfo[] => read.disks.disks.filter((disk) => disk.node === node && disk.unused && !disk.system);
const nodesOf = ({ read }: PoolForm): string[] => [...new Set(read.disks.disks.map((disk) => disk.node))].sort(byName);

/** The narrowest form has this many columns for a disk. */
const ITEM = 62;
/** Another disk at the same path is another value: the choice is not kept for it. */
const valueOf = (disk: DiskInfo): string => `${diskId(disk)}:${disk.serial ?? ""}`.replaceAll(",", " ");
/** A disk in the choice: the model gives its end away before the serial number does. */
function itemOf(disk: DiskInfo): FormItem {
  const parts = (model: string) => [clean(disk.path), model, diskSerial(disk), sizeOf(disk.sizeBytes)].join(" · ");
  const over = parts(diskModel(disk)).length - ITEM;
  const model = diskModel(disk);
  return { value: valueOf(disk), label: parts(over > 0 && model.length > over + 4 ? `${model.slice(0, model.length - over - 1)}…` : model) };
}

const zfs = ({ kind }: FormValues) => kind === "zfs";
/** The chosen disks, in the order of the list, which is the one of both options. */
function chosenIn(form: PoolForm, values: FormValues): DiskInfo[] {
  const ids = ((zfs(values) ? values.disks : values.disk) ?? "").split(",");
  return freeOn(form, values.node ?? "").filter((disk) => ids.includes(valueOf(disk)));
}
const total = (disks: readonly DiskIdentity[]) => disks.reduce((sum, disk) => sum + (disk.sizeBytes ?? 0), 0);

/** Why the level does not fit the disks. */
function levelProblem(level: ZfsRaidLevel, n: number): string | undefined {
  const min = RAID_MINIMUM[level];
  if (n < min) return tr("px.dk.e.few", { level: tr(`px.dk.level.${level}`), min, n });
  if (level === "single" && n > 1) return tr("px.dk.e.one", { n });
  return level === "raid10" && n % 2 ? tr("px.dk.e.odd", { n }) : undefined;
}

/** What the level gives with the chosen disks, or what it still asks for. */
function levelHelp(form: PoolForm, values: FormValues): string {
  const level = (values.raid || "mirror") as ZfsRaidLevel;
  const disks = chosenIn(form, values);
  const about = tr(`px.dk.levelHelp.${level}`);
  if (!disks.length || levelProblem(level, disks.length) || disks.some((disk) => disk.sizeBytes === null)) return about;
  return `${tr("px.dk.capacityOf", { size: formatBytes(estimateZfs(level, disks.map((disk) => disk.sizeBytes!))), total: formatBytes(total(disks)) })} ${about}`;
}

function diskHelp(form: PoolForm, values: FormValues): string {
  if (!freeOn(form, values.node ?? "").length) return tr("px.dk.noneFree", { node: clean(values.node ?? "") });
  const blind = chosenIn(form, values).find((disk) => !disk.serial);
  if (blind) return `! ${tr("px.dk.noCheck", { path: clean(blind.path) })}`;
  return tr("px.dk.pickHelp");
}

export function poolFields(form: PoolForm): FormField[] {
  const items = (values: FormValues) => freeOn(form, values.node ?? "").map(itemOf);
  const yesNo = () => [{ value: "yes", label: tr("px.yes") }, { value: "no", label: tr("px.no") }];
  return [
    { id: "node", label: "px.d.node", help: () => tr("px.dk.nodeHelp"), options: () => (nodesOf(form).length ? nodesOf(form) : [""]).map((name) => ({ value: name, label: clean(name) || "-" })) },
    { id: "kind", label: "px.d.type", help: ({ kind }) => tr(`px.dk.kindHelp.${(kind || "lvmthin") as DiskPoolKind}`), options: () => DISK_POOL_KINDS.map((value) => ({ value, label: kindWord(value) })) },
    { id: "name", label: "px.dk.name", help: () => tr("px.dk.nameHelp"), maxLength: 64 },
    { id: "disk", label: "px.d.disk", help: (values) => diskHelp(form, values), list: items, ask: "px.dk.pick", none: "px.dk.noFree", wide: true, when: (values) => !zfs(values) },
    { id: "disks", label: "px.d.disks", help: (values) => diskHelp(form, values), multi: items, none: "px.dk.noFree", wide: true, when: zfs },
    { id: "raid", label: "px.dk.level", help: (values) => levelHelp(form, values), options: () => ZFS_RAID_LEVELS.map((value) => ({ value, label: tr(`px.dk.level.${value}`) })), when: zfs },
    { id: "compression", label: "px.dk.compression", help: () => tr("px.dk.compressionHelp"), options: () => ZFS_COMPRESSIONS.map((value) => ({ value, label: value })), when: zfs },
    { id: "ashift", label: "px.dk.ashift", help: () => tr("px.dk.ashiftHelp"), options: () => [9, 10, 11, 12, 13, 14, 15, 16].map((n) => ({ value: String(n), label: String(n) })), when: zfs },
    { id: "filesystem", label: "px.dk.filesystem", help: () => tr("px.dk.filesystemHelp"), options: () => DISK_FILESYSTEMS.map((value) => ({ value, label: value })), when: ({ kind }) => kind === "directory" },
    { id: "storage", label: "px.dk.register", help: () => tr("px.dk.registerHelp"), options: yesNo },
  ];
}

/** The node of the selected disk, when it has one to give, or the first one that does. */
export function poolValues(form: PoolForm, node: string): FormValues {
  const nodes = nodesOf(form);
  return { node: [node, ...nodes].find((name) => freeOn(form, name).length) ?? nodes[0] ?? "", kind: "lvmthin", name: "", disk: "", disks: "", raid: "mirror", compression: "on", ashift: "12", filesystem: "ext4", storage: "yes" };
}

export function checkPool(form: PoolForm, values: FormValues): FormProblem | undefined {
  const { node = "", kind, name = "" } = values;
  if (!validStorageName(name)) return problem("name", "px.dk.e.name");
  if (kind === "zfs" && /^(?:mirror|raidz|draid|spare)|^log$/.test(name)) return problem("name", "px.dk.e.reserved");
  const taken = (form.read.pools?.pools ?? []).some((pool) => pool.node === node && (pool.name === name || pool.volumeGroup === name));
  if (taken || form.storages.includes(name)) return problem("name", "px.dk.e.taken");
  const n = chosenIn(form, values).length;
  if (!n) return problem(zfs(values) ? "disks" : "disk", "px.dk.e.noDisk");
  const wrong = zfs(values) ? levelProblem(values.raid as ZfsRaidLevel, n) : undefined;
  return wrong ? { field: "raid", message: wrong } : undefined;
}

export function poolJob(form: PoolForm, values: FormValues): DisksJob {
  const { node = "", name = "", raid = "mirror", compression = "on", ashift = "12", filesystem = "ext4" } = values;
  const kind = values.kind as DiskPoolKind;
  const disks = chosenIn(form, values);
  return {
    kind: "poolCreate", connection: form.connection, name, node, pool: kind,
    options: {
      device: disks.map((disk) => disk.path).join("\n"), ...expectSerials(disks),
      ...(kind === "zfs" ? { raid, ...(compression === "on" ? {} : { compression }), ...(ashift === "12" ? {} : { ashift }) } : {}),
      ...(kind === "directory" ? { filesystem } : {}), ...(values.storage === "no" ? { "no-storage": true } : {}),
    },
  };
}

/* --------------------------------------------------------------- Removal */

export function removalFields(pool: DiskPool): FormField[] {
  const noYes = () => [{ value: "no", label: tr("px.no") }, { value: "yes", label: tr("px.yes") }];
  return [
    // Without a storage over it there is nothing to take out.
    ...(pool.storages?.length ? [{ id: "config", label: "px.dk.takeStorage" as const, help: () => tr("px.dk.takeStorageHelp", { names: pool.storages!.map((s) => clean(s.name)).join(", ") }), options: noYes }] : []),
    { id: "disks", label: "px.dk.eraseDisks", help: () => tr(pool.kind === "directory" ? "px.dk.eraseFolderHelp" : "px.dk.eraseDisksHelp"), options: noYes },
  ];
}
/** A storage without its pool is of no use, so it goes along; what is on the disks stays until the person says otherwise. */
export const removalValues = (): FormValues => ({ config: "yes", disks: "no" });
export const removalJob = (connection: string, pool: DiskPool, values: FormValues): DisksJob => ({ kind: "poolRemove", connection, name: pool.name, pool, cleanup: { config: Boolean(pool.storages?.length) && values.config === "yes", disks: values.disks === "yes" } });
