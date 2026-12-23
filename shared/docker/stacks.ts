/**
 * Docker Swarm stacks core module (spec 0088 + spec 0089, FR-001 to FR-007,
 * NFR-001, NFR-002).
 *
 * Managed stacks are bound to their real Compose source file in the
 * `managed_stacks` table of `service.db` (`shared/docker/stack-sources.ts`).
 * Editing writes in place to that source file (after optimistic SHA-256 lock
 * verification and `docker stack config -c -` validation in the source file's
 * directory) while archiving up to 10 previous versions in
 * `~/.setupvibe/stacks/<name>/versions/` (`0600` in `0700`).
 *
 * YAML reconstruction from running Swarm services was removed in spec 0089
 * (DEC-002): unmanaged running stacks are read-only until adopted.
 */
import type { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import {
  chmodSync,
  chownSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { baseDir as defaultBaseDir } from "../core/config/paths.ts";
import { DockerClient } from "../service/sources/docker.ts";
import {
  deleteManagedStack,
  getManagedStack,
  listManagedStacks,
  readStackSourceSummary,
  recordManagedStackDeploy,
  updateManagedStackSha,
  upsertManagedStack,
  type ManagedStackOrigin,
  type StackSourceSummary,
} from "./stack-sources.ts";

/** Label Swarm attaches to every resource belonging to a stack. */
export const STACK_NAMESPACE_LABEL = "com.docker.stack.namespace";

/** Valid stack name pattern (NFR-003). */
export const STACK_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,62}$/;

/** Maximum accepted stack YAML size in bytes (512 KiB). */
export const MAX_STACK_YAML_BYTES = 512 * 1024;

/** Maximum number of previous YAML versions retained per stack. */
export const MAX_STACK_VERSIONS = 10;

/** Timeout in milliseconds for `docker stack` CLI invocations. */
export const STACK_CLI_TIMEOUT_MS = 120_000;

/** Special stack name managed by the SetupVibe `portainer` item (DEC-004). */
export const PORTAINER_STACK_NAME = "portainer";

/** Warning included in deploy and remove plans for the `portainer` stack. */
export const PORTAINER_WARNING = 'Stack "portainer" is managed by the SetupVibe portainer item (~/.setupvibe/portainer/stack.yml).';

export type StackOrigin = ManagedStackOrigin | "none";

export type DockerStackErrorCode =
  | "invalid_name"
  | "yaml_too_large"
  | "invalid_yaml"
  | "not_found"
  | "no_file"
  | "unmanaged"
  | "source_missing"
  | "conflict"
  | "adopt_rejected"
  | "permission_denied"
  | "swarm_inactive"
  | "cli_not_found"
  | "cli_error"
  | "engine_error";

export interface YamlValidationIssue {
  line?: number;
  message: string;
}

/** Typed error thrown by stack operations with its HTTP status mapping. */
export class DockerStackError extends Error {
  readonly status: 400 | 404 | 409 | 422 | 502;
  readonly details?: Record<string, unknown>;

  constructor(
    readonly code: DockerStackErrorCode,
    message: string,
    status?: 400 | 404 | 409 | 422 | 502,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DockerStackError";
    this.details = details;
    this.status = status ?? (
      code === "invalid_name" || code === "yaml_too_large" || code === "no_file" || code === "unmanaged" || code === "adopt_rejected" || code === "permission_denied" ? 400
      : code === "not_found" || code === "source_missing" ? 404
      : code === "swarm_inactive" || code === "conflict" ? 409
      : code === "invalid_yaml" ? 422
      : 502
    );
  }
}

/** Result of one `docker` CLI invocation. */
export interface StackCliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** Injectable runner for `docker` CLI invocations (without shell). */
export type StackCliRunner = (
  argv: string[],
  options?: { cwd?: string; env?: Record<string, string | undefined>; stdin?: string; timeoutMs?: number },
) => Promise<StackCliResult>;

/** Common options for stack functions (injectable baseDir, db and CLI runner for tests). */
export interface StackOptions {
  baseDir?: string;
  db?: Database;
  runDocker?: StackCliRunner;
  now?: () => Date;
}

/** Summary row returned by `listStacks`. */
export interface StackSummary {
  name: string;
  services: number;
  runningReplicas: number;
  desiredReplicas: number;
  origin: StackOrigin;
  status: "running" | "stopped";
  updatedAt: string | null;
  source: StackSourceSummary | null;
}

/** Service row inside `StackDetail`. */
export interface StackServiceInfo {
  id: string;
  name: string;
  mode: "replicated" | "global" | "unknown";
  runningReplicas: number;
  desiredReplicas: number;
  replicas: string;
  image: string;
  ports: Array<{ published: number | null; target: number; protocol: string; mode?: string }>;
}

/** Saved stack file metadata and version list. */
export interface StackFileInfo {
  origin: ManagedStackOrigin;
  path: string;
  yaml: string;
  size: number;
  sha256: string;
  updatedAt: string;
  versions: Array<{ name: string; size: number; updatedAt: string }>;
}

/** Full detail of one stack returned by `getStackDetail`. */
export interface StackDetail {
  name: string;
  status: "running" | "stopped";
  origin: StackOrigin;
  source: StackSourceSummary | null;
  services: StackServiceInfo[];
  networks: Array<{ id: string; name: string; driver: string | null; scope: string | null }>;
  configs: Array<{ id: string; name: string }>;
  secrets: Array<{ id: string; name: string }>;
  file: StackFileInfo | null;
}

/** Result of `saveStackFile`. */
export interface SaveStackResult {
  name: string;
  saved: boolean;
  dryRun: boolean;
  origin: ManagedStackOrigin;
  path: string;
  size: number;
  sha256: string;
  version?: string;
}

/** Plan returned by `planStackDeploy`. */
export interface DeployPlan {
  name: string;
  file: string;
  origin: ManagedStackOrigin;
  prune: boolean;
  create: string[];
  update: string[];
  remove: string[];
  warnings: string[];
}

/** Plan returned by `planStackRemove`. */
export interface RemovePlan {
  name: string;
  deleteFile: boolean;
  origin: StackOrigin;
  services: string[];
  networks: string[];
  configs: string[];
  secrets: string[];
  warnings: string[];
}

/* ----------------------------------------------------- Injectable CLI runner */

/** Default `docker` CLI runner using `Bun.spawn` with a 120 s timeout. */
export const defaultStackCliRunner: StackCliRunner = async (argv, options = {}) => {
  const timeoutMs = options.timeoutMs ?? STACK_CLI_TIMEOUT_MS;
  const env = { ...process.env, ...(options.env ?? {}) };
  let proc: ReturnType<typeof Bun.spawn>;
  try {
    proc = Bun.spawn(["docker", ...argv], {
      ...(options.cwd ? { cwd: options.cwd } : {}),
      env,
      stdin: options.stdin !== undefined ? new TextEncoder().encode(options.stdin) : "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "ENOENT") {
      throw new DockerStackError("cli_not_found", "Docker CLI (`docker`) was not found on PATH.", 502);
    }
    throw new DockerStackError("cli_error", err instanceof Error ? err.message : String(err), 502);
  }

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try {
      proc.kill("SIGTERM");
    } catch {
      // Already exited.
    }
  }, timeoutMs);

  try {
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout as ReadableStream).text(),
      new Response(proc.stderr as ReadableStream).text(),
      proc.exited,
    ]);
    if (timedOut) {
      throw new DockerStackError("cli_error", `docker ${argv.join(" ")} timed out after ${Math.round(timeoutMs / 1000)} s.`, 502);
    }
    return { exitCode, stdout, stderr };
  } finally {
    clearTimeout(timer);
  }
};

