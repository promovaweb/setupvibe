/**
 * Swarm service actions (spec 0087, FR-004, FR-005, FR-006, NFR-002):
 * `docker service scale`, `docker service restart` and `docker service remove`
 * with plan (`--dry-run`), confirmation (`--yes`), version update,
 * ForceUpdate increment, global service refusal, stack label refusal,
 * version conflict handling and Swarm inactive refusal.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";

interface FakeService {
  ID: string;
  Version: { Index: number };
  Spec: {
    Name: string;
    Labels?: Record<string, string>;
    Mode: { Replicated?: { Replicas: number }; Global?: Record<string, never> };
    TaskTemplate: { ForceUpdate?: number; ContainerSpec: { Image: string } };
  };
}

function startSwarmEngine(socket: string, opts: { swarmActive?: boolean } = {}) {
  let swarmActive = opts.swarmActive ?? true;
  const calls: Array<{ method: string; path: string; query: string; body?: any }> = [];
  const services: FakeService[] = [
    {
      ID: "svc-app",
      Version: { Index: 10 },
      Spec: { Name: "app_web", Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ForceUpdate: 0, ContainerSpec: { Image: "app:1" } } },
    },
    {
      ID: "svc-worker",
      Version: { Index: 4 },
      Spec: { Name: "worker", Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ForceUpdate: 2, ContainerSpec: { Image: "worker:1" } } },
    },
    {
      ID: "svc-portainer",
      Version: { Index: 7 },
      Spec: {
        Name: "portainer_portainer",
        Labels: { "com.docker.stack.namespace": "portainer" },
        Mode: { Replicated: { Replicas: 1 } },
        TaskTemplate: { ForceUpdate: 0, ContainerSpec: { Image: "portainer/portainer-ce:latest" } },
      },
    },
    {
      ID: "svc-agent",
      Version: { Index: 3 },
      Spec: { Name: "portainer_agent", Mode: { Global: {} }, TaskTemplate: { ForceUpdate: 0, ContainerSpec: { Image: "portainer/agent:latest" } } },
    },
  ];

  const byRef = (ref: string) => services.find((s) => s.ID === ref || s.Spec.Name === ref);

  const server: Server<undefined> = Bun.serve({
    unix: socket,
    async fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      let body: any;
      if (req.method === "POST") {
        const text = await req.text();
        body = text ? JSON.parse(text) : undefined;
      }
      calls.push({ method: req.method, path, query: url.search, body });
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: swarmActive ? "active" : "inactive", ControlAvailable: swarmActive } });
      if (req.method === "GET" && path === "/services") return Response.json(services);
      const inspect = path.match(/^\/services\/([^/]+)$/);
      if (req.method === "GET" && inspect) {
        const s = byRef(inspect[1]!);
        return s ? Response.json(s) : Response.json({ message: `service ${inspect[1]} not found` }, { status: 404 });
      }
      const update = path.match(/^\/services\/([^/]+)\/update$/);
      if (req.method === "POST" && update) {
        const s = byRef(update[1]!);
        if (!s) return Response.json({ message: `service ${update[1]} not found` }, { status: 404 });
        const version = Number(url.searchParams.get("version"));
        if (version !== s.Version.Index) {
          return Response.json({ message: "rpc error: code = Unknown desc = update out of sequence" }, { status: 409 });
        }
        s.Spec = body;
        s.Version.Index += 1;
        return Response.json({ Warnings: null });
      }
      if (req.method === "DELETE" && inspect) {
        const s = byRef(inspect[1]!);
        if (!s) return Response.json({ message: `service ${inspect[1]} not found` }, { status: 404 });
        services.splice(services.indexOf(s), 1);
        return new Response(null, { status: 204 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });

  return {
    calls,
    services,
    setSwarmActive: (v: boolean) => {
      swarmActive = v;
    },
    stop: () => server.stop(true),
  };
}

let dir: string;
let engine: ReturnType<typeof startSwarmEngine> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-svc-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
});

afterEach(() => {
  engine?.stop();
  engine = undefined;
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function find(path: string[]): Command | undefined {
  return withEdition("server", () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function run(path: string[], args: string[] = [], options: Record<string, string | boolean> = {}) {
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined as any, text: `command ${path.join(" ")} not found`, message: "" };
  const ctx: Context = { args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const r = (await withEdition("server", () => command.run!(ctx))) as Result;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text, message: "" };
  } catch (error) {
    if (error instanceof AppError) return { code: error.code, data: error.details as any, text: error.message, message: error.message };
    throw error;
  }
}

describe("docker service actions", () => {
  // SPECSFY: AC-004
  test("AC-004 scales a replicated service from 1 to 3 replicas with version and updates service list", async () => {
    engine = startSwarmEngine(join(dir, "docker.sock"));
    const plan = await run(["docker", "service", "scale"], ["app_web", "3"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const scaled = await run(["docker", "service", "scale"], ["app_web", "3"]);
    expect(scaled.code).toBe(0);
    const update = engine.calls.find((c) => c.method === "POST" && c.path === "/services/svc-app/update");
    expect(update).toBeDefined();
    expect(update!.query).toContain("version=10");
    expect(update!.body.Mode.Replicated.Replicas).toBe(3);

    const list = await run(["docker", "services"]);
    expect(list.data.services.find((s: { name: string }) => s.name === "app_web").replicas).toBe(3);
  });

  // SPECSFY: AC-005
  test("AC-005 restarts worker incrementing ForceUpdate and refuses removing stack service", async () => {
    engine = startSwarmEngine(join(dir, "docker.sock"));
    const restarted = await run(["docker", "service", "restart"], ["worker"]);
    expect(restarted.code).toBe(0);
    const update = engine.calls.find((c) => c.method === "POST" && c.path === "/services/svc-worker/update");
    expect(update).toBeDefined();
    expect(update!.query).toContain("version=4");
    expect(update!.body.TaskTemplate.ForceUpdate).toBe(3);

    const refused = await run(["docker", "service", "remove"], ["portainer_portainer"], { yes: true });
    expect(refused.code).not.toBe(0);
    expect(refused.message).toContain("portainer");
    expect(engine.calls.some((c) => c.method === "DELETE")).toBe(false);
  });

  // SPECSFY: AC-006
  test("AC-006 refuses scaling a global service and refuses service actions when Swarm is inactive", async () => {
    engine = startSwarmEngine(join(dir, "docker.sock"));
    const globalRefused = await run(["docker", "service", "scale"], ["portainer_agent", "2"]);
    expect(globalRefused.code).not.toBe(0);
    expect(globalRefused.message.toLowerCase()).toContain("global");

    engine.setSwarmActive(false);
    const inactive = await run(["docker", "service", "restart"], ["worker"]);
    expect(inactive.code).not.toBe(0);
    expect(inactive.message.toLowerCase()).toContain("swarm");
  });

  // SPECSFY: AC-012
  test("AC-012 fails with Engine message on version conflict and removes standalone service after confirmation", async () => {
    engine = startSwarmEngine(join(dir, "docker.sock"));
    // Service is at version 10; bump to 11 before executing with version 10 from the plan.
    const app = engine.services.find((s) => s.Spec.Name === "app_web")!;
    app.Version.Index = 11;

    const conflict = await run(["docker", "service", "scale"], ["app_web", "3"], { "service-version": "10" });
    expect(conflict.code).not.toBe(0);
    expect(conflict.message).toContain("update out of sequence");

    const removed = await run(["docker", "service", "remove"], ["worker"], { yes: true });
    expect(removed.code).toBe(0);
    const list = await run(["docker", "services"]);
    expect(list.data.services.some((s: { name: string }) => s.name === "worker")).toBe(false);
  });
});
