/**
 * Physical disks and pools of Proxmox in the TUI (spec 0105, FR-010): how a
 * disk and a pool read in the list and beside it, what keeps an action from a
 * disk, the jobs with the command each one runs, what each plan loses, its
 * lines and its result. The forms are in `proxmox-disks-forms.ts`.
 *
 * The path of a disk may be of another one after a restart. So the model, the
 * serial number and the size go with it everywhere, and every write carries the
 * serial number the screen showed: one for each disk, in the order of the
 * disks. A disk that reports none goes without the check, and its plan says so.
 *
 * The command (`shared/proxmox/disks.ts`) checks everything again. A wipe asks
 * for the path of the disk and the removal of a pool for its name, both typed.
 * Proxmox takes a wipe only from `root@pam` itself: by token its plan has the
 * command to run on the node, and nothing runs from here. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import type { DiskDetail, DiskIdentity, DiskInfo, DiskList, DiskPlan, DiskPool, DiskPoolCreatePlan, DiskPoolDetail, DiskPoolKind, DiskPoolList, DiskPoolRemovalPlan, DiskWipePlan, SmartAttribute, ZfsDevice } from "../proxmox/disks.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure } from "./proxmox-data.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** What goes with a pool that is removed: its storages, and the content of its disks. */
export interface PoolCleanup { config: boolean; disks: boolean }

export type DisksJob = { connection: string; /** The path of the disk or the name of the pool, which is also what is typed to confirm. */ name: string } & (
  | { kind: "diskInit" | "diskWipe"; disk: DiskInfo }
  | { kind: "poolCreate"; node: string; pool: DiskPoolKind; options: Options }
  | { kind: "poolRemove"; pool: DiskPool; cleanup: PoolCleanup }
);

/** Keys: the first one opens the disks (no letter is free, and `'` is typed without Shift); the others only act there. `remove` wipes a disk or removes a pool, whichever is selected. */
export const DISK_KEYS = { panel: "'", init: "i", create: "n", remove: "d", unused: "f", filter: "/" } as const;

/** The two lists of the panel. */
export const DISK_TABS = ["disks", "pools"] as const;
export type DiskTab = (typeof DISK_TABS)[number];

const PATHS: Record<DisksJob["kind"], string[]> = { diskInit: ["disk", "init"], diskWipe: ["disk", "wipe"], poolCreate: ["disk", "pool", "create"], poolRemove: ["disk", "pool", "remove"] };

export const isDisksJob = (job: { kind: string }): job is DisksJob => job.kind in PATHS;
export const disksTitle = (job: DisksJob): string => tr(`px.dk.a.${job.kind}`);
export const disksKeyOf = (job: DisksJob): string => (job.kind === "diskInit" ? DISK_KEYS.init : job.kind === "poolCreate" ? DISK_KEYS.create : DISK_KEYS.remove);

/** Why Proxmox does not take a wipe from this connection. */
const refusalOf = (job: DisksJob, data: unknown): string | null => (job.kind === "diskWipe" ? ((data as DiskWipePlan | undefined)?.refusal ?? null) : null);

/** The path of the disk to wipe or the name of the pool to remove. A plan that does not run from here asks for nothing. */
export const disksTyped = (job: DisksJob, data: unknown): string | undefined => ((job.kind === "diskWipe" && refusalOf(job, data) === null) || job.kind === "poolRemove" ? job.name : undefined);
export const disksTypedText = (job: DisksJob): TextKey => (job.kind === "diskWipe" ? "px.dk.typePath" : "px.typeName");

/** The serial numbers the screen showed, in the order of the disks. Without one of them there is nothing to compare. */
export const expectSerials = (disks: readonly DiskIdentity[]): Options => (disks.length && disks.every((disk) => disk.serial) ? { "expect-serial": disks.map((disk) => disk.serial).join("\n") } : {});

