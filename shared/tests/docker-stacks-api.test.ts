/**
 * HTTP API routes for Swarm stacks (spec 0088, FR-001, FR-002, NFR-001):
 * GET /api/v1/docker/stacks, GET /api/v1/docker/stacks/:name,
 * GET /api/v1/docker/stacks/:name/export, PUT /api/v1/docker/stacks/:name/file
 * and POST /api/v1/operations for deploy/remove.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeGuard, FakeLive, freePort, SESSION_COOKIE } from "./fixtures/service-api";

interface StacksApiFixture {
  url: string;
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
  return { url: handle.url, homeDir, dockerEnabled, exec, stop };
}

describe("API Docker stacks", () => {
  // SPECSFY: AC-002
  test("AC-002 returns stack detail with services, networks, configs, secrets and saved YAML", async () => {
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
          {
            ID: "svc-worker",
            Spec: {
              Name: "app_worker",
              Labels: { "com.docker.stack.namespace": "app" },
              Mode: { Replicated: { Replicas: 1 } },
              TaskTemplate: { ContainerSpec: { Image: "worker:1" } },
            },
          },
        ]);
      }
      if (path === "/tasks") {
        return Response.json([
          { ID: "t1", ServiceID: "svc-web", DesiredState: "running", Status: { State: "running" } },
          { ID: "t2", ServiceID: "svc-web", DesiredState: "running", Status: { State: "running" } },
          { ID: "t3", ServiceID: "svc-worker", DesiredState: "running", Status: { State: "running" } },
        ]);
      }
      if (path === "/networks") {
        return Response.json([{ Id: "net-1", Name: "app_default", Driver: "overlay", Scope: "swarm", Labels: { "com.docker.stack.namespace": "app" } }]);
      }
      if (path === "/configs") {
        return Response.json([{ ID: "cfg-1", Spec: { Name: "app_conf", Labels: { "com.docker.stack.namespace": "app" } } }]);
      }
      if (path === "/secrets") {
        return Response.json([{ ID: "sec-1", Spec: { Name: "app_secret", Labels: { "com.docker.stack.namespace": "app" } } }]);
      }
      return Response.json([]);
    });

    const stackDir = join(fx.homeDir, "stacks", "app");
    mkdirSync(stackDir, { recursive: true, mode: 0o700 });
    const yaml = "services:\n  web:\n    image: nginx:1.27\n  worker:\n    image: worker:1\n";
    writeFileSync(join(stackDir, "stack.yml"), yaml, { mode: 0o600 });

    const res = await fetch(`${fx.url}/api/v1/docker/stacks/app`, { headers: { Cookie: SESSION_COOKIE } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; data: any };
    expect(body.ok).toBe(true);
    expect(body.data.name).toBe("app");
    expect(body.data.services).toHaveLength(2);
    expect(body.data.services[0]).toMatchObject({ id: "svc-web", name: "app_web", mode: "replicated", runningReplicas: 2, desiredReplicas: 2, image: "nginx:1.27" });
    expect(body.data.networks).toHaveLength(1);
    expect(body.data.configs).toHaveLength(1);
    expect(body.data.secrets).toHaveLength(1);
    expect(body.data.file).toMatchObject({ origin: "setupvibe", yaml });
    expect(typeof body.data.file.updatedAt).toBe("string");

    // PUT /api/v1/docker/stacks/app/file invokes `docker stack save` via executor with YAML on stdin.
    fx.exec.script = () => ({
      exitCode: 0,
      lines: [JSON.stringify({ ok: true, data: { name: "app", saved: true, dryRun: false, origin: "setupvibe" } })],
    });
    const put = await fetch(`${fx.url}/api/v1/docker/stacks/app/file`, {
      method: "PUT",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ yaml, dryRun: false }),
    });
    expect(put.status).toBe(200);
    const putBody = (await put.json()) as { ok: boolean; data: { saved: boolean } };
    expect(putBody.ok).toBe(true);
    expect(putBody.data.saved).toBe(true);
    expect(fx.exec.runs.at(-1)?.argv).toEqual(["server", "docker", "stack", "save", "app", "--file", "-", "--json"]);
    expect(fx.exec.runs.at(-1)?.stdin).toBe(yaml);

    // Invalid YAML from `docker stack save` maps to HTTP 422.
    fx.exec.script = () => ({
      exitCode: 2,
      lines: [JSON.stringify({ ok: false, error: { code: "usage", message: "yaml: line 2: bad", details: { code: "invalid_yaml", errors: [{ line: 2, message: "yaml: line 2: bad" }] } } })],
    });
    const badPut = await fetch(`${fx.url}/api/v1/docker/stacks/app/file`, {
      method: "PUT",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ yaml: "services: [", dryRun: true }),
    });
    expect(badPut.status).toBe(422);

    // POST /api/v1/operations accepts docker stack deploy and docker stack remove.
    fx.exec.script = () => ({
      exitCode: 0,
      lines: [JSON.stringify({ ok: true, data: { dryRun: true, steps: [{ id: "update-app_web", description: "Update service app_web" }] } })],
    });
    const opDeploy = await fetch(`${fx.url}/api/v1/operations`, {
      method: "POST",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ command: ["docker", "stack", "deploy"], args: ["app"], dry_run: true }),
    });
    expect(opDeploy.status).toBe(201);
    const opRemove = await fetch(`${fx.url}/api/v1/operations`, {
      method: "POST",
      headers: { Cookie: SESSION_COOKIE, "Content-Type": "application/json" },
      body: JSON.stringify({ command: ["docker", "stack", "remove"], args: ["app"], dry_run: true }),
    });
    expect(opRemove.status).toBe(201);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses when Docker access is off, Swarm is inactive or stack does not exist", async () => {
    let swarmActive = true;
    const calls: string[] = [];
    const fx = await startStacksFixture((_req, _url, path) => {
      calls.push(path);
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: swarmActive ? "active" : "inactive", ControlAvailable: swarmActive } });
      return Response.json([]);
    }, false);

    // 1. Docker access off -> 403 docker_disabled without touching socket
    const denied = await fetch(`${fx.url}/api/v1/docker/stacks`, { headers: { Cookie: SESSION_COOKIE } });
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as { error: { code: string } }).error.code).toBe("docker_disabled");
    expect(calls).toHaveLength(0);

    // 2. Swarm inactive -> 409 swarm_inactive
    fx.dockerEnabled.value = true;
    swarmActive = false;
    const inactive = await fetch(`${fx.url}/api/v1/docker/stacks`, { headers: { Cookie: SESSION_COOKIE } });
    expect(inactive.status).toBe(409);
    expect(((await inactive.json()) as { error: { code: string } }).error.code).toBe("swarm_inactive");

    // 3. Unknown stack -> 404 not_found
    swarmActive = true;
    const missing = await fetch(`${fx.url}/api/v1/docker/stacks/nada`, { headers: { Cookie: SESSION_COOKIE } });
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe("not_found");
  });
});
