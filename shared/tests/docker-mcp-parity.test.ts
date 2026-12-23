/**
 * MCP parity for all 17 Docker tools (spec 0087, FR-007, FR-008, NFR-003):
 * verifies all 17 Docker tools exist and map to registered commands, checks
 * `docker_logs` filtering and 1000-line / 16 KiB limits, checks confirmation
 * guard on destructive/mutating actions, and verifies restart parity.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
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
  "docker_stack_export",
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
] as const;

const EXPECTED_STACK_TOOLS = [
  "docker_stacks",
  "docker_stack_show",
  "docker_stack_export",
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
async function runInProcess(argv: string[]) {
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
  // SPECSFY: AC-007
  test("AC-007 registers all 17 Docker MCP tools and keeps 1:1 parity with registered docker commands", () => {
    const { catalog } = buildServer({ defaultEdition: "server" });
    const dockerTools = catalog.tools.map((t) => t.name).filter((n) => n.startsWith("docker_")).sort();
    expect(dockerTools).toEqual([...EXPECTED_DOCKER_TOOLS].sort());

    const commands = registeredDockerCommands();
    const expectedFromCommands = commands.map((c) => c.replace(/\s+/g, "_")).sort();
    expect(dockerTools).toEqual(expectedFromCommands);
  });

  // SPECSFY: AC-008
  test("AC-008 docker_logs returns at most tail lines with since filter, stream and timestamp", async () => {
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
    expect(handlers.docker_logs).toBeDefined();
    const res = await handlers.docker_logs!({ kind: "container", ref: "web-1", tail: 100, since: "10m" });
    expect(res.isError).toBe(false);
    expect(seenTail).toBe("100");
    expect(Number(seenSince)).toBeGreaterThan(0);
    expect(res.structuredContent.data.lines).toHaveLength(100);
    expect(res.structuredContent.data.lines[0]).toMatchObject({ stream: "stdout", ts: "2026-12-22T20:00:00.000000000Z" });
  });

  // SPECSFY: AC-009
  test("AC-009 docker_service_remove refuses without confirm with code 2 and previews on dry_run true", async () => {
    const calls: string[][] = [];
    const { handlers } = registerHandlers(async (args) => {
      calls.push(args);
      return { exitCode: 0, envelope: { ok: true, data: { dryRun: args.includes("--dry-run") } } };
    });

    expect(handlers.docker_service_remove).toBeDefined();
    const refused = await handlers.docker_service_remove!({ ref: "worker", dry_run: false, confirm: false });
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent.exitCode).toBe(2);
    expect(String(refused.structuredContent.error)).toContain("confirm: true");
    expect(calls).toHaveLength(0);

    const preview = await handlers.docker_service_remove!({ ref: "worker", dry_run: true, confirm: false });
    expect(preview.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "service", "remove", "worker", "--yes", "--dry-run"]);
  });

  // SPECSFY: AC-011
  test("AC-011 docker_service_restart with confirm true runs the same command and writes an operation log", async () => {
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

    const invoked: string[][] = [];
    const { handlers } = registerHandlers(async (args) => {
      invoked.push(args);
      return runInProcess(args);
    });

    expect(handlers.docker_service_restart).toBeDefined();
    const res = await handlers.docker_service_restart!({ ref: "worker", dry_run: false, confirm: true });
    expect(res.isError).toBe(false);
    expect(invoked).toEqual([["server", "docker", "service", "restart", "worker"]]);
    expect(forceUpdate).toBe(2);
    expect(existsSync(res.structuredContent.data.log)).toBe(true);
  });

  // SPECSFY: AC-013
  test("AC-013 docker_logs caps tail at 1000 lines and truncates 20 KiB lines at 16 KiB with task metadata", async () => {
    const socket = join(dir, "docker.sock");
    const longLine = "x".repeat(20 * 1024);
    const frames = concatBytes(
      Array.from({ length: 1200 }, (_, i) =>
        dockerFrame(1, `2026-12-22T20:00:00.000000000Z com.docker.swarm.node.id=node-1,com.docker.swarm.service.id=svc-1,com.docker.swarm.task.id=task-9 msg-${i}-${longLine}\n`),
      ),
    );
    let requestedTail = "";
    engine = Bun.serve({
      unix: socket,
      fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
        if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
        if (path === "/services/app_web") return Response.json({ ID: "svc-1", Spec: { Name: "app_web", TaskTemplate: { ContainerSpec: { TTY: false } } } });
        if (path === "/services/svc-1/logs") {
          requestedTail = url.searchParams.get("tail") ?? "";
          return new Response(frames, { status: 200 });
        }
        return Response.json({ message: "not found" }, { status: 404 });
      },
    });

    const { handlers } = registerHandlers(runInProcess);
    expect(handlers.docker_logs).toBeDefined();
    const res = await handlers.docker_logs!({ kind: "service", ref: "app_web", tail: 5000 });
    expect(res.isError).toBe(false);
    expect(requestedTail).toBe("1000");
    const lines = res.structuredContent.data.lines as Array<{ line: string; task?: string; truncated?: boolean }>;
    expect(lines.length).toBeLessThanOrEqual(1000);
    expect(lines[0]!.task).toBe("task-9");
    expect(Buffer.byteLength(lines[0]!.line, "utf8")).toBeLessThanOrEqual(16 * 1024);
    expect(lines[0]!.line).toContain("[truncated]");
    expect(lines[0]!.truncated).toBe(true);
  });

  // SPECSFY: AC-011
  test("AC-011 exposes all 6 stack tools in stdio and HTTP (actions mode) and hides them when Docker access is off", () => {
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
  });

  // SPECSFY: AC-012
  test("AC-012 docker_stack_remove previews without confirm, removes with dry_run false and confirm true, and docker_stack_save dry_run only validates", async () => {
    const calls: string[][] = [];
    const { handlers } = registerHandlers(async (args) => {
      calls.push(args);
      return { exitCode: 0, envelope: { ok: true, data: { dryRun: args.includes("--dry-run") } } };
    });

    expect(handlers.docker_stack_remove).toBeDefined();
    expect(handlers.docker_stack_save).toBeDefined();

    // Calling without confirm uses dry_run default (true) -> returns plan.
    const plan = await handlers.docker_stack_remove!({ name: "demo" });
    expect(plan.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "stack", "remove", "demo", "--yes", "--dry-run"]);

    // Calling with dry_run false and confirm false -> refused with code 2.
    const refused = await handlers.docker_stack_remove!({ name: "demo", dry_run: false, confirm: false });
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent.exitCode).toBe(2);

    // Calling with dry_run false and confirm true -> executes removal.
    const exec = await handlers.docker_stack_remove!({ name: "demo", dry_run: false, confirm: true });
    expect(exec.isError).toBe(false);
    expect(calls.at(-1)).toEqual(["server", "docker", "stack", "remove", "demo", "--yes"]);

    // docker_stack_save with dry_run true only validates.
    const validateOnly = await handlers.docker_stack_save!({ name: "demo", yaml: "services:\n  web:\n    image: nginx:1.27\n", dry_run: true });
    expect(validateOnly.isError).toBe(false);
    expect(calls.at(-1)).toContain("--dry-run");
    expect(calls.at(-1)?.slice(0, 5)).toEqual(["server", "docker", "stack", "save", "demo"]);
  });

  // SPECSFY: AC-013
  test("AC-013 CLI, HTTP API and MCP docker_stack_export return the exact same YAML", async () => {
    const socket = join(dir, "docker.sock");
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
                TaskTemplate: { ContainerSpec: { Image: "redis:7-alpine@sha256:abcdef123456" } },
              },
            },
          ]);
        }
        return Response.json([]);
      },
    });

    // 1. CLI
    const cli = await runInProcess(["server", "docker", "stack", "export", "redis"]);
    expect(cli.exitCode).toBe(0);
    const cliYaml = (cli.envelope?.data as { yaml: string }).yaml;
    expect(cliYaml).toContain("redis:7-alpine");

    // 2. MCP
    const { handlers } = registerHandlers(runInProcess);
    expect(handlers.docker_stack_export).toBeDefined();
    const mcp = await handlers.docker_stack_export!({ name: "redis" });
    expect(mcp.isError).toBe(false);
    expect(mcp.structuredContent.data.yaml).toBe(cliYaml);

    // 3. API route data function
    const { dockerStackExport } = await import("../service/api/routes/docker.ts");
    const { DockerClient } = await import("../service/sources/docker.ts");
    const client = new DockerClient(socket);
    const api = await (dockerStackExport as any)({ dockerEnabled: () => true, docker: () => client, db: () => ({}) as any }, "redis");
    expect(api.yaml).toBe(cliYaml);
  });
});