/** The confirmation of a wipe and of a removal goes from the plan on, as both have to be the same request: what runs it here is the text, typed. */
export function disksRequest(job: DisksJob): CommandRequest {
  const path = PATHS[job.kind];
  const { connection } = job;
  switch (job.kind) {
    case "diskInit": return { path, args: [job.disk.path], options: { connection, node: job.disk.node, ...expectSerials([job.disk]), yes: true } };
    case "diskWipe": return { path, args: [job.disk.path], options: { connection, node: job.disk.node, ...expectSerials([job.disk]), confirm: job.disk.path } };
    case "poolCreate": return { path, args: [job.name], options: { connection, node: job.node, kind: job.pool, ...job.options, yes: true } };
    case "poolRemove": {
      const { node, kind, name, volumeGroup } = job.pool;
      return { path, args: [name], options: { connection, node, kind, ...(volumeGroup ? { "volume-group": volumeGroup } : {}), ...(job.cleanup.config ? { "cleanup-config": true } : {}), ...(job.cleanup.disks ? { "cleanup-disks": true } : {}), "confirm-name": name } };
    }
  }
}

/* -------------------------------------------------------------- Failures */

/** What a person can fix, by the words of the command, which writes in English. */
const CAUSES: ReadonlyArray<[RegExp, (found: RegExpMatchArray) => string]> = [
  [/^(\S+) is not the disk of the plan: expected the serial number (.+), and found (.+?)\. Nothing was sent/, ([, path, shown, found]) => tr("px.dk.err.changed", { path: path!, shown: shown!, found: found! })],
  [/changed after the plan\. It was (.+?); now it is (.+?)\. Nothing was sent/, ([, shown, found]) => tr("px.dk.err.changedPlan", { shown: shown!, found: found! })],
  [/these machines have disks in it: (.+)\. Move or remove their disks first/, ([, names]) => `${tr("px.dk.err.machines")} ${names}.`],
  [/given whole to (.+)\. Take the disk from the machine first/, ([, names]) => `${tr("px.dk.err.whole")} ${names}.`],
  [/the configuration of (.+?) could not be read/, ([, ids]) => tr("px.dk.err.unread", { ids: ids! })],
  [/is of the system of (\S+), or shares a disk with it/, ([, node]) => tr("px.dk.err.system", { node: node! })],
  [/does not see every storage, so what uses the pool cannot be told/, () => tr("px.dk.err.storages")],
];

/** `job` is missing on the reads. */
export function disksFailure(failure: Failure, job?: DisksJob): Failure {
  if (failure.kind === "forbidden") return { ...failure, fix: tr(!job ? "px.dk.fix.read" : job.kind === "poolCreate" || job.kind === "poolRemove" ? "px.dk.fix.pool" : "px.dk.fix.disk") };
  for (const [words, say] of CAUSES) {
    const found = failure.message.match(words);
    if (found) return { kind: "disks", message: say(found) };
  }
  return failure;
}

/* ----------------------------------------------------------------- Disks */

/** The disks and the pools of a server. The pools that could not be read take nothing from the disks. */
export interface DisksRead { disks: DiskList; pools?: DiskPoolList; poolsFailure?: Failure }
/** What the detail of a line needs and its list does not bring. */
export interface DisksMore { disk?: DiskDetail; pool?: DiskPoolDetail; notes?: string[] }

export interface Said { text: string; tone: Tone }
type Look = { symbol: string; word: string; tone: Tone };

export const sizeOf = (bytes: number | null): string => (bytes === null ? "-" : formatBytes(bytes));
export const diskId = ({ node, path }: Pick<DiskInfo, "node" | "path">): string => `${node}:${path}`;
export const diskModel = ({ model }: Pick<DiskIdentity, "model">): string => (model ? clean(model) : tr("px.dk.noModel"));
export const diskSerial = ({ serial }: Pick<DiskIdentity, "serial">): string => (serial ? clean(serial) : tr("px.dk.noSerial"));
/** What tells a disk from another, whole: where the path is, so are these. */
export const identityOf = (disk: DiskIdentity): string => [clean(disk.path), diskModel(disk), diskSerial(disk), sizeOf(disk.sizeBytes)].join(" · ");
const typeOf = (disk: DiskInfo) => tr(`px.dk.type.${disk.type}`);
export const ownerOf = ({ kind, name }: Pick<DiskPool, "kind" | "name">): string => tr(`px.dk.owner.${kind}`, { name: clean(name) });

