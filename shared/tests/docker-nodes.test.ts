/**
 * Docker Swarm nodes and cluster join commands (spec 0114, AC-001 to AC-009):
 * `docker nodes`, `docker node show|availability|promote|demote|label add|label remove|remove`,
 * `docker swarm join` and `docker swarm rotate`, tested against an in-memory Unix socket fake Engine.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";

interface FakeNode {
  ID: string;
  Version: { Index: number };
  CreatedAt: string;
  UpdatedAt: string;
  Spec: {
    Name?: string;
    Labels: Record<string, string>;
    Role: "manager" | "worker";
    Availability: "active" | "pause" | "drain";
  };
  Description: {
    Hostname: string;
    Engine: { EngineVersion: string };
  };
  Status: {
    State: "ready" | "down" | "unknown" | "disconnected";
    Addr: string;
  };
  ManagerStatus?: {
    Leader?: boolean;
    Reachability: "reachable" | "unreachable" | "unknown";
    Addr: string;
  };
}

interface FakeTask {
  ID: string;
  ServiceID: string;
  NodeID: string;
  Slot?: number;
  DesiredState: string;
  UpdatedAt: string;
  Spec: { ContainerSpec: { Image: string } };
  Status: { State: string };
}

const WORKER_TOKEN = "SWMTKN-1-worker-super-secret-token-999";
const MANAGER_TOKEN = "SWMTKN-1-manager-super-secret-token-888";

function startNodesEngine(
  socket: string,
  opts: {
    swarmState?: "manager" | "worker" | "inactive";
    nodes?: FakeNode[];
    tasks?: FakeTask[];
    localNodeId?: string;
  } = {},
) {
  let swarmState = opts.swarmState ?? "manager";
  let localNodeId = opts.localNodeId ?? "node-111111111111aaaa";
  let swarmVersion = 42;
  let workerToken = WORKER_TOKEN;
  let managerToken = MANAGER_TOKEN;
  const calls: Array<{ method: string; path: string; query: string; body?: any }> = [];

  const nodes: FakeNode[] = opts.nodes ?? [
    {
      ID: "node-111111111111aaaa",
      Version: { Index: 10 },
      CreatedAt: "2026-12-01T10:00:00Z",
      UpdatedAt: "2026-12-20T10:00:00Z",
      Spec: { Labels: { role: "core" }, Role: "manager", Availability: "active" },
      Description: { Hostname: "web-1", Engine: { EngineVersion: "27.4.1" } },
      Status: { State: "ready", Addr: "10.0.0.1" },
      ManagerStatus: { Leader: true, Reachability: "reachable", Addr: "10.0.0.1:2377" },
    },
    {
      ID: "node-222222222222bbbb",
      Version: { Index: 15 },
      CreatedAt: "2026-12-02T10:00:00Z",
      UpdatedAt: "2026-12-21T10:00:00Z",
      Spec: { Labels: { tier: "app" }, Role: "worker", Availability: "active" },
      Description: { Hostname: "web-2", Engine: { EngineVersion: "27.4.1" } },
      Status: { State: "ready", Addr: "10.0.0.2" },
    },
    {
      ID: "node-333333333333cccc",
      Version: { Index: 5 },
      CreatedAt: "2026-12-03T10:00:00Z",
      UpdatedAt: "2026-12-22T10:00:00Z",
      Spec: { Labels: {}, Role: "worker", Availability: "active" },
      Description: { Hostname: "web-3", Engine: { EngineVersion: "27.4.0" } },
      Status: { State: "down", Addr: "10.0.0.3" },
    },
  ];

  const services = [
    { ID: "svc-api", Spec: { Name: "app_api" } },
    { ID: "svc-worker", Spec: { Name: "app_worker" } },
  ];

  const tasks: FakeTask[] = opts.tasks ?? [
    {
      ID: "task-aaa111222333",
      ServiceID: "svc-api",
      NodeID: "node-222222222222bbbb",
      Slot: 1,
      DesiredState: "running",
      UpdatedAt: "2026-12-28T10:00:00Z",
      Spec: { ContainerSpec: { Image: "app/api:1.0" } },
      Status: { State: "running" },
    },
    {
      ID: "task-bbb444555666",
      ServiceID: "svc-worker",
      NodeID: "node-222222222222bbbb",
      Slot: 2,
      DesiredState: "running",
      UpdatedAt: "2026-12-28T10:05:00Z",
      Spec: { ContainerSpec: { Image: "app/worker:1.0" } },
      Status: { State: "running" },
    },
    {
      ID: "task-old777888999",
      ServiceID: "svc-api",
      NodeID: "node-222222222222bbbb",
      Slot: 1,
      DesiredState: "shutdown",
      UpdatedAt: "2026-12-27T10:00:00Z",
      Spec: { ContainerSpec: { Image: "app/api:0.9" } },
      Status: { State: "shutdown" },
    },
  ];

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
      if (path === "/info") {
        const managers = nodes
          .filter((n) => n.Spec.Role === "manager")
          .map((n) => ({ NodeID: n.ID, Addr: n.ManagerStatus?.Addr ?? `${n.Status.Addr}:2377` }));
        if (swarmState === "inactive") {
          return Response.json({ Swarm: { LocalNodeState: "inactive", ControlAvailable: false, NodeID: "" } });
        }
        if (swarmState === "worker") {
          return Response.json({
            Swarm: { LocalNodeState: "active", ControlAvailable: false, NodeID: localNodeId, RemoteManagers: managers },
          });
        }
        return Response.json({
          Swarm: { LocalNodeState: "active", ControlAvailable: true, NodeID: localNodeId, RemoteManagers: managers },
        });
      }

      if (req.method === "GET" && path === "/nodes") {
        if (swarmState !== "manager") return Response.json({ message: "This node is not a swarm manager." }, { status: 503 });
        return Response.json(nodes);
      }
      const nodeMatch = path.match(/^\/nodes\/([^/]+)$/);
      if (req.method === "GET" && nodeMatch) {
        const found = nodes.find((n) => n.ID === nodeMatch[1] || n.Description.Hostname === nodeMatch[1]);
        return found ? Response.json(found) : Response.json({ message: `node ${nodeMatch[1]} not found` }, { status: 404 });
      }
      const nodeUpdate = path.match(/^\/nodes\/([^/]+)\/update$/);
      if (req.method === "POST" && nodeUpdate) {
        const found = nodes.find((n) => n.ID === nodeUpdate[1]);
        if (!found) return Response.json({ message: `node ${nodeUpdate[1]} not found` }, { status: 404 });
        const version = Number(url.searchParams.get("version"));
        if (version !== found.Version.Index) {
          return Response.json({ message: "rpc error: code = Unknown desc = update out of sequence" }, { status: 500 });
        }
        found.Spec = {
          ...(body.Name !== undefined ? { Name: body.Name } : {}),
          Labels: body.Labels ?? {},
          Role: body.Role,
          Availability: body.Availability,
        };
        if (body.Role === "manager" && !found.ManagerStatus) {
          found.ManagerStatus = { Leader: false, Reachability: "reachable", Addr: `${found.Status.Addr}:2377` };
        }
        if (body.Role === "worker") {
          delete found.ManagerStatus;
        }
        found.Version.Index += 1;
        return new Response(null, { status: 200 });
      }
      if (req.method === "DELETE" && nodeMatch) {
        const found = nodes.find((n) => n.ID === nodeMatch[1]);
        if (!found) return Response.json({ message: `node ${nodeMatch[1]} not found` }, { status: 404 });
        nodes.splice(nodes.indexOf(found), 1);
        return new Response(null, { status: 200 });
      }
      if (req.method === "GET" && path === "/tasks") {
        const rawFilters = url.searchParams.get("filters");
        let filtered = tasks;
        if (rawFilters) {
          const parsed = JSON.parse(rawFilters) as { node?: string[] };
          if (parsed.node?.length) filtered = filtered.filter((t) => parsed.node!.includes(t.NodeID));
        }
        return Response.json(filtered);
      }
      if (req.method === "GET" && path === "/services") {
        return Response.json(services);
      }
      if (req.method === "GET" && path === "/swarm") {
        if (swarmState !== "manager") return Response.json({ message: "This node is not a swarm manager." }, { status: 503 });
        return Response.json({
          ID: "swarm-cluster-id",
          Version: { Index: swarmVersion },
          Spec: { Name: "default" },
          JoinTokens: { Worker: workerToken, Manager: managerToken },
        });
      }
      if (req.method === "POST" && path === "/swarm/update") {
        const version = Number(url.searchParams.get("version"));
        if (version !== swarmVersion) {
          return Response.json({ message: "rpc error: code = Unknown desc = update out of sequence" }, { status: 500 });
        }
        if (url.searchParams.get("rotateWorkerToken") === "true") workerToken = "SWMTKN-1-worker-rotated-new-token";
        if (url.searchParams.get("rotateManagerToken") === "true") managerToken = "SWMTKN-1-manager-rotated-new-token";
        swarmVersion += 1;
        return new Response(null, { status: 200 });
      }

      return Response.json({ message: "not found" }, { status: 404 });
    },
  });

  return {
    calls,
    nodes,
    tasks,
    setSwarmState: (next: "manager" | "worker" | "inactive") => {
      swarmState = next;
    },
    setLocalNodeId: (id: string) => {
      localNodeId = id;
    },
    stop: () => server.stop(true),
  };
}

let dir: string;
let engine: ReturnType<typeof startNodesEngine> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-nodes-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
});

afterEach(() => {
  engine?.stop();
  engine = undefined;
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [
    [HOME_VARIABLE, saved.home],
    ["DOCKER_HOST", saved.dockerHost],
  ] as const) {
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

async function run(
  path: string[],
  args: string[] = [],
  options: Record<string, string | boolean> = {},
  ctxOverrides: Partial<Pick<Context, "json" | "interactive">> = {},
) {
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined as any, text: `command ${path.join(" ")} not found`, message: "" };
  const stdoutChunks: string[] = [];
  const stderrChunks: string[] = [];
  const ctx: Context = {
    args,
    options,
    json: ctxOverrides.json ?? true,
    path,
    stdout: (chunk) => stdoutChunks.push(chunk),
    stderr: (chunk) => stderrChunks.push(chunk),
    interactive: ctxOverrides.interactive ?? false,
  };
  try {
    const r = (await withEdition("server", () => command.run!(ctx))) as Result;
    return {
      code: r.code ?? ExitCode.SUCCESS,
      data: r.data as any,
      text: typeof r.text === "function" ? r.text() : r.text,
      stdout: stdoutChunks.join(""),
      stderr: stderrChunks.join(""),
      message: "",
    };
  } catch (error) {
    if (error instanceof AppError) {
      return {
        code: error.code,
        data: error.details as any,
        text: error.message,
        stdout: stdoutChunks.join(""),
        stderr: stderrChunks.join(""),
        message: error.message,
      };
    }
    throw error;
  }
}

describe("docker Swarm nodes and join (spec 0114)", () => {
  // SPECSFY: SPEC-0114 AC-001
  test("AC-001 lists all nodes with role, availability, state, engine version, address, leader and local marker", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const res = await run(["docker", "nodes"]);
    expect(res.code).toBe(0);
    expect(res.data.available).toBe(true);
    expect(res.data.nodes).toHaveLength(3);
    const web1 = res.data.nodes.find((n: any) => n.hostname === "web-1");
    expect(web1).toMatchObject({
      id: "node-111111111111aaaa",
      hostname: "web-1",
      role: "manager",
      availability: "active",
      state: "ready",
      engine_version: "27.4.1",
      addr: "10.0.0.1",
      leader: true,
      local: true,
    });
    const web2 = res.data.nodes.find((n: any) => n.hostname === "web-2");
    expect(web2.local).toBe(false);
    expect(web2.leader).toBe(false);
  });

  // SPECSFY: SPEC-0114 AC-001
  test("AC-001 shows node detail with labels, reachable managers count and running tasks", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const res = await run(["docker", "node", "show"], ["web-2"]);
    expect(res.code).toBe(0);
    expect(res.data.node.hostname).toBe("web-2");
    expect(res.data.node.labels).toEqual({ tier: "app" });
    expect(res.data.quorum.reachable_managers).toBe(1);
    expect(res.data.tasks).toHaveLength(2);
    expect(res.data.tasks[0]).toMatchObject({ service: "app_api", replica: "app_api.1", state: "running" });
  });

  // SPECSFY: SPEC-0114 AC-001
  test("AC-001 resolves the same node by hostname, full ID and unique short ID prefix", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const byName = await run(["docker", "node", "show"], ["web-2"]);
    const byFull = await run(["docker", "node", "show"], ["node-222222222222bbbb"]);
    const byShort = await run(["docker", "node", "show"], ["node-2222"]);
    expect(byName.code).toBe(0);
    expect(byFull.code).toBe(0);
    expect(byShort.code).toBe(0);
    expect(byName.data.node.id).toBe("node-222222222222bbbb");
    expect(byFull.data.node.id).toBe("node-222222222222bbbb");
    expect(byShort.data.node.id).toBe("node-222222222222bbbb");
  });

  // SPECSFY: SPEC-0114 AC-002
  test("AC-002 plans drain showing before/after availability and tasks to evict without writing", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const plan = await run(["docker", "node", "availability"], ["web-2", "drain"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.from).toBe("active");
    expect(plan.data.to).toBe("drain");
    expect(plan.data.tasks_to_evict).toHaveLength(2);
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);
  });

  // SPECSFY: SPEC-0114 AC-002
  test("AC-002 refuses drain without --confirm-name even with --yes, and updates with version keeping role and labels", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const refused = await run(["docker", "node", "availability"], ["web-2", "drain"], { yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("--confirm-name web-2");
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const applied = await run(["docker", "node", "availability"], ["web-2", "drain"], { "confirm-name": "web-2" });
    expect(applied.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/nodes/node-222222222222bbbb/update");
    expect(post).toBeDefined();
    expect(post!.query).toContain("version=15");
    expect(post!.body).toMatchObject({ Role: "worker", Availability: "drain", Labels: { tier: "app" } });
  });

  // SPECSFY: SPEC-0114 AC-002
  test("AC-002 sets active with --yes without confirm-name and warns when draining the only active node", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"), {
      nodes: [
        {
          ID: "node-111111111111aaaa",
          Version: { Index: 10 },
          CreatedAt: "2026-12-01T10:00:00Z",
          UpdatedAt: "2026-12-20T10:00:00Z",
          Spec: { Labels: {}, Role: "manager", Availability: "active" },
          Description: { Hostname: "web-1", Engine: { EngineVersion: "27.4.1" } },
          Status: { State: "ready", Addr: "10.0.0.1" },
          ManagerStatus: { Leader: true, Reachability: "reachable", Addr: "10.0.0.1:2377" },
        },
        {
          ID: "node-222222222222bbbb",
          Version: { Index: 15 },
          CreatedAt: "2026-12-02T10:00:00Z",
          UpdatedAt: "2026-12-21T10:00:00Z",
          Spec: { Labels: {}, Role: "worker", Availability: "drain" },
          Description: { Hostname: "web-2", Engine: { EngineVersion: "27.4.1" } },
          Status: { State: "ready", Addr: "10.0.0.2" },
        },
      ],
    });

    const warnPlan = await run(["docker", "node", "availability"], ["web-1", "drain"], { "dry-run": true });
    expect(warnPlan.code).toBe(0);
    expect(warnPlan.data.warnings.some((w: string) => /only active node|nowhere to run/i.test(w))).toBe(true);

    const reactivate = await run(["docker", "node", "availability"], ["web-2", "active"], { yes: true });
    expect(reactivate.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/nodes/node-222222222222bbbb/update");
    expect(post!.body.Availability).toBe("active");
  });

  // SPECSFY: SPEC-0114 AC-003
  test("AC-003 promotes a worker with version and warns when manager count becomes even", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const plan = await run(["docker", "node", "promote"], ["web-2"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.warnings.some((w: string) => /even number of managers/i.test(w))).toBe(true);

    const promoted = await run(["docker", "node", "promote"], ["web-2"], { yes: true });
    expect(promoted.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/nodes/node-222222222222bbbb/update");
    expect(post!.query).toContain("version=15");
    expect(post!.body.Role).toBe("manager");
  });

  // SPECSFY: SPEC-0114 AC-003
  test("AC-003 refuses demoting the last manager without sending anything", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const res = await run(["docker", "node", "demote"], ["web-1"], { "confirm-name": "web-1" });
    expect(res.code).not.toBe(0);
    expect(res.message).toMatch(/last manager/i);
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);
  });

  // SPECSFY: SPEC-0114 AC-003
  test("AC-003 requires --confirm-name for demote and warns on quorum loss when 1 of 3 managers is unreachable", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"), {
      nodes: [
        {
          ID: "node-111111111111aaaa",
          Version: { Index: 10 },
          CreatedAt: "2026-12-01T10:00:00Z",
          UpdatedAt: "2026-12-20T10:00:00Z",
          Spec: { Labels: {}, Role: "manager", Availability: "active" },
          Description: { Hostname: "web-1", Engine: { EngineVersion: "27.4.1" } },
          Status: { State: "ready", Addr: "10.0.0.1" },
          ManagerStatus: { Leader: true, Reachability: "reachable", Addr: "10.0.0.1:2377" },
        },
        {
          ID: "node-222222222222bbbb",
          Version: { Index: 11 },
          CreatedAt: "2026-12-01T10:00:00Z",
          UpdatedAt: "2026-12-20T10:00:00Z",
          Spec: { Labels: {}, Role: "manager", Availability: "active" },
          Description: { Hostname: "web-2", Engine: { EngineVersion: "27.4.1" } },
          Status: { State: "ready", Addr: "10.0.0.2" },
          ManagerStatus: { Leader: false, Reachability: "reachable", Addr: "10.0.0.2:2377" },
        },
        {
          ID: "node-333333333333cccc",
          Version: { Index: 12 },
          CreatedAt: "2026-12-01T10:00:00Z",
          UpdatedAt: "2026-12-20T10:00:00Z",
          Spec: { Labels: {}, Role: "manager", Availability: "active" },
          Description: { Hostname: "web-3", Engine: { EngineVersion: "27.4.1" } },
          Status: { State: "down", Addr: "10.0.0.3" },
          ManagerStatus: { Leader: false, Reachability: "unreachable", Addr: "10.0.0.3:2377" },
        },
      ],
    });

    const plan = await run(["docker", "node", "demote"], ["web-2"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.warnings.some((w: string) => /quorum/i.test(w))).toBe(true);
    expect(plan.data.warnings.some((w: string) => /even number of managers/i.test(w))).toBe(true);

    const noConfirm = await run(["docker", "node", "demote"], ["web-2"], { yes: true });
    expect(noConfirm.code).toBe(ExitCode.USAGE);
    expect(noConfirm.text).toContain("--confirm-name web-2");
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const demoted = await run(["docker", "node", "demote"], ["web-2"], { "confirm-name": "web-2" });
    expect(demoted.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/nodes/node-222222222222bbbb/update");
    expect(post!.body.Role).toBe("worker");
  });

  // SPECSFY: SPEC-0114 AC-004
  test("AC-004 adds a node label preserving existing labels and shows before/after when replacing a value", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const added = await run(["docker", "node", "label", "add"], ["web-2", "zone=sp"], { yes: true });
    expect(added.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/nodes/node-222222222222bbbb/update");
    expect(post!.body.Labels).toEqual({ tier: "app", zone: "sp" });

    const replacePlan = await run(["docker", "node", "label", "add"], ["web-2", "zone=rj"], { "dry-run": true });
    expect(replacePlan.code).toBe(0);
    expect(replacePlan.data.before).toBe("sp");
    expect(replacePlan.data.after).toBe("rj");
  });

  // SPECSFY: SPEC-0114 AC-004
  test("AC-004 removes an existing node label and sends nothing when the label is absent", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const removed = await run(["docker", "node", "label", "remove"], ["web-2", "tier"], { yes: true });
    expect(removed.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/nodes/node-222222222222bbbb/update");
    expect(post!.body.Labels).toEqual({});

    const beforeCount = engine.calls.filter((c) => c.method === "POST").length;
    const noop = await run(["docker", "node", "label", "remove"], ["web-2", "nonexistent"], { yes: true });
    expect(noop.code).toBe(0);
    expect(noop.data.changed).toBe(false);
    expect(engine.calls.filter((c) => c.method === "POST")).toHaveLength(beforeCount);
  });

  // SPECSFY: SPEC-0114 AC-005
  test("AC-005 removes a down worker node without force when --confirm-name matches", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const noConfirm = await run(["docker", "node", "remove"], ["web-3"], { yes: true });
    expect(noConfirm.code).toBe(ExitCode.USAGE);
    expect(noConfirm.text).toContain("--confirm-name web-3");

    const removed = await run(["docker", "node", "remove"], ["web-3"], { "confirm-name": "web-3" });
    expect(removed.code).toBe(0);
    const del = engine.calls.find((c) => c.method === "DELETE" && c.path === "/nodes/node-333333333333cccc");
    expect(del).toBeDefined();
    expect(del!.query).not.toContain("force");
  });

  // SPECSFY: SPEC-0114 AC-005
  test("AC-005 refuses removing a ready worker or a manager node", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const ready = await run(["docker", "node", "remove"], ["web-2"], { "confirm-name": "web-2" });
    expect(ready.code).not.toBe(0);
    expect(ready.message).toMatch(/down|leave|shut/i);

    const manager = await run(["docker", "node", "remove"], ["web-1"], { "confirm-name": "web-1" });
    expect(manager.code).not.toBe(0);
    expect(manager.message).toMatch(/demote/i);
    expect(engine.calls.some((c) => c.method === "DELETE")).toBe(false);
  });

  // SPECSFY: SPEC-0114 AC-006
  test("AC-006 exits 0 with explanation when Docker is outside Swarm or when the node is a worker", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"), { swarmState: "inactive" });
    const inactive = await run(["docker", "nodes"]);
    expect(inactive.code).toBe(0);
    expect(inactive.data.available).toBe(false);
    expect(inactive.data.swarm_state).toBe("inactive");
    expect(inactive.data.reason).toMatch(/swarm/i);
    expect(inactive.text).toMatch(/install docker/i);

    engine.setSwarmState("worker");
    const worker = await run(["docker", "nodes"]);
    expect(worker.code).toBe(0);
    expect(worker.data.available).toBe(false);
    expect(worker.data.swarm_state).toBe("worker");
    expect(worker.data.managers).toContain("10.0.0.1:2377");
    expect(worker.text).toContain("10.0.0.1:2377");

    const mutate = await run(["docker", "node", "promote"], ["web-2"], { yes: true });
    expect(mutate.code).not.toBe(0);
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);
  });

  // SPECSFY: SPEC-0114 AC-007
  test("AC-007 explains worker and manager join with manager address, port 2377, reveal command and never exposes the token", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const workerJoin = await run(["docker", "swarm", "join"], ["worker"]);
    expect(workerJoin.code).toBe(0);
    expect(workerJoin.data.manager_addr).toBe("10.0.0.1:2377");
    expect(workerJoin.data.port).toBe(2377);
    expect(workerJoin.data.reveal_command).toContain("docker swarm join worker --reveal");
    expect(JSON.stringify(workerJoin)).not.toContain(WORKER_TOKEN);
    expect(JSON.stringify(workerJoin)).not.toContain("SWMTKN");

    const managerJoin = await run(["docker", "swarm", "join"], ["manager"]);
    expect(managerJoin.code).toBe(0);
    expect(managerJoin.data.warnings.some((w: string) => /quorum/i.test(w))).toBe(true);
    expect(JSON.stringify(managerJoin)).not.toContain(MANAGER_TOKEN);
    expect(JSON.stringify(managerJoin)).not.toContain("SWMTKN");
  });

  // SPECSFY: SPEC-0114 AC-008
  test("AC-008 reveals join token only on a TTY without --json and refuses non-TTY or --json without leaking token", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const nonTty = await run(["docker", "swarm", "join"], ["worker"], { reveal: true }, { json: false, interactive: false });
    expect(nonTty.code).toBe(ExitCode.USAGE);
    expect(nonTty.text).not.toContain(WORKER_TOKEN);

    const withJson = await run(["docker", "swarm", "join"], ["worker"], { reveal: true }, { json: true, interactive: true });
    expect(withJson.code).toBe(ExitCode.USAGE);
    expect(JSON.stringify(withJson)).not.toContain(WORKER_TOKEN);

    const { setDockerSwarmIoForTest } = await import("../commands/docker-swarm.ts");
    setDockerSwarmIoForTest({ stdoutIsTty: () => true });
    try {
      const revealed = await run(["docker", "swarm", "join"], ["worker"], { reveal: true }, { json: false, interactive: true });
      expect(revealed.code).toBe(0);
      expect(revealed.text).toContain(WORKER_TOKEN);
      expect(revealed.text).toContain("10.0.0.1:2377");
      expect(JSON.stringify(revealed.data)).not.toContain(WORKER_TOKEN);
      if (revealed.data?.log) {
        const logContent = readFileSync(revealed.data.log, "utf8");
        expect(logContent).not.toContain(WORKER_TOKEN);
      }
    } finally {
      setDockerSwarmIoForTest(null);
    }
  });

  // SPECSFY: SPEC-0114 AC-009
  test("AC-009 plans and rotates worker join token with version and never returns the new token", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const plan = await run(["docker", "swarm", "rotate"], ["worker"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.text).toMatch(/existing nodes|already in the cluster/i);
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const rotated = await run(["docker", "swarm", "rotate"], ["worker"], { yes: true });
    expect(rotated.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/swarm/update");
    expect(post).toBeDefined();
    expect(post!.query).toContain("version=42");
    expect(post!.query).toContain("rotateWorkerToken=true");
    expect(JSON.stringify(rotated)).not.toContain("SWMTKN");
  });

  // SPECSFY: SPEC-0114 AC-013
  test("AC-013 rejects missing node, invalid availability, invalid or reserved node label and surfaces version conflict", async () => {
    engine = startNodesEngine(join(dir, "docker.sock"));
    const missing = await run(["docker", "node", "availability"], ["nada", "active"], { yes: true });
    expect(missing.code).toBe(ExitCode.NOT_FOUND);

    const badAvail = await run(["docker", "node", "availability"], ["web-2", "dormir"], { yes: true });
    expect(badAvail.code).toBe(ExitCode.USAGE);

    const badLabel = await run(["docker", "node", "label", "add"], ["web-2", "zona sp"], { yes: true });
    expect(badLabel.code).toBe(ExitCode.USAGE);

    const reservedLabel = await run(["docker", "node", "label", "add"], ["web-2", "com.docker.custom=1"], { yes: true });
    expect(reservedLabel.code).toBe(ExitCode.USAGE);

    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const conflict = await run(["docker", "node", "promote"], ["web-2"], { yes: true, "node-version": "99" });
    expect(conflict.code).toBe(ExitCode.NETWORK_OR_API);
    expect(conflict.message).toMatch(/out of sequence/i);
  });
});