let overrideCliRunner: StackCliRunner | undefined;

/** Replaces the default `docker` CLI runner for tests; pass `undefined` to restore. */
export function setStackCliRunner(runner: StackCliRunner | undefined): void {
  overrideCliRunner = runner;
}

function resolveCliRunner(options?: StackOptions): StackCliRunner {
  return options?.runDocker ?? overrideCliRunner ?? defaultStackCliRunner;
}

function resolveBaseDir(options?: StackOptions): string {
  return options?.baseDir ?? defaultBaseDir();
}

/* ----------------------------------------------------- Validation & paths */

/** Validates a stack name against NFR-003 (`^[a-z0-9][a-z0-9_-]{0,62}$`). */
export function validateStackName(name: string): string {
  if (typeof name !== "string" || !STACK_NAME_PATTERN.test(name)) {
    throw new DockerStackError(
      "invalid_name",
      `Invalid stack name "${String(name)}". Use only lowercase letters, digits, hyphens and underscores (1-63 chars, starting with a letter or digit).`,
      400,
    );
  }
  return name;
}

/** Validates that a YAML string does not exceed 512 KiB in UTF-8 bytes. */
export function validateStackYamlSize(yaml: string): number {
  const bytes = Buffer.byteLength(yaml, "utf8");
  if (bytes > MAX_STACK_YAML_BYTES) {
    throw new DockerStackError(
      "yaml_too_large",
      `Stack YAML exceeds the ${MAX_STACK_YAML_BYTES / 1024} KiB limit (${bytes} bytes).`,
      400,
    );
  }
  return bytes;
}

