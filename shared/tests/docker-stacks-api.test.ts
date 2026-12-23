/**
 * HTTP API routes for Swarm stacks (spec 0089, API-001 to API-006):
 * GET /api/v1/docker/stacks (with source), GET /api/v1/docker/stacks/candidates,
 * GET /api/v1/docker/stacks/:name, GET /api/v1/docker/stacks/:name/graph,
 * GET /api/v1/docker/stacks/:name/source, PUT /api/v1/docker/stacks/:name/file
 * (with baseSha256 & 409 conflict), POST /api/v1/operations for adopt/release/deploy,
 * and 404 for removed /export route.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeGuard, FakeLive, freePort, SESSION_COOKIE } from "./fixtures/service-api";

interface StacksApiFixture {
  url: string;
  dir: string;
  homeDir: string;
  dockerEnabled: { value: boolean };
  exec: FakeExecutor;
  stop(): Promise<void>;
}

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const fn of cleanups.splice(0).reverse()) await fn();
});

async function startStacksFixture(
  engineHandler: (req: Request, url: URL, path: string) => Response | Promise<Response>,
  docker = true,
): Promise<StacksApiFixture> {
  const savedHome = process.env[HOME_VARIABLE];
  const savedDocker = process.env.DOCKER_HOST;
  const dir = mkdtempSync(join(tmpdir(), "sv-stacks-api-"));
  const homeDir = join(dir, ".setupvibe");
  process.env[HOME_VARIABLE] = homeDir;
  const dockerSocket = join(dir, "docker.sock");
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
    rmSync(dir, { recursive: true, force: true });
    if (savedHome === undefined) delete process.env[HOME_VARIABLE];
    else process.env[HOME_VARIABLE] = savedHome;
    if (savedDocker === undefined) delete process.env.DOCKER_HOST;
    else process.env.DOCKER_HOST = savedDocker;
  };
  cleanups.push(stop);
  return { url: handle.url, dir, homeDir, dockerEnabled, exec, stop };
}

describe("API Docker stacks", () => {
  test("serves stacks with source, candidates, graph, source file, PUT with baseSha256/409, operations and removes /export", async () => {
    const fx = await startStacksFixture((_req, _url, path) => {
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
      if (path === "/services") {
        return Response.json([
          {
            ID: "svc-web",
            Spec: {
              Name: "app_web",
              Labels: { "com.docker.stack.namespace": "app" },
              Mode: { Replicated: { Replicas: 2 } },
              TaskTemplate: { ContainerSpec: { Image: "nginx:1.27" } },
              EndpointSpec: { Ports: [{ Protocol: "tcp", TargetPort: 80, PublishedPort: 8080, PublishMode: "ingress" }] },
            },
          },
        ]);
      }
      if (path === "/tasks") {
        return Response.json([
          { ID: "t1", ServiceID: "svc-web", DesiredState: "running", Status: { State: "running" } },
          { ID: "t2", ServiceID: "svc-web", DesiredState: "running", Status: { State: "running" } },
        ]);
      }
      if (path === "/networks") {
        return Response.json([{ Id: "net-1", Name: "app_default", Driver: "overlay", Scope: "swarm", Labels: { "com.docker.stack.namespace": "app" } }]);
      }
      return Response.json([]);
    });

    const stackDir = join(fx.homeDir, "stacks", "app");
    mkdirSync(stackDir, { recursive: true, mode: 0o700 });
    const yaml = "services:\n  web:\n    image: nginx:1.27\n";
    const stackFile = join(stackDir, "stack.yml");
    writeFileSync(stackFile, yaml, { mode: 0o600 });
    const s1 = createHash("sha256").update(yaml, "utf8").digest("hex");

    // API-001: GET /api/v1/docker/stacks includes source
    const listRes = await fetch(`${fx.url}/api/v1/docker/stacks`, { headers: { Cookie: SESSION_COOKIE } });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { ok: boolean; data: any[] };
    expect(listBody.data[0].source).toMatchObject({ path: realpathSync(stackFile), sha256: s1, origin: "setupvibe", missing: false });

    // API-002: GET /api/v1/docker/stacks/candidates
    const candRes = await fetch(`${fx.url}/api/v1/docker/stacks/candidates?name=app`, { headers: { Cookie: SESSION_COOKIE } });
    expect(candRes.status).toBe(200);
    const candBody = (await candRes.json()) as { ok: boolean; data: { stacks: any[] } };
    expect(candBody.ok).toBe(true);
    expect(Array.isArray(candBody.data.stacks)).toBe(true);

    // API-003: GET /api/v1/docker/stacks/app/graph
    const graphRes = await fetch(`${fx.url}/api/v1/docker/stacks/app/graph`, { headers: { Cookie: SESSION_COOKIE } });
    expect(graphRes.status).toBe(200);
    const graphBody = (await graphRes.json()) as { ok: boolean; data: { nodes: any[]; edges: any[]; diff: any[]; source: any } };
    expect(graphBody.ok).toBe(true);
    expect(graphBody.data.nodes.some((n) => n.kind === "service" && n.label === "web")).toBe(true);

    // API-004: GET /api/v1/docker/stacks/app/source
    const srcRes = await fetch(`${fx.url}/api/v1/docker/stacks/app/source`, { headers: { Cookie: SESSION_COOKIE } });
    expect(srcRes.status).toBe(200);
    const srcBody = (await srcRes.json()) as { ok: boolean; data: { path: string; yaml: string; sha256: string } };
    expect(srcBody.data).toMatchObject({ path: realpathSync(stackFile), yaml, sha256: s1 });

    // Removed route: GET /api/v1/docker/stacks/app/export -> 404
    const expRes = await fetch(`${fx.url}/api/v1/docker/stacks/app/export`, { headers: { Cookie: SESSION_COOKIE } });
    expect(expRes.status).toBe(404);

    // API-005: PUT /api/v1/docker/stacks/app/file passes --base-sha256 and maps conflict to 409
    fx.exec.script = () => ({
      exitCode: 0,
      lines: [JSON.stringify({ ok: true, data: { name: "app", saved: true, dryRun: false, origin: "setupvibe", sha256: s1 } })],
    });
    const put = await fetch(`${fx.url}/api/v1/docker/stacks/app/file`, {
      method: "PUT",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ yaml, baseSha256: s1, dryRun: false }),
    });
    expect(put.status).toBe(200);
    expect(fx.exec.runs.at(-1)?.argv).toEqual(["server", "docker", "stack", "save", "app", "--file", "-", "--base-sha256", s1, "--json"]);

    fx.exec.script = () => ({
      exitCode: 2,
      lines: [JSON.stringify({ ok: false, error: { code: "usage", message: "Conflict", details: { code: "conflict", currentSha256: "deadbeef" } } })],
    });
    const conflict = await fetch(`${fx.url}/api/v1/docker/stacks/app/file`, {
      method: "PUT",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ yaml, baseSha256: s1, dryRun: false }),
    });
    expect(conflict.status).toBe(409);
    const conflictBody = (await conflict.json()) as { ok: false; error: { details?: { currentSha256?: string } } };
    expect(conflictBody.error.details?.currentSha256).toBe("deadbeef");

    // API-006: POST /api/v1/operations accepts adopt stack and release stack with --yes
    fx.exec.script = () => ({
      exitCode: 0,
      lines: [JSON.stringify({ ok: true, data: { dryRun: true, steps: [] } })],
    });
    const opAdopt = await fetch(`${fx.url}/api/v1/operations`, {
      method: "POST",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ command: ["docker", "stack", "adopt"], args: ["app"], options: { file: stackFile, yes: true }, dry_run: true }),
    });
    expect(opAdopt.status).toBe(201);

    const opRelease = await fetch(`${fx.url}/api/v1/operations`, {
      method: "POST",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ command: ["docker", "stack", "release"], args: ["app"], options: { yes: true }, dry_run: true }),
    });
    expect(opRelease.status).toBe(201);
  });

  test("refuses when Docker access is off, Swarm is inactive or stack does not exist", async () => {
    let swarmActive = true;
    const calls: string[] = [];
    const fx = await startStacksFixture((_req, _url, path) => {
      calls.push(path);
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: swarmActive ? "active" : "inactive", ControlAvailable: swarmActive } });
      return Response.json([]);
    }, false);

    const denied = await fetch(`${fx.url}/api/v1/docker/stacks`, { headers: { Cookie: SESSION_COOKIE } });
    expect(denied.status).toBe(403);
    expect(calls).toHaveLength(0);

    fx.dockerEnabled.value = true;
    swarmActive = false;
    const inactive = await fetch(`${fx.url}/api/v1/docker/stacks`, { headers: { Cookie: SESSION_COOKIE } });
    expect(inactive.status).toBe(409);

    swarmActive = true;
    const missing = await fetch(`${fx.url}/api/v1/docker/stacks/nada`, { headers: { Cookie: SESSION_COOKIE } });
    expect(missing.status).toBe(404);
  });
});