export const diskState = (disk: DiskInfo): Look => disk.system ? { symbol: "◆", word: tr("px.dk.system"), tone: "warn" } : disk.unused ? { symbol: "○", word: tr("px.dk.free"), tone: "ok" } : { symbol: "●", word: tr("px.dk.taken"), tone: "dim" };

/** Percent of its life from which a disk is worth watching; from 90 on the command asks for attention. */
const WORN = 75;
export function wearTone({ wearoutUsedPercent: used, attention }: Pick<DiskInfo, "wearoutUsedPercent" | "attention">): Tone {
  return used === null ? "dim" : attention.includes("wearout") ? "error" : used >= WORN ? "warn" : "ok";
}
const SIGNS = { ok: "✓", warn: "!", error: "✗", dim: "○" };
const signOf = (tone: Tone): string => (tone ? SIGNS[tone] : " ");
const healthLook = (healthy: boolean | null): Look => healthy === null ? { symbol: "○", word: tr("px.dk.untold"), tone: "dim" } : healthy ? { symbol: "✓", word: tr("px.dk.good"), tone: "ok" } : { symbol: "✗", word: tr("px.dk.bad"), tone: "error" };

/** Second line of a disk: what tells it from another one, and its type. */
export const diskParts = (disk: DiskInfo): string[] => [diskModel(disk), diskSerial(disk), sizeOf(disk.sizeBytes), typeOf(disk)];

/** Health, wear and owner, each with its sign. */
export function diskMarks(disk: DiskInfo): Said[] {
  const health = healthLook(disk.healthy);
  const used = disk.wearoutUsedPercent;
  const tone = wearTone(disk);
  return [
    { text: `${health.symbol} ${tr("px.dk.health")} ${health.word}`, tone: health.tone },
    ...(used === null ? [] : [{ text: `${signOf(tone)} ${tr("px.dk.wearOf", { n: used })}`, tone }]),
    ...(disk.pool ? [{ text: ownerOf(disk.pool), tone: "dim" as const }] : !disk.unused && disk.used ? [{ text: clean(disk.used), tone: "dim" as const }] : []),
  ];
}

export const diskMatches = (disk: DiskInfo, text: string): boolean =>
  [disk.path, disk.node, disk.model, disk.serial, disk.vendor, disk.used, disk.pool?.name, typeOf(disk), diskState(disk).word].join(" ").toLowerCase().includes(text.trim().toLowerCase());

/** Who has the disk, when Proxmox would take neither a GPT nor a wipe. */
function owned(disk: DiskInfo): string | undefined {
  if (disk.system) return tr("px.dk.why.system");
  if (disk.pool) return tr("px.dk.why.pool", { owner: ownerOf(disk.pool) });
  if (disk.mounted || disk.partitions.some((partition) => partition.mounted)) return tr("px.dk.why.mounted");
  return /ceph|linux_raid_member|device ?mapper/i.test(disk.used ?? "") ? tr("px.dk.why.used", { use: clean(disk.used!) }) : undefined;
}
/** Why the disk takes no wipe; undefined when it does. What an old use left is what a wipe is for. */
export const wipeRefusal = owned;
/** Why the disk takes no GPT. */
export function initRefusal(disk: DiskInfo): string | undefined {
  const owner = owned(disk);
  if (owner) return owner;
  if (!disk.unused) return tr("px.dk.why.leftover", { use: clean(disk.used ?? tr("px.dk.partitions").toLowerCase()) });
  return disk.gpt ? tr("px.dk.why.gpt") : undefined;
}