/** Paths and default origin of a SetupVibe-owned stack directory on disk. */
export function stackPaths(name: string, base = defaultBaseDir()): {
  origin: "setupvibe" | "portainer";
  dir: string;
  file: string;
  versionsDir: string;
} {
  validateStackName(name);
  if (name === PORTAINER_STACK_NAME) {
    const dir = join(base, PORTAINER_STACK_NAME);
    return { origin: "portainer", dir, file: join(dir, "stack.yml"), versionsDir: join(dir, "versions") };
  }
  const dir = join(base, "stacks", name);
  return { origin: "setupvibe", dir, file: join(dir, "stack.yml"), versionsDir: join(dir, "versions") };
}

function sha256Hex(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function listVersions(versionsDir: string): Array<{ name: string; size: number; updatedAt: string }> {
  const versions: Array<{ name: string; size: number; updatedAt: string }> = [];
  if (!existsSync(versionsDir)) return versions;
  for (const entry of readdirSync(versionsDir).filter((f) => f.endsWith(".yml")).sort().reverse()) {
    const vp = join(versionsDir, entry);
    try {
      const vst = statSync(vp);
      versions.push({ name: entry, size: vst.size, updatedAt: vst.mtime.toISOString() });
    } catch {
      // Ignore vanished version file.
    }
  }
  return versions;
}

function readManagedFileInfo(name: string, sourcePath: string, origin: ManagedStackOrigin, base: string): StackFileInfo | null {
  if (!existsSync(sourcePath)) return null;
  let yaml: string;
  let st: import("node:fs").Stats;
  try {
    yaml = readFileSync(sourcePath, "utf8");
    st = statSync(sourcePath);
  } catch {
    return null;
  }
  const { versionsDir } = stackPaths(name, base);
  return {
    origin,
    path: sourcePath,
    yaml,
    size: Buffer.byteLength(yaml, "utf8"),
    sha256: sha256Hex(yaml),
    updatedAt: st.mtime.toISOString(),
    versions: listVersions(versionsDir),
  };
}

/** Reads the raw source file of a managed stack (`GET /api/v1/docker/stacks/:name/source`). */
export function readStackSourceFile(
  name: string,
  options?: StackOptions,
): { path: string; yaml: string; sha256: string; origin: ManagedStackOrigin } {
  validateStackName(name);
  const managed = getManagedStack(name, options?.db, { baseDir: resolveBaseDir(options) });
  if (!managed) {
    throw new DockerStackError(
      "unmanaged",
      `Stack "${name}" has no registered source file. Select and adopt its source file first.`,
      400,
    );
  }
  if (!existsSync(managed.source_path)) {
    throw new DockerStackError(
      "source_missing",
      `Source file "${managed.source_path}" for stack "${name}" was not found on disk.`,
      404,
      { path: managed.source_path },
    );
  }
  const yaml = readFileSync(managed.source_path, "utf8");
  return {
    path: managed.source_path,
    yaml,
    sha256: sha256Hex(yaml),
    origin: managed.origin,
  };
}

/* ----------------------------------------------------- Engine API helpers */

interface RawSwarmService {
  ID: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string>;
    Mode?: { Replicated?: { Replicas?: number }; Global?: Record<string, unknown> };
    TaskTemplate?: {
      ContainerSpec?: { Image?: string };
    };
    EndpointSpec?: {
      Mode?: string;
      Ports?: Array<{ Protocol?: string; TargetPort?: number; PublishedPort?: number; PublishMode?: string }>;
    };
  };
}

