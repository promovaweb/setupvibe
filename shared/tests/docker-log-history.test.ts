/**
 * Docker log history core, migration, collector, pruning and CLI commands
 * (spec 0115, AC-001 to AC-011, US-001, US-002, FR-001 to FR-005, NFR-001 to NFR-004).
 *
 * Uses a temporary HOME, fake Unix-socket Docker Engine and fake clock; never
 * touches the host's Docker daemon or ~/.setupvibe.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import type { Server } from "bun";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withEdition } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { root } from "../core/cli/commands.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { convertValue, getPath, readSettings, setPath, SETTINGS_SCHEMA, writeSettings } from "../core/config/settings.ts";
import { Collector, setDockerAccess } from "../service/collector.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { createAccount } from "../service/auth/store.ts";
import { DockerClient } from "../service/sources/docker.ts";
import type { ServiceLog, ServiceLogEntry } from "../service/log.ts";
import { SystemSource } from "../service/sources/system.ts";
import { FakeClock, fakeCpus, fakeProc, fakeStatfs } from "./fixtures/service-fakes.ts";
import {
  collectLogHistorySource,
  dockerLogsDir,
  exportLogHistoryText,
  LogHistoryCollector,
  pruneLogHistory,
  readLogHistory,
  reconcileLogHistorySource,
  sourceDirName,
} from "../docker/log-history.ts";

/** Encodes one Docker Engine multiplexed log frame (8-byte header + payload). */
function dockerFrame(stream: 1 | 2, text: string): Uint8Array {
  const payload = new TextEncoder().encode(text);
  const frame = new Uint8Array(8 + payload.byteLength);
  frame[0] = stream;
  new DataView(frame.buffer).setUint32(4, payload.byteLength, false);
  frame.set(payload, 8);
  return frame;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

interface FakeEngineTask {
  id: string;
  name?: string;
  slot?: number;
  nodeId?: string;
  tty?: boolean;
  lines?: Array<{ stream: 1 | 2; raw: string }>;
  rawChunks?: Uint8Array[];
  errorStatus?: number;
  errorMessage?: string;
  onLogRequest?: (url: URL, signal: AbortSignal) => Response | Promise<Response>;
}

interface FakeEngineTarget {
  id: string;
  name: string;
  kind: "container" | "service";
  tty?: boolean;
  lines?: Array<{ stream: 1 | 2; raw: string }>;
  rawChunks?: Uint8Array[];
  tasks?: FakeEngineTask[];
  errorStatus?: number;
  errorMessage?: string;
  onLogRequest?: (url: URL, signal: AbortSignal) => Response | Promise<Response>;
}

interface FakeEngineState {
  swarmActive: boolean;
  targets: FakeEngineTarget[];
  logRequests: Array<{ path: string; since: string | null }>;
}

function resolveFakeServiceTasks(t: FakeEngineTarget): FakeEngineTask[] {
  if (t.tasks) return t.tasks;
  // Synthesize one task per distinct Swarm task name in t.lines (or a single default task).
  const byName = new Map<string, Array<{ stream: 1 | 2; raw: string }>>();
  for (const entry of t.lines ?? []) {
    const m = /com\.docker\.swarm\.task\.name=([^\s,]+)/.exec(entry.raw);
    const name = m ? m[1]! : `${t.name}.1.default`;
    let list = byName.get(name);
    if (!list) {
      list = [];
      byName.set(name, list);
    }
    list.push(entry);
  }
  if (byName.size === 0) {
    return [
      {
        id: `${t.id}-task-1`,
        name: `${t.name}.1.default`,
        slot: 1,
        tty: t.tty,
        lines: [],
        errorStatus: t.errorStatus,
        errorMessage: t.errorMessage,
        onLogRequest: t.onLogRequest,
      },
    ];
  }
  const tasks: FakeEngineTask[] = [];
  let slot = 1;
  for (const [name, lines] of byName) {
    tasks.push({
      id: `task-${name}`,
      name,
      slot,
      tty: t.tty,
      lines,
      errorStatus: t.errorStatus,
      errorMessage: t.errorMessage,
      onLogRequest: t.onLogRequest,
    });
    slot += 1;
  }
  return tasks;
}

function serveLogLines(
  url: URL,
  tty: boolean | undefined,
  lines: Array<{ stream: 1 | 2; raw: string }> | undefined,
  rawChunks: Uint8Array[] | undefined,
): Response {
  if (rawChunks) {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of rawChunks) controller.enqueue(chunk);
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: tty ? undefined : { "Content-Type": "application/vnd.docker.multiplexed-stream" },
    });
  }
  const sinceSec = url.searchParams.get("since") ? Number(url.searchParams.get("since")) : null;
  const selected = (lines ?? []).filter((entry) => {
    if (sinceSec === null || Number.isNaN(sinceSec)) return true;
    const tsMatch = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)/.exec(entry.raw);
    if (!tsMatch) return true;
    return Math.floor(Date.parse(tsMatch[1]!) / 1000) >= sinceSec;
  });
  if (tty) {
    return new Response(selected.map((e) => `${e.raw}\n`).join(""), { status: 200 });
  }
  const frames = concatBytes(selected.map((e) => dockerFrame(e.stream, `${e.raw}\n`)));
  return new Response(frames, { status: 200, headers: { "Content-Type": "application/vnd.docker.multiplexed-stream" } });
}

function startMockDocker(socket: string, state: FakeEngineState): Server<undefined> {
  return Bun.serve({
    unix: socket,
    async fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/info") {
        return Response.json({
          Containers: state.targets.filter((t) => t.kind === "container").length,
          ContainersRunning: state.targets.filter((t) => t.kind === "container").length,
          Swarm: { LocalNodeState: state.swarmActive ? "active" : "inactive", ControlAvailable: state.swarmActive },
        });
      }
      if (path === "/containers/json") return Response.json([]);
      if (path === "/networks" || path === "/images/json" || path === "/services") return Response.json([]);
      if (path === "/volumes") return Response.json({ Volumes: [] });

      const cInspect = /^\/containers\/([^/]+)\/json$/.exec(path);
      if (cInspect) {
        const ref = cInspect[1]!;
        const t = state.targets.find((x) => x.kind === "container" && (x.id === ref || x.name === ref));
        if (!t) return Response.json({ message: `No such container: ${ref}` }, { status: 404 });
        return Response.json({ Id: t.id, Name: `/${t.name}`, Config: { Tty: t.tty === true } });
      }

      const sInspect = /^\/services\/([^/]+)$/.exec(path);
      if (sInspect) {
        const ref = sInspect[1]!;
        const t = state.targets.find((x) => x.kind === "service" && (x.id === ref || x.name === ref));
        if (!t) return Response.json({ message: `No such service: ${ref}` }, { status: 404 });
        return Response.json({ ID: t.id, Spec: { Name: t.name, TaskTemplate: { ContainerSpec: { TTY: t.tty === true } } } });
      }

      if (path === "/tasks") {
        const filtersRaw = url.searchParams.get("filters");
        let serviceFilters: string[] | null = null;
        if (filtersRaw) {
          try {
            const parsed = JSON.parse(filtersRaw) as { service?: string[] };
            if (Array.isArray(parsed.service)) serviceFilters = parsed.service;
          } catch {
            // ignore
          }
        }
        const out: Array<Record<string, unknown>> = [];
        for (const t of state.targets) {
          if (t.kind !== "service") continue;
          if (serviceFilters && !serviceFilters.includes(t.id) && !serviceFilters.includes(t.name)) continue;
          for (const task of resolveFakeServiceTasks(t)) {
            out.push({
              ID: task.id,
              ServiceID: t.id,
              Slot: task.slot ?? 1,
              NodeID: task.nodeId ?? "node-1",
              Name: task.name,
              Spec: { ContainerSpec: { TTY: task.tty === true } },
            });
          }
        }
        return Response.json(out);
      }

      const tLogs = /^\/tasks\/([^/]+)\/logs$/.exec(path);
      if (tLogs) {
        const taskId = tLogs[1]!;
        state.logRequests.push({ path, since: url.searchParams.get("since") });
        for (const t of state.targets) {
          if (t.kind !== "service") continue;
          const task = resolveFakeServiceTasks(t).find((x) => x.id === taskId);
          if (!task) continue;
          if (task.onLogRequest) return await task.onLogRequest(url, req.signal);
          if (task.errorStatus) return Response.json({ message: task.errorMessage ?? "engine failure" }, { status: task.errorStatus });
          return serveLogLines(url, task.tty, task.lines, task.rawChunks);
        }
        return Response.json({ message: `No such task: ${taskId}` }, { status: 404 });
      }

      const cLogs = /^\/containers\/([^/]+)\/logs$/.exec(path);
      const sLogs = /^\/services\/([^/]+)\/logs$/.exec(path);
      const match = cLogs ?? sLogs;
      if (match) {
        const kind = cLogs ? "container" : "service";
        const ref = match[1]!;
        state.logRequests.push({ path, since: url.searchParams.get("since") });
        const t = state.targets.find((x) => x.kind === kind && (x.id === ref || x.name === ref));
        if (!t) return Response.json({ message: `No such ${kind}: ${ref}` }, { status: 404 });
        if (t.onLogRequest) return await t.onLogRequest(url, req.signal);
        if (t.errorStatus) return Response.json({ message: t.errorMessage ?? "engine failure" }, { status: t.errorStatus });
        return serveLogLines(url, t.tty, t.lines, t.rawChunks);
      }
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });
}

