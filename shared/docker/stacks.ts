/**
 * Docker Swarm stacks core module (spec 0088, FR-001 to FR-007, NFR-003).
 *
 * Swarm does not store stack YAML files: a stack is the set of services,
 * networks, configs and secrets carrying the `com.docker.stack.namespace`
 * label. Reads (`listStacks`, `getStackDetail`, `exportStackYaml`) talk to
 * the Engine API through `DockerClient`; YAML validation (`docker stack
 * config`), deploy (`docker stack deploy`) and removal (`docker stack rm`)
 * invoke the `docker` CLI against the same socket (`DOCKER_HOST=unix://...`)
 * with a 120 s timeout.
 *
 * Managed stack files live at `~/.setupvibe/stacks/<name>/stack.yml` (mode
 * `0600` in a `0700` directory) with up to 10 previous versions in
 * `versions/<YYYYMMDD-HHMMSS>.yml`. The `portainer` stack uses
 * `~/.setupvibe/portainer/stack.yml` (spec 0084).
 *
 * The CLI runner and base directory are injectable for unit and integration
 * tests so no test touches the real Docker daemon, CLI or user home.
 */
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { baseDir as defaultBaseDir } from "../core/config/paths.ts";
import type { DockerClient } from "../service/sources/docker.ts";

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

/** Warning always attached to reconstructed Compose YAML from running services. */
export const RECONSTRUCTED_WARNING = "This YAML was reconstructed from running Swarm services and must be reviewed before saving or deploying.";

export type StackOrigin = "setupvibe" | "portainer" | "none";

export type DockerStackErrorCode =
  | "invalid_name"
  | "yaml_too_large"
  | "invalid_yaml"
  | "not_found"
  | "no_file"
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
      code === "invalid_name" || code === "yaml_too_large" || code === "no_file" ? 400
      : code === "not_found" ? 404
      : code === "swarm_inactive" ? 409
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
  options?: { env?: Record<string, string | undefined>; stdin?: string; timeoutMs?: number },
) => Promise<StackCliResult>;

/** Common options for stack functions (injectable baseDir and CLI runner for tests). */
export interface StackOptions {
  baseDir?: string;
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
  origin: "setupvibe" | "portainer";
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
  services: StackServiceInfo[];
  networks: Array<{ id: string; name: string; driver: string | null; scope: string | null }>;
  configs: Array<{ id: string; name: string }>;
  secrets: Array<{ id: string; name: string }>;
  file: StackFileInfo | null;
}

/** Result of `exportStackYaml`. */
export interface ExportStackResult {
  name: string;
  yaml: string;
  warnings: string[];
  reconstructed: true;
}

/** Result of `saveStackFile`. */
export interface SaveStackResult {
  name: string;
  saved: boolean;
  dryRun: boolean;
  origin: "setupvibe" | "portainer";
  path: string;
  size: number;
  sha256: string;
  version?: string;
}