interface RawSwarmTask {
  ID: string;
  ServiceID?: string;
  DesiredState?: string;
  Status?: { State?: string };
}

interface RawNetwork {
  Id: string;
  Name?: string;
  Driver?: string;
  Scope?: string;
  Labels?: Record<string, string>;
}

interface RawConfigOrSecret {
  ID: string;
  Spec?: { Name?: string; Labels?: Record<string, string> };
}

function engineMessage(body: unknown, status: number): string {
  const message = (body as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message.trim() : `Docker answered ${status}.`;
}

async function ensureSwarmManager(client: DockerClient): Promise<void> {
  const info = await client.send("GET", "/info", 5000);
  if (info.status >= 400) throw new DockerStackError("engine_error", engineMessage(info.body, info.status), 502);
  const swarm = (info.body as { Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } } | null)?.Swarm;
  if (!(swarm?.LocalNodeState === "active" && swarm.ControlAvailable === true)) {
    throw new DockerStackError("swarm_inactive", "Docker Swarm is not active on this machine.", 409);
  }
}

async function engineGetList<T>(client: DockerClient, path: string): Promise<T[]> {
  const answer = await client.send("GET", path, 5000);
  if (answer.status >= 400) throw new DockerStackError("engine_error", engineMessage(answer.body, answer.status), 502);
  return Array.isArray(answer.body) ? (answer.body as T[]) : [];
}

function labelFilterQuery(label: string): string {
  return `?filters=${encodeURIComponent(JSON.stringify({ label: [label] }))}`;
}

function summarizeService(svc: RawSwarmService, tasks: RawSwarmTask[]): StackServiceInfo {
  const spec = svc.Spec ?? {};
  const mode: StackServiceInfo["mode"] = spec.Mode?.Replicated ? "replicated" : spec.Mode?.Global ? "global" : "unknown";
  const svcTasks = tasks.filter((t) => t.ServiceID === svc.ID);
  const runningReplicas = svcTasks.filter((t) => t.DesiredState === "running" && t.Status?.State === "running").length;
  const desiredReplicas = mode === "replicated"
    ? (typeof spec.Mode?.Replicated?.Replicas === "number" ? spec.Mode.Replicated.Replicas : 0)
    : svcTasks.filter((t) => t.DesiredState === "running").length;
  const ports = (spec.EndpointSpec?.Ports ?? [])
    .filter((p) => typeof p.TargetPort === "number")
    .map((p) => ({
      published: typeof p.PublishedPort === "number" ? p.PublishedPort : null,
      target: p.TargetPort!,
      protocol: p.Protocol ?? "tcp",
      ...(p.PublishMode ? { mode: p.PublishMode } : {}),
    }));
  return {
    id: svc.ID,
    name: spec.Name ?? svc.ID,
    mode,
    runningReplicas,
    desiredReplicas,
    replicas: `${runningReplicas}/${desiredReplicas}`,
    image: spec.TaskTemplate?.ContainerSpec?.Image ?? "",
    ports,
  };
}

/* ----------------------------------------------------- Public read API */

/** Lists all Swarm stacks merged with `managed_stacks` (FR-001). */
export async function listStacks(client: DockerClient, options?: StackOptions): Promise<StackSummary[]> {
  await ensureSwarmManager(client);
  const [services, tasks] = await Promise.all([
    engineGetList<RawSwarmService>(client, `/services${labelFilterQuery(STACK_NAMESPACE_LABEL)}`),
    engineGetList<RawSwarmTask>(client, "/tasks"),
  ]);
  const managedRows = listManagedStacks(options?.db, { baseDir: resolveBaseDir(options) });
  const managedByName = new Map(managedRows.map((r) => [r.name, r]));

  const grouped = new Map<string, RawSwarmService[]>();
  for (const svc of services) {
    const ns = svc.Spec?.Labels?.[STACK_NAMESPACE_LABEL]?.trim();
    if (!ns) continue;
    const list = grouped.get(ns) ?? [];
    list.push(svc);
    grouped.set(ns, list);
  }

  const names = new Set<string>([...grouped.keys(), ...managedByName.keys()]);
  const summaries: StackSummary[] = [];
  for (const name of [...names].sort()) {
    const svcs = grouped.get(name) ?? [];
    const managed = managedByName.get(name);
    const source = managed ? readStackSourceSummary(managed) : null;
    let runningReplicas = 0;
    let desiredReplicas = 0;
    for (const s of svcs) {
      const summary = summarizeService(s, tasks);
      runningReplicas += summary.runningReplicas;
      desiredReplicas += summary.desiredReplicas;
    }
    summaries.push({
      name,
      services: svcs.length,
      runningReplicas,
      desiredReplicas,
      origin: source ? source.origin : "none",
      status: svcs.length > 0 ? "running" : "stopped",
      updatedAt: source ? source.updatedAt : null,
      source,
    });
  }
  return summaries;
}

