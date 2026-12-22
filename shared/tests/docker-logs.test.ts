/**
 * Docker logs reader and `docker logs` command (spec 0087, FR-001, FR-003,
 * NFR-001): multiplexed frame decoding, stdout/stderr separation, TTY mode,
 * Swarm service task/node details, since/tail parsing and 16 KiB line cut.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { DockerClient } from "../service/sources/docker";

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

let dir: string;
let server: Server<undefined> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-logs-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
});

afterEach(() => {
  server?.stop(true);
  server = undefined;
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function findCommand(path: string[]): Command | undefined {
  return withEdition("server", () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

describe("docker logs reader and CLI", () => {
  // SPECSFY: AC-002
  test("AC-002 service logs decode task and node per replica and separate stdout from stderr", async () => {
    const socket = join(dir, "docker.sock");
    const frames = concatBytes([
      dockerFrame(1, "2026-12-22T20:00:01.000000000Z com.docker.swarm.node.id=node-a,com.docker.swarm.service.id=svc-app,com.docker.swarm.task.id=task-1 GET /health 200\n"),
      dockerFrame(2, "2026-12-22T20:00:02.000000000Z com.docker.swarm.node.id=node-b,com.docker.swarm.service.id=svc-app,com.docker.swarm.task.id=task-2 upstream timeout\n"),
    ]);

    server = Bun.serve({
      unix: socket,
      fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
        if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
        if (path === "/services/app_web") return Response.json({ ID: "svc-app", Spec: { Name: "app_web", TaskTemplate: { ContainerSpec: { TTY: false } } } });
        if (path === "/services/svc-app/logs") {
          return new Response(frames, { status: 200, headers: { "Content-Type": "application/vnd.docker.multiplexed-stream" } });
        }
        return Response.json({ message: "not found" }, { status: 404 });
      },
    });

    const mod = await import("../docker/logs.ts");
    const client = new DockerClient(socket);
    const result = await mod.readDockerLogs(client, "service", "app_web", { tail: 200, timestamps: true });

    expect(result.lines).toHaveLength(2);
    expect(result.lines[0]).toMatchObject({
      ts: "2026-12-22T20:00:01.000000000Z",
      stream: "stdout",
      line: "GET /health 200",
      task: "task-1",
      node: "node-a",
    });
    expect(result.lines[1]).toMatchObject({
      ts: "2026-12-22T20:00:02.000000000Z",
      stream: "stderr",
      line: "upstream timeout",
      task: "task-2",
      node: "node-b",
    });

    const cmd = findCommand(["docker", "logs"]);
    expect(cmd?.run).toBeDefined();
    const ctx: Context = { args: ["service", "app_web"], options: { tail: "200", timestamps: true }, json: true, path: ["docker", "logs"], stdout: () => {}, stderr: () => {}, interactive: false };
    const cli = (await withEdition("server", () => cmd!.run!(ctx))) as Result;
    expect((cli.data as { lines: unknown[] }).lines).toHaveLength(2);
  });

  test("TTY container logs emit stream tty without multiplexed framing", async () => {
    const socket = join(dir, "docker.sock");
    server = Bun.serve({
      unix: socket,
      fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
        if (path === "/containers/tty-1/json") return Response.json({ Id: "c-tty", Name: "/tty-1", Config: { Tty: true } });
        if (path === "/containers/c-tty/logs") {
          return new Response("2026-12-22T20:00:01.000000000Z interactive line\r\n", { status: 200 });
        }
        return Response.json({ message: "not found" }, { status: 404 });
      },
    });
    const mod = await import("../docker/logs.ts");
    const result = await mod.readDockerLogs(new DockerClient(socket), "container", "tty-1");
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ ts: "2026-12-22T20:00:01.000000000Z", stream: "tty", line: "interactive line" });
  });
});
