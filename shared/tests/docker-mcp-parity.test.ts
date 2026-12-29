/**
 * MCP parity for all Docker tools (spec 0087, 0088, 0089, AC-014, AC-015):
 * verifies all 28 Docker tools exist and map 1:1 to registered commands,
 * checks `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`,
 * `docker_stack_graph`, `docker_stack_save` with `base_sha256`, absence of
 * `docker_stack_export`, and CLI / API / MCP parity.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools } from "../mcp/tools";
import { openServiceDb } from "../service/db";
import { LOG_HISTORY_SURFACES, SWARM_SURFACES } from "../parity";

const EXPECTED_DOCKER_TOOLS = [
  "docker_info",
  "docker_containers",
  "docker_services",
  "docker_networks",
  "docker_volumes",
  "docker_images",
  "docker_logs",
  "docker_stacks",
  "docker_stack_show",
  "docker_stack_candidates",
  "docker_stack_adopt",
  "docker_stack_release",
  "docker_stack_graph",
  "docker_stack_save",
  "docker_stack_deploy",
  "docker_stack_remove",
  "docker_container_start",
  "docker_container_stop",
  "docker_container_restart",
  "docker_container_remove",
  "docker_service_scale",
  "docker_service_restart",
  "docker_service_remove",
  "docker_image_remove",
  "docker_volume_remove",
  "docker_network_remove",
  // Spec 0114: the 22 commands of the Swarm resources are in two grouped tools (SWARM_SURFACES).
  "docker_swarm",
  "docker_swarm_action",
  // Spec 0115: the seven commands of the log history are in three tools (LOG_HISTORY_SURFACES); turning it off and clearing it are left to a person.
  "docker_log_history_sources",
  "docker_log_history_read",
  "docker_log_history_enable",
] as const;

const EXPECTED_STACK_TOOLS = [
  "docker_stacks",
  "docker_stack_show",
  "docker_stack_candidates",
  "docker_stack_adopt",
  "docker_stack_release",
  "docker_stack_graph",
  "docker_stack_save",
  "docker_stack_deploy",
  "docker_stack_remove",
] as const;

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

/** Collects every leaf `docker ...` command path registered in the edition. */
function registeredDockerCommands(): string[] {
  return withEdition("server", () => {
    const docker = root.subcommands?.find((s) => s.name === "docker");
    if (!docker) return [];
    const out: string[] = [];
    const walk = (cmd: Command, prefix: string[]) => {
      const next = [...prefix, cmd.name];
      if (cmd.run) out.push(next.join(" "));
      for (const sub of cmd.subcommands ?? []) walk(sub, next);
    };
    walk(docker, []);
    return out.sort();
  });
}

/** Runs a registered CLI command in-process for MCP tool testing. */
async function runInProcess(argv: string[]): Promise<{ exitCode: number; envelope: { ok: boolean; data?: any; error?: string } }> {
  const edition = argv[0] as "server";
  const rest = argv.slice(1);
  const resolved = withEdition(edition, () => {
    let node: Command | undefined = root;
    const path: string[] = [];
    let i = 0;
    while (i < rest.length && node?.subcommands?.some((s) => s.name === rest[i])) {
      node = node.subcommands!.find((s) => s.name === rest[i]);
      path.push(rest[i]!);
      i++;
    }
    return { node, path, tail: rest.slice(i) };
  });
  if (!resolved.node?.run) return { exitCode: ExitCode.USAGE, envelope: { ok: false, error: `Unknown command: ${argv.join(" ")}` } };
  const args: string[] = [];
  const options: Record<string, string | boolean> = {};
  for (let i = 0; i < resolved.tail.length; i++) {
    const tok = resolved.tail[i]!;
    if (!tok.startsWith("--")) {
      args.push(tok);
      continue;
    }
    const optDef = resolved.node.options?.find((o) => o.name === tok);
    if (optDef?.argument && i + 1 < resolved.tail.length) options[tok.slice(2)] = resolved.tail[++i]!;
    else options[tok.slice(2)] = true;
  }
  const ctx: Context = { args, options, json: true, path: resolved.path, stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const res = (await withEdition(edition, () => resolved.node!.run!(ctx))) as Result;
    return { exitCode: res.code ?? ExitCode.SUCCESS, envelope: { ok: (res.code ?? 0) === 0, data: res.data } };
  } catch (err) {
    if (err instanceof AppError) return { exitCode: err.code, envelope: { ok: false, error: err.message } };
    throw err;
  }
}