/** Returns the full detail of one stack including source metadata (FR-001, FR-002). */
export async function getStackDetail(client: DockerClient, name: string, options?: StackOptions): Promise<StackDetail> {
  validateStackName(name);
  await ensureSwarmManager(client);
  const filter = labelFilterQuery(`${STACK_NAMESPACE_LABEL}=${name}`);
  const [services, tasks, networks, configs, secrets] = await Promise.all([
    engineGetList<RawSwarmService>(client, `/services${filter}`),
    engineGetList<RawSwarmTask>(client, "/tasks"),
    engineGetList<RawNetwork>(client, `/networks${filter}`),
    engineGetList<RawConfigOrSecret>(client, `/configs${filter}`),
    engineGetList<RawConfigOrSecret>(client, `/secrets${filter}`),
  ]);
  const base = resolveBaseDir(options);
  const managed = getManagedStack(name, options?.db, { baseDir: base });
  const source = managed ? readStackSourceSummary(managed) : null;
  const file = managed && source && !source.missing
    ? readManagedFileInfo(name, managed.source_path, managed.origin, base)
    : null;

  if (!services.length && !networks.length && !configs.length && !secrets.length && !managed) {
    throw new DockerStackError("not_found", `Stack "${name}" was not found on this Swarm or in managed_stacks.`, 404);
  }
  const serviceInfos = services
    .map((s) => summarizeService(s, tasks))
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    name,
    status: serviceInfos.length > 0 ? "running" : "stopped",
    origin: source ? source.origin : "none",
    source,
    services: serviceInfos,
    networks: networks.map((n) => ({ id: n.Id, name: n.Name ?? n.Id, driver: n.Driver ?? null, scope: n.Scope ?? null })).sort((a, b) => a.name.localeCompare(b.name)),
    configs: configs.map((c) => ({ id: c.ID, name: c.Spec?.Name ?? c.ID })).sort((a, b) => a.name.localeCompare(b.name)),
    secrets: secrets.map((s) => ({ id: s.ID, name: s.Spec?.Name ?? s.ID })).sort((a, b) => a.name.localeCompare(b.name)),
    file,
  };
}

/* ----------------------------------------------------- YAML validation & save */

function parseYamlErrors(stderr: string, stdout: string): YamlValidationIssue[] {
  const combined = [stderr.trim(), stdout.trim()].filter(Boolean).join("\n");
  if (!combined) return [{ message: "docker stack config rejected the YAML." }];
  return combined.split(/\r?\n/).filter((l) => l.trim()).map((raw) => {
    const match = /\bline\s+(\d+)\b/i.exec(raw);
    return {
      ...(match ? { line: Number(match[1]) } : {}),
      message: raw.trim(),
    };
  });
}

/** Validates stack YAML by invoking `docker stack config -c -` via stdin with `cwd` (FR-005, AC-008). */
export async function validateStackYaml(
  yaml: string,
  socketPath: string,
  options?: StackOptions & { cwd?: string },
): Promise<string> {
  validateStackYamlSize(yaml);
  const runner = resolveCliRunner(options);
  const res = await runner(["stack", "config", "-c", "-"], {
    ...(options?.cwd ? { cwd: options.cwd } : {}),
    stdin: yaml,
    env: { DOCKER_HOST: `unix://${socketPath}` },
    timeoutMs: STACK_CLI_TIMEOUT_MS,
  });
  if (res.exitCode !== 0) {
    const errors = parseYamlErrors(res.stderr, res.stdout);
    const message = errors.map((e) => e.message).join("; ");
    throw new DockerStackError("invalid_yaml", message, 422, { errors });
  }
  return res.stdout;
}