/** Plan returned by `planStackDeploy`. */
export interface DeployPlan {
  name: string;
  file: string;
  origin: "setupvibe" | "portainer";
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

/** Paths and origin of a stack's file on disk. */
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

function readStackFileInfo(name: string, base: string): StackFileInfo | null {
  const { origin, file, versionsDir } = stackPaths(name, base);
  if (!existsSync(file)) return null;
  const yaml = readFileSync(file, "utf8");
  const st = statSync(file);
  const versions: Array<{ name: string; size: number; updatedAt: string }> = [];
  if (existsSync(versionsDir)) {
    for (const entry of readdirSync(versionsDir).filter((f) => f.endsWith(".yml")).sort().reverse()) {
      const vp = join(versionsDir, entry);
      try {
        const vst = statSync(vp);
        versions.push({ name: entry, size: vst.size, updatedAt: vst.mtime.toISOString() });
      } catch {
        // Ignore vanished version file.
      }
    }
  }
  return {
    origin,
    path: file,
    yaml,
    size: Buffer.byteLength(yaml, "utf8"),
    sha256: sha256Hex(yaml),
    updatedAt: st.mtime.toISOString(),
    versions,
  };
}

/** Scans disk for saved stacks (`~/.setupvibe/stacks/<name>/stack.yml` and `portainer/stack.yml`). */
function scanSavedStacks(base: string): Map<string, { origin: "setupvibe" | "portainer"; updatedAt: string }> {
  const found = new Map<string, { origin: "setupvibe" | "portainer"; updatedAt: string }>();
  const portainerFile = join(base, PORTAINER_STACK_NAME, "stack.yml");
  if (existsSync(portainerFile)) {
    try {
      found.set(PORTAINER_STACK_NAME, { origin: "portainer", updatedAt: statSync(portainerFile).mtime.toISOString() });
    } catch {
      // Ignore unreadable file.
    }
  }
  const stacksRoot = join(base, "stacks");
  if (existsSync(stacksRoot)) {
    for (const entry of readdirSync(stacksRoot)) {
      if (!STACK_NAME_PATTERN.test(entry) || entry === PORTAINER_STACK_NAME) continue;
      const file = join(stacksRoot, entry, "stack.yml");
      if (!existsSync(file)) continue;
      try {
        found.set(entry, { origin: "setupvibe", updatedAt: statSync(file).mtime.toISOString() });
      } catch {
        // Ignore unreadable file.
      }
    }
  }
  return found;
}

/* ----------------------------------------------------- Engine API helpers */

interface RawSwarmService {
  ID: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string>;
    Mode?: { Replicated?: { Replicas?: number }; Global?: Record<string, unknown> };
    TaskTemplate?: {
      ContainerSpec?: {
        Image?: string;
        Command?: string[];
        Args?: string[];
        Env?: string[];
        Labels?: Record<string, string>;
        Mounts?: Array<{
          Type?: string;
          Source?: string;
          Target?: string;
          ReadOnly?: boolean;
          TmpfsOptions?: { SizeBytes?: number; Mode?: number };
        }>;
        Configs?: Array<{ ConfigID?: string; ConfigName?: string; File?: { Name?: string; UID?: string; GID?: string; Mode?: number } }>;
        Secrets?: Array<{ SecretID?: string; SecretName?: string; File?: { Name?: string; UID?: string; GID?: string; Mode?: number } }>;
        Dir?: string;
        User?: string;
        Hostname?: string;
      };
      Networks?: Array<{ Target?: string; Aliases?: string[] }>;
      Placement?: {
        Constraints?: string[];
        Preferences?: Array<{ Spread?: { SpreadDescriptor?: string } }>;
      };
      Resources?: {
        Limits?: { NanoCPUs?: number; MemoryBytes?: number; Pids?: number };
        Reservations?: { NanoCPUs?: number; MemoryBytes?: number };
      };
      RestartPolicy?: { Condition?: string; Delay?: number; MaxAttempts?: number; Window?: number };
    };
    UpdateConfig?: {
      Parallelism?: number;
      Delay?: number;
      FailureAction?: string;
      Monitor?: number;
      MaxFailureRatio?: number;
      Order?: string;
    };
    RollbackConfig?: {
      Parallelism?: number;
      Delay?: number;
      FailureAction?: string;
      Monitor?: number;
      MaxFailureRatio?: number;
      Order?: string;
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
  Attachable?: boolean;
  Internal?: boolean;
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

/** Lists all Swarm stacks merged with saved stack files on disk (FR-001). */
export async function listStacks(client: DockerClient, options?: StackOptions): Promise<StackSummary[]> {
  await ensureSwarmManager(client);
  const [services, tasks] = await Promise.all([
    engineGetList<RawSwarmService>(client, `/services${labelFilterQuery(STACK_NAMESPACE_LABEL)}`),
    engineGetList<RawSwarmTask>(client, "/tasks"),
  ]);
  const saved = scanSavedStacks(resolveBaseDir(options));
  const grouped = new Map<string, RawSwarmService[]>();
  for (const svc of services) {
    const ns = svc.Spec?.Labels?.[STACK_NAMESPACE_LABEL]?.trim();
    if (!ns) continue;
    const list = grouped.get(ns) ?? [];
    list.push(svc);
    grouped.set(ns, list);
  }

  const names = new Set<string>([...grouped.keys(), ...saved.keys()]);
  const summaries: StackSummary[] = [];
  for (const name of [...names].sort()) {
    const svcs = grouped.get(name) ?? [];
    const fileMeta = saved.get(name);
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
      origin: fileMeta?.origin ?? "none",
      status: svcs.length > 0 ? "running" : "stopped",
      updatedAt: fileMeta?.updatedAt ?? null,
    });
  }
  return summaries;
}

/** Returns the full detail of one stack (FR-002). */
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
  const file = readStackFileInfo(name, resolveBaseDir(options));
  if (!services.length && !networks.length && !configs.length && !secrets.length && !file) {
    throw new DockerStackError("not_found", `Stack "${name}" was not found on this Swarm or in saved files.`, 404);
  }
  const serviceInfos = services
    .map((s) => summarizeService(s, tasks))
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    name,
    status: serviceInfos.length > 0 ? "running" : "stopped",
    origin: file?.origin ?? "none",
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

/** Validates stack YAML by invoking `docker stack config -c <temp 0600 file>`. */
export async function validateStackYaml(yaml: string, socketPath: string, options?: StackOptions): Promise<string> {
  validateStackYamlSize(yaml);
  const tmpDir = mkdtempSync(join(tmpdir(), "sv-stack-cfg-"));
  try {
    chmodSync(tmpDir, 0o700);
    const tmpFile = join(tmpDir, "stack.yml");
    writeFileSync(tmpFile, yaml, { mode: 0o600 });
    chmodSync(tmpFile, 0o600);
    const runner = resolveCliRunner(options);
    const res = await runner(["stack", "config", "-c", tmpFile], {
      env: { DOCKER_HOST: `unix://${socketPath}` },
      timeoutMs: STACK_CLI_TIMEOUT_MS,
    });
    if (res.exitCode !== 0) {
      const errors = parseYamlErrors(res.stderr, res.stdout);
      const message = errors.map((e) => e.message).join("; ");
      throw new DockerStackError("invalid_yaml", message, 422, { errors });
    }
    return res.stdout;
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function formatVersionTimestamp(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}-${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
}

/**
 * Validates and saves a stack YAML file with `0700` directory and `0600` file
 * permissions, retaining up to 10 previous versions in `versions/` (FR-003,
 * FR-004, NFR-003).
 */
export async function saveStackFile(
  name: string,
  yaml: string,
  socketPath: string,
  options?: StackOptions & { dryRun?: boolean },
): Promise<SaveStackResult> {
  validateStackName(name);
  const size = validateStackYamlSize(yaml);
  await validateStackYaml(yaml, socketPath, options);

  const { origin, dir, file, versionsDir } = stackPaths(name, resolveBaseDir(options));
  const sha256 = sha256Hex(yaml);

  if (options?.dryRun) {
    return { name, saved: false, dryRun: true, origin, path: file, size, sha256 };
  }

  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);

  let versionName: string | undefined;
  if (existsSync(file)) {
    const previous = readFileSync(file, "utf8");
    if (previous !== yaml) {
      mkdirSync(versionsDir, { recursive: true, mode: 0o700 });
      chmodSync(versionsDir, 0o700);
      const stamp = formatVersionTimestamp((options?.now ?? (() => new Date()))());
      let candidate = `${stamp}.yml`;
      let suffix = 1;
      while (existsSync(join(versionsDir, candidate))) {
        candidate = `${stamp}-${suffix++}.yml`;
      }
      const versionPath = join(versionsDir, candidate);
      writeFileSync(versionPath, previous, { mode: 0o600 });
      chmodSync(versionPath, 0o600);
      versionName = candidate;

      const existing = readdirSync(versionsDir).filter((f) => f.endsWith(".yml")).sort();
      while (existing.length > MAX_STACK_VERSIONS) {
        const oldest = existing.shift()!;
        rmSync(join(versionsDir, oldest), { force: true });
      }
    }
  }

  writeFileSync(file, yaml, { mode: 0o600 });
  chmodSync(file, 0o600);

  return {
    name,
    saved: true,
    dryRun: false,
    origin,
    path: file,
    size,
    sha256,
    ...(versionName ? { version: versionName } : {}),
  };
}

/* ----------------------------------------------------- YAML export (FR-005) */

function stripImageDigest(image: string): string {
  const idx = image.indexOf("@sha256:");
  return idx === -1 ? image : image.slice(0, idx);
}

function stripStackPrefix(fullName: string, stackName: string): string {
  const prefix = `${stackName}_`;
  return fullName.startsWith(prefix) ? fullName.slice(prefix.length) : fullName;
}

function filterStackLabels(labels: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!labels) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(labels)) {
    if (k.startsWith("com.docker.stack.")) continue;
    out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function formatNanoCpus(nano: number): string {
  const value = nano / 1_000_000_000;
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
}

function formatDurationNs(ns: number): string {
  if (ns <= 0) return "0s";
  if (ns % 1_000_000_000 === 0) return `${ns / 1_000_000_000}s`;
  if (ns % 1_000_000 === 0) return `${ns / 1_000_000}ms`;
  return `${ns}ns`;
}

function formatMemoryBytes(bytes: number): string {
  if (bytes > 0 && bytes % (1024 * 1024 * 1024) === 0) return `${bytes / (1024 * 1024 * 1024)}G`;
  if (bytes > 0 && bytes % (1024 * 1024) === 0) return `${bytes / (1024 * 1024)}M`;
  if (bytes > 0 && bytes % 1024 === 0) return `${bytes / 1024}K`;
  return `${bytes}b`;
}

/**
 * Reconstructs a Compose YAML file from the running Swarm services, networks,
 * configs and secrets of a stack (FR-005, DEC-002).
 */
export async function exportStackYaml(client: DockerClient, name: string, _options?: StackOptions): Promise<ExportStackResult> {
  validateStackName(name);
  await ensureSwarmManager(client);
  const filter = labelFilterQuery(`${STACK_NAMESPACE_LABEL}=${name}`);
  const [services, allNetworks, allConfigs, allSecrets] = await Promise.all([
    engineGetList<RawSwarmService>(client, `/services${filter}`),
    engineGetList<RawNetwork>(client, "/networks"),
    engineGetList<RawConfigOrSecret>(client, "/configs"),
    engineGetList<RawConfigOrSecret>(client, "/secrets"),
  ]);

  if (!services.length) {
    throw new DockerStackError("not_found", `Stack "${name}" has no running services on this Swarm to export.`, 404);
  }

  const warnings: string[] = [RECONSTRUCTED_WARNING];
  const networkById = new Map<string, RawNetwork>();
  for (const n of allNetworks) {
    networkById.set(n.Id, n);
    if (n.Name) networkById.set(n.Name, n);
  }
  const configById = new Map<string, RawConfigOrSecret>();
  for (const c of allConfigs) configById.set(c.ID, c);
  const secretById = new Map<string, RawConfigOrSecret>();
  for (const s of allSecrets) secretById.set(s.ID, s);

  const composeServices: Record<string, Record<string, unknown>> = {};
  const topNetworks: Record<string, Record<string, unknown>> = {};
  const topVolumes: Record<string, Record<string, unknown>> = {};
  const topConfigs: Record<string, Record<string, unknown>> = {};
  const topSecrets: Record<string, Record<string, unknown>> = {};

  for (const svc of [...services].sort((a, b) => (a.Spec?.Name ?? "").localeCompare(b.Spec?.Name ?? ""))) {
    const spec = svc.Spec ?? {};
    const fullName = spec.Name ?? svc.ID;
    const key = stripStackPrefix(fullName, name);
    const cs = spec.TaskTemplate?.ContainerSpec ?? {};
    const entry: Record<string, unknown> = {};

    if (cs.Image) entry.image = stripImageDigest(cs.Image);
    if (cs.Command?.length) entry.entrypoint = cs.Command;
    if (cs.Args?.length) entry.command = cs.Args;
    if (cs.Dir) entry.working_dir = cs.Dir;
    if (cs.User) entry.user = cs.User;
    if (cs.Hostname) entry.hostname = cs.Hostname;
    if (cs.Env?.length) entry.environment = cs.Env;

    const containerLabels = filterStackLabels(cs.Labels);
    if (containerLabels) entry.labels = containerLabels;

    // Ports
    const ports = spec.EndpointSpec?.Ports ?? [];
    if (ports.length) {
      entry.ports = ports.map((p) => {
        const portObj: Record<string, unknown> = { target: p.TargetPort };
        if (p.PublishedPort) portObj.published = p.PublishedPort;
        if (p.Protocol) portObj.protocol = p.Protocol;
        if (p.PublishMode) portObj.mode = p.PublishMode;
        return portObj;
      });
    }

    // Mounts / Volumes
    if (cs.Mounts?.length) {
      const volumes: unknown[] = [];
      for (const m of cs.Mounts) {
        if (!m.Target) continue;
        if (m.Type === "bind" && m.Source) {
          volumes.push(`${m.Source}:${m.Target}${m.ReadOnly ? ":ro" : ""}`);
        } else if (m.Type === "volume" && m.Source) {
          const isStackOwned = m.Source.startsWith(`${name}_`);
          const volKey = isStackOwned ? stripStackPrefix(m.Source, name) : m.Source;
          volumes.push(`${volKey}:${m.Target}${m.ReadOnly ? ":ro" : ""}`);
          topVolumes[volKey] = isStackOwned ? {} : { external: true };
        } else if (m.Type === "tmpfs") {
          volumes.push({ type: "tmpfs", target: m.Target });
        } else {
          warnings.push(`Service "${key}" has a mount of type "${m.Type ?? "unknown"}" on "${m.Target}" that could not be fully represented.`);
        }
      }
      if (volumes.length) entry.volumes = volumes;
    }

    // Networks
    if (spec.TaskTemplate?.Networks?.length) {
      const svcNetworks: string[] = [];
      for (const netRef of spec.TaskTemplate.Networks) {
        if (!netRef.Target) continue;
        const resolved = networkById.get(netRef.Target);
        const netName = resolved?.Name ?? netRef.Target;
        const isStackOwned = resolved?.Labels?.[STACK_NAMESPACE_LABEL] === name;
        const netKey = isStackOwned ? stripStackPrefix(netName, name) : netName;
        svcNetworks.push(netKey);
        if (!topNetworks[netKey]) {
          topNetworks[netKey] = isStackOwned
            ? { ...(resolved?.Driver ? { driver: resolved.Driver } : {}) }
            : { external: true };
        }
      }
      if (svcNetworks.length) entry.networks = svcNetworks;
    }

    // Configs
    if (cs.Configs?.length) {
      const svcConfigs: Array<Record<string, unknown>> = [];
      for (const cfg of cs.Configs) {
        const raw = cfg.ConfigID ? configById.get(cfg.ConfigID) : undefined;
        const cfgName = cfg.ConfigName ?? raw?.Spec?.Name ?? cfg.ConfigID ?? "config";
        const isStackOwned = raw?.Spec?.Labels?.[STACK_NAMESPACE_LABEL] === name;
        const cfgKey = isStackOwned ? stripStackPrefix(cfgName, name) : cfgName;
        svcConfigs.push({
          source: cfgKey,
          ...(cfg.File?.Name ? { target: cfg.File.Name } : {}),
        });
        if (!topConfigs[cfgKey]) {
          topConfigs[cfgKey] = { external: true, ...(cfgKey !== cfgName ? { name: cfgName } : {}) };
          warnings.push(`Config "${cfgName}" is referenced as external because Swarm does not expose source file paths.`);
        }
      }
      if (svcConfigs.length) entry.configs = svcConfigs;
    }

    // Secrets
    if (cs.Secrets?.length) {
      const svcSecrets: Array<Record<string, unknown>> = [];
      for (const sec of cs.Secrets) {
        const raw = sec.SecretID ? secretById.get(sec.SecretID) : undefined;
        const secName = sec.SecretName ?? raw?.Spec?.Name ?? sec.SecretID ?? "secret";
        const isStackOwned = raw?.Spec?.Labels?.[STACK_NAMESPACE_LABEL] === name;
        const secKey = isStackOwned ? stripStackPrefix(secName, name) : secName;
        svcSecrets.push({
          source: secKey,
          ...(sec.File?.Name ? { target: sec.File.Name } : {}),
        });
        if (!topSecrets[secKey]) {
          topSecrets[secKey] = { external: true, ...(secKey !== secName ? { name: secName } : {}) };
          warnings.push(`Secret "${secName}" is referenced as external because Swarm does not expose secret values.`);
        }
      }
      if (svcSecrets.length) entry.secrets = svcSecrets;
    }

    // Deploy section
    const deploy: Record<string, unknown> = {};
    if (spec.Mode?.Global) {
      deploy.mode = "global";
    } else if (spec.Mode?.Replicated) {
      deploy.mode = "replicated";
      if (typeof spec.Mode.Replicated.Replicas === "number") deploy.replicas = spec.Mode.Replicated.Replicas;
    }

    const svcLabels = filterStackLabels(spec.Labels);
    if (svcLabels) deploy.labels = svcLabels;

    const placement = spec.TaskTemplate?.Placement;
    if (placement?.Constraints?.length || placement?.Preferences?.length) {
      const pl: Record<string, unknown> = {};
      if (placement.Constraints?.length) pl.constraints = placement.Constraints;
      if (placement.Preferences?.length) {
        pl.preferences = placement.Preferences
          .filter((p) => p.Spread?.SpreadDescriptor)
          .map((p) => ({ spread: p.Spread!.SpreadDescriptor }));
      }
      if (Object.keys(pl).length) deploy.placement = pl;
    }

    const res = spec.TaskTemplate?.Resources;
    if (res?.Limits || res?.Reservations) {
      const resources: Record<string, unknown> = {};
      if (res.Limits) {
        const limits: Record<string, unknown> = {};
        if (typeof res.Limits.NanoCPUs === "number" && res.Limits.NanoCPUs > 0) limits.cpus = formatNanoCpus(res.Limits.NanoCPUs);
        if (typeof res.Limits.MemoryBytes === "number" && res.Limits.MemoryBytes > 0) limits.memory = formatMemoryBytes(res.Limits.MemoryBytes);
        if (typeof res.Limits.Pids === "number" && res.Limits.Pids > 0) limits.pids = res.Limits.Pids;
        if (Object.keys(limits).length) resources.limits = limits;
      }
      if (res.Reservations) {
        const reservations: Record<string, unknown> = {};
        if (typeof res.Reservations.NanoCPUs === "number" && res.Reservations.NanoCPUs > 0) reservations.cpus = formatNanoCpus(res.Reservations.NanoCPUs);
        if (typeof res.Reservations.MemoryBytes === "number" && res.Reservations.MemoryBytes > 0) reservations.memory = formatMemoryBytes(res.Reservations.MemoryBytes);
        if (Object.keys(reservations).length) resources.reservations = reservations;
      }
      if (Object.keys(resources).length) deploy.resources = resources;
    }

    const rp = spec.TaskTemplate?.RestartPolicy;
    if (rp && (rp.Condition || rp.Delay !== undefined || rp.MaxAttempts !== undefined || rp.Window !== undefined)) {
      const restart: Record<string, unknown> = {};
      if (rp.Condition) restart.condition = rp.Condition;
      if (typeof rp.Delay === "number") restart.delay = formatDurationNs(rp.Delay);
      if (typeof rp.MaxAttempts === "number") restart.max_attempts = rp.MaxAttempts;
      if (typeof rp.Window === "number") restart.window = formatDurationNs(rp.Window);
      deploy.restart_policy = restart;
    }

    const uc = spec.UpdateConfig;
    if (uc) {
      const update: Record<string, unknown> = {};
      if (typeof uc.Parallelism === "number") update.parallelism = uc.Parallelism;
      if (typeof uc.Delay === "number") update.delay = formatDurationNs(uc.Delay);
      if (uc.FailureAction) update.failure_action = uc.FailureAction;
      if (typeof uc.Monitor === "number") update.monitor = formatDurationNs(uc.Monitor);
      if (typeof uc.MaxFailureRatio === "number") update.max_failure_ratio = uc.MaxFailureRatio;
      if (uc.Order) update.order = uc.Order;
      if (Object.keys(update).length) deploy.update_config = update;
    }

    if (Object.keys(deploy).length) entry.deploy = deploy;
    composeServices[key] = entry;
  }

  const doc: Record<string, unknown> = { services: composeServices };
  if (Object.keys(topNetworks).length) doc.networks = topNetworks;
  if (Object.keys(topVolumes).length) doc.volumes = topVolumes;
  if (Object.keys(topConfigs).length) doc.configs = topConfigs;
  if (Object.keys(topSecrets).length) doc.secrets = topSecrets;

  const yaml = Bun.YAML.stringify(doc, null, 2);
  return { name, yaml: yaml.endsWith("\n") ? yaml : `${yaml}\n`, warnings, reconstructed: true };
}

/* ----------------------------------------------------- Deploy & remove */

/** Builds the deploy plan by comparing the saved YAML against running Swarm services (FR-006). */
export async function planStackDeploy(
  client: DockerClient,
  name: string,
  options?: StackOptions & { prune?: boolean },
): Promise<DeployPlan> {
  validateStackName(name);
  await ensureSwarmManager(client);
  const base = resolveBaseDir(options);
  const fileInfo = readStackFileInfo(name, base);
  if (!fileInfo) {
    throw new DockerStackError(
      "no_file",
      `Stack "${name}" has no saved file. Run \`setupvibe docker stack export ${name} --save\` to generate one from the running services.`,
      400,
    );
  }

  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(fileInfo.yaml);
  } catch (err) {
    throw new DockerStackError("invalid_yaml", err instanceof Error ? err.message : "Could not parse stack YAML.", 422);
  }
  const declaredServices = new Set<string>(
    Object.keys(((parsed as { services?: Record<string, unknown> } | null)?.services) ?? {}).map((k) => `${name}_${k}`),
  );

  const running = await engineGetList<RawSwarmService>(client, `/services${labelFilterQuery(`${STACK_NAMESPACE_LABEL}=${name}`)}`);
  const runningNames = new Set<string>(running.map((s) => s.Spec?.Name ?? s.ID));

  const create = [...declaredServices].filter((s) => !runningNames.has(s)).sort();
  const update = [...declaredServices].filter((s) => runningNames.has(s)).sort();
  const prune = options?.prune === true;
  const remove = prune ? [...runningNames].filter((s) => !declaredServices.has(s)).sort() : [];
  const warnings = name === PORTAINER_STACK_NAME ? [PORTAINER_WARNING] : [];

  return { name, file: fileInfo.path, origin: fileInfo.origin, prune, create, update, remove, warnings };
}

/** Executes `docker stack deploy --detach=true --with-registry-auth [--prune] -c <file> <name>` (FR-006). */
export async function deployStack(
  client: DockerClient,
  name: string,
  socketPath: string,
  options?: StackOptions & { prune?: boolean },
): Promise<{ plan: DeployPlan; output: string }> {
  const plan = await planStackDeploy(client, name, options);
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
    env: { DOCKER_HOST: `unix://${socketPath}` },
    timeoutMs: STACK_CLI_TIMEOUT_MS,
  });
  if (res.exitCode !== 0) {
    const message = res.stderr.trim() || res.stdout.trim() || `docker stack deploy exited with ${res.exitCode}.`;
    throw new DockerStackError("cli_error", message, 502);
  }
  return { plan, output: [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join("\n") };
}

/** Builds the removal plan listing services, networks, configs and secrets (FR-007). */
export async function planStackRemove(
  client: DockerClient,
  name: string,
  options?: StackOptions & { deleteFile?: boolean },
): Promise<RemovePlan> {
  const detail = await getStackDetail(client, name, options);
  const warnings = name === PORTAINER_STACK_NAME ? [PORTAINER_WARNING] : [];
  return {
    name,
    deleteFile: options?.deleteFile === true,
    origin: detail.origin,
    services: detail.services.map((s) => s.name),
    networks: detail.networks.map((n) => n.name),
    configs: detail.configs.map((c) => c.name),
    secrets: detail.secrets.map((s) => s.name),
    warnings,
  };
}

/** Executes `docker stack rm <name>` and optionally deletes the stack folder (FR-007). */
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
  if (plan.deleteFile) {
    const { dir } = stackPaths(name, resolveBaseDir(options));
    if (existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
      fileDeleted = true;
    }
  }
  return { plan, output, fileDeleted };
}
