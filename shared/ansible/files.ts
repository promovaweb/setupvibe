/**
 * Safe reading and writing of the files of an Ansible project (spec 0109,
 * NFR-003).
 *
 * Every write goes through a plan with the difference and `applyFileChanges`:
 * it refuses when a file changed since the plan, writes a temporary file
 * beside the target and renames it, keeps the permissions, runs the check the
 * caller gives and puts everything back when it fails. No path leaves the
 * real folder of the project, not even through a link.
 */
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, chownSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { AppError, classifyFsError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";

/** True when `path` is `root` or something under it. Both are real paths. */
export function isInside(root: string, path: string): boolean {
  return path === root || path.startsWith(root.endsWith(sep) ? root : root + sep);
}

/**
 * Real path of a file of the project, which may not exist yet. Refuses a path
 * that leaves the folder, by `..` or by a link in any part of it.
 */
export function projectPath(root: string, path: string): string {
  const refuse = () => error.usage(`${path} is outside the project.`, { path, reason: "outside" });
  const base = realpathSync(root);
  const wanted = resolve(base, path);
  if (!isInside(base, wanted)) throw refuse();
  // The deepest part that exists decides where the rest would be created.
  const missing: string[] = [];
  let current = wanted;
  for (;;) {
    let present = true;
    try {
      lstatSync(current);
    } catch {
      present = false;
    }
    if (present) break;
    missing.unshift(basename(current));
    current = dirname(current);
  }
  let real: string;
  try {
    real = realpathSync(current);
  } catch {
    // A link to nowhere: writing through it would create a file at its target.
    throw refuse();
  }
  if (!isInside(base, real)) throw refuse();
  return join(real, ...missing);
}

/** Text of a file of the project, or undefined when it does not exist. */
export function readProjectFile(root: string, path: string): string | undefined {
  const real = projectPath(root, path);
  if (!existsSync(real)) return undefined;
  let bytes: Buffer;
  try {
    bytes = readFileSync(real);
  } catch (e) {
    throw classifyFsError(e, ExitCode.CONFIG, `Failed to read ${path}`);
  }
  const text = bytes.toString("utf8");
  // Another encoding would come back changed on the way to the disk.
  if (!Buffer.from(text).equals(bytes)) throw error.config(`${path} is not UTF-8 text.`, { path, reason: "encoding" });
  return text;
}

/* -------------------------------------------------------------- Difference */

const CONTEXT_LINES = 2;

interface DiffLine {
  kind: " " | "-" | "+";
  text: string;
}

function diffLines(before: string[], after: string[]): DiffLine[] {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let endBefore = before.length;
  let endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) { endBefore--; endAfter--; }
  const a = before.slice(start, endBefore);
  const b = after.slice(start, endAfter);
  const middle: DiffLine[] = [];
  if (a.length * b.length > 4_000_000) {
    middle.push(...a.map((text): DiffLine => ({ kind: "-", text })), ...b.map((text): DiffLine => ({ kind: "+", text })));
  } else {
    // Longest common subsequence: the edits of this module are small, and so is this table.
    const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    for (let i = 0, j = 0; i < a.length || j < b.length;) {
      if (i < a.length && j < b.length && a[i] === b[j]) { middle.push({ kind: " ", text: a[i]! }); i++; j++; }
      else if (i < a.length && (j >= b.length || table[i + 1]![j]! >= table[i]![j + 1]!)) middle.push({ kind: "-", text: a[i++]! });
      else middle.push({ kind: "+", text: b[j++]! });
    }
  }
  const same = (text: string): DiffLine => ({ kind: " ", text });
  return [...before.slice(0, start).map(same), ...middle, ...before.slice(endBefore).map(same)];
}

const splitLines = (text: string) => (text === "" ? [] : text.replace(/\n$/, "").split("\n"));

/** Unified difference of a text, each line through `mask`. */
export function unifiedDiff(before: string, after: string, mask: (line: string) => string = (l) => l): string {
  const lines = diffLines(splitLines(before), splitLines(after));
  const keep = new Set<number>();
  lines.forEach((l, i) => { if (l.kind !== " ") for (let k = i - CONTEXT_LINES; k <= i + CONTEXT_LINES; k++) keep.add(k); });
  const out: string[] = [];
  let oldLine = 1;
  let newLine = 1;
  let hunk: { at: number; old: number; next: number; lines: string[] } | undefined;
  const close = () => {
    if (!hunk) return;
    const removed = hunk.lines.filter((l) => l[0] !== "+").length;
    const added = hunk.lines.filter((l) => l[0] !== "-").length;
    out.push(`@@ -${removed ? hunk.old : hunk.old - 1},${removed} +${added ? hunk.next : hunk.next - 1},${added} @@`, ...hunk.lines);
    hunk = undefined;
  };
  lines.forEach((l, i) => {
    if (keep.has(i)) {
      hunk ??= { at: i, old: oldLine, next: newLine, lines: [] };
      hunk.lines.push(l.kind + mask(l.text));
    } else close();
    if (l.kind !== "+") oldLine++;
    if (l.kind !== "-") newLine++;
  });
  close();
  return out.length ? `${out.join("\n")}\n` : "";
}

/* -------------------------------------------------------------------- Plan */

