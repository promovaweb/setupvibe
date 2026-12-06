import { dirname, resolve } from "node:path";
import { z } from "zod";
import { AppError, classifyFsError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { digest } from "../../shared/state/checksum.ts";
import { fsCode, write, read, readLink, cleanParentDirectory, withHome, parentDirectoryExists, type FileData } from "./files.ts";
import { packFiles, components, contentsOf, omarchyPack, pluginId, themeId, type PackFile } from "./manifest.ts";

export type PackAction = "install" | "update" | "remove";
export type PackOptions = {
  home: string;
  components?: readonly string[];
  dryRun?: boolean;
  backupExisting?: boolean;
  available?: (binary: string) => boolean;
};

const limit = 1024 * 1024;
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const fingerprint = z.object({ sha256: hash, mode: z.int().min(0).max(0o777) });
const receipt = z.object({
  schema: z.literal(1), pack: z.literal("promovaweb"), id: z.string(), destination: z.string(),
  original: fingerprint.extend({ base64: z.string() }).nullable(),
  installed: fingerprint.nullable(),
  directoryCreated: z.boolean().optional(),

  pending: fingerprint.nullable().optional(),
}).strict();
type Receipt = z.infer<typeof receipt>;
type Fingerprint = z.infer<typeof fingerprint> | null;

function signature(file: FileData | null): Fingerprint {
  return file && { sha256: digest(file.bytes), mode: file.mode };
}

function equal(a: Fingerprint, b: Fingerprint) {
  return a?.sha256 === b?.sha256 && a?.mode === b?.mode;
}

function receiptPath(item: PackFile) {
  return `.setupvibe/omarchy/packs/promovaweb/${item.id}.json`;
}

function save(fd: number, item: PackFile, record: Receipt) {
  const keep = record.installed || record.pending !== undefined;
  if (!keep && record.directoryCreated && item.exclusiveDirectory) cleanParentDirectory(fd, item.destination);
  write(fd, receiptPath(item), keep ? { bytes: Buffer.from(JSON.stringify(record)), mode: 0o600 } : null);
}

function readReceipt(fd: number, item: PackFile): Receipt | undefined {
  const file = read(fd, receiptPath(item), limit * 2);
  if (!file) return;
  try {
    const r = receipt.parse(JSON.parse(file.bytes.toString("utf8")));
    if (r.id !== item.id || r.destination !== item.destination || file.mode !== 0o600) throw Error();
    if (!r.installed && !r.pending) throw Error();
    if (r.original) {
      const bytes = Buffer.from(r.original.base64, "base64");
      if (bytes.length > limit || bytes.toString("base64") !== r.original.base64 || digest(bytes) !== r.original.sha256) throw Error();
    }
    return r;
  } catch {
    throw error.config(`Check the contents, version and permissions of receipt ${receiptPath(item)}.`);
  }
}

const blockers = ["collision", "divergent", "missing dependency", "in use"] as const;
type Stage = typeof blockers[number] | "create" | "replace with backup" | "update" | "restore" | "delete" | "already installed" | "identical external file" | "outside installed selection";

function stageFor(action: PackAction, reg: Receipt, current: Fingerprint, desired: Fingerprint, backup: boolean): Stage {
  if (reg.installed) {
    if (!equal(current, reg.installed)) return "divergent";
    if (action === "remove") return reg.original ? "restore" : "delete";
    return equal(current, desired) ? "already installed" : "update";
  }
  if (action !== "install") return "outside installed selection";
  if (!current) return "create";
  if (equal(current, desired)) return "identical external file";
  return backup ? "replace with backup" : "collision";
}

function inUse(fd: number, item: PackFile, home: string) {
  const state = ".local/state/omarchy/current";
  if (item.component === "theme") {
    return read(fd, state + "/theme.name", 1024)?.bytes.toString().trim() === themeId;
  }
  if (item.component === "wallpaper") {
    const path = state + "/background";
    const selected = readLink(fd, path);
    const background = components.find(c => c.id === "wallpaper")!.destination;
    return Boolean(selected && resolve(home, dirname(path), selected) === resolve(home, background));
  }
  if (item.component === "plugin") {
    const file = read(fd, ".config/omarchy/shell.json", limit);
    if (!file) return false;

    const contains = (value: unknown): boolean => {
      if (value === pluginId) return true;
      return Boolean(value && typeof value === "object" && Object.values(value).some(contains));
    };
    const config = JSON.parse(file.bytes.toString("utf8"));
    return contains(config.bar) || contains(config.plugins);
  }
  return false;
}

function inspect(fd: number, action: PackAction, item: PackFile, options: PackOptions) {
  const existing = read(fd, item.destination, limit);
  const current = signature(existing);
  const reg: Receipt = readReceipt(fd, item) ?? {
    schema: 1, pack: "promovaweb", id: item.id, destination: item.destination, installed: null, original: null,
  };
  const recover = reg.pending !== undefined;
  if (recover) {
    // An interrupted atomic rename leaves either the complete old or new file.

    if (equal(current, reg.pending ?? reg.original)) reg.installed = reg.pending ?? null;
    else if (!equal(current, reg.installed ?? reg.original)) throw error.config(`File differs during recovery: ${item.destination}`);
    delete reg.pending;
  }
  const desired = { sha256: item.sha256, mode: 0o644 };
  let stage = stageFor(action, reg, current, desired, options.backupExisting === true);
  const available = (options.available ?? (bin => Boolean(Bun.which(bin))))(item.dependency);
  const applies = ["create", "replace with backup", "update"].includes(stage);
  if (applies && !available) stage = "missing dependency";
  if ((applies || stage === "delete" || stage === "restore") && inUse(fd, item, options.home)) stage = "in use";
  const blocked = blockers.some(value => value === stage);
  const step = {
    id: item.component, file: item.id, destination: item.destination, dependency: item.dependency, available, stage, blocked, recover,
    local: current, installed: reg.installed, distributed: desired, receipt: receiptPath(item),
  };
  return { step, existing, current, reg, desired, item, applies };
}

function executeStep(fd: number, inspection: ReturnType<typeof inspect>) {
  const { step, existing, current, reg, desired, item, applies } = inspection;
  if (step.recover) save(fd, item, reg);
  if (!applies && step.stage !== "restore" && step.stage !== "delete") return;
  if (!equal(signature(read(fd, item.destination, limit)), current)) throw error.config(`File changed after planning: ${item.destination}`);
  if (!reg.installed) {
    if (item.exclusiveDirectory && !parentDirectoryExists(fd, item.destination)) reg.directoryCreated = true;
    reg.original = existing && { ...current!, base64: existing.bytes.toString("base64") };
  }
  let next: FileData | null = null;
  if (applies) next = { bytes: Buffer.from(contentsOf(item)), mode: desired.mode };
  else if (reg.original) next = { bytes: Buffer.from(reg.original.base64, "base64"), mode: reg.original.mode };
  // Persist intent and backup before replacing the destination.
  reg.pending = applies ? desired : null;
  save(fd, item, reg);
  write(fd, item.destination, next);
  if (!equal(signature(read(fd, item.destination, limit)), reg.pending ?? reg.original)) {
    throw error.config(`Verification failed at ${item.destination}. The receipt contains the backup.`);
  }
  reg.installed = reg.pending;
  delete reg.pending;
  save(fd, item, reg);
}

export function operateOmarchyPack(action: PackAction, options: PackOptions) {
  if (!["install", "update", "remove"].includes(action)) throw error.usage("Unknown pack action.");
  const ids = options.components;
  if (ids && (!ids.length || ids.some(id => !components.some(item => item.id === id)))) {
    throw error.usage("Available components: " + components.map(c => c.id).join(", "));
  }
  const items = packFiles.filter(item => !ids || ids.includes(item.component));
  try {
    return withHome(options.home, !options.dryRun, fd => {
      const inspections = items.map(item => inspect(fd, action, item, options));
      const steps = inspections.map(l => l.step);
      const blocked = steps.some(p => p.blocked);
      if (!blocked && !options.dryRun) {

        for (const inspection of action === "remove" ? inspections.toReversed() : inspections) executeStep(fd, inspection);
      }
      return { pack: omarchyPack.id, version: omarchyPack.version, action, home: options.home,
        dryRun: options.dryRun === true, blocked, steps };
    });
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (["ENOTDIR", "ELOOP"].includes(fsCode(e) ?? "")) throw error.config("A path component is a link or is not a directory.");
    throw classifyFsError(e, ExitCode.CONFIG, "Access to Omarchy pack files");
  }
}