function formatVersionTimestamp(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}-${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
}

function archiveVersion(versionsDir: string, previous: string, now: Date): string {
  mkdirSync(versionsDir, { recursive: true, mode: 0o700 });
  chmodSync(versionsDir, 0o700);
  const stamp = formatVersionTimestamp(now);
  let candidate = `${stamp}.yml`;
  let suffix = 1;
  while (existsSync(join(versionsDir, candidate))) {
    candidate = `${stamp}-${suffix++}.yml`;
  }
  const versionPath = join(versionsDir, candidate);
  writeFileSync(versionPath, previous, { mode: 0o600 });
  chmodSync(versionPath, 0o600);

  const existing = readdirSync(versionsDir).filter((f) => f.endsWith(".yml")).sort();
  while (existing.length > MAX_STACK_VERSIONS) {
    const oldest = existing.shift()!;
    rmSync(join(versionsDir, oldest), { force: true });
  }
  return candidate;
}

function atomicWriteInPlace(targetPath: string, content: string, mode: number, uid?: number, gid?: number): void {
  const dir = dirname(targetPath);
  const tmpPath = join(dir, `.${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.tmp`);
  try {
    writeFileSync(tmpPath, content, { mode });
    chmodSync(tmpPath, mode);
    if (uid !== undefined && gid !== undefined) {
      try {
        chownSync(tmpPath, uid, gid);
      } catch {
        // Non-root users cannot chown to another uid; preserve current user ownership.
      }
    }
    renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      rmSync(tmpPath, { force: true });
    } catch {
      // Ignore cleanup error.
    }
    const code = (err as { code?: string })?.code;
    if (code === "EACCES" || code === "EPERM" || code === "EROFS") {
      throw new DockerStackError("permission_denied", `Cannot write source file "${targetPath}": permission denied.`, 400, { path: targetPath });
    }
    throw err;
  }
}

async function stackExistsInSwarm(name: string, socketPath: string, client?: DockerClient): Promise<boolean> {
  const c = client ?? new DockerClient(socketPath);
  try {
    const res = await c.send("GET", `/services${labelFilterQuery(`${STACK_NAMESPACE_LABEL}=${name}`)}`, 5000);
    if (res.status >= 400) return false;
    return Array.isArray(res.body) && res.body.length > 0;
  } catch {
    return false;
  }
}

/**
 * Validates and saves a stack YAML file (FR-005, FR-006, AC-006, AC-007, AC-008, AC-010).
 *
 * - Managed stack: requires `baseSha256` matching the current file on disk,
 *   validates in the source file's directory, archives previous content to
 *   `~/.setupvibe/stacks/<name>/versions/` (`0600`), writes atomically in place
 *   preserving mode and owner, and updates `managed_stacks.source_sha256`.
 * - Running unmanaged stack: refused with instructions to adopt its source file.
 * - Brand-new stack: creates `~/.setupvibe/stacks/<name>/stack.yml` (`0600`)
 *   and registers it in `managed_stacks` with origin `setupvibe` (or `portainer`).
 */