/** A wanted content for a file, by its path in the project; `null` deletes it. */
export interface WantedFile {
  path: string;
  after: string | null;
  /** Permissions of a file that does not exist yet, when it takes the place of another. */
  mode?: number;
}

export interface FileChange {
  /** Path relative to the project. */
  path: string;
  action: "create" | "update" | "delete";
  /** Difference with the secrets masked; safe to show. */
  diff: string;
}

/** The content of each file, before and after. It may hold open values: only `changes` and `digest` may be shown. */
interface PlannedFile {
  path: string;
  real: string;
  before: string | null;
  after: string | null;
  mode?: number;
}

export interface FilePlan {
  root: string;
  changes: FileChange[];
  /** Identifies this exact change; `--expect` ties a run to the plan that was read. */
  digest: string;
  files: PlannedFile[];
}

const hash = (text: string | null) => (text === null ? "none" : createHash("sha256").update(text).digest("hex"));

/** Compares what is wanted with the disk. Files that would stay the same are left out. */
export function planFileChanges(root: string, wanted: WantedFile[], mask?: (line: string) => string): FilePlan {
  const files: PlannedFile[] = [];
  for (const { path, after, mode } of wanted) {
    const real = projectPath(root, path);
    const before = readProjectFile(root, path) ?? null;
    if (before !== after) files.push({ path, real, before, after, ...(mode === undefined ? {} : { mode }) });
  }
  return {
    root,
    files,
    changes: files.map((f) => ({ path: f.path, action: f.before === null ? "create" : f.after === null ? "delete" : "update", diff: unifiedDiff(f.before ?? "", f.after ?? "", mask) })),
    digest: createHash("sha256").update(JSON.stringify(files.map((f) => [f.path, hash(f.before), hash(f.after)]))).digest("hex").slice(0, 16),
  };
}

/** Refuses a run whose plan is not the one that was read. */
export function requireExpectedPlan(plan: FilePlan, expected: string | undefined): void {
  if (expected !== undefined && expected !== plan.digest) {
    throw error.config("The files changed since the plan. Nothing was written: read the plan again and confirm it.", { reason: "changed", digest: plan.digest });
  }
}

/* ------------------------------------------------------------------- Write */

const current = (real: string) => (existsSync(real) ? readFileSync(real, "utf8") : null);

/** Creates the missing folders of a path and returns them, from the outside in. */
function createFolders(folder: string): string[] {
  if (existsSync(folder)) return [];
  const above = createFolders(dirname(folder));
  mkdirSync(folder);
  return [...above, folder];
}

/** Writes beside the target and renames, with the mode and the owner of the file that was there. */
function replaceFile(real: string, content: string, mode?: number, owner?: { uid: number; gid: number }): void {
  const temporary = join(dirname(real), `.${basename(real)}.setupvibe-${randomBytes(6).toString("hex")}`);
  try {
    writeFileSync(temporary, content, { flag: "wx", ...(mode === undefined ? {} : { mode }) });
    if (mode !== undefined) chmodSync(temporary, mode);
    if (owner && process.getuid?.() === 0) chownSync(temporary, owner.uid, owner.gid);
    renameSync(temporary, real);
  } catch (e) {
    if (existsSync(temporary)) unlinkSync(temporary);
    throw e;
  }
}

/**
 * Writes a plan: all the files or none. `verify` runs with the new files in
 * place and throws to refuse them. When something fails, the previous files
 * return; one that somebody else changed meanwhile is left alone and named.
 */
export async function applyFileChanges(plan: FilePlan, verify?: () => Promise<void>): Promise<void> {
  const label = (f: PlannedFile) => relative(plan.root, f.real) || f.path;
  for (const f of plan.files) {
    if (projectPath(plan.root, f.path) !== f.real || current(f.real) !== f.before) {
      throw error.config(`${f.path} changed since the plan. Nothing was written: read it again and repeat.`, { reason: "changed", path: f.path });
    }
  }
  const done: Array<PlannedFile & { mode?: number; owner?: { uid: number; gid: number } }> = [];
  const folders: string[] = [];
  try {
    for (const f of plan.files) {
      const stat = f.before === null ? undefined : statSync(f.real);
      const kept = stat ? { mode: stat.mode & 0o7777, owner: { uid: stat.uid, gid: stat.gid } } : {};
      if (f.after === null) unlinkSync(f.real);
      else {
        folders.push(...createFolders(dirname(f.real)));
        replaceFile(f.real, f.after, kept.mode ?? f.mode, kept.owner);
      }
      done.push({ ...f, ...kept });
    }
    await verify?.();
  } catch (e) {
    const lost: string[] = [];
    for (const f of done.reverse()) {
      try {
        if (current(f.real) !== f.after) lost.push(label(f));
        else if (f.before === null) unlinkSync(f.real);
        else replaceFile(f.real, f.before, f.mode, f.owner);
      } catch {
        lost.push(label(f));
      }
    }
    for (const folder of folders.reverse()) {
      try {
        rmdirSync(folder);
      } catch {
        // Not empty: someone else uses it now.
      }
    }
    const failure = e instanceof AppError ? e : classifyFsError(e, ExitCode.CONFIG, "Could not write the files");
    if (!lost.length) throw failure;
    throw new AppError(failure.code, `${failure.message} Could not put back: ${lost.join(", ")}.`, { ...failure.details, notRestored: lost });
  }
}