export function diskLines(disk: DiskInfo): Line[] {
  const state = diskState(disk);
  const health = healthLook(disk.healthy);
  return [
    { label: "px.d.state", value: `${state.symbol} ${state.word}`, tone: state.tone },
    ...(disk.pool ? [{ label: "px.dk.usedBy" as const, value: ownerOf(disk.pool) }] : disk.used ? [{ label: "px.dk.usedBy" as const, value: clean(disk.used) }] : []),
    { label: "px.dk.model", value: diskModel(disk) },
    { label: "px.dk.serial", value: diskSerial(disk), ...(disk.serial ? {} : { tone: "warn" as const }) },
    { label: "px.d.size", value: sizeOf(disk.sizeBytes) }, { label: "px.d.type", value: typeOf(disk) }, { label: "px.d.node", value: clean(disk.node) },
    ...(disk.vendor ? [{ label: "px.dk.vendor" as const, value: clean(disk.vendor) }] : []),
    ...(disk.byId ? [{ label: "px.dk.byId" as const, value: clean(disk.byId) }] : []),
    { label: "px.dk.gpt", value: tr(disk.gpt ? "px.yes" : "px.no") },
    { label: "px.dk.healthLabel", value: `${health.symbol} ${health.word}${disk.health ? ` · ${clean(disk.health)}` : ""}`, tone: health.tone },
  ];
}

export const partitionText = ({ path, sizeBytes, used, mounted }: DiskInfo["partitions"][number]): string => [clean(path), sizeOf(sizeBytes), used ? clean(used) : "-", ...(mounted ? [tr("px.dk.mounted")] : [])].join(" · ");
/** What the disk asks for, in words. */
export const diskAdvice = (disk: DiskInfo): string[] => disk.attention.map((what) => tr(`px.dk.replace.${what}`));

/** The attributes of SMART in columns that fit `width`: the raw value and the name give their room away last. */
export function smartTable(attributes: readonly SmartAttribute[], width: number): { head: string; rows: Said[] } {
  const cell = (value: number | null) => String(value ?? "-");
  const heads = [tr("px.dk.value"), tr("px.dk.worst"), tr("px.dk.limit")];
  const numbers = attributes.map((item) => [cell(item.value), cell(item.worst), cell(item.threshold)]);
  const widths = heads.map((head, i) => Math.max(head.length, ...numbers.map((row) => row[i]!.length)));
  const raw = Math.min(14, Math.max(tr("px.dk.raw").length, ...attributes.map((item) => (item.raw ?? "-").length)));
  const name = Math.max(10, Math.min(Math.max(0, ...attributes.map((item) => item.name.length)), width - widths.reduce((sum, w) => sum + w + 1, 0) - raw - 3));
  const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);
  const row = (sign: string, title: string, values: string[], last: string) => `${sign} ${cut(title, name).padEnd(name)} ${values.map((value, i) => value.padStart(widths[i]!)).join(" ")} ${cut(last, raw)}`;
  return {
    head: row(" ", tr("px.dk.attribute"), heads, tr("px.dk.raw")),
    rows: attributes.map((item, i) => ({ text: row(item.failed ? "✗" : "✓", clean(item.name), numbers[i]!, clean(item.raw ?? "-")), tone: item.failed ? "error" : undefined })),
  };
}

/* ----------------------------------------------------------------- Pools */

export const poolId = ({ node, kind, volumeGroup, name }: Pick<DiskPool, "node" | "kind" | "volumeGroup" | "name">): string => [node, kind, volumeGroup ?? "", name].join(":");
export const kindWord = (kind: DiskPoolKind): string => tr(`px.dk.kind.${kind}`);