export async function saveStackFile(
  name: string,
  yaml: string,
  socketPath: string,
  options?: StackOptions & { dryRun?: boolean; baseSha256?: string; client?: DockerClient },
): Promise<SaveStackResult> {
  validateStackName(name);
  const size = validateStackYamlSize(yaml);
  const base = resolveBaseDir(options);
  const managed = getManagedStack(name, options?.db, { baseDir: base });
  const now = (options?.now ?? (() => new Date()))();
  const nextSha = sha256Hex(yaml);

  if (managed) {
    if (!existsSync(managed.source_path)) {
      throw new DockerStackError(
        "source_missing",
        `Source file "${managed.source_path}" for stack "${name}" was not found on disk. Re-adopt or release the stack first.`,
        404,
        { path: managed.source_path },
      );
    }
    const previous = readFileSync(managed.source_path, "utf8");
    const currentSha256 = sha256Hex(previous);
    if (!options?.dryRun) {
      if (!options?.baseSha256 || options.baseSha256 !== currentSha256) {
        throw new DockerStackError(
          "conflict",
          options?.baseSha256
            ? `Source file "${managed.source_path}" changed since it was read (expected ${options.baseSha256}, current ${currentSha256}). Reload before saving.`
            : `Saving managed stack "${name}" requires --base-sha256 matching the current source file (${currentSha256}).`,
          409,
          { currentSha256, path: managed.source_path },
        );
      }
    }

    const sourceDir = dirname(managed.source_path);
    await validateStackYaml(yaml, socketPath, { ...options, cwd: sourceDir });

    if (options?.dryRun) {
      return { name, saved: false, dryRun: true, origin: managed.origin, path: managed.source_path, size, sha256: nextSha };
    }

    const st = statSync(managed.source_path);
    const { versionsDir } = stackPaths(name, base);
    let versionName: string | undefined;
    if (previous !== yaml) {
      versionName = archiveVersion(versionsDir, previous, now);
    }

    atomicWriteInPlace(managed.source_path, yaml, st.mode & 0o777, st.uid, st.gid);
    updateManagedStackSha(name, nextSha, now, options?.db);

    return {
      name,
      saved: true,
      dryRun: false,
      origin: managed.origin,
      path: managed.source_path,
      size,
      sha256: nextSha,
      ...(versionName ? { version: versionName } : {}),
    };
  }

  // Unmanaged: refuse if the stack already exists on Swarm.
  if (await stackExistsInSwarm(name, socketPath, options?.client)) {
    throw new DockerStackError(
      "unmanaged",
      `Stack "${name}" is running on Swarm without a registered source file. Select and adopt its source file first with \`setupvibe docker stack adopt ${name} --file <path>\`.`,
      400,
    );
  }

  // New stack created by SetupVibe.
  const { origin, dir, file } = stackPaths(name, base);
  const validationCwd = existsSync(dir) ? dir : existsSync(base) ? base : undefined;
  await validateStackYaml(yaml, socketPath, { ...options, cwd: validationCwd });

  if (options?.dryRun) {
    return { name, saved: false, dryRun: true, origin, path: file, size, sha256: nextSha };
  }

  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  atomicWriteInPlace(file, yaml, 0o600);
  const realPath = realpathSync(file);
  upsertManagedStack({ name, sourcePath: realPath, sha256: nextSha, origin, now }, options?.db);

  return {
    name,
    saved: true,
    dryRun: false,
    origin,
    path: realPath,
    size,
    sha256: nextSha,
  };
}

/* ----------------------------------------------------- Deploy & remove */

/** Builds the deploy plan by comparing the registered source file against running Swarm services (FR-007). */
export async function planStackDeploy(
  client: DockerClient,
  name: string,
  options?: StackOptions & { prune?: boolean },
): Promise<DeployPlan> {
  validateStackName(name);
  await ensureSwarmManager(client);
  const base = resolveBaseDir(options);
  const managed = getManagedStack(name, options?.db, { baseDir: base });
  if (!managed) {
    throw new DockerStackError(
      "unmanaged",
      `Stack "${name}" has no registered source file. Select and adopt its source file first with \`setupvibe docker stack adopt ${name} --file <path>\`.`,
      400,
    );
  }
  if (!existsSync(managed.source_path)) {
    throw new DockerStackError(
      "source_missing",
      `Source file "${managed.source_path}" for stack "${name}" was not found on disk.`,
      404,
      { path: managed.source_path },
    );
  }

  const yaml = readFileSync(managed.source_path, "utf8");
  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(yaml);
  } catch (err) {
    throw new DockerStackError("invalid_yaml", err instanceof Error ? err.message : "Could not parse stack YAML.", 422);
  }
  const declaredServices = new Set<string>(
    Object.keys(((parsed as { services?: Record<string, unknown> } | null)?.services) ?? {})
      .filter((k) => !k.startsWith("x-"))
      .map((k) => `${name}_${k}`),
  );

  const running = await engineGetList<RawSwarmService>(client, `/services${labelFilterQuery(`${STACK_NAMESPACE_LABEL}=${name}`)}`);
  const runningNames = new Set<string>(running.map((s) => s.Spec?.Name ?? s.ID));

  const create = [...declaredServices].filter((s) => !runningNames.has(s)).sort();
  const update = [...declaredServices].filter((s) => runningNames.has(s)).sort();
  const prune = options?.prune === true;
  const remove = prune ? [...runningNames].filter((s) => !declaredServices.has(s)).sort() : [];
  const warnings = name === PORTAINER_STACK_NAME ? [PORTAINER_WARNING] : [];

  return { name, file: managed.source_path, origin: managed.origin, prune, create, update, remove, warnings };
}

