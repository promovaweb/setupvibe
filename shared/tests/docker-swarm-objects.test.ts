/**
 * Docker Swarm networks, volumes, secrets and configs (spec 0114, AC-010 to AC-018):
 * `docker network show|create`, `docker volume show|create`,
 * `docker secrets`, `docker secret show|create|remove`,
 * `docker configs`, `docker config show|create|remove`,
 * plus pre-send validation and secret/config leak prevention.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";

const SECRET_VALUE = "s3cr3t-db-p@ssword-never-leak-777";
const CONFIG_VALUE = "server { listen 80; }\n";

function startObjectsEngine(
  socket: string,
  opts: { swarmState?: "manager" | "worker" | "inactive" } = {},
) {
  let swarmState = opts.swarmState ?? "manager";
  const calls: Array<{ method: string; path: string; query: string; body?: any }> = [];

  const networks: any[] = [
    {
      Id: "net-bridge-111111111111",
      Name: "bridge",
      Driver: "bridge",
      Scope: "local",
      Attachable: false,
      Internal: false,
      IPAM: { Config: [{ Subnet: "172.17.0.0/16" }] },
      Labels: {},
      Containers: {},
    },
    {
      Id: "net-ingress-222222222222",
      Name: "ingress",
      Driver: "overlay",
      Scope: "swarm",
      Attachable: false,
      Internal: false,
      IPAM: { Config: [{ Subnet: "10.0.0.0/24" }] },
      Labels: {},
      Containers: {},
    },
    {
      Id: "net-app-333333333333",
      Name: "app",
      Driver: "overlay",
      Scope: "swarm",
      Attachable: true,
      Internal: false,
      IPAM: { Config: [{ Subnet: "10.10.0.0/24" }] },
      Labels: { env: "prod" },
      Containers: {
        "ctr-111111111111": { Name: "web-1", IPv4Address: "10.10.0.5/24", IPv6Address: "" },
      },
    },
  ];

  const volumes: any[] = [
    {
      Name: "pgdata",
      Driver: "local",
      Mountpoint: "/var/lib/docker/volumes/pgdata/_data",
      Scope: "local",
      CreatedAt: "2026-12-01T10:00:00Z",
      Labels: { app: "postgres" },
    },
  ];

  const containers: any[] = [
    {
      Id: "ctr-pg-111111111111",
      Names: ["/postgres-1"],
      State: "running",
      Mounts: [{ Type: "volume", Name: "pgdata", Destination: "/var/lib/postgresql/data" }],
    },
  ];

  const secrets: any[] = [
    {
      ID: "sec-111111111111aaaa",
      Version: { Index: 1 },
      CreatedAt: "2026-12-10T10:00:00Z",
      UpdatedAt: "2026-12-10T10:00:00Z",
      Spec: { Name: "db_password", Labels: { app: "n8n" } },
    },
    {
      ID: "sec-222222222222bbbb",
      Version: { Index: 2 },
      CreatedAt: "2026-12-11T10:00:00Z",
      UpdatedAt: "2026-12-11T10:00:00Z",
      Spec: { Name: "unused_secret", Labels: {} },
    },
  ];

  const configs: any[] = [
    {
      ID: "cfg-111111111111aaaa",
      Version: { Index: 1 },
      CreatedAt: "2026-12-12T10:00:00Z",
      UpdatedAt: "2026-12-12T10:00:00Z",
      Spec: {
        Name: "nginx_conf",
        Labels: { env: "prod" },
        Data: Buffer.from(CONFIG_VALUE, "utf8").toString("base64"),
      },
    },
    {
      ID: "cfg-222222222222bbbb",
      Version: { Index: 2 },
      CreatedAt: "2026-12-13T10:00:00Z",
      UpdatedAt: "2026-12-13T10:00:00Z",
      Spec: {
        Name: "binary_blob",
        Labels: {},
        Data: Buffer.from([0x00, 0xff, 0xfe, 0x01, 0x02]).toString("base64"),
      },
    },
  ];

  const services: any[] = [
    {
      ID: "svc-web-1",
      Spec: {
        Name: "n8n_web",
        Labels: { "com.docker.stack.namespace": "n8n" },
        TaskTemplate: {
          Networks: [{ Target: "net-app-333333333333" }],
          ContainerSpec: {
            Secrets: [{ SecretID: "sec-111111111111aaaa", SecretName: "db_password", File: { Name: "/run/secrets/db_password" } }],
            Configs: [{ ConfigID: "cfg-111111111111aaaa", ConfigName: "nginx_conf", File: { Name: "/etc/nginx/nginx.conf" } }],
          },
        },
      },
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
        if (swarmState === "inactive") {
          return Response.json({ Swarm: { LocalNodeState: "inactive", ControlAvailable: false } });
        }
        if (swarmState === "worker") {
          return Response.json({
            Swarm: { LocalNodeState: "active", ControlAvailable: false, RemoteManagers: [{ Addr: "10.0.0.1:2377" }] },
          });
        }
        return Response.json({
          Swarm: { LocalNodeState: "active", ControlAvailable: true, NodeID: "node-1", RemoteManagers: [{ Addr: "10.0.0.1:2377" }] },
        });
      }

      if (req.method === "GET" && path === "/networks") return Response.json(networks);
      const netMatch = path.match(/^\/networks\/([^/]+)$/);
      if (req.method === "GET" && netMatch) {
        const found = networks.find((n) => n.Id === netMatch[1] || n.Name === netMatch[1]);
        return found ? Response.json(found) : Response.json({ message: `network ${netMatch[1]} not found` }, { status: 404 });
      }
      if (req.method === "POST" && path === "/networks/create") {
        const id = `net-created-${networks.length + 1}`;
        networks.push({
          Id: id,
          Name: body.Name,
          Driver: body.Driver ?? "bridge",
          Scope: body.Driver === "overlay" ? "swarm" : "local",
          Attachable: Boolean(body.Attachable),
          Internal: Boolean(body.Internal),
          IPAM: body.IPAM ?? { Config: [] },
          Labels: body.Labels ?? {},
          Containers: {},
        });
        return Response.json({ Id: id, Warning: "" }, { status: 201 });
      }

      if (req.method === "GET" && path === "/volumes") return Response.json({ Volumes: volumes });
      const volMatch = path.match(/^\/volumes\/([^/]+)$/);
      if (req.method === "GET" && volMatch) {
        const found = volumes.find((v) => v.Name === volMatch[1]);
        return found ? Response.json(found) : Response.json({ message: `volume ${volMatch[1]} not found` }, { status: 404 });
      }
      if (req.method === "POST" && path === "/volumes/create") {
        if (body.Driver === "nfs") {
          return Response.json({ message: 'error looking up volume plugin nfs: plugin "nfs" not found' }, { status: 404 });
        }
        const created = {
          Name: body.Name,
          Driver: body.Driver ?? "local",
          Mountpoint: `/var/lib/docker/volumes/${body.Name}/_data`,
          Scope: "local",
          CreatedAt: "2026-12-29T00:00:00Z",
          Labels: body.Labels ?? {},
        };
        volumes.push(created);
        return Response.json(created, { status: 201 });
      }

      if (req.method === "GET" && path === "/containers/json") {
        const rawFilters = url.searchParams.get("filters");
        if (rawFilters) {
          const parsed = JSON.parse(rawFilters) as { volume?: string[] };
          if (parsed.volume?.length) {
            return Response.json(
              containers.filter((c) => c.Mounts.some((m: any) => parsed.volume!.includes(m.Name))),
            );
          }
        }
        return Response.json(containers);
      }

      if (req.method === "GET" && path === "/services") {
        if (swarmState !== "manager") return Response.json({ message: "This node is not a swarm manager." }, { status: 503 });
        return Response.json(services);
      }

      if (req.method === "GET" && path === "/secrets") {
        if (swarmState !== "manager") return Response.json({ message: "This node is not a swarm manager." }, { status: 503 });
        return Response.json(secrets);
      }
      if (req.method === "POST" && path === "/secrets/create") {
        const id = `sec-created-${secrets.length + 1}`;
        secrets.push({
          ID: id,
          Version: { Index: 1 },
          CreatedAt: "2026-12-29T00:00:00Z",
          UpdatedAt: "2026-12-29T00:00:00Z",
          Spec: { Name: body.Name, Labels: body.Labels ?? {} },
        });
        return Response.json({ ID: id }, { status: 201 });
      }
      const secMatch = path.match(/^\/secrets\/([^/]+)$/);
      if (req.method === "DELETE" && secMatch) {
        const idx = secrets.findIndex((s) => s.ID === secMatch[1]);
        if (idx < 0) return Response.json({ message: "secret not found" }, { status: 404 });
        secrets.splice(idx, 1);
        return new Response(null, { status: 204 });
      }

      if (req.method === "GET" && path === "/configs") {
        if (swarmState !== "manager") return Response.json({ message: "This node is not a swarm manager." }, { status: 503 });
        return Response.json(configs);
      }
      if (req.method === "POST" && path === "/configs/create") {
        const id = `cfg-created-${configs.length + 1}`;
        configs.push({
          ID: id,
          Version: { Index: 1 },
          CreatedAt: "2026-12-29T00:00:00Z",
          UpdatedAt: "2026-12-29T00:00:00Z",
          Spec: { Name: body.Name, Labels: body.Labels ?? {}, Data: body.Data },
        });
        return Response.json({ ID: id }, { status: 201 });
      }
      const cfgMatch = path.match(/^\/configs\/([^/]+)$/);
      if (req.method === "DELETE" && cfgMatch) {
        const idx = configs.findIndex((c) => c.ID === cfgMatch[1]);
        if (idx < 0) return Response.json({ message: "config not found" }, { status: 404 });
        configs.splice(idx, 1);
        return new Response(null, { status: 204 });
      }

      return Response.json({ message: "not found" }, { status: 404 });
    },
  });

  return {
    calls,
    setSwarmState: (next: "manager" | "worker" | "inactive") => {
      swarmState = next;
    },
    stop: () => server.stop(true),
  };
}

let dir: string;
let engine: ReturnType<typeof startObjectsEngine> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-obj-"));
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
  const ctx: Context = {
    args,
    options,
    json: ctxOverrides.json ?? true,
    path,
    stdout: () => {},
    stderr: () => {},
    interactive: ctxOverrides.interactive ?? false,
  };
  try {
    const r = (await withEdition("server", () => command.run!(ctx))) as Result;
    return {
      code: r.code ?? ExitCode.SUCCESS,
      data: r.data as any,
      text: typeof r.text === "function" ? r.text() : r.text,
      message: "",
    };
  } catch (error) {
    if (error instanceof AppError) {
      return { code: error.code, data: error.details as any, text: error.message, message: error.message };
    }
    throw error;
  }
}

describe("docker Swarm networks, volumes, secrets and configs (spec 0114)", () => {
  // SPECSFY: SPEC-0114 AC-010
  test("AC-010 shows network detail with attached containers, Swarm services with stack and system network flag", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const appNet = await run(["docker", "network", "show"], ["app"]);
    expect(appNet.code).toBe(0);
    expect(appNet.data).toMatchObject({
      id: "net-app-333333333333",
      name: "app",
      driver: "overlay",
      scope: "swarm",
      attachable: true,
      internal: false,
      system: false,
      subnets: ["10.10.0.0/24"],
      labels: { env: "prod" },
    });
    expect(appNet.data.containers).toHaveLength(1);
    expect(appNet.data.containers[0].name).toBe("web-1");
    expect(appNet.data.services).toEqual([{ id: "svc-web-1", name: "n8n_web", stack: "n8n" }]);

    const ingress = await run(["docker", "network", "show"], ["ingress"]);
    expect(ingress.code).toBe(0);
    expect(ingress.data.system).toBe(true);
  });

  // SPECSFY: SPEC-0114 AC-011
  test("AC-011 plans and creates overlay and bridge networks with IPAM subnet and returns new ID", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const plan = await run(
      ["docker", "network", "create"],
      ["backend"],
      { driver: "overlay", attachable: true, subnet: "10.20.0.0/24", "dry-run": true },
    );
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.subnet).toBe("10.20.0.0/24");
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const created = await run(
      ["docker", "network", "create"],
      ["backend"],
      { driver: "overlay", attachable: true, subnet: "10.20.0.0/24", yes: true },
    );
    expect(created.code).toBe(0);
    expect(created.data.id).toBeTruthy();
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/networks/create");
    expect(post!.body).toMatchObject({
      Name: "backend",
      Driver: "overlay",
      Attachable: true,
      Internal: false,
      IPAM: { Config: [{ Subnet: "10.20.0.0/24" }] },
    });

    const bridge = await run(["docker", "network", "create"], ["isolated"], { driver: "bridge", internal: true, yes: true });
    expect(bridge.code).toBe(0);
    const bridgePost = engine.calls.filter((c) => c.method === "POST" && c.path === "/networks/create")[1];
    expect(bridgePost!.body).toMatchObject({ Name: "isolated", Driver: "bridge", Internal: true });
  });

  // SPECSFY: SPEC-0114 AC-012
  test("AC-012 shows volume detail with containers and creates volume or forwards Engine error for unsupported driver", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const show = await run(["docker", "volume", "show"], ["pgdata"]);
    expect(show.code).toBe(0);
    expect(show.data).toMatchObject({
      name: "pgdata",
      driver: "local",
      mountpoint: "/var/lib/docker/volumes/pgdata/_data",
      labels: { app: "postgres" },
    });
    expect(show.data.containers).toHaveLength(1);
    expect(show.data.containers[0].name).toBe("postgres-1");

    const created = await run(["docker", "volume", "create"], ["n8ndata"], { label: "app=n8n", yes: true });
    expect(created.code).toBe(0);
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/volumes/create");
    expect(post!.body).toMatchObject({ Name: "n8ndata", Driver: "local", Labels: { app: "n8n" } });

    const badDriver = await run(["docker", "volume", "create"], ["shared"], { driver: "nfs", yes: true });
    expect(badDriver.code).toBe(ExitCode.NETWORK_OR_API);
    expect(badDriver.message).toContain('plugin "nfs" not found');
  });

  // SPECSFY: SPEC-0114 AC-012
  test("AC-012 plans volume creation with --dry-run without writing and returns NOT_FOUND for unknown volume", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const plan = await run(["docker", "volume", "create"], ["cachedata"], { driver: "local", label: "tier=cache", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.name).toBe("cachedata");
    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);

    const missing = await run(["docker", "volume", "show"], ["does_not_exist"]);
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: SPEC-0114 AC-013
  test("AC-013 rejects invalid inputs, duplicate names, overlapping subnets and overlay outside Swarm before writing", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const cases: Array<[string[], string[], Record<string, string | boolean>]> = [
      [["docker", "network", "create"], ["minha rede"], { yes: true }],
      [["docker", "network", "create"], ["app"], { yes: true }],
      [["docker", "network", "create"], ["net2"], { driver: "macvlan", yes: true }],
      [["docker", "network", "create"], ["net3"], { driver: "bridge", attachable: true, yes: true }],
      [["docker", "network", "create"], ["net4"], { subnet: "10.20.0.0/33", yes: true }],
      [["docker", "network", "create"], ["net5"], { subnet: "10.0.0.0/24", yes: true }],
      [["docker", "volume", "create"], ["pgdata"], { yes: true }],
      [["docker", "secret", "create"], ["db password"], { file: join(dir, "x.txt"), yes: true }],
      [["docker", "secret", "create"], ["new_secret"], { yes: true }],
    ];

    for (const [path, args, options] of cases) {
      const res = await run(path, args, options);
      expect(res.code, `expected failure for ${path.join(" ")} ${args.join(" ")}`).not.toBe(0);
    }

    const hugeFile = join(dir, "grande.conf");
    writeFileSync(hugeFile, "a".repeat(500 * 1024 + 1));
    const huge = await run(["docker", "config", "create"], ["nginx_big"], { file: hugeFile, yes: true });
    expect(huge.code).not.toBe(0);

    engine.setSwarmState("inactive");
    const overlayInactive = await run(["docker", "network", "create"], ["ov1"], { driver: "overlay", yes: true });
    expect(overlayInactive.code).not.toBe(0);
    expect(overlayInactive.message).toMatch(/swarm/i);

    expect(engine.calls.some((c) => c.method === "POST")).toBe(false);
  });

  // SPECSFY: SPEC-0114 AC-014
  test("AC-014 lists secrets and shows secret detail with referencing services and never exposes a secret value", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const list = await run(["docker", "secrets"]);
    expect(list.code).toBe(0);
    expect(list.data.available).toBe(true);
    expect(list.data.secrets).toHaveLength(2);
    const dbSec = list.data.secrets.find((s: any) => s.name === "db_password");
    expect(dbSec.services_count).toBe(1);

    const detail = await run(["docker", "secret", "show"], ["db_password"]);
    expect(detail.code).toBe(0);
    expect(detail.data.secret.name).toBe("db_password");
    expect(detail.data.services).toEqual([
      { id: "svc-web-1", name: "n8n_web", stack: "n8n", target: "/run/secrets/db_password" },
    ]);
    expect(detail.text).toMatch(/never returns the value|does not return/i);
  });

  // SPECSFY: SPEC-0114 AC-015
  test("AC-015 creates secret from file or stdin, plans without value, rejects duplicates before reading, and never leaks value", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const secretFile = join(dir, "senha.txt");
    writeFileSync(secretFile, SECRET_VALUE);

    const plan = await run(["docker", "secret", "create"], ["api_key"], { file: secretFile, "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.size_bytes).toBe(Buffer.byteLength(SECRET_VALUE));
    expect(JSON.stringify(plan)).not.toContain(SECRET_VALUE);

    const created = await run(["docker", "secret", "create"], ["api_key"], { file: secretFile, yes: true });
    expect(created.code).toBe(0);
    expect(JSON.stringify(created)).not.toContain(SECRET_VALUE);
    if (created.data?.log) {
      expect(readFileSync(created.data.log, "utf8")).not.toContain(SECRET_VALUE);
    }
    const post = engine.calls.find((c) => c.method === "POST" && c.path === "/secrets/create");
    expect(post!.body.Name).toBe("api_key");
    expect(Buffer.from(post!.body.Data, "base64").toString("utf8")).toBe(SECRET_VALUE);

    // Duplicate name is rejected BEFORE reading stdin/file.
    let stdinReadCalled = false;
    const { setDockerSwarmIoForTest } = await import("../commands/docker-swarm.ts");
    setDockerSwarmIoForTest({
      readStdinBytes: async () => {
        stdinReadCalled = true;
        return new TextEncoder().encode(SECRET_VALUE);
      },
    });
    try {
      const dup = await run(["docker", "secret", "create"], ["db_password"], { file: "-", yes: true });
      expect(dup.code).not.toBe(0);
      expect(stdinReadCalled).toBe(false);

      const fromStdin = await run(["docker", "secret", "create"], ["stdin_secret"], { file: "-", yes: true });
      expect(fromStdin.code).toBe(0);
      expect(stdinReadCalled).toBe(true);
      expect(JSON.stringify(fromStdin)).not.toContain(SECRET_VALUE);
    } finally {
      setDockerSwarmIoForTest(null);
    }
  });

  // SPECSFY: SPEC-0114 AC-016
  test("AC-016 removes unused secret, refuses removing secret in use and requires --yes off TTY", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const unconfirmed = await run(["docker", "secret", "remove"], ["unused_secret"]);
    expect(unconfirmed.code).toBe(ExitCode.USAGE);

    const inUse = await run(["docker", "secret", "remove"], ["db_password"], { yes: true });
    expect(inUse.code).not.toBe(0);
    expect(inUse.message).toContain("n8n_web");
    expect(engine.calls.some((c) => c.method === "DELETE")).toBe(false);

    const removed = await run(["docker", "secret", "remove"], ["unused_secret"], { yes: true });
    expect(removed.code).toBe(0);
    expect(engine.calls.some((c) => c.method === "DELETE" && c.path === "/secrets/sec-222222222222bbbb")).toBe(true);
  });

  // SPECSFY: SPEC-0114 AC-017
  test("AC-017 lists configs, shows UTF-8 content with sensitive warning, marks binary configs and honors --no-content", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const list = await run(["docker", "configs"]);
    expect(list.code).toBe(0);
    expect(list.data.available).toBe(true);
    expect(list.data.configs).toHaveLength(2);
    const nginx = list.data.configs.find((c: any) => c.name === "nginx_conf");
    expect(nginx.size_bytes).toBe(Buffer.byteLength(CONFIG_VALUE));
    expect(nginx.services_count).toBe(1);

    const show = await run(["docker", "config", "show"], ["nginx_conf"]);
    expect(show.code).toBe(0);
    expect(show.data.content).toBe(CONFIG_VALUE);
    expect(show.data.warning).toMatch(/sensitive/i);
    expect(show.text).toContain(CONFIG_VALUE.trim());

    const binary = await run(["docker", "config", "show"], ["binary_blob"]);
    expect(binary.code).toBe(0);
    expect(binary.data.is_binary).toBe(true);
    expect(binary.data.content).toBeNull();
    expect(binary.text).toMatch(/binary, 5 bytes/i);

    const noContent = await run(["docker", "config", "show"], ["nginx_conf"], { "no-content": true });
    expect(noContent.code).toBe(0);
    expect(noContent.data.content).toBeNull();
    expect(noContent.text).not.toContain("listen 80");
  });

  // SPECSFY: SPEC-0114 AC-018
  test("AC-018 creates config keeping content out of run log, removes unused config and refuses removing config in use", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const cfgFile = join(dir, "app.conf");
    writeFileSync(cfgFile, CONFIG_VALUE);

    const created = await run(["docker", "config", "create"], ["app_conf"], { file: cfgFile, yes: true });
    expect(created.code).toBe(0);
    if (created.data?.log) {
      const logContent = readFileSync(created.data.log, "utf8");
      expect(logContent).not.toContain(CONFIG_VALUE.trim());
    }

    const inUse = await run(["docker", "config", "remove"], ["nginx_conf"], { yes: true });
    expect(inUse.code).not.toBe(0);
    expect(inUse.message).toContain("n8n_web");

    const removed = await run(["docker", "config", "remove"], ["binary_blob"], { yes: true });
    expect(removed.code).toBe(0);
    expect(engine.calls.some((c) => c.method === "DELETE" && c.path === "/configs/cfg-222222222222bbbb")).toBe(true);
  });

  // SPECSFY: SPEC-0114 AC-018
  test("AC-018 creates config from stdin preserving trailing newline with plan warning and explains worker/inactive state", async () => {
    engine = startObjectsEngine(join(dir, "docker.sock"));
    const { setDockerSwarmIoForTest } = await import("../commands/docker-swarm.ts");
    setDockerSwarmIoForTest({
      readStdinBytes: async () => new TextEncoder().encode(CONFIG_VALUE),
    });
    try {
      const plan = await run(["docker", "config", "create"], ["stdin_conf"], { file: "-", "dry-run": true });
      expect(plan.code).toBe(0);
      expect(plan.data.warnings.some((w: string) => /newline/i.test(w))).toBe(true);
      expect(JSON.stringify(plan)).not.toContain(CONFIG_VALUE.trim());

      const created = await run(["docker", "config", "create"], ["stdin_conf"], { file: "-", yes: true });
      expect(created.code).toBe(0);
      const post = engine.calls.find((c) => c.method === "POST" && c.path === "/configs/create");
      expect(Buffer.from(post!.body.Data, "base64").toString("utf8")).toBe(CONFIG_VALUE);
    } finally {
      setDockerSwarmIoForTest(null);
    }

    engine.setSwarmState("worker");
    const secWorker = await run(["docker", "secrets"]);
    expect(secWorker.code).toBe(0);
    expect(secWorker.data.available).toBe(false);
    expect(secWorker.data.swarm_state).toBe("worker");

    const cfgWorker = await run(["docker", "configs"]);
    expect(cfgWorker.code).toBe(0);
    expect(cfgWorker.data.available).toBe(false);
    expect(cfgWorker.data.swarm_state).toBe("worker");
  });
});