function findCommand(path: string[]): Command | undefined {
  return withEdition("server", () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function runCli(path: string[], args: string[] = [], options: Context["options"] = {}, interactive = false): Promise<Result> {
  const cmd = findCommand(path);
  expect(cmd?.run).toBeDefined();
  let out = "";
  let err = "";
  const ctx: Context = {
    args,
    options,
    json: true,
    path,
    stdout: (t) => {
      out += t;
    },
    stderr: (t) => {
      err += t;
    },
    interactive,
  };
  const res = (await withEdition("server", () => cmd!.run!(ctx))) as Result;
  void out;
  void err;
  return res;
}

const mode = (p: string) => statSync(p).mode & 0o777;

let dir: string;
let socket: string;
let server: Server<undefined> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-log-hist-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  socket = join(dir, "docker.sock");
  process.env.DOCKER_HOST = `unix://${socket}`;
  setDockerAccess(() => true);
});

afterEach(() => {
  server?.stop(true);
  server = undefined;
  setDockerAccess(() => false);
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("AC-001: enable, configure and disable per source", () => {
  // SPECSFY: SPEC-0115 AC-001 US-001 FR-001
  test("disabled by default, dry-run plan does not persist, enable defaults to 7 days and disable keeps files", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        { id: "svc-app-1", name: "app_web", kind: "service", lines: [] },
        {
          id: "c-web-1",
          name: "web-1",
          kind: "container",
          lines: [{ stream: 1, raw: "2026-12-28T10:00:01.000000000Z hello from web-1" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    // Disabled by default
    const initial = await runCli(["docker", "logs", "history", "sources"]);
    const initialData = initial.data as { sources: unknown[]; total_bytes: number; max_mb: number };
    expect(initialData.sources).toEqual([]);
    expect(initialData.total_bytes).toBe(0);
    expect(initialData.max_mb).toBe(500);

    // Dry-run plan for service with 14 days
    const plan = await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], {
      "retention-days": "14",
      "dry-run": true,
    });
    const planData = plan.data as { dryRun: boolean; kind: string; source_key: string; retention_days: number; max_mb: number };
    expect(planData.dryRun).toBe(true);
    expect(planData.kind).toBe("service");
    expect(planData.source_key).toBe("app_web");
    expect(planData.retention_days).toBe(14);
    expect(planData.max_mb).toBe(500);

    // Nothing persisted after dry-run
    const afterPlan = await runCli(["docker", "logs", "history", "sources"]);
    expect((afterPlan.data as { sources: unknown[] }).sources).toEqual([]);

    // Enable container with default 7 days
    const enabled = await runCli(["docker", "logs", "history", "enable"], ["container", "web-1"], { yes: true });
    expect((enabled.data as { source: { enabled: boolean; retention_days: number } }).source).toMatchObject({
      kind: "container",
      source_key: "web-1",
      enabled: true,
      retention_days: 7,
    });

    // Collect one cycle so files exist on disk
    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:05:00Z") });
      await collector.collectAll(new DockerClient(socket));
    } finally {
      db.close();
    }

    // Disable keeps existing files and stops collecting new lines
    const disabled = await runCli(["docker", "logs", "history", "disable"], ["container", "web-1"], { yes: true });
    expect((disabled.data as { source: { enabled: boolean }; files_kept: boolean }).source.enabled).toBe(false);
    expect((disabled.data as { files_kept: boolean }).files_kept).toBe(true);

    // Add new line on Engine and collect again: disabled source must not collect it
    state.targets[1]!.lines!.push({ stream: 1, raw: "2026-12-28T10:10:00.000000000Z after disable" });
    const db2 = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db: db2, now: () => Date.parse("2026-12-28T10:15:00Z") });
      await collector.collectAll(new DockerClient(socket));
      const read = readLogHistory(db2, "container", "web-1");
      expect(read.entries.map((e) => e.line)).toEqual(["hello from web-1"]);
    } finally {
      db2.close();
    }
  });
});

describe("AC-002: validation of retention, global cap and Docker access", () => {
  // SPECSFY: SPEC-0115 AC-002 US-001 FR-001 FR-003 NFR-001
  test("rejects invalid retention days, missing target, invalid max_mb and disabled Docker access", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [{ id: "c-web-1", name: "web-1", kind: "container", lines: [] }],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    // Retention 0 and 91 refused
    await expect(
      runCli(["docker", "logs", "history", "enable"], ["container", "web-1"], { "retention-days": "0", yes: true }),
    ).rejects.toThrow(/1.*90/i);
    await expect(
      runCli(["docker", "logs", "history", "enable"], ["container", "web-1"], { "retention-days": "91", yes: true }),
    ).rejects.toThrow(/1.*90/i);

    // Missing source on Docker refused
    await expect(
      runCli(["docker", "logs", "history", "enable"], ["service", "inexistente"], { yes: true }),
    ).rejects.toThrow(/inexistente/i);

    // Setting service.docker_logs_max_mb registered in schema
    expect(SETTINGS_SCHEMA.some((d) => d.key === "service.docker_logs_max_mb")).toBe(true);
    expect(() => convertValue("service.docker_logs_max_mb", "0")).toThrow(/service\.docker_logs_max_mb/);
    expect(() => convertValue("service.docker_logs_max_mb", "-5")).toThrow(/service\.docker_logs_max_mb/);
    expect(convertValue("service.docker_logs_max_mb", "250")).toBe(250);

    // Persisting 250 updates the global cap reported by sources
    const settings = readSettings();
    setPath(settings, "service.docker_logs_max_mb", 250);
    writeSettings(settings);
    expect(getPath(readSettings(), "service.docker_logs_max_mb")).toBe(250);
    const listed = await runCli(["docker", "logs", "history", "sources"]);
    expect((listed.data as { max_mb: number; max_bytes: number }).max_mb).toBe(250);
    expect((listed.data as { max_bytes: number }).max_bytes).toBe(250 * 1024 * 1024);

    // Docker access disabled in service account refuses enable
    const db = openServiceDb();
    try {
      createAccount(db, { pinHash: "h", settings: { apiEnabled: true, dockerEnabled: false } });
    } finally {
      db.close();
    }
    let caught: unknown;
    try {
      await runCli(["docker", "logs", "history", "enable"], ["container", "web-1"], { yes: true });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.PERMISSION);
    expect((caught as AppError).message).toMatch(/Docker access is off/i);
  });
});

describe("AC-003: list sources and show daily breakdown", () => {
  // SPECSFY: SPEC-0115 AC-003 US-001 FR-001 FR-003 NFR-002
  test("sources lists totals and global cap; show returns days, line counts, bytes, cursor and gaps", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-app",
          name: "app_web",
          kind: "service",
          lines: [
            { stream: 1, raw: "2026-12-27T23:59:58.000000000Z com.docker.swarm.task.name=app_web.1.t1 day-1-line" },
            { stream: 1, raw: "2026-12-28T00:00:02.000000000Z com.docker.swarm.task.name=app_web.1.t1 day-2-line" },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { "retention-days": "10", yes: true });
    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T00:05:00Z") });
      await collector.collectAll(new DockerClient(socket));
    } finally {
      db.close();
    }

    const sourcesRes = await runCli(["docker", "logs", "history", "sources"]);
    const sData = sourcesRes.data as {
      sources: Array<{ kind: string; source_key: string; enabled: boolean; retention_days: number; total_bytes: number; total_lines: number }>;
      total_bytes: number;
      max_bytes: number;
      sensitive_data_warning: string;
    };
    expect(sData.sources).toHaveLength(1);
    expect(sData.sources[0]).toMatchObject({
      kind: "service",
      source_key: "app_web",
      enabled: true,
      retention_days: 10,
      total_lines: 2,
    });
    expect(sData.sources[0]!.total_bytes).toBeGreaterThan(0);
    expect(sData.total_bytes).toBe(sData.sources[0]!.total_bytes);
    expect(sData.sensitive_data_warning).toMatch(/sensitive/i);

    const showRes = await runCli(["docker", "logs", "history", "show"], ["service", "app_web"]);
    const showData = showRes.data as {
      source: { cursor_ts: string | null };
      days: Array<{ day: string; line_count: number; size_bytes: number }>;
      gaps: unknown[];
    };
    expect(showData.source.cursor_ts).toBe("2026-12-28T00:00:02.000000000Z");
    expect(showData.days.map((d) => d.day)).toEqual(["2026-12-27", "2026-12-28"]);
    expect(showData.days[0]!.line_count).toBe(1);
    expect(showData.days[1]!.line_count).toBe(1);
    expect(showData.gaps).toEqual([]);
  });
});