/** Only ZFS tells how it is: the others only have the sign of the system. */
export function poolState(pool: DiskPool): Look {
  if (pool.healthy === false) return { symbol: "✗", word: tr("px.dk.sick", { state: clean(pool.health ?? "-") }), tone: "error" };
  if (pool.system) return { symbol: "◆", word: tr("px.dk.system"), tone: "warn" };
  return pool.healthy ? { symbol: "✓", word: tr("px.dk.healthy"), tone: "ok" } : { symbol: "●", word: tr("px.dk.active"), tone: "dim" };
}

const storagesText = ({ storages }: DiskPool): string => storages === null ? tr("px.dk.storageUnread") : storages.length ? tr("px.dk.storageOf", { names: storages.map((storage) => clean(storage.name)).join(", ") }) : tr("px.dk.noStorage");
export const poolParts = (pool: DiskPool): string[] => [kindWord(pool.kind), clean(pool.node), storagesText(pool)];
/** What is free, for the meter; undefined when Proxmox does not tell it. */
export const poolFree = ({ sizeBytes, freeBytes }: DiskPool): { free: number; size: number } | undefined => (sizeBytes === null || freeBytes === null || sizeBytes <= 0 ? undefined : { free: freeBytes, size: sizeBytes });
export const freeText = (pool: DiskPool): string => { const found = poolFree(pool); return found ? tr("px.dk.freeOf", { free: formatBytes(found.free), total: formatBytes(found.size) }) : tr("px.unmeasured"); };
export const poolMatches = (pool: DiskPool, text: string): boolean =>
  [pool.name, pool.node, kindWord(pool.kind), pool.volumeGroup, pool.health, ...pool.disks.map((disk) => `${disk.path} ${disk.serial}`), ...(pool.storages ?? []).map((s) => s.name)].join(" ").toLowerCase().includes(text.trim().toLowerCase());

export const poolRefusal = (pool: DiskPool): string | undefined => (pool.system ? tr("px.dk.why.systemPool") : undefined);

export function poolLines(pool: DiskPool): Line[] {
  const state = poolState(pool);
  return [
    { label: "px.d.state", value: `${state.symbol} ${state.word}`, tone: state.tone },
    { label: "px.d.type", value: kindWord(pool.kind) }, { label: "px.d.node", value: clean(pool.node) },
    ...(pool.volumeGroup ? [{ label: "px.dk.group" as const, value: clean(pool.volumeGroup) }] : []),
    { label: "px.dk.freeLabel", value: freeText(pool) },
    { label: "px.cl.storage", value: pool.storages === null ? tr("px.dk.storageUnread") : pool.storages.map((s) => clean(s.name)).join(", ") || tr("px.dk.noStorage") },
    ...(pool.logicalVolumes === null ? [] : [{ label: "px.dk.volumes" as const, value: String(pool.logicalVolumes) }]),
    ...(pool.mountPoint ? [{ label: "px.dk.poolFolder" as const, value: clean(pool.mountPoint) }] : []),
    ...(pool.filesystem ? [{ label: "px.dk.filesystem" as const, value: clean(pool.filesystem) }] : []),
    ...disksLines(pool.disks),
  ];
}

/** One line for each disk, each one whole. */
const disksLines = (disks: readonly DiskIdentity[]): Line[] => disks.map((disk, i): Line => ({ label: i ? (" " as TextKey) : disks.length > 1 ? "px.d.disks" : "px.d.disk", value: identityOf(disk) }));

const DEVICE_TONES: Record<string, Tone> = { ONLINE: "ok", AVAIL: "ok", INUSE: "ok", DEGRADED: "warn" };
/** The devices of ZFS as a tree, with their errors of read, write and checksum. */
export function deviceRows(devices: readonly ZfsDevice[], depth = 0): Said[] {
  return devices.flatMap((device) => {
    const errors = [device.read, device.write, device.checksum];
    // A group such as the one of the spares has no state of its own.
    const tone: Tone = device.state === null ? "dim" : DEVICE_TONES[device.state] ?? "error";
    const counted = errors.some((n) => n !== null) ? ` · ${errors.map((n) => n ?? "-").join(" · ")}` : "";
    return [{ text: `${"  ".repeat(depth)}${signOf(tone)} ${clean(device.name)}${device.state ? ` ${clean(device.state)}${counted}` : ""}${device.message ? ` · ${clean(device.message)}` : ""}`, tone }, ...deviceRows(device.children, depth + 1)];
  });
}

