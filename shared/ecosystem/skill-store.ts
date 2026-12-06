import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { writeJsonAtomic } from "../state/store.ts";
import type { CatalogSkill } from "./catalog.ts";

export type SkillState = "available" | "external" | "installed" | "outdated" | "modified";
type Receipt = { schema: 1; id: string; path: string; revision: string; source: string; hash: string; agents: string[] };
type Inspection = { status: SkillState; generation?: string; receipt?: Receipt };
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });

export function checkParents(base: string, folder: string): void {
  let cursor = base;
  for (const part of relative(base, folder).split(/[\\/]/).filter(Boolean)) {
    if (part === "..") throw error.config("The skill destination escapes the selected root.");
    cursor = join(cursor, part);
    const entry = stat(cursor);
    if (entry && !entry.isDirectory()) throw error.config(`Check the existing directory or link at ${cursor}.`);
  }
}

function treeHash(root: string): string {
  const hash = createHash("sha256");
  function visit(folder: string): void {
    for (const name of readdirSync(folder).sort()) {
      const path = join(folder, name);
      const entry = lstatSync(path);
      const key = relative(root, path).split("\\").join("/");
      if (entry.isDirectory()) {
        hash.update(JSON.stringify(["d", key]));
        visit(path);
      } else if (entry.isFile() && entry.nlink === 1) {
        const contents = createHash("sha256").update(readFileSync(path)).digest("hex");
        hash.update(JSON.stringify(["f", key, entry.mode & 0o111, contents]));
      } else throw error.config(`Unsupported file type in skill: ${key}.`);
    }
  }
  if (!lstatSync(root).isDirectory() || !stat(join(root, "SKILL.md"))?.isFile()) throw error.config("The skill copy must contain SKILL.md.");
  visit(root);
  return hash.digest("hex");
}

export interface SkillDestination { base: string; path: string; store: string; agent: string }

/** Ownership follows the physical destination, shared across universal agents. */
export function inspectSkill(target: SkillDestination, skill: CatalogSkill): Inspection {
  checkParents(target.base, dirname(target.path));
  const entry = stat(target.path);
  if (!entry) return { status: "available" };
  if (!entry.isSymbolicLink()) return { status: "external" };
  const link = resolve(dirname(target.path), readlinkSync(target.path));
  const generation = dirname(link);
  if (basename(link) !== "payload" || dirname(generation) !== target.store || !/^rev-[a-zA-Z0-9]+$/.test(basename(generation))) return { status: "external" };
  try {
    if (!stat(generation)?.isDirectory()) return { status: "modified" };
    const receipt = JSON.parse(readFileSync(join(generation, "receipt.json"), "utf8"));
    if (!Array.isArray(receipt.agents) || !receipt.agents.length || receipt.schema !== 1 || receipt.path !== target.path || receipt.id !== skill.id || receipt.source !== skill.source || receipt.hash !== treeHash(link)) return { status: "modified" };
    return { status: skill.revision === receipt.revision ? "installed" : "outdated", generation, receipt };
  } catch {
    return { status: "modified" };
  }
}

export type FetchSkill = (skill: CatalogSkill, payload: string) => Promise<void>;

export async function changeSkill(target: SkillDestination, skill: CatalogSkill, action: "install" | "update" | "remove", fetch: FetchSkill): Promise<void> {
  mkdirSync(target.store, { recursive: true, mode: 0o700 });
  const lock = join(target.store, "lock");
  try { writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 }); }
  catch (cause) {
    if ((cause as NodeJS.ErrnoException).code !== "EEXIST") throw cause;
    throw new AppError(ExitCode.LOCKED, `Another run reserved ${target.path}. Check the PID in ${lock}.`);
  }
  let staged: string | undefined;
  let pendingLink: string | undefined;
  try {
    const before = inspectSkill(target, skill);
    if (before.status === "external" || before.status === "modified") throw error.config(`The ${before.status} copy was preserved at ${target.path}.`);
    const agents = before.receipt?.agents ?? [];
    const claimed = agents.includes(target.agent);
    if (action === "remove") {
      if (!claimed || !before.generation) return;
      if (agents.length > 1) {
        writeJsonAtomic(join(before.generation, "receipt.json"), { ...before.receipt, agents: agents.filter(a => a !== target.agent) });
      } else {
        unlinkSync(target.path);
        rmSync(before.generation, { recursive: true });
      }
      return;
    }
    if (action === "update" && !claimed) return;
    const owners = claimed ? agents : [...agents, target.agent];
    if (before.status === "installed" && before.generation) {
      if (!claimed) writeJsonAtomic(join(before.generation, "receipt.json"), { ...before.receipt, agents: owners });
      return;
    }
    staged = mkdtempSync(join(target.store, "rev-"));
    const payload = join(staged, "payload");
    await fetch(skill, payload);
    const hash = treeHash(payload);
    const manifestHash = createHash("sha256").update(readFileSync(join(payload, "SKILL.md"))).digest("hex");
    if (manifestHash !== skill.manifestHash) throw error.config("The SKILL.md SHA-256 differs from the catalog.");
    const receipt = { schema: 1, id: skill.id, source: skill.source, revision: skill.revision, path: target.path, hash, agents: owners };
    writeFileSync(join(staged, "receipt.json"), JSON.stringify(receipt), { mode: 0o600 });
    const latest = inspectSkill(target, skill);
    if (before.status !== latest.status || latest.generation !== before.generation) throw error.config("The destination changed during installation.");
    mkdirSync(dirname(target.path), { recursive: true });
    if (before.generation) {

      const nextLink = `${target.path}.${basename(staged)}`;
      symlinkSync(payload, nextLink, "junction");
      pendingLink = nextLink;
      if (process.platform === "win32") {
        // NTFS cannot replace junctions with rename; retain the old pointer for recovery.

        const backup = join(before.generation, "previous-link");
        if (stat(backup)) throw error.config(`Check the pending recovery at ${backup}.`);
        renameSync(target.path, backup);
        try { renameSync(pendingLink, target.path); }
        catch (cause) {
          if (stat(target.path)) throw error.config(`The destination changed. The previous junction was preserved at ${backup}.`);
          renameSync(backup, target.path);
          throw cause;
        }
      } else renameSync(pendingLink, target.path);
      pendingLink = undefined;
    } else symlinkSync(payload, target.path, "junction");
    staged = undefined;
    if (before.generation) rmSync(before.generation, { recursive: true });
  } finally {
    if (pendingLink && stat(pendingLink)?.isSymbolicLink()) unlinkSync(pendingLink);
    if (staged) rmSync(staged, { recursive: true, force: true });
    unlinkSync(lock);
  }
}
