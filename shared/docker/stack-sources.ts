/**
 * Managed Docker Swarm stack sources, candidate discovery, adoption and
 * release (spec 0089, FR-001 to FR-004, AC-001 to AC-005, AC-016).
 *
 * Swarm does not record the Compose file used to deploy a stack. This module
 * stores the explicit stack -> source_path binding in the `managed_stacks`
 * table of `service.db` (migration 0006), lazily registers legacy files under
 * `~/.setupvibe/stacks/<name>/stack.yml` and `~/.setupvibe/portainer/stack.yml`,
 * discovers candidate YAML files across `docker.stackSearchPaths`, compares
 * files against running Swarm services, and implements adopt/release flows.
 */
import type { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { accessSync, constants, existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { baseDir as defaultBaseDir } from "../core/config/paths.ts";
import { getPath, readSettings } from "../core/config/settings.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import type { DockerClient } from "../service/sources/docker.ts";
import {
  DockerStackError,
  MAX_STACK_YAML_BYTES,
  PORTAINER_STACK_NAME,
  STACK_NAME_PATTERN,
  STACK_NAMESPACE_LABEL,
  validateStackName,
} from "./stacks.ts";

export type ManagedStackOrigin = "adopted" | "setupvibe" | "portainer";

export interface ManagedStackRow {
  name: string;
  source_path: string;
  source_sha256: string | null;
  origin: ManagedStackOrigin;
  adopted_at: string;
  updated_at: string;
  deployed_at: string | null;
  deployed_sha256: string | null;
}

export interface StackSourceSummary {
  path: string;
  sha256: string | null;
  origin: ManagedStackOrigin;
  missing: boolean;
  adoptedAt: string;
  updatedAt: string;
  deployedAt: string | null;
  deployedSha256: string | null;
  drift: boolean;
}

export interface StackFileComparison {
  common: string[];
  onlyInFile: string[];
  onlyInSwarm: string[];
  imageDiffs: Array<{ service: string; fileImage: string; swarmImage: string }>;
  imageMatches: number;
  score: number;
}

export interface StackCandidate {
  path: string;
  score: number;
  common: string[];
  missing: string[];
  onlyInFile: string[];
  imageMatches: number;
  imageDiffs: Array<{ service: string; fileImage: string; swarmImage: string }>;
}

export interface StackCandidatesResult {
  stacks: Array<{
    name: string;
    managed: boolean;
    sourcePath: string | null;
    candidates: StackCandidate[];
  }>;
  partial: boolean;
  scannedFiles: number;
  searchPaths: string[];
}

export interface AdoptPlan {
  name: string;
  file: string;
  sha256: string;
  origin: "adopted";
  common: string[];
  onlyInFile: string[];
  onlyInSwarm: string[];
  imageDiffs: Array<{ service: string; fileImage: string; swarmImage: string }>;
  warnings: string[];
}

export interface ReleasePlan {
  name: string;
  file: string;
  origin: ManagedStackOrigin;
  warnings: string[];
}

export interface StackSourceOptions {
  db?: Database;
  baseDir?: string;
  now?: () => Date;
}

/** Default directory patterns scanned for candidate Compose files (FR-002). */
export const DEFAULT_STACK_SEARCH_PATHS: readonly string[] = Object.freeze([
  "~/stacks*",
  "~/stacks-internos",
  "/opt/stacks",
  "/srv",
  "~",
]);

/** Maximum directory depth traversed per search root. */
export const MAX_SEARCH_DEPTH = 3;

/** Maximum number of candidates returned per stack. */
export const MAX_CANDIDATES_PER_STACK = 5;

/** Default time budget for candidate discovery in milliseconds (NFR-003). */
export const DEFAULT_SEARCH_TIMEOUT_MS = 5_000;

const IGNORED_DIRS = new Set(["node_modules", ".git"]);

function sha256Hex(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

/** Removes `@sha256:...` digest from a Docker image reference. */
export function stripImageDigest(image: string): string {
  const idx = image.indexOf("@sha256:");
  return idx === -1 ? image : image.slice(0, idx);
}

/** Removes the `<stack>_` namespace prefix from a Swarm service name. */
export function stripStackPrefix(fullName: string, stackName: string): string {
  const prefix = `${stackName}_`;
  return fullName.startsWith(prefix) ? fullName.slice(prefix.length) : fullName;
}

function withManagedDb<T>(db: Database | undefined, fn: (conn: Database) => T): T {
  if (db) return fn(db);
  const opened = openServiceDb({ path: serviceDbPath() });
  try {
    return fn(opened);
  } finally {
    opened.close();
  }
}

function hasManagedStacksTable(db: Database): boolean {
  return Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'managed_stacks'").get());
}

/**
 * Lazily registers legacy stack files in `~/.setupvibe/stacks/<name>/stack.yml`
 * and `~/.setupvibe/portainer/stack.yml` into `managed_stacks` without
 * duplicating existing entries (FR-004, AC-016).
 */
export function ensureLazyManagedStacks(db: Database, base = defaultBaseDir()): void {
  if (!hasManagedStacksTable(db)) return;

  const candidates: Array<{ name: string; file: string; origin: "setupvibe" | "portainer" }> = [];
  const portainerFile = join(base, PORTAINER_STACK_NAME, "stack.yml");
  if (existsSync(portainerFile)) {
    candidates.push({ name: PORTAINER_STACK_NAME, file: portainerFile, origin: "portainer" });
  }
  const stacksRoot = join(base, "stacks");
  if (existsSync(stacksRoot)) {
    let entries: string[] = [];
    try {
      entries = readdirSync(stacksRoot);
    } catch {
      entries = [];
    }
    for (const entry of entries) {
      if (!STACK_NAME_PATTERN.test(entry) || entry === PORTAINER_STACK_NAME) continue;
      const file = join(stacksRoot, entry, "stack.yml");
      if (existsSync(file)) candidates.push({ name: entry, file, origin: "setupvibe" });
    }
  }
  if (!candidates.length) return;

  const byName = db.query("SELECT 1 FROM managed_stacks WHERE name = ?");
  const byPath = db.query("SELECT 1 FROM managed_stacks WHERE source_path = ?");
  const insert = db.query(`
    INSERT OR IGNORE INTO managed_stacks (name, source_path, source_sha256, origin, adopted_at, updated_at, deployed_at, deployed_sha256)
    VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)
  `);

  for (const item of candidates) {
    if (byName.get(item.name)) continue;
    let realPath: string;
    let sha: string;
    let updatedAt: string;
    try {
      realPath = realpathSync(item.file);
      const st = statSync(realPath);
      if (!st.isFile()) continue;
      sha = sha256Hex(readFileSync(realPath, "utf8"));
      updatedAt = st.mtime.toISOString();
    } catch {
      continue;
    }
    if (byPath.get(realPath)) continue;
    insert.run(item.name, realPath, sha, item.origin, updatedAt, updatedAt);
  }
}

/** Lists every row in `managed_stacks`, running lazy registration first. */
export function listManagedStacks(db?: Database, options?: { baseDir?: string }): ManagedStackRow[] {
  const base = options?.baseDir ?? defaultBaseDir();
  return withManagedDb(db, (conn) => {
    ensureLazyManagedStacks(conn, base);
    if (!hasManagedStacksTable(conn)) return [];
    return conn.query("SELECT * FROM managed_stacks ORDER BY name").all() as ManagedStackRow[];
  });
}

/** Returns one row of `managed_stacks`, or null when unmanaged. */
export function getManagedStack(name: string, db?: Database, options?: { baseDir?: string }): ManagedStackRow | null {
  validateStackName(name);
  const base = options?.baseDir ?? defaultBaseDir();
  return withManagedDb(db, (conn) => {
    ensureLazyManagedStacks(conn, base);
    if (!hasManagedStacksTable(conn)) return null;
    return (conn.query("SELECT * FROM managed_stacks WHERE name = ?").get(name) as ManagedStackRow | null) ?? null;
  });
}

/** Finds a managed stack by its resolved `source_path`. */
export function findManagedStackByPath(realPath: string, db?: Database): ManagedStackRow | null {
  return withManagedDb(db, (conn) => {
    if (!hasManagedStacksTable(conn)) return null;
    return (conn.query("SELECT * FROM managed_stacks WHERE source_path = ?").get(realPath) as ManagedStackRow | null) ?? null;
  });
}

/** Inserts or replaces a managed stack row. */
export function upsertManagedStack(
  input: { name: string; sourcePath: string; sha256: string; origin: ManagedStackOrigin; now?: Date },
  db?: Database,
): ManagedStackRow {
  validateStackName(input.name);
  const iso = (input.now ?? new Date()).toISOString();
  return withManagedDb(db, (conn) => {
    const existing = conn.query("SELECT * FROM managed_stacks WHERE name = ?").get(input.name) as ManagedStackRow | null;
    const conflict = conn.query("SELECT name FROM managed_stacks WHERE source_path = ? AND name != ?").get(input.sourcePath, input.name) as { name: string } | null;
    if (conflict) {
      throw new DockerStackError(
        "adopt_rejected",
        `Source file "${input.sourcePath}" is already managed by stack "${conflict.name}".`,
        409,
        { existingStack: conflict.name, path: input.sourcePath },
      );
    }
    if (existing) {
      conn.query(`
        UPDATE managed_stacks
        SET source_path = ?, source_sha256 = ?, origin = ?, updated_at = ?
        WHERE name = ?
      `).run(input.sourcePath, input.sha256, input.origin, iso, input.name);
    } else {
      conn.query(`
        INSERT INTO managed_stacks (name, source_path, source_sha256, origin, adopted_at, updated_at, deployed_at, deployed_sha256)
        VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)
      `).run(input.name, input.sourcePath, input.sha256, input.origin, iso, iso);
    }
    return conn.query("SELECT * FROM managed_stacks WHERE name = ?").get(input.name) as ManagedStackRow;
  });
}

/** Updates `source_sha256` and `updated_at` after saving the source file. */
export function updateManagedStackSha(name: string, sha256: string, now?: Date, db?: Database): void {
  const iso = (now ?? new Date()).toISOString();
  withManagedDb(db, (conn) => {
    conn.query("UPDATE managed_stacks SET source_sha256 = ?, updated_at = ? WHERE name = ?").run(sha256, iso, name);
  });
}

/** Records `deployed_at` and `deployed_sha256` after a successful deploy. */
export function recordManagedStackDeploy(name: string, sha256: string, now?: Date, db?: Database): void {
  const iso = (now ?? new Date()).toISOString();
  withManagedDb(db, (conn) => {
    conn.query("UPDATE managed_stacks SET deployed_at = ?, deployed_sha256 = ?, source_sha256 = ?, updated_at = ? WHERE name = ?").run(iso, sha256, sha256, iso, name);
  });
}

/** Removes a stack row from `managed_stacks`. */
export function deleteManagedStack(name: string, db?: Database): boolean {
  return withManagedDb(db, (conn) => {
    if (!hasManagedStacksTable(conn)) return false;
    const res = conn.query("DELETE FROM managed_stacks WHERE name = ?").run(name);
    return res.changes > 0;
  });
}

/** Builds the live source summary (including missing & drift status) for one row. */
export function readStackSourceSummary(row: ManagedStackRow): StackSourceSummary {
  let missing = false;
  let sha256: string | null = row.source_sha256;
  let updatedAt = row.updated_at;
  try {
    const st = statSync(row.source_path);
    if (!st.isFile()) {
      missing = true;
    } else {
      const content = readFileSync(row.source_path, "utf8");
      sha256 = sha256Hex(content);
      updatedAt = st.mtime.toISOString();
    }
  } catch {
    missing = true;
  }
  const drift = !missing && Boolean(row.deployed_sha256 && sha256 && row.deployed_sha256 !== sha256);
  return {
    path: row.source_path,
    sha256,
    origin: row.origin,
    missing,
    adoptedAt: row.adopted_at,
    updatedAt,
    deployedAt: row.deployed_at,
    deployedSha256: row.deployed_sha256,
    drift,
  };
}

/* --------------------------------------------------- Compose parsing & diff */

/** Extracts `{ serviceName -> strippedImage }` from a Compose YAML string, or null if not a valid Compose file. */
export function parseComposeServices(yaml: string): Record<string, { image: string; raw: Record<string, unknown> }> | null {
  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(yaml);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const services = (parsed as { services?: unknown }).services;
  if (!services || typeof services !== "object" || Array.isArray(services)) return null;
  const out: Record<string, { image: string; raw: Record<string, unknown> }> = {};
  for (const [key, val] of Object.entries(services as Record<string, unknown>)) {
    if (key.startsWith("x-")) continue;
    const obj = (val && typeof val === "object" && !Array.isArray(val) ? val : {}) as Record<string, unknown>;
    const rawImg = typeof obj.image === "string" ? obj.image.trim() : "";
    out[key] = { image: stripImageDigest(rawImg), raw: obj };
  }
  return Object.keys(out).length ? out : null;
}

/** Compares a Compose file's services against running Swarm services of a stack. */
export function compareFileWithSwarm(
  stackName: string,
  fileServices: Record<string, { image: string }>,
  swarmServices: Array<{ name: string; image: string }>,
  filePath?: string,
): StackFileComparison {
  const swarmMap = new Map<string, string>();
  for (const svc of swarmServices) {
    const short = stripStackPrefix(svc.name, stackName);
    swarmMap.set(short, stripImageDigest(svc.image));
  }

  const fileNames = Object.keys(fileServices).sort();
  const swarmNames = [...swarmMap.keys()].sort();
  const common = fileNames.filter((n) => swarmMap.has(n));
  const onlyInFile = fileNames.filter((n) => !swarmMap.has(n));
  const onlyInSwarm = swarmNames.filter((n) => !fileServices[n]);

  let imageMatches = 0;
  const imageDiffs: Array<{ service: string; fileImage: string; swarmImage: string }> = [];
  for (const svc of common) {
    const fileImage = fileServices[svc]!.image;
    const swarmImage = swarmMap.get(svc) ?? "";
    if (fileImage && swarmImage && fileImage === swarmImage) {
      imageMatches += 1;
    } else if (fileImage || swarmImage) {
      imageDiffs.push({ service: svc, fileImage, swarmImage });
    }
  }

  let score = common.length * 100 + imageMatches * 50 - onlyInSwarm.length * 20 - onlyInFile.length * 5;
  if (filePath && common.length > 0) {
    const base = basename(filePath).toLowerCase();
    const dirName = basename(dirname(filePath)).toLowerCase();
    const lowerStack = stackName.toLowerCase();
    if (dirName === lowerStack) score += 15;
    if (base === `${lowerStack}.yml` || base === `${lowerStack}.yaml`) score += 10;
  }

  return { common, onlyInFile, onlyInSwarm, imageDiffs, imageMatches, score };
}

/* --------------------------------------------------- Candidate discovery */

/** Reads `docker.stackSearchPaths` from settings.json, falling back to the default list. */
export function configuredSearchPaths(): string[] {
  try {
    const raw = getPath(readSettings(), "docker.stackSearchPaths");
    if (typeof raw === "string" && raw.trim()) {
      return raw.split(",").map((p) => p.trim()).filter(Boolean);
    }
  } catch {
    // Fall back to defaults if settings.json is unreadable.
  }
  return [...DEFAULT_STACK_SEARCH_PATHS];
}

/** Expands `~` and trailing `*` globs in directory patterns into existing real directory paths. */
export function expandSearchPaths(patterns: readonly string[], home = homedir()): string[] {
  const seen = new Set<string>();
  const roots: string[] = [];

  const addDir = (p: string) => {
    try {
      const real = realpathSync(p);
      if (seen.has(real)) return;
      if (statSync(real).isDirectory()) {
        seen.add(real);
        roots.push(real);
      }
    } catch {
      // Ignore missing or unreadable roots.
    }
  };

  for (const raw of patterns) {
    const expanded = raw === "~" ? home : raw.startsWith("~/") ? join(home, raw.slice(2)) : raw;
    if (expanded.includes("*")) {
      const parent = dirname(expanded);
      const pattern = basename(expanded);
      const regex = new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
      try {
        for (const entry of readdirSync(parent, { withFileTypes: true })) {
          if (entry.name.startsWith(".") || IGNORED_DIRS.has(entry.name)) continue;
          if ((entry.isDirectory() || entry.isSymbolicLink()) && regex.test(entry.name)) {
            addDir(join(parent, entry.name));
          }
        }
      } catch {
        // Ignore unreadable parent.
      }
    } else {
      addDir(resolve(expanded));
    }
  }
  return roots;
}

interface ScannedYaml {
  path: string;
  services: Record<string, { image: string }>;
}

function scanCandidateFiles(
  roots: readonly string[],
  timeoutMs: number,
): { files: ScannedYaml[]; scannedFiles: number; partial: boolean } {
  const deadline = Date.now() + timeoutMs;
  const visitedDirs = new Set<string>();
  const seenFiles = new Set<string>();
  const files: ScannedYaml[] = [];
  let scannedFiles = 0;
  let partial = false;

  const walk = (dirPath: string, depth: number) => {
    if (Date.now() > deadline) {
      partial = true;
      return;
    }
    let realDir: string;
    try {
      realDir = realpathSync(dirPath);
    } catch {
      return;
    }
    if (visitedDirs.has(realDir)) return;
    visitedDirs.add(realDir);

    let entries: import("node:fs").Dirent[];
    try {
      entries = readdirSync(realDir, { withFileTypes: true });
    } catch {
      return;
    }

    const subdirs: string[] = [];
    for (const entry of entries) {
      if (Date.now() > deadline) {
        partial = true;
        return;
      }
      if (entry.name.startsWith(".") || IGNORED_DIRS.has(entry.name)) continue;
      const full = join(realDir, entry.name);
      if (entry.isDirectory()) {
        if (depth < MAX_SEARCH_DEPTH) subdirs.push(full);
        continue;
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue;
      const lower = entry.name.toLowerCase();
      if (!lower.endsWith(".yml") && !lower.endsWith(".yaml")) continue;

      let realFile: string;
      let size: number;
      try {
        realFile = realpathSync(full);
        const st = statSync(realFile);
        if (!st.isFile()) continue;
        size = st.size;
      } catch {
        continue;
      }
      if (seenFiles.has(realFile)) continue;
      seenFiles.add(realFile);
      scannedFiles += 1;
      if (size === 0 || size > MAX_STACK_YAML_BYTES) continue;

      let content: string;
      try {
        content = readFileSync(realFile, "utf8");
      } catch {
        continue;
      }
      if (!/(^|\n)\s*services\s*:/m.test(content)) continue;
      const parsed = parseComposeServices(content);
      if (!parsed) continue;
      files.push({ path: realFile, services: parsed });
    }

    for (const sub of subdirs) {
      if (Date.now() > deadline) {
        partial = true;
        return;
      }
      walk(sub, depth + 1);
    }
  };

  for (const root of roots) {
    if (Date.now() > deadline) {
      partial = true;
      break;
    }
    walk(root, 0);
  }

  return { files, scannedFiles, partial };
}

interface RawSwarmServiceLite {
  ID: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string>;
    TaskTemplate?: { ContainerSpec?: { Image?: string } };
  };
}

async function fetchSwarmStackServices(client: DockerClient, stackName?: string): Promise<Map<string, Array<{ name: string; image: string }>>> {
  const info = await client.send("GET", "/info", 5000);
  if (info.status >= 400) {
    const msg = (info.body as { message?: string } | null)?.message ?? `Docker answered ${info.status}.`;
    throw new DockerStackError("engine_error", msg, 502);
  }
  const swarm = (info.body as { Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } } | null)?.Swarm;
  if (!(swarm?.LocalNodeState === "active" && swarm.ControlAvailable === true)) {
    throw new DockerStackError("swarm_inactive", "Docker Swarm is not active on this machine.", 409);
  }
  const label = stackName ? `${STACK_NAMESPACE_LABEL}=${stackName}` : STACK_NAMESPACE_LABEL;
  const query = `?filters=${encodeURIComponent(JSON.stringify({ label: [label] }))}`;
  const res = await client.send("GET", `/services${query}`, 5000);
  if (res.status >= 400) {
    const msg = (res.body as { message?: string } | null)?.message ?? `Docker answered ${res.status}.`;
    throw new DockerStackError("engine_error", msg, 502);
  }
  const list = Array.isArray(res.body) ? (res.body as RawSwarmServiceLite[]) : [];
  const grouped = new Map<string, Array<{ name: string; image: string }>>();
  for (const svc of list) {
    const ns = svc.Spec?.Labels?.[STACK_NAMESPACE_LABEL]?.trim();
    if (!ns) continue;
    const arr = grouped.get(ns) ?? [];
    arr.push({ name: svc.Spec?.Name ?? svc.ID, image: svc.Spec?.TaskTemplate?.ContainerSpec?.Image ?? "" });
    grouped.set(ns, arr);
  }
  return grouped;
}

/**
 * Discovers and ranks candidate Compose source files for unmanaged (or a
 * specific named) Swarm stacks (FR-002, AC-002).
 */
export async function findStackCandidates(
  client: DockerClient,
  options?: StackSourceOptions & { name?: string; searchPaths?: readonly string[]; homeDir?: string; timeoutMs?: number },
): Promise<StackCandidatesResult> {
  if (options?.name) validateStackName(options.name);
  const grouped = await fetchSwarmStackServices(client, options?.name);
  const managedRows = listManagedStacks(options?.db, { baseDir: options?.baseDir });
  const managedByName = new Map(managedRows.map((r) => [r.name, r]));

  const targetNames = options?.name
    ? [options.name]
    : [...grouped.keys()].sort();

  const patterns = options?.searchPaths ?? configuredSearchPaths();
  const roots = expandSearchPaths(patterns, options?.homeDir);
  const { files, scannedFiles, partial } = scanCandidateFiles(roots, options?.timeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS);

  const stacks = targetNames.map((name) => {
    const swarmSvcs = grouped.get(name) ?? [];
    const managed = managedByName.get(name) ?? null;
    const candidates: StackCandidate[] = [];
    for (const file of files) {
      const cmp = compareFileWithSwarm(name, file.services, swarmSvcs, file.path);
      if (swarmSvcs.length > 0 && cmp.common.length === 0) continue;
      candidates.push({
        path: file.path,
        score: cmp.score,
        common: cmp.common,
        missing: cmp.onlyInSwarm,
        onlyInFile: cmp.onlyInFile,
        imageMatches: cmp.imageMatches,
        imageDiffs: cmp.imageDiffs,
      });
    }
    candidates.sort((a, b) => b.score - a.score || a.path.length - b.path.length || a.path.localeCompare(b.path));
    return {
      name,
      managed: Boolean(managed),
      sourcePath: managed?.source_path ?? null,
      candidates: candidates.slice(0, MAX_CANDIDATES_PER_STACK),
    };
  });

  return { stacks, partial, scannedFiles, searchPaths: roots };
}

/* --------------------------------------------------- Adopt & Release */

/** Validates a source file and builds the adoption comparison plan (FR-003, AC-003, AC-004). */
export async function planStackAdopt(
  client: DockerClient,
  name: string,
  filePath: string,
  options?: StackSourceOptions,
): Promise<AdoptPlan> {
  validateStackName(name);
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new DockerStackError("adopt_rejected", "Give the source file path with --file <path>.", 400);
  }

  const resolvedInput = filePath.startsWith("~/") ? join(homedir(), filePath.slice(2)) : resolve(filePath);
  if (!existsSync(resolvedInput)) {
    throw new DockerStackError("not_found", `Source file "${filePath}" does not exist.`, 404, { path: resolvedInput });
  }
  let realPath: string;
  try {
    realPath = realpathSync(resolvedInput);
    accessSync(realPath, constants.R_OK);
  } catch (err) {
    throw new DockerStackError(
      "permission_denied",
      `Source file "${filePath}" is not readable (${err instanceof Error ? err.message : String(err)}).`,
      400,
      { path: resolvedInput },
    );
  }
  const st = lstatSync(realPath);
  if (!st.isFile()) {
    throw new DockerStackError("adopt_rejected", `Source path "${realPath}" is not a regular file.`, 400, { path: realPath });
  }
  if (st.size > MAX_STACK_YAML_BYTES) {
    throw new DockerStackError(
      "yaml_too_large",
      `Source file "${realPath}" exceeds the ${MAX_STACK_YAML_BYTES / 1024} KiB limit (${st.size} bytes).`,
      400,
      { path: realPath },
    );
  }

  const content = readFileSync(realPath, "utf8");
  const fileServices = parseComposeServices(content);
  if (!fileServices) {
    throw new DockerStackError(
      "invalid_yaml",
      `Source file "${realPath}" is not a valid Compose YAML with a non-empty services section.`,
      422,
      { path: realPath },
    );
  }

  // Reject if another stack already owns this real path.
  const existingByPath = findManagedStackByPath(realPath, options?.db);
  if (existingByPath && existingByPath.name !== name) {
    throw new DockerStackError(
      "adopt_rejected",
      `Source file "${realPath}" is already managed by stack "${existingByPath.name}".`,
      409,
      { existingStack: existingByPath.name, path: realPath },
    );
  }

  const grouped = await fetchSwarmStackServices(client, name);
  const swarmSvcs = grouped.get(name) ?? [];
  const cmp = compareFileWithSwarm(name, fileServices, swarmSvcs, realPath);

  if (swarmSvcs.length > 0 && cmp.common.length === 0) {
    const expected = swarmSvcs.map((s) => stripStackPrefix(s.name, name)).sort();
    throw new DockerStackError(
      "adopt_rejected",
      `Source file "${realPath}" has no services in common with running stack "${name}". Expected at least one of: ${expected.join(", ")}.`,
      400,
      { path: realPath, expected, found: Object.keys(fileServices).sort() },
    );
  }

  const warnings: string[] = [];
  if (cmp.onlyInFile.length) {
    warnings.push(`Services only in file (not running in Swarm): ${cmp.onlyInFile.join(", ")}.`);
  }
  if (cmp.onlyInSwarm.length) {
    warnings.push(`Services running in Swarm but absent from file: ${cmp.onlyInSwarm.join(", ")}.`);
  }
  if (cmp.imageDiffs.length) {
    warnings.push(`Services with different image in file vs Swarm: ${cmp.imageDiffs.map((d) => d.service).join(", ")}.`);
  }

  return {
    name,
    file: realPath,
    sha256: sha256Hex(content),
    origin: "adopted",
    common: cmp.common,
    onlyInFile: cmp.onlyInFile,
    onlyInSwarm: cmp.onlyInSwarm,
    imageDiffs: cmp.imageDiffs,
    warnings,
  };
}

/** Adopts a stack by persisting its real source path and sha256 in `managed_stacks` (FR-003). */
export async function adoptStack(
  client: DockerClient,
  name: string,
  filePath: string,
  options?: StackSourceOptions,
): Promise<{ plan: AdoptPlan; row: ManagedStackRow }> {
  const plan = await planStackAdopt(client, name, filePath, options);
  const row = upsertManagedStack(
    { name, sourcePath: plan.file, sha256: plan.sha256, origin: "adopted", now: options?.now?.() },
    options?.db,
  );
  return { plan, row };
}

/** Builds the release plan for a managed stack (FR-004, AC-005). */
export function planStackRelease(name: string, options?: StackSourceOptions): ReleasePlan {
  validateStackName(name);
  const managed = getManagedStack(name, options?.db, { baseDir: options?.baseDir });
  if (!managed) {
    throw new DockerStackError("not_found", `Stack "${name}" is not managed in managed_stacks.`, 404);
  }
  return {
    name,
    file: managed.source_path,
    origin: managed.origin,
    warnings: ["Releasing stops SetupVibe from managing this stack; the source file and running Swarm services stay untouched."],
  };
}

/** Removes a stack from `managed_stacks` without touching disk or Swarm (FR-004, AC-005). */
export function releaseStack(name: string, options?: StackSourceOptions): { plan: ReleasePlan; released: boolean } {
  const plan = planStackRelease(name, options);
  const released = deleteManagedStack(name, options?.db);
  return { plan, released };
}
