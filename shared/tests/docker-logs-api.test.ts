/**
 * HTTP and SSE Docker logs routes (spec 0087, FR-001, FR-002, FR-003,
 * FR-008, NFR-001): GET /api/v1/docker/logs, GET /api/v1/docker/logs/stream,
 * permission refusal, target gone end event, service task/node metadata and
 * 4-stream session limit.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { registerSetupVibeTools } from "../mcp/tools";
import { FakeExecutor, FakeGuard, FakeLive, freePort, SESSION_COOKIE } from "./fixtures/service-api";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";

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

async function readSse(response: Response, stop: (text: string) => boolean, ms = 3000): Promise<string> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  const end = Date.now() + ms;
  while (!stop(text) && Date.now() < end) {
    const chunk = await Promise.race([reader.read(), Bun.sleep(Math.max(1, end - Date.now())).then(() => undefined)]);
    if (!chunk || chunk.done) break;
    text += decoder.decode(chunk.value);
  }
  await reader.cancel().catch(() => {});
  return text;
}

interface LogsFixture {
  url: string;
  dockerSocket: string;
  dockerEnabled: { value: boolean };
  stop(): Promise<void>;
}

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

async function startLogsFixture(engineHandler: (req: Request, url: URL, path: string) => Response | Promise<Response>, docker = true): Promise<LogsFixture> {
  const savedHome = process.env[HOME_VARIABLE];
  const savedDocker = process.env.DOCKER_HOST;
  const home = mkdtempSync(join(tmpdir(), "sv-logs-api-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  const dockerSocket = join(home, "docker.sock");
  process.env.DOCKER_HOST = `unix://${dockerSocket}`;

  const engine: Server<undefined> = Bun.serve({
    unix: dockerSocket,
    fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      return engineHandler(req, url, path);
    },
  });

  const router = new Router();
  const guard = new FakeGuard();
  router.setAuthGuard(guard.guard);
  const live = new FakeLive();
  const exec = new FakeExecutor();
  const dockerEnabled = { value: docker };
  const log = openServiceLog({ stdout: false });

  const handle: ServiceHandle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router,
    handleSignals: false,
    collector: false,
    auth: false,
    log,
    api: {
      edition: "server",
      live,
      executor: exec.exec,
      dockerSocket,
      dockerEnabled: () => dockerEnabled.value,
    },
  } as Parameters<typeof startService>[0]);

  const stop = async () => {
    await handle.stop();
    engine.stop(true);
    rmSync(home, { recursive: true, force: true });
    if (savedHome === undefined) delete process.env[HOME_VARIABLE];
    else process.env[HOME_VARIABLE] = savedHome;
    if (savedDocker === undefined) delete process.env.DOCKER_HOST;
    else process.env.DOCKER_HOST = savedDocker;
  };
  cleanups.push(stop);
  return { url: handle.url, dockerSocket, dockerEnabled, stop };
}

describe("API Docker logs", () => {
  // SPECSFY: AC-001
  test("AC-001 returns last 200 lines and streams new container lines via SSE in under 2 s", async () => {
    const initial200 = concatBytes(
      Array.from({ length: 200 }, (_, i) => dockerFrame(1, `2026-12-22T20:00:00.000000000Z line-${i + 1}\n`)),
    );
    let pushLive: ((text: string) => void) | undefined;
    let closeLive: (() => void) | undefined;

    const fx = await startLogsFixture((_req, url, path) => {
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/containers/web-1/json") return Response.json({ Id: "c-web-1", Name: "/web-1", Config: { Tty: false } });
      if (path === "/containers/c-web-1/logs") {
        if (url.searchParams.get("follow") === "1") {
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(dockerFrame(1, "2026-12-22T20:00:01.000000000Z initial-stream-line\n"));
              pushLive = (text) => controller.enqueue(dockerFrame(1, text));
              closeLive = () => controller.close();
            },
          });
          return new Response(stream, { status: 200 });
        }
        return new Response(initial200, { status: 200 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    });

    const snapshot = await fetch(`${fx.url}/api/v1/docker/logs?kind=container&ref=web-1`, { headers: { Cookie: SESSION_COOKIE } });
    expect(snapshot.status).toBe(200);
    const body = (await snapshot.json()) as { ok: boolean; data: { lines: Array<{ line: string }> } };
    expect(body.ok).toBe(true);
    expect(body.data.lines).toHaveLength(200);
    expect(body.data.lines[199]!.line).toBe("line-200");

    const started = Date.now();
    const sse = await fetch(`${fx.url}/api/v1/docker/logs/stream?kind=container&ref=web-1`, { headers: { Cookie: SESSION_COOKIE } });
    expect(sse.status).toBe(200);
    expect(sse.headers.get("content-type")).toContain("text/event-stream");
    setTimeout(() => {
      pushLive?.("2026-12-22T20:00:02.000000000Z live-hello-world\n");
      setTimeout(() => closeLive?.(), 30);
    }, 40);
    const raw = await readSse(sse, (t) => t.includes("live-hello-world") && t.includes("event: end"), 2000);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(raw).toContain("event: line");
    expect(raw).toContain("live-hello-world");
    expect(raw).toContain("event: end");
  });

  // SPECSFY: AC-003
  test("AC-003 refuses when Docker access is off without touching socket and emits end when container vanishes", async () => {
    const calls: string[] = [];
    const fx = await startLogsFixture((_req, url, path) => {
      calls.push(path);
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/containers/ephemeral/json") return Response.json({ Id: "c-eph", Name: "/ephemeral", Config: { Tty: false } });
      if (path === "/containers/c-eph/logs" && url.searchParams.get("follow") === "1") {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(dockerFrame(1, "2026-12-22T20:00:01.000000000Z bye\n"));
            setTimeout(() => controller.close(), 20);
          },
        });
        return new Response(stream, { status: 200 });
      }
      return Response.json({ message: "No such container" }, { status: 404 });
    }, false);

    const denied = await fetch(`${fx.url}/api/v1/docker/logs?kind=container&ref=ephemeral`, { headers: { Cookie: SESSION_COOKIE } });
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as { error: { code: string } }).error.code).toBe("docker_disabled");
    expect(calls).toHaveLength(0);

    fx.dockerEnabled.value = true;
    const missing = await fetch(`${fx.url}/api/v1/docker/logs?kind=container&ref=missing`, { headers: { Cookie: SESSION_COOKIE } });
    expect(missing.status).toBe(404);

    const streamRes = await fetch(`${fx.url}/api/v1/docker/logs/stream?kind=container&ref=ephemeral`, { headers: { Cookie: SESSION_COOKIE } });
    expect(streamRes.status).toBe(200);
    const text = await readSse(streamRes, (t) => t.includes("event: end"), 2000);
    expect(text).toContain("event: line");
    expect(text).toContain("event: end");
  });

  // SPECSFY: AC-010
  test("AC-010 service logs via SSE and via MCP docker_logs include task, node, stream and timestamp", async () => {
    const payload = concatBytes([
      dockerFrame(1, "2026-12-22T20:10:00.000000000Z com.docker.swarm.node.id=node-1,com.docker.swarm.service.id=svc-1,com.docker.swarm.task.id=task-a ready\n"),
      dockerFrame(2, "2026-12-22T20:10:01.000000000Z com.docker.swarm.node.id=node-2,com.docker.swarm.service.id=svc-1,com.docker.swarm.task.id=task-b warn\n"),
    ]);

    const fx = await startLogsFixture((_req, _url, path) => {
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
      if (path === "/services/app_web") return Response.json({ ID: "svc-1", Spec: { Name: "app_web", TaskTemplate: { ContainerSpec: { TTY: false } } } });
      if (path === "/services/svc-1/logs") return new Response(payload, { status: 200 });
      return Response.json({ message: "not found" }, { status: 404 });
    });

    const sse = await fetch(`${fx.url}/api/v1/docker/logs/stream?kind=service&ref=app_web`, { headers: { Cookie: SESSION_COOKIE } });
    expect(sse.status).toBe(200);
    const raw = await readSse(sse, (t) => t.includes("event: end"), 2000);
    const lineEvents = raw
      .split("\n\n")
      .filter((block) => block.includes("event: line"))
      .map((block) => JSON.parse(block.split("\n").find((l) => l.startsWith("data: "))!.slice(6)));

    expect(lineEvents).toHaveLength(2);
    expect(lineEvents[0]).toMatchObject({ task: "task-a", node: "node-1", stream: "stdout", ts: "2026-12-22T20:10:00.000000000Z", line: "ready" });
    expect(lineEvents[1]).toMatchObject({ task: "task-b", node: "node-2", stream: "stderr", ts: "2026-12-22T20:10:01.000000000Z", line: "warn" });

    // Also verify docker_logs MCP tool invokes `docker logs` and returns task & node.
    type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, any>; isError?: boolean }>;
    const handlers: Record<string, Handler> = {};
    const server = { registerTool: (name: string, _def: unknown, handler: Handler) => void (handlers[name] = handler), registerResource: () => {} };
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server, catalog, defaultEdition: "server" } as never, async (argv) => {
      const cmd = withEdition("server", () => {
        let node: Command | undefined = root;
        for (const word of argv.slice(1, 3)) node = node?.subcommands?.find((s) => s.name === word);
        return node;
      });
      const rest = argv.slice(3);
      const args: string[] = [];
      const options: Record<string, string | boolean> = {};
      for (let i = 0; i < rest.length; i++) {
        const tok = rest[i]!;
        if (tok === "--tail" || tok === "--since") options[tok.slice(2)] = rest[++i]!;
        else if (tok.startsWith("--")) options[tok.slice(2)] = true;
        else args.push(tok);
      }
      const ctx: Context = { args, options, json: true, path: ["docker", "logs"], stdout: () => {}, stderr: () => {}, interactive: false };
      try {
        const res = (await withEdition("server", () => cmd!.run!(ctx))) as Result;
        return { exitCode: res.code ?? ExitCode.SUCCESS, envelope: { ok: true, data: res.data } };
      } catch (err) {
        if (err instanceof AppError) return { exitCode: err.code, envelope: { ok: false, error: err.message } };
        throw err;
      }
    });

    expect(handlers.docker_logs).toBeDefined();
    const mcp = await handlers.docker_logs!({ kind: "service", ref: "app_web", tail: 100 });
    expect(mcp.isError).toBe(false);
    expect(mcp.structuredContent.data.lines).toHaveLength(2);
    expect(mcp.structuredContent.data.lines[0]).toMatchObject({ task: "task-a", node: "node-1", stream: "stdout" });
  });

  test("enforces max 4 open SSE log streams per session and aborts Engine request on disconnect", async () => {
    let abortedCount = 0;
    const fx = await startLogsFixture((req, url, path) => {
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/containers/web-1/json") return Response.json({ Id: "c-web-1", Name: "/web-1", Config: { Tty: false } });
      if (path === "/containers/c-web-1/logs" && url.searchParams.get("follow") === "1") {
        req.signal.addEventListener("abort", () => {
          abortedCount += 1;
        });
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(dockerFrame(1, "2026-12-22T20:00:01.000000000Z alive\n"));
          },
          cancel() {
            abortedCount += 1;
          },
        });
        return new Response(stream, { status: 200 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    });

    const controllers = Array.from({ length: 4 }, () => new AbortController());
    const responses = await Promise.all(
      controllers.map((c) => fetch(`${fx.url}/api/v1/docker/logs/stream?kind=container&ref=web-1`, { headers: { Cookie: SESSION_COOKIE }, signal: c.signal })),
    );
    for (const r of responses) expect(r.status).toBe(200);

    const fifth = await fetch(`${fx.url}/api/v1/docker/logs/stream?kind=container&ref=web-1`, { headers: { Cookie: SESSION_COOKIE } });
    expect(fifth.status).toBe(429);
    expect(((await fifth.json()) as { error: { code: string } }).error.code).toBe("too_many_streams");

    for (const c of controllers) c.abort();
    await Bun.sleep(80);
    expect(abortedCount).toBeGreaterThan(0);
  });
});