/* -------------------------------------------------------- Plan and result */

/** The warnings of the command, which writes them in English; another one stays as it came. */
const WARNINGS: ReadonlyArray<readonly [words: RegExp, key: TextKey, value?: string]> = [
  [/All the data of this disk and its partitions are lost\./, "px.dk.w.wipe"],
  [/The disks have different sizes: the capacity follows the smallest one\./, "px.dk.w.sizes"],
  [/All the data of the pool are lost\./, "px.dk.w.poolLost"],
  [/All the data of the directory are lost\./, "px.dk.w.folderLost"],
  [/The directory is unmounted and leaves Proxmox; its data stay on the disk\./, "px.dk.w.folderKept"],
  [/After it, (.+?) becomes? empty\./, "px.dk.w.emptied", "paths"],
  [/It has (\d+) logical volumes?, which go with it\./, "px.dk.w.volumes", "n"],
  [/It has (\d+) disks? of machines that no longer exist\./, "px.dk.w.orphans", "n"],
  [/It has (\d+) files?, such as backups and images\./, "px.dk.w.files", "n"],
  [/What these storages have could not be read: (.+?)\.(?= |$)/, "px.dk.w.unread", "names"],
  [/These storages stay defined without their pool: (.+?)\. Take them out with --cleanup-config\./, "px.dk.w.staying", "names"],
  [/These storages stay defined without their pool: (.+?)\. Take them out with `proxmox storage remove`\./, "px.dk.w.stayingOther", "names"],
  [/This token does not see every machine \([^)]*\), so a disk given whole to one cannot be told\./, "px.dk.w.hiddenDisk"],
  [/This token does not see every machine \([^)]*\), so one that uses the pool directly cannot be told\./, "px.dk.w.hiddenPool"],
  [/Proxmox does not tell which disk it is on\./, "px.dk.w.noDisk"],
];

function warnings(text: string | null | undefined): string[] {
  let rest = text ?? "";
  const known = WARNINGS.flatMap(([words, key, value]) => {
    const found = rest.match(words);
    if (!found) return [];
    rest = rest.replace(found[0], "");
    return [tr(key, value ? { [value]: clean(found[1]!) } : {})];
  });
  rest = rest.replace(/\s+/g, " ").trim();
  return rest ? [...known, clean(rest)] : known;
}

/** Disks of a job whose plan does not check them by the serial number. */
function unchecked(job: DisksJob, data: unknown): string[] {
  if (job.kind === "poolRemove") return [];
  const disks: DiskIdentity[] = job.kind === "poolCreate" ? (data as DiskPoolCreatePlan).disks : [job.disk];
  return disks.filter((disk) => !disk.serial).map((disk) => tr("px.dk.noCheck", { path: clean(disk.path) }));
}

/** What comes before the confirmation: `!` for what the change costs. */
export function disksNotes(job: DisksJob, data: unknown): string[] {
  const { warning } = data as { warning: string | null };
  // The disk comes whole before what confirms it, so that a short terminal has both on the screen.
  const which = job.kind === "diskInit" || job.kind === "diskWipe" ? [identityOf((data as DiskPlan).disk)] : [];
  const said = [...which, ...[...unchecked(job, data), ...(job.kind === "poolCreate" ? [tr("px.dk.erases")] : []), ...warnings(warning)].map((text) => `! ${text}`)];
  return job.kind === "diskInit" ? [...said, tr("px.dk.initBody")] : said;
}