type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, any>; isError?: boolean }>;

function registerHandlers(runCli: (args: string[]) => Promise<{ exitCode: number; envelope: any }>) {
  const handlers: Record<string, Handler> = {};
  const server = {
    registerTool: (name: string, _def: unknown, handler: Handler) => void (handlers[name] = handler),
    registerResource: () => {},
  };
  const catalog = { tools: [] as Array<{ name: string; description: string }>, resources: [] as Array<{ uri: string; name: string; description: string }> };
  registerSetupVibeTools({ server, catalog, defaultEdition: "server" } as never, runCli);
  return { handlers, catalog };
}

let dir: string;
let engine: Server<undefined> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-mcp-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
});

afterEach(() => {
  engine?.stop(true);
  engine = undefined;
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Docker MCP parity", () => {
  // SPECSFY: AC-014
  test("AC-014 exposes new stack tools in stdio and HTTP actions, removes docker_stack_export, enforces confirm guard and supports base_sha256", async () => {
    const stdio = buildServer({ defaultEdition: "server", dockerTools: "all" });
    const httpOn = buildServer({ defaultEdition: "server", dockerTools: "actions" });
    const httpOff = buildServer({ defaultEdition: "server", dockerTools: "none" });

    const stdioNames = stdio.catalog.tools.map((t) => t.name);
    const httpOnNames = httpOn.catalog.tools.map((t) => t.name);
    const httpOffNames = httpOff.catalog.tools.map((t) => t.name);

    for (const tool of EXPECTED_STACK_TOOLS) {
      expect(stdioNames).toContain(tool);
      expect(httpOnNames).toContain(tool);
      expect(httpOffNames).not.toContain(tool);
    }
    expect(stdioNames).not.toContain("docker_stack_export");
    expect(httpOnNames).not.toContain("docker_stack_export");

    const calls: string[][] = [];
    const { handlers } = registerHandlers(async (args) => {
      calls.push(args);
      return { exitCode: 0, envelope: { ok: true, data: { dryRun: args.includes("--dry-run") } } };
    });

    // docker_stack_adopt dry_run default true, confirm required when dry_run false
    const adoptPlan = await handlers.docker_stack_adopt!({ name: "redis", file: "/srv/redis/redis.yaml" });
    expect(adoptPlan.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "stack", "adopt", "redis", "--file", "/srv/redis/redis.yaml", "--yes", "--dry-run"]);

    const adoptRefused = await handlers.docker_stack_adopt!({ name: "redis", file: "/srv/redis/redis.yaml", dry_run: false, confirm: false });
    expect(adoptRefused.isError).toBe(true);
    expect(adoptRefused.structuredContent.exitCode).toBe(2);

    const adoptExec = await handlers.docker_stack_adopt!({ name: "redis", file: "/srv/redis/redis.yaml", dry_run: false, confirm: true });
    expect(adoptExec.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "stack", "adopt", "redis", "--file", "/srv/redis/redis.yaml", "--yes"]);

    // docker_stack_release dry_run default true, confirm required when dry_run false
    const releasePlan = await handlers.docker_stack_release!({ name: "redis" });
    expect(releasePlan.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "stack", "release", "redis", "--yes", "--dry-run"]);

    const releaseRefused = await handlers.docker_stack_release!({ name: "redis", dry_run: false, confirm: false });
    expect(releaseRefused.isError).toBe(true);
    expect(releaseRefused.structuredContent.exitCode).toBe(2);

    const releaseExec = await handlers.docker_stack_release!({ name: "redis", dry_run: false, confirm: true });
    expect(releaseExec.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "stack", "release", "redis", "--yes"]);

    // docker_stack_save forwards --base-sha256
    const saveRes = await handlers.docker_stack_save!({ name: "redis", yaml: "services:\n  redis:\n    image: redis:7\n", base_sha256: "abc123", dry_run: true });
    expect(saveRes.isError).toBe(false);
    expect(calls.at(-1)).toContain("--base-sha256");
    expect(calls.at(-1)).toContain("abc123");
  });

  // SPECSFY: AC-015
  test("AC-015 keeps 1:1 parity with registered docker commands and returns identical data across CLI, API and MCP", async () => {
    const { catalog } = buildServer({ defaultEdition: "server" });
    const dockerTools = catalog.tools.map((t) => t.name).filter((n) => n.startsWith("docker_")).sort();
    expect(dockerTools).toEqual([...EXPECTED_DOCKER_TOOLS].sort());

    const commands = registeredDockerCommands();
    // The Swarm resources of spec 0114 are grouped: each command has its place in docker_swarm or docker_swarm_action, or the reason, in SWARM_SURFACES.
    const grouped = new Set([...SWARM_SURFACES.map((s) => `docker ${s.command}`), ...LOG_HISTORY_SURFACES.map((s) => `docker logs history ${s.command}`)]);
    const historyTools = [...new Set(LOG_HISTORY_SURFACES.flatMap((s) => (s.mcp ? [s.mcp] : [])))];
    const expectedFromCommands = [...commands.filter((c) => !grouped.has(c)).map((c) => c.replace(/\s+/g, "_")), "docker_swarm", "docker_swarm_action", ...historyTools].sort();
    expect(dockerTools).toEqual(expectedFromCommands);

    const socket = join(dir, "docker.sock");
    const srcDir = join(dir, "srv", "redis");
    mkdirSync(srcDir, { recursive: true });
    const srcFile = join(srcDir, "redis.yaml");
    writeFileSync(srcFile, "services:\n  redis:\n    image: redis:7\n");

    // Configure search paths in settings.json for CLI/MCP/API parity
    mkdirSync(join(dir, ".setupvibe"), { recursive: true });
    writeFileSync(join(dir, ".setupvibe", "settings.json"), JSON.stringify({ docker: { stackSearchPaths: srcDir } }, null, 2));

    engine = Bun.serve({
      unix: socket,
      fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
        if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
        if (path === "/services") {
          return Response.json([
            {
              ID: "svc-redis",
              Spec: {
                Name: "redis_redis",
                Labels: { "com.docker.stack.namespace": "redis" },
                Mode: { Replicated: { Replicas: 1 } },
                TaskTemplate: { ContainerSpec: { Image: "redis:7" } },
              },
            },
          ]);
        }
        if (path === "/tasks") {
          return Response.json([{ ID: "t1", ServiceID: "svc-redis", DesiredState: "running", Status: { State: "running" } }]);
        }
        return Response.json([]);
      },
    });

    const { handlers } = registerHandlers(runInProcess);
    const { dockerStackCandidates, dockerStackGraph, dockerStacks } = await import("../service/api/routes/docker.ts");
    const { DockerClient } = await import("../service/sources/docker.ts");
    const client = new DockerClient(socket);
    const db = openServiceDb({ path: join(dir, ".setupvibe", "service.db") });
    try {
      const runtime = { dockerEnabled: () => true, docker: () => client, db: () => db };

      // 1. Candidates parity across CLI, MCP and API
      const cliCand = await runInProcess(["server", "docker", "stack", "candidates", "redis"]);
      const mcpCand = await handlers.docker_stack_candidates!({ name: "redis" });
      const apiCand = await (dockerStackCandidates as any)(runtime, "redis");
      expect(cliCand.exitCode).toBe(0);
      expect(mcpCand.isError).toBe(false);
      expect(cliCand.envelope.data.stacks).toEqual(mcpCand.structuredContent.data.stacks);
      expect(cliCand.envelope.data.stacks).toEqual(apiCand.stacks);

      // 2. Adopt via MCP writes the same DB row visible to CLI and API
      const mcpAdopt = await handlers.docker_stack_adopt!({ name: "redis", file: srcFile, dry_run: false, confirm: true });
      expect(mcpAdopt.isError).toBe(false);

      const cliList = await runInProcess(["server", "docker", "stacks"]);
      const mcpList = await handlers.docker_stacks!({});
      const apiList = await (dockerStacks as any)(runtime);
      expect(cliList.envelope.data.stacks).toEqual(mcpList.structuredContent.data.stacks);
      expect(cliList.envelope.data.stacks).toEqual(apiList);
      expect(apiList[0].source.path).toBe(realpathSync(srcFile));

      // 3. Graph parity across CLI, MCP and API
      const cliGraph = await runInProcess(["server", "docker", "stack", "graph", "redis"]);
      const mcpGraph = await handlers.docker_stack_graph!({ name: "redis" });
      const apiGraph = await (dockerStackGraph as any)(runtime, "redis");
      expect(cliGraph.exitCode).toBe(0);
      expect(mcpGraph.isError).toBe(false);
      expect(cliGraph.envelope.data).toEqual(mcpGraph.structuredContent.data);
      expect(cliGraph.envelope.data).toEqual(apiGraph);
    } finally {
      db.close();
    }
  });

  test("docker_logs returns at most tail lines with since filter, stream and timestamp", async () => {
    const socket = join(dir, "docker.sock");
    let seenSince = "";
    let seenTail = "";
    const frames = concatBytes(
      Array.from({ length: 100 }, (_, i) => dockerFrame(i % 2 === 0 ? 1 : 2, `2026-12-22T20:00:00.000000000Z entry-${i + 1}\n`)),
    );
    engine = Bun.serve({
      unix: socket,
      fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
        if (path === "/containers/web-1/json") return Response.json({ Id: "c1", Name: "/web-1", Config: { Tty: false } });
        if (path === "/containers/c1/logs") {
          seenSince = url.searchParams.get("since") ?? "";
          seenTail = url.searchParams.get("tail") ?? "";
          return new Response(frames, { status: 200 });
        }
        return Response.json({ message: "not found" }, { status: 404 });
      },
    });

    const { handlers } = registerHandlers(runInProcess);
    const res = await handlers.docker_logs!({ kind: "container", ref: "web-1", tail: 100, since: "10m" });
    expect(res.isError).toBe(false);
    expect(seenTail).toBe("100");
    expect(Number(seenSince)).toBeGreaterThan(0);
    expect(res.structuredContent.data.lines).toHaveLength(100);
  });

  test("docker_service_remove refuses without confirm with code 2 and previews on dry_run true", async () => {
    const calls: string[][] = [];
    const { handlers } = registerHandlers(async (args) => {
      calls.push(args);
      return { exitCode: 0, envelope: { ok: true, data: { dryRun: args.includes("--dry-run") } } };
    });

    const refused = await handlers.docker_service_remove!({ ref: "worker", dry_run: false, confirm: false });
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent.exitCode).toBe(2);
    expect(calls).toHaveLength(0);

    const preview = await handlers.docker_service_remove!({ ref: "worker", dry_run: true, confirm: false });
    expect(preview.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "service", "remove", "worker", "--yes", "--dry-run"]);
  });

  test("docker_service_restart with confirm true runs the same command and writes an operation log", async () => {
    const socket = join(dir, "docker.sock");
    let forceUpdate = 1;
    engine = Bun.serve({
      unix: socket,
      async fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
        if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
        if (req.method === "GET" && (path === "/services/worker" || path === "/services/svc-w")) {
          return Response.json({ ID: "svc-w", Version: { Index: 2 }, Spec: { Name: "worker", Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ForceUpdate: forceUpdate, ContainerSpec: { Image: "w:1" } } } });
        }
        if (req.method === "POST" && path === "/services/svc-w/update") {
          const body = (await req.json()) as { TaskTemplate: { ForceUpdate: number } };
          forceUpdate = body.TaskTemplate.ForceUpdate;
          return Response.json({ Warnings: null });
        }
        return Response.json({ message: "not found" }, { status: 404 });
      },
    });

    const { handlers } = registerHandlers(runInProcess);
    const res = await handlers.docker_service_restart!({ ref: "worker", dry_run: false, confirm: true });
    expect(res.isError).toBe(false);
    expect(forceUpdate).toBe(2);
    expect(existsSync(res.structuredContent.data.log)).toBe(true);
  });
});