/** Validates in the source directory and executes `docker stack deploy` from the source file (FR-007, AC-008, AC-009). */
export async function deployStack(
  client: DockerClient,
  name: string,
  socketPath: string,
  options?: StackOptions & { prune?: boolean },
): Promise<{ plan: DeployPlan; output: string }> {
  const plan = await planStackDeploy(client, name, options);
  const sourceDir = dirname(plan.file);
  const yaml = readFileSync(plan.file, "utf8");
  await validateStackYaml(yaml, socketPath, { ...options, cwd: sourceDir });

  const argv = [
    "stack", "deploy",
    "--detach=true",
    "--with-registry-auth",
    ...(plan.prune ? ["--prune"] : []),
    "-c", plan.file,
    name,
  ];
  const runner = resolveCliRunner(options);
  const res = await runner(argv, {
    cwd: sourceDir,
    env: { DOCKER_HOST: `unix://${socketPath}` },
    timeoutMs: STACK_CLI_TIMEOUT_MS,
  });
  if (res.exitCode !== 0) {
    const message = res.stderr.trim() || res.stdout.trim() || `docker stack deploy exited with ${res.exitCode}.`;
    throw new DockerStackError("cli_error", message, 502);
  }
  const deployedSha = sha256Hex(yaml);
  recordManagedStackDeploy(name, deployedSha, options?.now?.(), options?.db);
  return { plan, output: [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join("\n") };
}

/** Builds the removal plan listing services, networks, configs and secrets (FR-007). */
export async function planStackRemove(
  client: DockerClient,
  name: string,
  options?: StackOptions & { deleteFile?: boolean },
): Promise<RemovePlan> {
  const detail = await getStackDetail(client, name, options);
  const warnings: string[] = [];
  if (name === PORTAINER_STACK_NAME) warnings.push(PORTAINER_WARNING);
  const wantsDelete = options?.deleteFile === true;
  if (wantsDelete && detail.origin === "adopted") {
    warnings.push(`Stack "${name}" uses an adopted source file (${detail.source?.path ?? ""}); --delete-file will never delete the adopted source file and will only remove the managed_stacks record.`);
  }
  return {
    name,
    deleteFile: wantsDelete && detail.origin === "setupvibe",
    origin: detail.origin,
    services: detail.services.map((s) => s.name),
    networks: detail.networks.map((n) => n.name),
    configs: detail.configs.map((c) => c.name),
    secrets: detail.secrets.map((s) => s.name),
    warnings,
  };
}

/** Executes `docker stack rm <name>`; deletes stack dir only when origin is `setupvibe` (T019). */
export async function removeStack(
  client: DockerClient,
  name: string,
  socketPath: string,
  options?: StackOptions & { deleteFile?: boolean },
): Promise<{ plan: RemovePlan; output: string; fileDeleted: boolean }> {
  const plan = await planStackRemove(client, name, options);
  let output = "";
  const hasSwarmResources = plan.services.length > 0 || plan.networks.length > 0 || plan.configs.length > 0 || plan.secrets.length > 0;
  if (hasSwarmResources) {
    const runner = resolveCliRunner(options);
    const res = await runner(["stack", "rm", name], {
      env: { DOCKER_HOST: `unix://${socketPath}` },
      timeoutMs: STACK_CLI_TIMEOUT_MS,
    });
    if (res.exitCode !== 0) {
      const message = res.stderr.trim() || res.stdout.trim() || `docker stack rm exited with ${res.exitCode}.`;
      throw new DockerStackError("cli_error", message, 502);
    }
    output = [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join("\n");
  }

  let fileDeleted = false;
  if (options?.deleteFile) {
    if (plan.origin === "setupvibe") {
      const { dir } = stackPaths(name, resolveBaseDir(options));
      if (existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
        fileDeleted = true;
      }
      deleteManagedStack(name, options?.db);
    } else if (plan.origin === "adopted") {
      // Adopted source file is never deleted; remove only the managed_stacks row.
      deleteManagedStack(name, options?.db);
    }
  }
  return { plan, output, fileDeleted };
}