/** What a wipe by token shows in the place of the confirmation: why, and the command to run on the node, where the serial number is checked too. */
export function disksManual(job: { kind: string }, data: unknown): { why: string; node: string; command: string } | undefined {
  if (!isDisksJob(job) || job.kind !== "diskWipe" || refusalOf(job, data) === null) return undefined;
  const { path, node, serial } = job.disk;
  const quoted = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`);
  return { why: tr("px.dk.rootOnly"), node: tr("px.fl.onNode", { node: clean(node) }), command: ["setupvibe proxmox disk wipe", quoted(path), "--node", node, ...(serial ? ["--expect-serial", quoted(serial)] : []), "--confirm", quoted(path)].join(" ") };
}

export function disksPlanLines(job: DisksJob, data: unknown): Line[] {
  switch (job.kind) {
    case "diskInit": case "diskWipe": {
      const { disk } = data as DiskPlan;
      return [
        { label: "px.d.disk", value: clean(disk.path) }, { label: "px.dk.model", value: diskModel(disk) }, { label: "px.dk.serial", value: diskSerial(disk), ...(disk.serial ? {} : { tone: "warn" as const }) }, { label: "px.d.size", value: sizeOf(disk.sizeBytes) },
        { label: "px.d.type", value: typeOf(disk) }, { label: "px.d.node", value: clean(disk.node) },
        ...disk.partitions.map((partition, i): Line => ({ label: i ? (" " as TextKey) : "px.dk.partitions", value: partitionText(partition) })),
      ];
    }
    case "poolCreate": {
      const plan = data as DiskPoolCreatePlan;
      return [
        { label: "px.d.type", value: kindWord(plan.kind) }, { label: "px.d.node", value: clean(plan.node) }, ...disksLines(plan.disks),
        ...(plan.raid === null ? [] : [{ label: "px.dk.level" as const, value: tr(`px.dk.level.${plan.raid}`) }, { label: "px.dk.capacity" as const, value: plan.estimatedBytes === null ? "-" : tr("px.dk.about", { size: formatBytes(plan.estimatedBytes) }) }]),
        ...(plan.compression === null ? [] : [{ label: "px.dk.compression" as const, value: plan.compression }]), ...(plan.ashift === null ? [] : [{ label: "px.dk.ashift" as const, value: String(plan.ashift) }]),
        ...(plan.filesystem === null ? [] : [{ label: "px.dk.filesystem" as const, value: plan.filesystem }]), ...(plan.mountPoint === null ? [] : [{ label: "px.dk.poolFolder" as const, value: clean(plan.mountPoint) }]),
        { label: "px.cl.storage", value: plan.addStorage ? clean(plan.name) : tr("px.dk.notRegistered") },
      ];
    }
    case "poolRemove": {
      const plan = data as DiskPoolRemovalPlan;
      return [
        { label: "px.d.type", value: kindWord(plan.kind) }, ...(plan.volumeGroup ? [{ label: "px.dk.group" as const, value: clean(plan.volumeGroup) }] : []), { label: "px.d.node", value: clean(plan.node) }, ...disksLines(plan.disks),
        { label: "px.cl.storage", value: plan.storages.length ? `${plan.storages.map((s) => clean(s.name)).join(", ")} · ${tr(plan.cleanupConfig ? "px.dk.goes" : "px.dk.stays")}` : tr("px.dk.noStorage") },
        { label: "px.dk.content", value: tr(plan.cleanupDisks ? "px.dk.erased" : "px.dk.keptDisks") },
      ];
    }
  }
}

export const disksSteps = (): TextKey[] => ["px.step.request", "px.step.task"];
export const disksResult = (job: DisksJob): string => tr(`px.dk.done.${job.kind}`, { name: clean(job.name) });
/** The line to select after a change: the pool that was just made. */
export const poolMade = (job: DisksJob): string | undefined => (job.kind === "poolCreate" ? poolId({ node: job.node, kind: job.pool, volumeGroup: job.pool === "lvmthin" ? job.name : null, name: job.name }) : undefined);