describe("AC-004: incremental collection, crash recovery, limits, isolation and stop", () => {
  // SPECSFY: SPEC-0115 AC-004 US-001 FR-002 NFR-002
  test("continues from cursor across restarts without duplicating or losing lines, including same-second, same-nanosecond and identical text", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-app",
          name: "app_web",
          kind: "service",
          lines: [
            { stream: 1, raw: "2026-12-28T10:00:05.100000000Z com.docker.swarm.task.name=t1 ping" },
            { stream: 1, raw: "2026-12-28T10:00:05.120000000Z com.docker.swarm.task.name=t1 same-ns" },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { yes: true });

    // Cycle 1
    let db = openServiceDb();
    try {
      const c1 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:01:00Z") });
      await c1.collectAll(new DockerClient(socket));
    } finally {
      db.close();
    }

    // Add: another identical line at the exact same nanosecond, another in the same second, and identical text at a later timestamp
    state.targets[0]!.lines!.push(
      { stream: 1, raw: "2026-12-28T10:00:05.120000000Z com.docker.swarm.task.name=t1 same-ns" },
      { stream: 1, raw: "2026-12-28T10:00:05.900000000Z com.docker.swarm.task.name=t1 same-sec-later" },
      { stream: 1, raw: "2026-12-28T10:00:08.000000000Z com.docker.swarm.task.name=t1 ping" },
    );

    // Cycle 2 on a brand new DB handle & collector (simulating service restart)
    db = openServiceDb();
    try {
      const c2 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:02:00Z") });
      await c2.collectAll(new DockerClient(socket));
      const read = readLogHistory(db, "service", "app_web");
      expect(read.entries.map((e) => [e.ts, e.line])).toEqual([
        ["2026-12-28T10:00:05.100000000Z", "ping"],
        ["2026-12-28T10:00:05.120000000Z", "same-ns"],
        ["2026-12-28T10:00:05.120000000Z", "same-ns"],
        ["2026-12-28T10:00:05.900000000Z", "same-sec-later"],
        ["2026-12-28T10:00:08.000000000Z", "ping"],
      ]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-004 US-001 FR-002 NFR-002
  test("crash between file write and DB cursor update reconciles without duplicating or losing lines", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-crash",
          name: "crash-app",
          kind: "container",
          lines: [
            { stream: 1, raw: "2026-12-28T10:00:01.000000000Z line-1" },
            { stream: 1, raw: "2026-12-28T10:00:02.000000000Z line-2" },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "crash-app"], { yes: true });

    const db = openServiceDb();
    try {
      const c1 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:01:00Z") });
      await c1.collectAll(new DockerClient(socket));

      // Simulate crash: append line-3 directly to file on disk WITHOUT updating service.db cursor/size
      state.targets[0]!.lines!.push(
        { stream: 1, raw: "2026-12-28T10:00:03.000000000Z line-3" },
        { stream: 1, raw: "2026-12-28T10:00:04.000000000Z line-4" },
      );
      const dayFile = join(dockerLogsDir(), sourceDirName("container", "crash-app"), "2026-12-28.jsonl");
      const extraEntry = JSON.stringify({
        ts: "2026-12-28T10:00:03.000000000Z",
        stream: "stdout",
        line: "line-3",
      });
      writeFileSync(dayFile, `${readFileSync(dayFile, "utf8")}${extraEntry}\n`, { mode: 0o600 });

      const sourceRow = db.query("SELECT id FROM docker_log_sources WHERE source_key = 'crash-app'").get() as { id: number };
      reconcileLogHistorySource(db, sourceRow.id);

      const c2 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:02:00Z") });
      await c2.collectAll(new DockerClient(socket));

      const read = readLogHistory(db, "container", "crash-app");
      expect(read.entries.map((e) => e.line)).toEqual(["line-1", "line-2", "line-3", "line-4"]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-004 US-001 FR-002 NFR-002
  test("isolates failing source, enforces per-pass limit, prevents overlapping passes, logs programming errors and aborts cleanly on service stop", async () => {
    let releaseSlow!: () => void;
    const slowGate = new Promise<void>((r) => (releaseSlow = r));
    let slowCalls = 0;

    const manyLines = Array.from({ length: 12 }, (_, i) => ({
      stream: 1 as const,
      raw: `2026-12-28T11:00:${String(i).padStart(2, "0")}.000000000Z batch-line-${i + 1}`,
    }));

    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        { id: "c-bad", name: "bad-src", kind: "container", errorStatus: 500, errorMessage: "daemon hiccup" },
        { id: "c-good", name: "good-src", kind: "container", lines: manyLines },
        {
          id: "c-slow",
          name: "slow-src",
          kind: "container",
          onLogRequest: async () => {
            slowCalls += 1;
            await slowGate;
            return new Response(dockerFrame(1, "2026-12-28T11:05:00.000000000Z slow-done\n"), { status: 200 });
          },
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    await runCli(["docker", "logs", "history", "enable"], ["container", "bad-src"], { yes: true });
    await runCli(["docker", "logs", "history", "enable"], ["container", "good-src"], { yes: true });

    const logEvents: ServiceLogEntry[] = [];
    const fakeLog: ServiceLog = {
      path: join(dir, "service.log"),
      write(entry) {
        logEvents.push(entry);
      },
    };

    const db = openServiceDb();
    try {
      // Pass 1 with limit of 5 lines per pass: bad-src fails isolated, good-src saves 5 lines
      const histCollector = new LogHistoryCollector({
        db,
        now: () => Date.parse("2026-12-28T11:10:00Z"),
        maxLinesPerPass: 5,
        log: fakeLog,
      });
      await histCollector.collectAll(new DockerClient(socket));

      const badRow = db.query("SELECT last_error FROM docker_log_sources WHERE source_key = 'bad-src'").get() as { last_error: string | null };
      const goodRow = db.query("SELECT last_error FROM docker_log_sources WHERE source_key = 'good-src'").get() as { last_error: string | null };
      expect(badRow.last_error).toContain("daemon hiccup");
      expect(goodRow.last_error).toBeNull();
      expect(readLogHistory(db, "container", "good-src").entries).toHaveLength(5);

      // Pass 2 continues from line 6..10, Pass 3 finishes 11..12
      await histCollector.collectAll(new DockerClient(socket));
      expect(readLogHistory(db, "container", "good-src").entries).toHaveLength(10);
      await histCollector.collectAll(new DockerClient(socket));
      expect(readLogHistory(db, "container", "good-src").entries).toHaveLength(12);

      // Non-overlapping pass for the same source
      await runCli(["docker", "logs", "history", "enable"], ["container", "slow-src"], { yes: true });
      const p1 = histCollector.collectAll(new DockerClient(socket));
      // Wait until slow-src request has started
      while (slowCalls === 0) await new Promise((r) => setTimeout(r, 5));
      const p2 = histCollector.collectAll(new DockerClient(socket));
      await p2;
      expect(slowCalls).toBe(1);
      releaseSlow();
      await p1;
      expect(readLogHistory(db, "container", "slow-src").entries.map((e) => e.line)).toEqual(["slow-done"]);

      // Programming error is logged to service log (not swallowed)
      const brokenClient = {
        send: async () => {
          throw new TypeError("unexpected null deref");
        },
        stream: async () => {
          throw new TypeError("unexpected null deref");
        },
      } as unknown as DockerClient;
      const src = db.query("SELECT * FROM docker_log_sources WHERE source_key = 'good-src'").get() as { id: number };
      await collectLogHistorySource(db, brokenClient, src.id, { now: () => Date.parse("2026-12-28T11:20:00Z"), log: fakeLog });
      expect(logEvents.some((e) => String(e.message ?? "").includes("unexpected null deref"))).toBe(true);

      // Integration with service Collector and clean stop
      const clock = new FakeClock(Date.parse("2026-12-28T12:00:00Z"));
      const sys = new SystemSource({ readFile: fakeProc(() => 1), statfs: fakeStatfs, cpus: fakeCpus(() => 1), now: clock.now });
      const svcCollector = new Collector({ db, clock, system: sys, dockerSocket: socket, directories: () => [], log: fakeLog });
      await svcCollector.runCycle();
      await svcCollector.stop();
    } finally {
      db.close();
    }
  });
});

describe("AC-005: gap detection when Engine discarded lines", () => {
  // SPECSFY: SPEC-0115 AC-005 US-001 FR-002 FR-004 NFR-001 NFR-002
  test("records a gap when Engine returns first line after saved cursor and surfaces gap in read", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-gap",
          name: "gap_svc",
          kind: "service",
          lines: [{ stream: 1, raw: "2026-12-28T08:00:00.000000000Z com.docker.swarm.task.name=t1 before-outage" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "gap_svc"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T08:01:00Z") });
      await collector.collectAll(new DockerClient(socket));

      // Engine rotated and discarded the 08:00:00 line; oldest available is now 09:15:00
      state.targets[0]!.lines = [
        { stream: 1, raw: "2026-12-28T09:15:00.000000000Z com.docker.swarm.task.name=t1 after-rotation" },
      ];
      const collector2 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T09:16:00Z") });
      await collector2.collectAll(new DockerClient(socket));

      const read = readLogHistory(db, "service", "gap_svc", {
        from: "2026-12-28T07:00:00Z",
        to: "2026-12-28T10:00:00Z",
      });
      expect(read.gaps).toHaveLength(1);
      expect(read.gaps[0]).toMatchObject({
        from_ts: "2026-12-28T08:00:00.000000000Z",
        to_ts: "2026-12-28T09:15:00.000000000Z",
      });
      expect(read.entries.map((e) => e.line)).toEqual(["before-outage", "after-rotation"]);
    } finally {
      db.close();
    }
  });
});

describe("AC-006: retention by days, global size cap, permissions and symlink safety", () => {
  // SPECSFY: SPEC-0115 AC-006 US-001 FR-003 NFR-003
  test("expires old days and prunes globally oldest first with DB matching disk without touching outside files", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-ret-1",
          name: "ret-a",
          kind: "container",
          lines: [
            { stream: 1, raw: "2026-12-19T10:00:00.000000000Z nine-days-old" },
            { stream: 1, raw: `2026-12-27T10:00:00.000000000Z ${"A".repeat(400)}` },
            { stream: 1, raw: `2026-12-28T10:00:00.000000000Z ${"B".repeat(400)}` },
          ],
        },
        {
          id: "c-ret-2",
          name: "ret-b",
          kind: "container",
          lines: [
            { stream: 1, raw: `2026-12-26T10:00:00.000000000Z ${"C".repeat(400)}` },
            { stream: 1, raw: `2026-12-28T12:00:00.000000000Z ${"D".repeat(400)}` },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    await runCli(["docker", "logs", "history", "enable"], ["container", "ret-a"], { "retention-days": "7", yes: true });
    await runCli(["docker", "logs", "history", "enable"], ["container", "ret-b"], { "retention-days": "7", yes: true });

    const db = openServiceDb();
    try {
      const now = Date.parse("2026-12-28T15:00:00Z");
      const collector = new LogHistoryCollector({ db, now: () => now });
      await collector.collectAll(new DockerClient(socket));

      // 9-day-old file must be expired by retention
      const aDays = db
        .query("SELECT day, file_rel, size_bytes FROM docker_log_days WHERE source_id = (SELECT id FROM docker_log_sources WHERE source_key = 'ret-a') ORDER BY day")
        .all() as Array<{ day: string; file_rel: string; size_bytes: number }>;
      expect(aDays.map((d) => d.day)).toEqual(["2026-12-27", "2026-12-28"]);

      // Prune globally to 1000 bytes: oldest days across sources deleted first
      const outsideSentinel = join(dir, "keep-me.txt");
      writeFileSync(outsideSentinel, "do-not-delete");
      pruneLogHistory(db, { nowMs: now, maxBytes: 1000 });
      expect(existsSync(outsideSentinel)).toBe(true);

      const remaining = db.query("SELECT file_rel, size_bytes FROM docker_log_days").all() as Array<{ file_rel: string; size_bytes: number }>;
      const totalDb = remaining.reduce((s, r) => s + r.size_bytes, 0);
      expect(totalDb).toBeLessThanOrEqual(1000);
      for (const row of remaining) {
        const diskSize = statSync(join(dockerLogsDir(), row.file_rel)).size;
        expect(row.size_bytes).toBe(diskSize);
      }
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-006 US-001 FR-003 NFR-003
  test("enforces 0700 and 0600 permissions even on pre-existing open paths and refuses symlinks", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-perm",
          name: "perm-app",
          kind: "container",
          lines: [{ stream: 1, raw: "2026-12-28T10:00:00.000000000Z hello-perm" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    // Pre-create docker-logs dir and day file with overly open permissions
    const srcDir = join(dockerLogsDir(), sourceDirName("container", "perm-app"));
    mkdirSync(srcDir, { recursive: true, mode: 0o755 });
    chmodSync(dockerLogsDir(), 0o755);
    chmodSync(srcDir, 0o755);
    const dayFile = join(srcDir, "2026-12-28.jsonl");
    writeFileSync(dayFile, "", { mode: 0o644 });
    chmodSync(dayFile, 0o644);

    await runCli(["docker", "logs", "history", "enable"], ["container", "perm-app"], { yes: true });
    const db = openServiceDb();
    try {
      const now = Date.parse("2026-12-28T15:00:00Z");
      const collector = new LogHistoryCollector({ db, now: () => now });
      await collector.collectAll(new DockerClient(socket));

      expect(mode(dockerLogsDir())).toBe(0o700);
      expect(mode(srcDir)).toBe(0o700);
      for (const f of readdirSync(srcDir)) {
        expect(mode(join(srcDir, f))).toBe(0o600);
      }

      // Symlink at base dir must be refused
      const symBase = join(dir, "sym-home");
      mkdirSync(symBase, { recursive: true });
      symlinkSync(dir, join(symBase, "docker-logs"));
      const prevHome = process.env[HOME_VARIABLE];
      process.env[HOME_VARIABLE] = symBase;
      try {
        expect(() => pruneLogHistory(db, { nowMs: now, maxBytes: 1000 })).toThrow(/symbolic link|symlink/i);
      } finally {
        process.env[HOME_VARIABLE] = prevHome;
      }

      // Symlink at day file must be refused
      const victim = join(dir, "victim.txt");
      writeFileSync(victim, "untouched");
      rmSync(dayFile);
      symlinkSync(victim, dayFile);
      expect(() => readLogHistory(db, "container", "perm-app")).toThrow(/symbolic link|symlink/i);
      expect(readFileSync(victim, "utf8")).toBe("untouched");
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-006 US-001 FR-003 NFR-003
  test("sanitizes source folder names safely against traversal, slashes, spaces, long names and collisions", () => {
    const names = [
      sourceDirName("container", "../etc/passwd"),
      sourceDirName("container", "a/b"),
      sourceDirName("container", "a_b"),
      sourceDirName("container", "my container name"),
      sourceDirName("container", "x".repeat(300)),
    ];
    for (const n of names) {
      expect(n).not.toContain("/");
      expect(n).not.toContain("..");
      expect(n).not.toContain(" ");
      expect(n.length).toBeLessThan(80);
    }
    expect(names[1]).not.toBe(names[2]);
    expect(names[0]).not.toBe(names[1]);
  });
});

describe("AC-007: Swarm service continuity across recreated containers", () => {
  // SPECSFY: SPEC-0115 AC-007 US-002 FR-002 FR-004 NFR-002
  test("recreated Swarm task continues the same service history and preserves task name in every line", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-id-v1",
          name: "app_web",
          kind: "service",
          lines: [
            { stream: 1, raw: "2026-12-28T10:00:01.000000000Z com.docker.swarm.task.name=app_web.1.aaa111,com.docker.swarm.node.name=node-1 booted v1" },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { yes: true });

    const db = openServiceDb();
    try {
      const c1 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:01:00Z") });
      await c1.collectAll(new DockerClient(socket));

      // Service container recreated with new task (and even new service ID)
      state.targets[0]!.id = "svc-id-v2";
      state.targets[0]!.lines!.push({
        stream: 1,
        raw: "2026-12-28T10:02:00.000000000Z com.docker.swarm.task.name=app_web.1.bbb222,com.docker.swarm.node.name=node-2 booted v2",
      });

      const c2 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:03:00Z") });
      await c2.collectAll(new DockerClient(socket));

      const read = readLogHistory(db, "service", "app_web");
      expect(read.entries).toHaveLength(2);
      expect(read.entries[0]).toMatchObject({ task: "app_web.1.aaa111", node: "node-1", line: "booted v1" });
      expect(read.entries[1]).toMatchObject({ task: "app_web.1.bbb222", node: "node-2", line: "booted v2" });
    } finally {
      db.close();
    }
  });
});

describe("AC-008: read with filters, pagination and corrupt JSON tolerance", () => {
  // SPECSFY: SPEC-0115 AC-008 US-002 FR-004 NFR-002
  test("filters by period, stream and query, paginates 120 lines without duplicates or skips, and skips corrupt JSON lines", async () => {
    const lines: Array<{ stream: 1 | 2; raw: string }> = [];
    for (let i = 0; i < 120; i++) {
      const mm = String(Math.floor(i / 60)).padStart(2, "0");
      const ss = String(i % 60).padStart(2, "0");
      lines.push({
        stream: 2,
        raw: `2026-12-28T10:${mm}:${ss}.000000000Z com.docker.swarm.task.name=app_web.1.t1 upstream timeout #${i + 1}`,
      });
    }
    lines.push({
      stream: 1,
      raw: "2026-12-28T10:05:00.000000000Z com.docker.swarm.task.name=app_web.1.t1 healthy 200",
    });

    const state: FakeEngineState = {
      swarmActive: true,
      targets: [{ id: "svc-app", name: "app_web", kind: "service", lines }],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T12:00:00Z") });
      await collector.collectAll(new DockerClient(socket));

      // Inject one broken JSON line in the day file to simulate mid-write crash
      const dayFile = join(dockerLogsDir(), sourceDirName("service", "app_web"), "2026-12-28.jsonl");
      writeFileSync(dayFile, `${readFileSync(dayFile, "utf8")}{"ts":"broken\n`, { mode: 0o600 });
    } finally {
      db.close();
    }

    const collected: string[] = [];
    let cursor: string | undefined;
    let corruptTotal = 0;
    let pages = 0;
    for (;;) {
      const res = await runCli(["docker", "logs", "history", "read"], ["service", "app_web"], {
        from: "2026-12-28T00:00:00Z",
        to: "2026-12-28T23:59:59Z",
        stream: "stderr",
        query: "timeout",
        limit: "50",
        ...(cursor ? { cursor } : {}),
      });
      const data = res.data as { entries: Array<{ line: string; stream: string }>; next_cursor: string | null; corrupt_lines: number };
      pages += 1;
      corruptTotal += data.corrupt_lines;
      for (const e of data.entries) {
        expect(e.stream).toBe("stderr");
        expect(e.line).toContain("timeout");
        collected.push(e.line);
      }
      if (!data.next_cursor) break;
      cursor = data.next_cursor;
    }

    expect(pages).toBe(3);
    expect(collected).toHaveLength(120);
    expect(collected[0]).toBe("upstream timeout #1");
    expect(collected[119]).toBe("upstream timeout #120");
    expect(corruptTotal).toBe(1);
  });
});

describe("AC-009: export filtered plain text", () => {
  // SPECSFY: SPEC-0115 AC-009 US-002 FR-005 NFR-002
  test("exports matching lines with timestamp, stream, task and message; empty filter returns empty text", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-app",
          name: "app_web",
          kind: "service",
          lines: [
            { stream: 1, raw: "2026-12-28T10:00:01.000000000Z com.docker.swarm.task.name=app_web.1.t1 ok" },
            { stream: 2, raw: "2026-12-28T10:00:02.000000000Z com.docker.swarm.task.name=app_web.1.t1 db timeout" },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T12:00:00Z") });
      await collector.collectAll(new DockerClient(socket));
      const directText = exportLogHistoryText(db, "service", "app_web", { stream: "stderr", query: "timeout" });
      expect(directText).toContain("2026-12-28T10:00:02.000000000Z");
      expect(directText).toContain("stderr");
      expect(directText).toContain("app_web.1.t1");
      expect(directText).toContain("db timeout");
      expect(directText).not.toContain("ok");
    } finally {
      db.close();
    }

    const res = await runCli(["docker", "logs", "history", "export"], ["service", "app_web"], {
      from: "2026-12-28T00:00:00Z",
      to: "2026-12-28T23:59:59Z",
      stream: "stderr",
      query: "timeout",
    });
    const textOut = typeof res.text === "function" ? res.text() : res.text;
    expect(textOut).toContain("db timeout");
    expect(textOut).not.toContain("ok");

    const emptyRes = await runCli(["docker", "logs", "history", "export"], ["service", "app_web"], {
      query: "no-match-anywhere",
    });
    expect(emptyRes.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(typeof emptyRes.text === "function" ? emptyRes.text() : emptyRes.text).toBe("");
  });
});

describe("AC-010 & AC-011: clear with confirm-name and error handling", () => {
  // SPECSFY: SPEC-0115 AC-010 US-002 FR-005 NFR-001 NFR-004
  test("dry-run previews clear without deleting, and --confirm-name removes files and resets size to zero", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-app",
          name: "app_web",
          kind: "service",
          lines: [{ stream: 1, raw: "2026-12-28T10:00:01.000000000Z com.docker.swarm.task.name=t1 hello" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T12:00:00Z") });
      await collector.collectAll(new DockerClient(socket));
    } finally {
      db.close();
    }

    const dry = await runCli(["docker", "logs", "history", "clear"], ["service", "app_web"], { "dry-run": true });
    expect((dry.data as { dryRun: boolean; days_count: number; line_count: number; size_bytes: number })).toMatchObject({
      dryRun: true,
      days_count: 1,
      line_count: 1,
    });
    expect((dry.data as { size_bytes: number }).size_bytes).toBeGreaterThan(0);

    // Still present after dry-run
    const beforeClear = await runCli(["docker", "logs", "history", "show"], ["service", "app_web"]);
    expect((beforeClear.data as { days: unknown[] }).days).toHaveLength(1);

    // Clear with exact --confirm-name
    const cleared = await runCli(["docker", "logs", "history", "clear"], ["service", "app_web"], {
      "confirm-name": "app_web",
    });
    expect((cleared.data as { removed_days: number; size_bytes: number })).toMatchObject({
      removed_days: 1,
      size_bytes: 0,
    });

    const afterClear = await runCli(["docker", "logs", "history", "show"], ["service", "app_web"]);
    expect((afterClear.data as { days: unknown[]; source: { total_bytes: number } }).days).toEqual([]);
    expect((afterClear.data as { source: { total_bytes: number } }).source.total_bytes).toBe(0);
  });

  // SPECSFY: SPEC-0115 AC-011 US-002 FR-005 NFR-001 NFR-004
  test("refuses clear without --confirm-name, mismatched --confirm-name, unknown source, and export with invalid --from", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-app",
          name: "app_web",
          kind: "service",
          lines: [{ stream: 1, raw: "2026-12-28T10:00:01.000000000Z com.docker.swarm.task.name=t1 keep-me" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "app_web"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T12:00:00Z") });
      await collector.collectAll(new DockerClient(socket));
    } finally {
      db.close();
    }

    // --yes alone is refused
    await expect(
      runCli(["docker", "logs", "history", "clear"], ["service", "app_web"], { yes: true }),
    ).rejects.toThrow(/--confirm-name/i);

    // mismatched --confirm-name is refused
    await expect(
      runCli(["docker", "logs", "history", "clear"], ["service", "app_web"], { "confirm-name": "outro" }),
    ).rejects.toThrow(/match|confirm-name/i);

    // unknown source is refused with NOT_FOUND
    let unknownErr: unknown;
    try {
      await runCli(["docker", "logs", "history", "clear"], ["service", "inexistente"], { "confirm-name": "nada" });
    } catch (e) {
      unknownErr = e;
    }
    expect(unknownErr).toBeInstanceOf(AppError);
    expect((unknownErr as AppError).code).toBe(ExitCode.NOT_FOUND);

    // invalid --from on export is refused
    await expect(
      runCli(["docker", "logs", "history", "export"], ["service", "app_web"], { from: "invalido" }),
    ).rejects.toThrow(/invalid/i);

    // Verify no file was deleted by any of the refused calls
    const check = await runCli(["docker", "logs", "history", "show"], ["service", "app_web"]);
    expect((check.data as { days: unknown[] }).days).toHaveLength(1);
    expect(existsSync(serviceDbPath())).toBe(true);
  });

  // SPECSFY: SPEC-0115 AC-011 US-002 FR-005 NFR-001 NFR-004
  test("non-interactive enable and disable require --yes confirmation", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [{ id: "c-conf", name: "conf-app", kind: "container", lines: [] }],
      logRequests: [],
    };
    server = startMockDocker(socket, state);

    const noYesEnable = await runCli(["docker", "logs", "history", "enable"], ["container", "conf-app"], {}, false);
    expect(noYesEnable.code).toBe(ExitCode.USAGE);

    await runCli(["docker", "logs", "history", "enable"], ["container", "conf-app"], { yes: true }, false);
    const noYesDisable = await runCli(["docker", "logs", "history", "disable"], ["container", "conf-app"], {}, false);
    expect(noYesDisable.code).toBe(ExitCode.USAGE);
  });
});

describe("H1b fixes: per-task cursors, gaps, timeouts, clear generation, newlines, UTF-8 and retention cutoff", () => {
  // SPECSFY: SPEC-0115 AC-004 US-001 FR-002 NFR-002
  test("1. multi-task service with interleaved timestamps and small per-pass limit loses no lines, duplicates none, splits budget fairly, reconciles per task and prunes vanished task cursors", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-multi",
          name: "multi_web",
          kind: "service",
          tasks: [
            {
              id: "tid-alpha",
              name: "multi_web.1.alpha",
              slot: 1,
              nodeId: "node-1",
              lines: [
                { stream: 1, raw: "2026-12-28T10:00:01.000000000Z com.docker.swarm.task.name=multi_web.1.alpha,com.docker.swarm.node.name=node-1 a-1" },
                { stream: 1, raw: "2026-12-28T10:00:03.000000000Z com.docker.swarm.task.name=multi_web.1.alpha,com.docker.swarm.node.name=node-1 a-2" },
                { stream: 1, raw: "2026-12-28T10:00:05.000000000Z com.docker.swarm.task.name=multi_web.1.alpha,com.docker.swarm.node.name=node-1 a-3" },
                { stream: 1, raw: "2026-12-28T10:00:07.000000000Z com.docker.swarm.task.name=multi_web.1.alpha,com.docker.swarm.node.name=node-1 a-4" },
                { stream: 1, raw: "2026-12-28T10:00:09.000000000Z com.docker.swarm.task.name=multi_web.1.alpha,com.docker.swarm.node.name=node-1 a-5" },
                { stream: 1, raw: "2026-12-28T10:00:11.000000000Z com.docker.swarm.task.name=multi_web.1.alpha,com.docker.swarm.node.name=node-1 a-6" },
              ],
            },
            {
              id: "tid-beta",
              name: "multi_web.2.beta",
              slot: 2,
              nodeId: "node-2",
              lines: [
                { stream: 1, raw: "2026-12-28T10:00:02.000000000Z com.docker.swarm.task.name=multi_web.2.beta,com.docker.swarm.node.name=node-2 b-1" },
                { stream: 1, raw: "2026-12-28T10:00:04.000000000Z com.docker.swarm.task.name=multi_web.2.beta,com.docker.swarm.node.name=node-2 b-2" },
                { stream: 1, raw: "2026-12-28T10:00:06.000000000Z com.docker.swarm.task.name=multi_web.2.beta,com.docker.swarm.node.name=node-2 b-3" },
                { stream: 1, raw: "2026-12-28T10:00:08.000000000Z com.docker.swarm.task.name=multi_web.2.beta,com.docker.swarm.node.name=node-2 b-4" },
              ],
            },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "multi_web"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({
        db,
        now: () => Date.parse("2026-12-28T10:05:00Z"),
        maxLinesPerPass: 4,
      });

      // Pass 1: fair share (2 from alpha, 2 from beta), written in timestamp order
      await collector.collectAll(new DockerClient(socket));
      const pass1 = readLogHistory(db, "service", "multi_web");
      expect(pass1.entries.map((e) => e.line)).toEqual(["a-1", "b-1", "a-2", "b-2"]);
      expect(pass1.entries[0]!.task).toBe("multi_web.1.alpha");
      expect(pass1.entries[1]!.task).toBe("multi_web.2.beta");

      // Both task cursors exist in docker_log_cursors
      const cursors = db
        .query("SELECT cursor_key, cursor_ts FROM docker_log_cursors ORDER BY cursor_key ASC")
        .all() as Array<{ cursor_key: string; cursor_ts: string }>;
      expect(cursors).toEqual([
        { cursor_key: "tid-alpha", cursor_ts: "2026-12-28T10:00:03.000000000Z" },
        { cursor_key: "tid-beta", cursor_ts: "2026-12-28T10:00:04.000000000Z" },
      ]);

      // Pass 2 and Pass 3 collect the remaining lines without loss or duplication
      await collector.collectAll(new DockerClient(socket));
      await collector.collectAll(new DockerClient(socket));
      const all = readLogHistory(db, "service", "multi_web");
      expect(all.entries.map((e) => e.line).sort()).toEqual(["a-1", "a-2", "a-3", "a-4", "a-5", "a-6", "b-1", "b-2", "b-3", "b-4"]);
      expect(all.entries).toHaveLength(10);

      // Crash reconciliation updates the right task's cursor
      state.targets[0]!.tasks![1]!.lines!.push(
        { stream: 1, raw: "2026-12-28T10:00:10.000000000Z com.docker.swarm.task.name=multi_web.2.beta,com.docker.swarm.node.name=node-2 b-5" },
        { stream: 1, raw: "2026-12-28T10:00:12.000000000Z com.docker.swarm.task.name=multi_web.2.beta,com.docker.swarm.node.name=node-2 b-6" },
      );
      const dayFile = join(dockerLogsDir(), sourceDirName("service", "multi_web"), "2026-12-28.jsonl");
      const crashedLine = JSON.stringify({
        ts: "2026-12-28T10:00:10.000000000Z",
        stream: "stdout",
        line: "b-5",
        task: "multi_web.2.beta",
        task_id: "tid-beta",
        node: "node-2",
      });
      writeFileSync(dayFile, `${readFileSync(dayFile, "utf8")}${crashedLine}\n`, { mode: 0o600 });

      const sourceRow = db.query("SELECT id FROM docker_log_sources WHERE source_key = 'multi_web'").get() as { id: number };
      reconcileLogHistorySource(db, sourceRow.id);
      const betaCursor = db
        .query("SELECT cursor_ts FROM docker_log_cursors WHERE source_id = ? AND cursor_key = 'tid-beta'")
        .get(sourceRow.id) as { cursor_ts: string } | null;
      expect(betaCursor?.cursor_ts).toBe("2026-12-28T10:00:10.000000000Z");

      await collector.collectAll(new DockerClient(socket));
      const afterReconcile = readLogHistory(db, "service", "multi_web");
      expect(afterReconcile.entries.filter((e) => e.line === "b-5")).toHaveLength(1);
      expect(afterReconcile.entries.filter((e) => e.line === "b-6")).toHaveLength(1);

      // Removing tid-alpha from Engine prunes its cursor row
      state.targets[0]!.tasks = [state.targets[0]!.tasks![1]!];
      await collector.collectAll(new DockerClient(socket));
      const remainingCursors = db
        .query("SELECT cursor_key FROM docker_log_cursors WHERE source_id = ?")
        .all(sourceRow.id) as Array<{ cursor_key: string }>;
      expect(remainingCursors.map((c) => c.cursor_key)).toEqual(["tid-beta"]);
    } finally {
      db.close();
    }
  });
  // SPECSFY: SPEC-0115 AC-003 AC-004 US-001 FR-002 NFR-001
  test.each([["fails", 0], ["hangs in the middle", 1]] as const)("9. a task whose log %s keeps the lines and the turn of the other tasks", async (_case, partial) => {
    const name = (n: number) => `many_web.${n}.t${n}`;
    const raw = (n: number, text: string) => `2026-12-28T10:00:0${n}.000000000Z com.docker.swarm.task.name=${name(n)} ${text}`;
    let broken = true;
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [{
        id: "svc-many", name: "many_web", kind: "service",
        tasks: [
          { id: "tid-1", name: name(1), slot: 1, lines: [{ stream: 1, raw: raw(1, "one") }] },
          {
            id: "tid-2", name: name(2), slot: 2,
            onLogRequest: () => {
              const frame = dockerFrame(1, raw(2, "two") + "\n");
              const headers = { "Content-Type": "application/vnd.docker.multiplexed-stream" };
              if (!broken) return new Response(frame, { headers });
              if (!partial) return Response.json({ message: "node is down" }, { status: 500 });
              return new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(frame); } }), { headers });
            },
          },
          { id: "tid-3", name: name(3), slot: 3, lines: [{ stream: 1, raw: raw(3, "three") }] },
        ],
      }],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "many_web"], { yes: true });
    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:05:00Z"), sourceTimeoutMs: 1500 });
      const lines = () => readLogHistory(db, "service", "many_web").entries.map((e) => e.line);
      const first = await collector.collectAll(new DockerClient(socket));
      expect(first[0]!.error).toMatch(partial ? /timed out/ : /node is down/);
      expect(lines()).toEqual(partial ? ["one", "two", "three"] : ["one", "three"]);
      broken = false;
      const second = await collector.collectAll(new DockerClient(socket));
      expect(second[0]!.error).toBeUndefined();
      expect(lines().sort()).toEqual(["one", "three", "two"]);
      expect(readLogHistory(db, "service", "many_web").gaps).toEqual([]);
    } finally {
      db.close();
    }
  });


  // SPECSFY: SPEC-0115 AC-005 US-001 FR-002 NFR-002
  test("2. new Swarm task does not create a false gap; gap is recorded only when a task's cursor line disappears", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "svc-nogap",
          name: "nogap_web",
          kind: "service",
          tasks: [
            {
              id: "tid-1",
              name: "nogap_web.1.t1",
              slot: 1,
              lines: [
                { stream: 1, raw: "2026-12-28T10:00:00.000000000Z com.docker.swarm.task.name=nogap_web.1.t1 t1-initial" },
              ],
            },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["service", "nogap_web"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:01:00Z") });
      await collector.collectAll(new DockerClient(socket));

      // A brand-new task starts later; task 1 still has its cursor line -> NO gap
      state.targets[0]!.tasks!.push({
        id: "tid-2",
        name: "nogap_web.2.t2",
        slot: 2,
        lines: [
          { stream: 1, raw: "2026-12-28T10:05:00.000000000Z com.docker.swarm.task.name=nogap_web.2.t2 t2-started" },
        ],
      });
      await collector.collectAll(new DockerClient(socket));
      expect(readLogHistory(db, "service", "nogap_web").gaps).toHaveLength(0);

      // Now task 1 rotates away its cursor line -> 1 real gap recorded
      state.targets[0]!.tasks![0]!.lines = [
        { stream: 1, raw: "2026-12-28T10:15:00.000000000Z com.docker.swarm.task.name=nogap_web.1.t1 t1-after-rot" },
      ];
      await collector.collectAll(new DockerClient(socket));
      const res = readLogHistory(db, "service", "nogap_web");
      expect(res.gaps).toHaveLength(1);
      expect(res.gaps[0]).toMatchObject({
        from_ts: "2026-12-28T10:00:00.000000000Z",
        to_ts: "2026-12-28T10:15:00.000000000Z",
      });
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-004 US-001 FR-002 NFR-002
  test("3. source timeout covers reading the response body so a hanging stream does not block the next source in the same pass", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-hang",
          name: "hang-src",
          kind: "container",
          onLogRequest: () => {
            const body = new ReadableStream<Uint8Array>({
              start(controller) {
                // Headers arrive immediately, one frame arrives, then body hangs forever
                controller.enqueue(dockerFrame(1, "2026-12-28T10:00:00.000000000Z partial-before-hang\n"));
              },
            });
            return new Response(body, { status: 200, headers: { "Content-Type": "application/vnd.docker.multiplexed-stream" } });
          },
        },
        {
          id: "c-next",
          name: "next-src",
          kind: "container",
          lines: [{ stream: 1, raw: "2026-12-28T10:00:01.000000000Z collected-despite-hang" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "hang-src"], { yes: true });
    await runCli(["docker", "logs", "history", "enable"], ["container", "next-src"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({
        db,
        now: () => Date.parse("2026-12-28T10:05:00Z"),
        sourceTimeoutMs: 120,
      });
      const results = await collector.collectAll(new DockerClient(socket));
      expect(results).toHaveLength(2);
      expect(results[0]!.error).toMatch(/timed out/i);
      expect(results[1]!.error).toBeUndefined();
      expect(readLogHistory(db, "container", "next-src").entries.map((e) => e.line)).toEqual(["collected-despite-hang"]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-010 US-002 FR-005 NFR-004
  test("4. clear does not re-import old Engine lines and concurrent clear during an in-flight pass discards stale writes", async () => {
    let releaseMidPass!: () => void;
    let enteredMidPass!: () => void;
    const midPassStarted = new Promise<void>((r) => (enteredMidPass = r));
    const midPassGate = new Promise<void>((r) => (releaseMidPass = r));
    let pauseNext = false;

    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-clr",
          name: "clr-app",
          kind: "container",
          lines: [
            { stream: 1, raw: "2026-12-28T10:00:01.000000000Z old-1" },
            { stream: 1, raw: "2026-12-28T10:00:02.000000000Z old-2" },
          ],
          onLogRequest: async (url) => {
            if (pauseNext) {
              pauseNext = false;
              enteredMidPass();
              await midPassGate;
            }
            return serveLogLines(url, false, state.targets[0]!.lines, undefined);
          },
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "clr-app"], { yes: true });

    const db = openServiceDb();
    try {
      const c1 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:01:00Z") });
      await c1.collectAll(new DockerClient(socket));
      expect(readLogHistory(db, "container", "clr-app").entries.map((e) => e.line)).toEqual(["old-1", "old-2"]);

      // Clear at 10:05:00Z while Engine still holds old-1 and old-2, plus a newer line at 10:06:00Z
      const { clearLogHistorySource } = await import("../docker/log-history.ts");
      clearLogHistorySource(db, "container", "clr-app", { now: () => Date.parse("2026-12-28T10:05:00Z") });
      state.targets[0]!.lines!.push({ stream: 1, raw: "2026-12-28T10:06:00.000000000Z after-clear" });

      const c2 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:07:00Z") });
      await c2.collectAll(new DockerClient(socket));
      const afterClear = readLogHistory(db, "container", "clr-app");
      expect(afterClear.entries.map((e) => e.line)).toEqual(["after-clear"]);
      expect(afterClear.gaps).toHaveLength(0);

      // Concurrent clear while another pass is in flight
      state.targets[0]!.lines!.push({ stream: 1, raw: "2026-12-28T10:08:00.000000000Z mid-flight-line" });
      pauseNext = true;
      const inFlight = c2.collectAll(new DockerClient(socket));
      await midPassStarted;

      // Another process (CLI) clears the source while the pass is paused
      const dbCli = openServiceDb();
      try {
        clearLogHistorySource(dbCli, "container", "clr-app", { now: () => Date.parse("2026-12-28T10:09:00Z") });
      } finally {
        dbCli.close();
      }
      releaseMidPass();
      await inFlight;

      // In-flight pass must not have written mid-flight-line or rolled back the clear
      const afterRace = readLogHistory(db, "container", "clr-app");
      expect(afterRace.entries).toEqual([]);
      const srcDir = join(dockerLogsDir(), sourceDirName("container", "clr-app"));
      if (existsSync(srcDir)) {
        expect(readdirSync(srcDir).filter((f) => f.endsWith(".jsonl"))).toEqual([]);
      }
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-008 US-002 FR-004 NFR-002
  test("5. appends a newline before writing when a previous crash left a truncated line without trailing newline", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-nl",
          name: "nl-app",
          kind: "container",
          lines: [{ stream: 1, raw: "2026-12-28T10:00:01.000000000Z line-before-crash" }],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "nl-app"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:01:00Z") });
      await collector.collectAll(new DockerClient(socket));

      // Leave a partial line with NO trailing newline at the end of the file
      const dayFile = join(dockerLogsDir(), sourceDirName("container", "nl-app"), "2026-12-28.jsonl");
      writeFileSync(dayFile, `${readFileSync(dayFile, "utf8")}{"ts":"partial-without-nl`, { mode: 0o600 });

      state.targets[0]!.lines!.push({ stream: 1, raw: "2026-12-28T10:00:02.000000000Z line-after-crash" });
      await collector.collectAll(new DockerClient(socket));

      const res = readLogHistory(db, "container", "nl-app");
      expect(res.entries.map((e) => e.line)).toEqual(["line-before-crash", "line-after-crash"]);
      expect(res.corrupt_lines).toBe(1);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-004 US-001 FR-002 NFR-002
  test("6. decodes UTF-8 characters split across multiplexed frames without replacement chars and isolates decoders between sources", async () => {
    const lineBytes = new TextEncoder().encode("2026-12-28T10:00:01.000000000Z café 🚀 pronto\n");
    // Find the 2-byte UTF-8 sequence for 'é' (0xC3 0xA9) and split right between its two bytes
    const splitIdx = lineBytes.indexOf(0xc3) + 1;
    expect(splitIdx).toBeGreaterThan(0);
    const part1 = lineBytes.subarray(0, splitIdx);
    const part2 = lineBytes.subarray(splitIdx);
    const makeRawFrame = (stream: 1 | 2, payload: Uint8Array) => {
      const f = new Uint8Array(8 + payload.byteLength);
      f[0] = stream;
      new DataView(f.buffer).setUint32(4, payload.byteLength, false);
      f.set(payload, 8);
      return f;
    };

    // A TTY container that ends with a dangling lead UTF-8 byte (0xC3), followed by a clean TTY container
    const danglingTty = new Uint8Array([...new TextEncoder().encode("2026-12-28T10:00:01.000000000Z ok\n2026-12-28T10:00:02.000000000Z cut"), 0xc3]);

    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-utf8",
          name: "utf8-app",
          kind: "container",
          rawChunks: [makeRawFrame(1, part1), makeRawFrame(1, part2)],
        },
        {
          id: "c-tty-bad",
          name: "tty-bad",
          kind: "container",
          tty: true,
          rawChunks: [danglingTty],
        },
        {
          id: "c-tty-good",
          name: "tty-good",
          kind: "container",
          tty: true,
          rawChunks: [new TextEncoder().encode("2026-12-28T10:00:03.000000000Z clean-line\n")],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "utf8-app"], { yes: true });
    await runCli(["docker", "logs", "history", "enable"], ["container", "tty-bad"], { yes: true });
    await runCli(["docker", "logs", "history", "enable"], ["container", "tty-good"], { yes: true });

    const db = openServiceDb();
    try {
      const collector = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:05:00Z") });
      await collector.collectAll(new DockerClient(socket));

      const utf8Res = readLogHistory(db, "container", "utf8-app");
      expect(utf8Res.entries.map((e) => e.line)).toEqual(["café 🚀 pronto"]);

      const ttyGoodRes = readLogHistory(db, "container", "tty-good");
      expect(ttyGoodRes.entries.map((e) => e.line)).toEqual(["clean-line"]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-006 US-001 FR-003 NFR-003
  test("7. first collection skips lines older than configured retention_days before writing to disk", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-old",
          name: "old-app",
          kind: "container",
          lines: [
            { stream: 1, raw: "2026-12-20T10:00:00.000000000Z too-old-8d" },
            { stream: 1, raw: "2026-12-24T10:00:00.000000000Z too-old-4d" },
            { stream: 1, raw: "2026-12-26T10:00:00.000000000Z within-2d" },
            { stream: 1, raw: "2026-12-28T10:00:00.000000000Z today" },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "old-app"], { "retention-days": "3", yes: true });

    const db = openServiceDb();
    try {
      const src = db.query("SELECT id FROM docker_log_sources WHERE source_key = 'old-app'").get() as { id: number };
      // Call collectLogHistorySource directly (without prune) to prove old lines are never imported
      await collectLogHistorySource(db, new DockerClient(socket), src.id, {
        now: () => Date.parse("2026-12-28T15:00:00Z"),
      });

      const days = db
        .query("SELECT day FROM docker_log_days WHERE source_id = ? ORDER BY day ASC")
        .all(src.id) as Array<{ day: string }>;
      expect(days.map((d) => d.day)).toEqual(["2026-12-26", "2026-12-28"]);
      expect(readLogHistory(db, "container", "old-app").entries.map((e) => e.line)).toEqual(["within-2d", "today"]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0115 AC-005 US-001 FR-002 NFR-002
  test("8. re-enabling a source disabled for days continues from cursor with gap only on real loss, and multi-day pass tracks exact line_count, first_ts and last_ts", async () => {
    const state: FakeEngineState = {
      swarmActive: true,
      targets: [
        {
          id: "c-reenable",
          name: "reenable-app",
          kind: "container",
          lines: [{ stream: 1, raw: "2026-12-25T10:00:00.000000000Z day-25" }],
        },
        {
          id: "svc-2days",
          name: "twodays_web",
          kind: "service",
          tasks: [
            {
              id: "tid-x",
              name: "twodays_web.1.x",
              slot: 1,
              lines: [
                { stream: 1, raw: "2026-12-27T23:59:50.000000000Z com.docker.swarm.task.name=twodays_web.1.x x-day1-late" },
                { stream: 1, raw: "2026-12-28T00:00:10.000000000Z com.docker.swarm.task.name=twodays_web.1.x x-day2-late" },
              ],
            },
            {
              id: "tid-y",
              name: "twodays_web.2.y",
              slot: 2,
              lines: [
                { stream: 1, raw: "2026-12-27T23:59:40.000000000Z com.docker.swarm.task.name=twodays_web.2.y y-day1-early" },
                { stream: 1, raw: "2026-12-28T00:00:05.000000000Z com.docker.swarm.task.name=twodays_web.2.y y-day2-early" },
              ],
            },
          ],
        },
      ],
      logRequests: [],
    };
    server = startMockDocker(socket, state);
    await runCli(["docker", "logs", "history", "enable"], ["container", "reenable-app"], { "retention-days": "7", yes: true });
    await runCli(["docker", "logs", "history", "enable"], ["service", "twodays_web"], { "retention-days": "7", yes: true });

    const db = openServiceDb();
    try {
      // Collect on Dec 25, then disable
      const cDec25 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-25T10:05:00Z") });
      await cDec25.collectAll(new DockerClient(socket));
      await runCli(["docker", "logs", "history", "disable"], ["container", "reenable-app"], { yes: true });

      // Re-enable on Dec 28 while Engine STILL has the Dec 25 cursor line -> NO gap
      state.targets[0]!.lines!.push({ stream: 1, raw: "2026-12-28T10:00:00.000000000Z day-28-no-loss" });
      await runCli(["docker", "logs", "history", "enable"], ["container", "reenable-app"], { "retention-days": "7", yes: true });
      const cDec28 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-28T10:05:00Z") });
      await cDec28.collectAll(new DockerClient(socket));
      expect(readLogHistory(db, "container", "reenable-app").gaps).toHaveLength(0);
      expect(readLogHistory(db, "container", "reenable-app").entries.map((e) => e.line)).toEqual(["day-25", "day-28-no-loss"]);

      // Disable again, Engine rotates away cursor line, re-enable -> 1 real gap
      await runCli(["docker", "logs", "history", "disable"], ["container", "reenable-app"], { yes: true });
      state.targets[0]!.lines = [{ stream: 1, raw: "2026-12-29T10:00:00.000000000Z day-29-after-loss" }];
      await runCli(["docker", "logs", "history", "enable"], ["container", "reenable-app"], { "retention-days": "7", yes: true });
      const cDec29 = new LogHistoryCollector({ db, now: () => Date.parse("2026-12-29T10:05:00Z") });
      await cDec29.collectAll(new DockerClient(socket));
      const reRes = readLogHistory(db, "container", "reenable-app");
      expect(reRes.gaps).toHaveLength(1);
      expect(reRes.gaps[0]).toMatchObject({
        from_ts: "2026-12-28T10:00:00.000000000Z",
        to_ts: "2026-12-29T10:00:00.000000000Z",
      });

      // Verify line_count, first_ts and last_ts across two days for twodays_web
      const days = db
        .query(
          "SELECT day, line_count, first_ts, last_ts FROM docker_log_days WHERE source_id = (SELECT id FROM docker_log_sources WHERE source_key = 'twodays_web') ORDER BY day ASC",
        )
        .all() as Array<{ day: string; line_count: number; first_ts: string; last_ts: string }>;
      expect(days).toEqual([
        {
          day: "2026-12-27",
          line_count: 2,
          first_ts: "2026-12-27T23:59:40.000000000Z",
          last_ts: "2026-12-27T23:59:50.000000000Z",
        },
        {
          day: "2026-12-28",
          line_count: 2,
          first_ts: "2026-12-28T00:00:05.000000000Z",
          last_ts: "2026-12-28T00:00:10.000000000Z",
        },
      ]);
    } finally {
      db.close();
    }
  });
});
