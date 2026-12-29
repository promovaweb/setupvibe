/**
 * Docker Swarm resources through the API (spec 0114, AC-019 to AC-021):
 * the reads of nodes, joining, networks, volumes, secrets and configs, the
 * operations without a value, tied to the version read in the plan, the
 * routes of their own for the value of a secret and the content of a config
 * (only a session, value on the stdin of the command) and the errors.
 *
 * The executor runs the registered `docker` command in this process, against
 * a fake Engine on a Unix socket: the plan, the run and the refusals are the
 * ones of the command, and no test opens the real socket.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { setDockerSwarmIoForTest } from "../commands/docker-swarm";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { getNodeDetail, listNodes } from "../docker/nodes";
import { DockerClient } from "../service/sources/docker";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

const WORKER_TOKEN = "SWMTKN-1-worker-api-token-must-never-leak-4242";
const MANAGER_TOKEN = "SWMTKN-1-manager-api-token-must-never-leak-4343";
const SECRET_VALUE = "p@ss-of-the-db-that-never-leaks-0114";
const CONFIG_VALUE = "server { listen 8080; } # config-content-0114\n";

type Row = Record<string, any>;

/** A Swarm of three nodes with the objects of spec 0114; the writes change it as the Engine does. */
function startSwarmEngine(socket: string) {
  const state = { swarm: "manager" as "manager" | "worker" | "inactive", failNodes: false, swarmVersion: 42 };
  const calls: Array<{ method: string; path: string; query: string; body?: any }> = [];
  const node = (id: string, version: number, hostname: string, role: "manager" | "worker", status: string, addr: string, labels: Record<string, string> = {}): Row => ({
    ID: id, Version: { Index: version }, CreatedAt: "2026-12-01T10:00:00Z", UpdatedAt: "2026-12-20T10:00:00Z",
    Spec: { Labels: labels, Role: role, Availability: "active" },
    Description: { Hostname: hostname, Engine: { EngineVersion: "27.4.1" } },
    Status: { State: status, Addr: addr },
    ...(role === "manager" ? { ManagerStatus: { Leader: true, Reachability: "reachable", Addr: `${addr}:2377` } } : {}),
  });
  const nodes: Row[] = [
    node("node-111111111111aaaa", 10, "web-1", "manager", "ready", "10.0.0.1", { role: "core" }),
    node("node-222222222222bbbb", 15, "web-2", "worker", "ready", "10.0.0.2", { tier: "app" }),
    node("node-333333333333cccc", 5, "web-3", "worker", "down", "10.0.0.3"),
  ];
  const tasks: Row[] = [
    { ID: "task-aaa111222333", ServiceID: "svc-web-1", NodeID: "node-222222222222bbbb", Slot: 1, DesiredState: "running", UpdatedAt: "2026-12-28T10:00:00Z", Spec: { ContainerSpec: { Image: "n8n:1" } }, Status: { State: "running" } },
  ];
  const networks: Row[] = [
    { Id: "net-ingress-222222222222", Name: "ingress", Driver: "overlay", Scope: "swarm", Attachable: false, Internal: false, IPAM: { Config: [{ Subnet: "10.0.0.0/24" }] }, Labels: {}, Containers: {} },
    { Id: "net-app-333333333333", Name: "app", Driver: "overlay", Scope: "swarm", Attachable: true, Internal: false, IPAM: { Config: [{ Subnet: "10.10.0.0/24" }] }, Labels: { env: "prod" }, Containers: { "ctr-111111111111": { Name: "web-1", IPv4Address: "10.10.0.5/24", IPv6Address: "" } } },
  ];
  const volumes: Row[] = [{ Name: "pgdata", Driver: "local", Mountpoint: "/var/lib/docker/volumes/pgdata/_data", Scope: "local", CreatedAt: "2026-12-01T10:00:00Z", Labels: { app: "postgres" } }];
  const containers: Row[] = [{ Id: "ctr-pg-111111111111", Names: ["/postgres-1"], State: "running", Mounts: [{ Type: "volume", Name: "pgdata", Destination: "/var/lib/postgresql/data" }] }];
  const secrets: Row[] = [
    { ID: "sec-111111111111aaaa", Version: { Index: 1 }, CreatedAt: "2026-12-10T10:00:00Z", UpdatedAt: "2026-12-10T10:00:00Z", Spec: { Name: "db_password", Labels: { app: "n8n" } } },
    { ID: "sec-222222222222bbbb", Version: { Index: 2 }, CreatedAt: "2026-12-11T10:00:00Z", UpdatedAt: "2026-12-11T10:00:00Z", Spec: { Name: "unused_secret", Labels: {} } },
  ];
  const configs: Row[] = [
    { ID: "cfg-111111111111aaaa", Version: { Index: 1 }, CreatedAt: "2026-12-12T10:00:00Z", UpdatedAt: "2026-12-12T10:00:00Z", Spec: { Name: "nginx_conf", Labels: { env: "prod" }, Data: Buffer.from("server { listen 80; }\n").toString("base64") } },
    { ID: "cfg-222222222222bbbb", Version: { Index: 2 }, CreatedAt: "2026-12-13T10:00:00Z", UpdatedAt: "2026-12-13T10:00:00Z", Spec: { Name: "unused_conf", Labels: {}, Data: Buffer.from("x=1\n").toString("base64") } },
  ];
  const services: Row[] = [{
    ID: "svc-web-1",
    Spec: {
      Name: "n8n_web", Labels: { "com.docker.stack.namespace": "n8n" },
      TaskTemplate: {
        Networks: [{ Target: "net-app-333333333333" }],
        ContainerSpec: {
          Secrets: [{ SecretID: "sec-111111111111aaaa", SecretName: "db_password", File: { Name: "/run/secrets/db_password" } }],
          Configs: [{ ConfigID: "cfg-111111111111aaaa", ConfigName: "nginx_conf", File: { Name: "/etc/nginx/nginx.conf" } }],
        },
      },
    },
  }];
  const notManager = () => Response.json({ message: "This node is not a swarm manager." }, { status: 503 });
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
      const managers = nodes.filter((n) => n.Spec.Role === "manager").map((n) => ({ NodeID: n.ID, Addr: `${n.Status.Addr}:2377` }));
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/info") {
        if (state.swarm === "inactive") return Response.json({ Swarm: { LocalNodeState: "inactive", ControlAvailable: false, NodeID: "" } });
        return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: state.swarm === "manager", NodeID: "node-111111111111aaaa", RemoteManagers: managers } });
      }
      const manager = state.swarm === "manager";
      if (req.method === "GET" && path === "/nodes") {
        if (state.failNodes) return Response.json({ message: "rpc error: the raft store is unavailable" }, { status: 500 });
        return manager ? Response.json(nodes) : notManager();
      }
      const nodeUpdate = path.match(/^\/nodes\/([^/]+)\/update$/);
      if (req.method === "POST" && nodeUpdate) {
        const found = nodes.find((n) => n.ID === nodeUpdate[1]);
        if (!found) return Response.json({ message: "node not found" }, { status: 404 });
        if (Number(url.searchParams.get("version")) !== found.Version.Index) return Response.json({ message: "rpc error: update out of sequence" }, { status: 500 });
        found.Spec = { Labels: body.Labels ?? {}, Role: body.Role, Availability: body.Availability };
        found.Version.Index += 1;
        return new Response(null, { status: 200 });
      }
      const nodeOne = path.match(/^\/nodes\/([^/]+)$/);
      if (req.method === "DELETE" && nodeOne) {
        nodes.splice(nodes.findIndex((n) => n.ID === nodeOne[1]), 1);
        return new Response(null, { status: 200 });
      }
      if (req.method === "GET" && path === "/tasks") {
        const filters = JSON.parse(url.searchParams.get("filters") ?? "{}") as { node?: string[] };
        return Response.json(filters.node?.length ? tasks.filter((t) => filters.node!.includes(t.NodeID)) : tasks);
      }
      if (req.method === "GET" && path === "/services") return manager ? Response.json(services) : notManager();
      if (req.method === "GET" && path === "/swarm") {
        if (!manager) return notManager();
        return Response.json({ ID: "swarm-1", Version: { Index: state.swarmVersion }, Spec: { Name: "default" }, JoinTokens: { Worker: WORKER_TOKEN, Manager: MANAGER_TOKEN } });
      }
      if (req.method === "POST" && path === "/swarm/update") {
        if (Number(url.searchParams.get("version")) !== state.swarmVersion) return Response.json({ message: "rpc error: update out of sequence" }, { status: 500 });
        state.swarmVersion += 1;
        return new Response(null, { status: 200 });
      }
      if (req.method === "GET" && path === "/networks") return Response.json(networks);
      const netOne = path.match(/^\/networks\/([^/]+)$/);
      if (req.method === "GET" && netOne) {
        const found = networks.find((n) => n.Id === netOne[1] || n.Name === netOne[1]);
        return found ? Response.json(found) : Response.json({ message: `network ${netOne[1]} not found` }, { status: 404 });
      }
      if (req.method === "POST" && path === "/networks/create") {
        const id = `net-created-${networks.length + 1}00000000`;
        networks.push({ Id: id, Name: body.Name, Driver: body.Driver, Scope: body.Driver === "overlay" ? "swarm" : "local", Attachable: Boolean(body.Attachable), Internal: Boolean(body.Internal), IPAM: body.IPAM ?? { Config: [] }, Labels: body.Labels ?? {}, Containers: {} });
        return Response.json({ Id: id, Warning: "" }, { status: 201 });
      }
      if (req.method === "GET" && path === "/volumes") return Response.json({ Volumes: volumes });
      const volOne = path.match(/^\/volumes\/([^/]+)$/);
      if (req.method === "GET" && volOne) {
        const found = volumes.find((v) => v.Name === volOne[1]);
        return found ? Response.json(found) : Response.json({ message: `get ${volOne[1]}: no such volume` }, { status: 404 });
      }
      if (req.method === "POST" && path === "/volumes/create") {
        const created = { Name: body.Name, Driver: body.Driver ?? "local", Mountpoint: `/var/lib/docker/volumes/${body.Name}/_data`, Scope: "local", CreatedAt: "2026-12-29T00:00:00Z", Labels: body.Labels ?? {} };
        volumes.push(created);
        return Response.json(created, { status: 201 });
      }
      if (req.method === "GET" && path === "/containers/json") {
        const filters = JSON.parse(url.searchParams.get("filters") ?? "{}") as { volume?: string[] };
        return Response.json(filters.volume?.length ? containers.filter((c) => c.Mounts.some((m: Row) => filters.volume!.includes(m.Name))) : containers);
      }
      if (req.method === "GET" && path === "/secrets") return manager ? Response.json(secrets) : notManager();
      if (req.method === "POST" && path === "/secrets/create") {
        const id = `sec-created-${secrets.length + 1}0000000`;
        secrets.push({ ID: id, Version: { Index: 1 }, CreatedAt: "2026-12-29T00:00:00Z", UpdatedAt: "2026-12-29T00:00:00Z", Spec: { Name: body.Name, Labels: body.Labels ?? {} }, Data: body.Data });
        return Response.json({ ID: id }, { status: 201 });
      }
      const secOne = path.match(/^\/secrets\/([^/]+)$/);
      if (req.method === "DELETE" && secOne) {
        secrets.splice(secrets.findIndex((s) => s.ID === secOne[1]), 1);
        return new Response(null, { status: 204 });
      }
      if (req.method === "GET" && path === "/configs") return manager ? Response.json(configs) : notManager();
      if (req.method === "POST" && path === "/configs/create") {
        const id = `cfg-created-${configs.length + 1}0000000`;
        configs.push({ ID: id, Version: { Index: 1 }, CreatedAt: "2026-12-29T00:00:00Z", UpdatedAt: "2026-12-29T00:00:00Z", Spec: { Name: body.Name, Labels: body.Labels ?? {}, Data: body.Data } });
        return Response.json({ ID: id }, { status: 201 });
      }
      const cfgOne = path.match(/^\/configs\/([^/]+)$/);
      if (req.method === "DELETE" && cfgOne) {
        configs.splice(configs.findIndex((c) => c.ID === cfgOne[1]), 1);
        return new Response(null, { status: 204 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });
  return { state, calls, nodes, secrets, configs, networks, writes: () => calls.filter((c) => c.method !== "GET"), stop: () => server.stop(true) };
}

interface Ran { argv: string[]; stdin?: string }

/** The executor of the service, running the registered command in this process as `--json` prints it. */
function inProcessExecutor(runs: Ran[]) {
  return (argv: string[], _onLine: (line: string) => void, stdin?: string) => {
    runs.push({ argv, ...(stdin !== undefined ? { stdin } : {}) });
    const done = (async () => {
      if (stdin !== undefined) setDockerSwarmIoForTest({ readStdinBytes: async () => new TextEncoder().encode(stdin) });
      try {
        const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
          const { command, args, options, path } = parse(root, argv.slice(1));
          return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
        })) as Result;
        const envelope = code ? { ok: false, error: new AppError(code, String(text ?? "failed"), data as Record<string, unknown>).toJSON() } : { ok: true, data };
        return { exitCode: code, stdout: JSON.stringify(envelope) };
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        return { exitCode: e.code, stdout: JSON.stringify({ ok: false, error: e.toJSON() }) };
      } finally {
        setDockerSwarmIoForTest(null);
      }
    })();
    return { done, kill: () => {} };
  };
}

let fx: ApiFixture | undefined;
let engine: ReturnType<typeof startSwarmEngine> | undefined;
let runs: Ran[] = [];
const savedDockerHost = process.env.DOCKER_HOST;

afterEach(async () => {
  engine?.stop();
  engine = undefined;
  await fx?.stop();
  fx = undefined;
  runs = [];
  if (savedDockerHost === undefined) delete process.env.DOCKER_HOST;
  else process.env.DOCKER_HOST = savedDockerHost;
});

async function start(options: { docker?: boolean; engine?: boolean } = {}) {
  runs = [];
  fx = await startApiFixture({ edition: "server", docker: options.docker ?? true, executor: inProcessExecutor(runs) as never });
  process.env.DOCKER_HOST = `unix://${fx.dockerSocket}`;
  if (options.engine !== false) engine = startSwarmEngine(fx.dockerSocket);
  return fx;
}

/** Every text the service wrote: the database, the service log and the files of its home. */
function everythingStored(f: ApiFixture): string {
  const tables = (f.db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((t) => t.name);
  const rows = tables.map((name) => JSON.stringify(f.db.query(`SELECT * FROM "${name}"`).all()));
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (!/\.(db|db-wal|db-shm|sock)$/.test(entry)) files.push(readFileSync(full, "utf8"));
    }
  };
  walk(f.home);
  return [...rows, f.log(), ...files].join("\n");
}

const plan = (f: ApiFixture, body: Record<string, unknown>) => f.call("POST", "/api/v1/operations", { body: { ...body, dry_run: true } });
const confirmRun = (f: ApiFixture, body: Record<string, unknown>, planId: string) => f.call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planId } });
/** Waits for the run to leave `running`, by reading the operation until it says so. */
async function finished(f: ApiFixture, id: string) {
  for (;;) {
    const read = await f.call("GET", `/api/v1/operations/${id}`);
    if (read.json?.data?.status !== "running") return read.json.data;
    await Bun.sleep(5);
  }
}

describe("leituras do Swarm pela API", () => {
  // SPECSFY: SPEC-0114 AC-019 US-005 FR-008
  test("AC-019 nodes e nodes/:id trazem a mesma leitura do command, por nome, ID inteiro ou curto", async () => {
    const f = await start();
    const list = await f.call("GET", "/api/v1/docker/nodes");
    expect(list.status, list.text).toBe(200);
    const client = new DockerClient(f.dockerSocket);
    expect(list.json.data).toEqual(JSON.parse(JSON.stringify(await listNodes(client, "setupvibe", "server"))));
    expect(list.json.data.summary).toMatchObject({ total_nodes: 3, managers: 1 });
    const byName = await f.call("GET", "/api/v1/docker/nodes/web-2");
    expect(byName.status, byName.text).toBe(200);
    expect(byName.json.data).toEqual(JSON.parse(JSON.stringify(await getNodeDetail(client, "web-2", "setupvibe", "server"))));
    expect(byName.json.data.tasks.map((t: Row) => t.service)).toEqual(["n8n_web"]);
    for (const ref of ["node-222222222222bbbb", "node-2222222"]) {
      const same = await f.call("GET", `/api/v1/docker/nodes/${ref}`);
      expect(same.json.data.node.hostname).toBe("web-2");
    }
  });

  // SPECSFY: SPEC-0114 AC-019 US-005 FR-008 NFR-003
  test("AC-019 swarm/join/:role traz o endereço, os passos e o command da CLI, nunca o token", async () => {
    const f = await start();
    const worker = await f.call("GET", "/api/v1/docker/swarm/join/worker");
    expect(worker.status, worker.text).toBe(200);
    expect(worker.json.data).toMatchObject({ available: true, role: "worker", manager_addr: "10.0.0.1:2377", port: 2377, reveal_command: "setupvibe server docker swarm join worker --reveal" });
    const manager = await f.call("GET", "/api/v1/docker/swarm/join/manager");
    expect(manager.json.data.warnings.join(" ")).toMatch(/quorum/);
    for (const text of [worker.text, manager.text]) {
      expect(text).not.toContain(WORKER_TOKEN);
      expect(text).not.toContain(MANAGER_TOKEN);
      expect(text).not.toContain("SWMTKN");
    }
    expect(engine!.calls.some((c) => c.path === "/swarm")).toBe(false);
    const wrong = await f.call("GET", "/api/v1/docker/swarm/join/boss");
    expect(wrong.status).toBe(400);
    expect(wrong.json.error.code).toBe("usage");
  });

  // SPECSFY: SPEC-0114 AC-019 US-005 FR-008 NFR-004
  test("AC-019 rede, volume, segredos e configs: detalhe com quem usa, segredo sem valor e conteúdo da config só quando pedido", async () => {
    const f = await start();
    const net = await f.call("GET", "/api/v1/docker/networks/app");
    expect(net.status, net.text).toBe(200);
    expect(net.json.data).toMatchObject({ name: "app", driver: "overlay", attachable: true, subnets: ["10.10.0.0/24"], services: [{ name: "n8n_web", stack: "n8n" }] });
    const vol = await f.call("GET", "/api/v1/docker/volumes/pgdata");
    expect(vol.json.data).toMatchObject({ name: "pgdata", driver: "local", containers: [{ name: "postgres-1" }] });
    const secrets = await f.call("GET", "/api/v1/docker/secrets");
    expect(secrets.json.data.secrets.map((s: Row) => [s.name, s.services_count])).toEqual([["db_password", 1], ["unused_secret", 0]]);
    const secret = await f.call("GET", "/api/v1/docker/secrets/db_password");
    expect(secret.json.data.services).toEqual([{ id: "svc-web-1", name: "n8n_web", stack: "n8n", target: "/run/secrets/db_password" }]);
    expect(secret.json.data.notice).toMatch(/never returns the value/);
    const configs = await f.call("GET", "/api/v1/docker/configs");
    expect(configs.json.data.configs.map((c: Row) => c.name)).toEqual(["nginx_conf", "unused_conf"]);
    const config = await f.call("GET", "/api/v1/docker/configs/nginx_conf");
    expect(config.json.data).toMatchObject({ content: "server { listen 80; }\n", is_binary: false });
    expect(config.json.data.warning).toMatch(/sensitive/);
    const bare = await f.call("GET", "/api/v1/docker/configs/nginx_conf?content=false");
    expect(bare.json.data.content).toBeNull();
    expect(bare.json.data.content_omitted).toBe(true);
    expect(bare.json.data.warning).toMatch(/sensitive/);
  });

  // SPECSFY: SPEC-0114 AC-019 US-005 FR-008
  test("AC-019 o OpenAPI descreve as rotas de leitura e as rotas do valor do segredo e da config", async () => {
    const f = await start();
    const doc = await f.call("GET", "/api/v1/openapi.json");
    expect(doc.status).toBe(200);
    const paths = doc.json.paths as Record<string, Record<string, Row>>;
    for (const path of ["nodes", "nodes/{id}", "swarm/join/{role}", "networks/{id}", "volumes/{name}", "secrets", "secrets/{id}", "configs", "configs/{id}"]) {
      expect(paths[`/api/v1/docker/${path}`]?.get, path).toBeDefined();
    }
    expect(paths["/api/v1/docker/secrets"]!.post!["x-setupvibe-writes"]).toBe(true);
    expect(paths["/api/v1/docker/configs"]!.post!.requestBody).toBeDefined();
    expect(paths["/api/v1/docker/secrets"]!.post!.description).toMatch(/session/);
  });
});

describe("mudanças do Swarm pela API", () => {
  // SPECSFY: SPEC-0114 AC-020 US-005 FR-008
  test("AC-020 as operações sem valor entram na fila com --confirm-name do pedido e a execução leva a versão do plano", async () => {
    const f = await start();
    const body = { command: ["docker", "node", "availability"], args: ["web-2", "drain"], options: { "confirm-name": "web-2" } };
    const planned = await plan(f, body);
    expect(planned.status, planned.text).toBe(201);
    expect(planned.json.data.plan.data).toMatchObject({ from: "active", to: "drain", version: 15, requires_confirm_name: true });
    const ran = await confirmRun(f, body, planned.json.data.id);
    expect(ran.status, ran.text).toBe(202);
    const op = await finished(f, ran.json.data.id);
    expect(op.status, JSON.stringify(op)).toBe("succeeded");
    const real = runs.filter((r) => !r.argv.includes("--dry-run")).at(-1)!;
    expect(real.argv).toEqual(["server", "docker", "node", "availability", "web-2", "drain", "--confirm-name", "web-2", "--node-version", "15", "--yes", "--json"]);
    const update = engine!.writes().at(-1)!;
    expect([update.path, update.query, update.body.Availability, update.body.Role, update.body.Labels]).toEqual(["/nodes/node-222222222222bbbb/update", "?version=15", "drain", "worker", { tier: "app" }]);
  });

  // SPECSFY: SPEC-0114 AC-020 US-005 FR-008 NFR-002
  test("AC-020 o nó que mudou depois do plano é recusado com 409 plan_mismatch e nada vai ao Engine", async () => {
    const f = await start();
    const body = { command: ["docker", "node", "label", "add"], args: ["web-2", "zone=sp"] };
    const planned = await plan(f, body);
    expect(planned.status, planned.text).toBe(201);
    engine!.nodes[1]!.Version.Index = 16;
    const ran = await confirmRun(f, body, planned.json.data.id);
    expect(ran.status, ran.text).toBe(409);
    expect(ran.json.error.code).toBe("plan_mismatch");
    expect(ran.json.error.details).toMatchObject({ planned: 15, now: 16 });
    expect(engine!.writes()).toEqual([]);
    const rotate = { command: ["docker", "swarm", "rotate"], args: ["worker"] };
    const rotatePlan = await plan(f, rotate);
    expect(rotatePlan.json.data.plan.data.version).toBe(42);
    const rotated = await confirmRun(f, rotate, rotatePlan.json.data.id);
    expect(rotated.status, rotated.text).toBe(202);
    expect((await finished(f, rotated.json.data.id)).status).toBe("succeeded");
    expect(runs.at(-1)!.argv).toContain("--swarm-version");
    expect(runs.at(-1)!.argv[runs.at(-1)!.argv.indexOf("--swarm-version") + 1]).toBe("42");
    expect(everythingStored(f)).not.toContain(WORKER_TOKEN);
  });

  // SPECSFY: SPEC-0114 AC-020 US-005 FR-008
  test("AC-020 criar rede e volume e remover segredo e config sem uso são operações, com as etiquetas em lista", async () => {
    const f = await start();
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ command: ["docker", "network", "create"], args: ["front"], options: { driver: "overlay", attachable: true, subnet: "10.30.0.0/24", label: ["team=web", "env=prod"] } }, "/networks/create"],
      [{ command: ["docker", "volume", "create"], args: ["cache"], options: { label: ["app=n8n"] } }, "/volumes/create"],
      [{ command: ["docker", "secret", "remove"], args: ["unused_secret"] }, "/secrets/sec-222222222222bbbb"],
      [{ command: ["docker", "config", "remove"], args: ["unused_conf"] }, "/configs/cfg-222222222222bbbb"],
    ];
    for (const [body, path] of cases) {
      const planned = await plan(f, body);
      expect(planned.status, planned.text).toBe(201);
      const ran = await confirmRun(f, body, planned.json.data.id);
      expect(ran.status, ran.text).toBe(202);
      expect((await finished(f, ran.json.data.id)).status).toBe("succeeded");
      expect(engine!.writes().at(-1)!.path).toBe(path);
    }
    const network = engine!.writes()[0]!.body;
    expect(network).toMatchObject({ Name: "front", Driver: "overlay", Attachable: true, Labels: { team: "web", env: "prod" }, IPAM: { Config: [{ Subnet: "10.30.0.0/24" }] } });
  });

  // SPECSFY: SPEC-0114 AC-020 US-005 FR-008 NFR-003
  test("AC-020 o segredo vai pela rota própria ao stdin do command, e nada que o serviço gravou ou respondeu tem o valor", async () => {
    const f = await start();
    const planned = await f.call("POST", "/api/v1/docker/secrets", { body: { name: "db_root", value: SECRET_VALUE, labels: { app: "n8n" }, dry_run: true } });
    expect(planned.status, planned.text).toBe(200);
    expect(planned.json.data).toMatchObject({ dryRun: true, name: "db_root", size_bytes: SECRET_VALUE.length, labels: { app: "n8n" } });
    expect(engine!.writes()).toEqual([]);
    const created = await f.call("POST", "/api/v1/docker/secrets", { body: { name: "db_root", value: SECRET_VALUE, labels: { app: "n8n" } } });
    expect(created.status, created.text).toBe(201);
    expect(created.json.data).toMatchObject({ kind: "secret", action: "create", name: "db_root", size_bytes: SECRET_VALUE.length });
    const run = runs.at(-1)!;
    expect(run.stdin).toBe(SECRET_VALUE);
    expect(run.argv).toEqual(["server", "docker", "secret", "create", "db_root", "--file=-", "--label", "app=n8n", "--yes", "--json"]);
    expect(Buffer.from(engine!.writes().at(-1)!.body.Data, "base64").toString()).toBe(SECRET_VALUE);
    for (const text of [planned.text, created.text, run.argv.join(" "), everythingStored(f)]) expect(text).not.toContain(SECRET_VALUE);
    const refused = await f.call("POST", "/api/v1/docker/secrets", { body: { name: "db_root", value: SECRET_VALUE } });
    expect(refused.status, refused.text).toBe(409);
    expect(refused.json.error.code).toBe("already_exists");
    expect(refused.text).not.toContain(SECRET_VALUE);
  });

  // SPECSFY: SPEC-0114 AC-020 US-005 FR-008 NFR-004
  test("AC-020 a config vai pela rota própria, e o histórico de operações e o registro de execução não guardam o conteúdo", async () => {
    const f = await start();
    const created = await f.call("POST", "/api/v1/docker/configs", { body: { name: "proxy_conf", content: CONFIG_VALUE } });
    expect(created.status, created.text).toBe(201);
    expect(created.json.data).toMatchObject({ kind: "config", action: "create", name: "proxy_conf", size_bytes: CONFIG_VALUE.length });
    expect(runs.at(-1)!.stdin).toBe(CONFIG_VALUE);
    expect(Buffer.from(engine!.writes().at(-1)!.body.Data, "base64").toString()).toBe(CONFIG_VALUE);
    expect(created.text).not.toContain("config-content-0114");
    expect(everythingStored(f)).not.toContain("config-content-0114");
    const history = await f.call("GET", "/api/v1/operations");
    expect(history.text).not.toContain("config-content-0114");
  });

  // SPECSFY: SPEC-0114 AC-020 US-005 FR-008 NFR-003
  test("AC-020 docker secret create e config create como operação são recusados com a rota própria, e a chave da API não cria segredo", async () => {
    const f = await start();
    for (const [kind, route] of [["secret", "/api/v1/docker/secrets"], ["config", "/api/v1/docker/configs"]] as const) {
      const refused = await plan(f, { command: ["docker", kind, "create"], args: ["x_name"], options: { file: "-" } });
      expect(refused.status, refused.text).toBe(400);
      expect(refused.json.error.code).toBe("invalid_argument");
      expect(refused.json.error.message).toContain(`POST ${route}`);
    }
    const keyed = await f.call("POST", "/api/v1/docker/secrets", { auth: "key", body: { name: "db_root", value: SECRET_VALUE } });
    expect(keyed.status, keyed.text).toBe(401);
    expect(keyed.json.error.code).toBe("session_required");
    const keyedConfig = await f.call("POST", "/api/v1/docker/configs", { auth: "key", body: { name: "c1", content: CONFIG_VALUE } });
    expect(keyedConfig.status).toBe(401);
    expect(runs).toEqual([]);
    expect(everythingStored(f)).not.toContain(SECRET_VALUE);
  });
});

describe("erros do Swarm pela API", () => {
  // SPECSFY: SPEC-0114 AC-021 US-005 FR-008 NFR-001
  test("AC-021 sem sessão nem chave 401, com o acesso ao Docker desligado 403 e o nó que não existe 404", async () => {
    const f = await start();
    const anonymous = await f.call("GET", "/api/v1/docker/nodes", { auth: "none" });
    expect([anonymous.status, anonymous.json.error.code]).toEqual([401, "session_required"]);
    const missing = await f.call("GET", "/api/v1/docker/nodes/nada");
    expect([missing.status, missing.json.error.code]).toEqual([404, "not_found"]);
    const missingSecret = await f.call("GET", "/api/v1/docker/secrets/nada");
    expect(missingSecret.status).toBe(404);
    f.dockerEnabled.value = false;
    const before = engine!.calls.length;
    for (const path of ["nodes", "nodes/web-2", "swarm/join/worker", "networks/app", "volumes/pgdata", "secrets", "secrets/db_password", "configs", "configs/nginx_conf"]) {
      const off = await f.call("GET", `/api/v1/docker/${path}`);
      expect([path, off.status, off.json.error.code]).toEqual([path, 403, "docker_disabled"]);
    }
    const offSecret = await f.call("POST", "/api/v1/docker/secrets", { body: { name: "a1", value: SECRET_VALUE } });
    expect([offSecret.status, offSecret.json.error.code]).toEqual([403, "docker_disabled"]);
    expect(engine!.calls.length).toBe(before);
  });

  // SPECSFY: SPEC-0114 AC-021 US-005 FR-008 NFR-001 NFR-003
  test("AC-021 segredo sem nome, com nome inválido ou com mais de 500 KiB é 400 usage antes de chamar o command, sem repetir o valor", async () => {
    const f = await start();
    const bodies = [
      { value: SECRET_VALUE },
      { name: "", value: SECRET_VALUE },
      { name: "db password", value: SECRET_VALUE },
      { name: "big", value: "x".repeat(500 * 1024 + 1) },
      { name: "empty", value: "" },
      { name: "db_root", value: SECRET_VALUE, extra: SECRET_VALUE },
    ];
    for (const body of bodies) {
      const refused = await f.call("POST", "/api/v1/docker/secrets", { body });
      expect([refused.status, refused.json?.error?.code], refused.text.slice(0, 200)).toEqual([400, "usage"]);
      expect(refused.text).not.toContain(SECRET_VALUE);
    }
    const bigConfig = await f.call("POST", "/api/v1/docker/configs", { body: { name: "big", content: "y".repeat(500 * 1024 + 1) } });
    expect(bigConfig.status).toBe(400);
    expect(runs).toEqual([]);
    expect(everythingStored(f)).not.toContain(SECRET_VALUE);
  });

  // SPECSFY: SPEC-0114 AC-021 US-005 FR-008 NFR-002
  test("AC-021 demote sem confirm-name termina recusado pelo command, com o motivo, e nada vai ao Engine", async () => {
    const f = await start();
    engine!.nodes.push({ ...engine!.nodes[0], ID: "node-444444444444dddd", Version: { Index: 3 }, Description: { Hostname: "web-4", Engine: { EngineVersion: "27.4.1" } }, Status: { State: "ready", Addr: "10.0.0.4" }, ManagerStatus: { Leader: false, Reachability: "reachable", Addr: "10.0.0.4:2377" } });
    const body = { command: ["docker", "node", "demote"], args: ["web-4"] };
    const planned = await plan(f, body);
    expect(planned.status, planned.text).toBe(201);
    const ran = await confirmRun(f, body, planned.json.data.id);
    expect(ran.status, ran.text).toBe(202);
    const op = await finished(f, ran.json.data.id);
    expect(op.status).toBe("failed");
    expect(JSON.stringify(op.result)).toContain("--confirm-name web-4");
    expect(engine!.writes()).toEqual([]);
  });

  // SPECSFY: SPEC-0114 AC-021 US-005 FR-008 NFR-001
  test("AC-021 num worker as leituras respondem 200 com available falso e o motivo; o Engine que falha responde 502 com o tipo", async () => {
    const f = await start();
    engine!.state.swarm = "worker";
    for (const path of ["nodes", "nodes/web-2", "swarm/join/worker", "secrets", "secrets/db_password", "configs", "configs/nginx_conf"]) {
      const read = await f.call("GET", `/api/v1/docker/${path}`);
      expect([path, read.status], read.text).toEqual([path, 200]);
      expect(read.json.data).toMatchObject({ available: false, swarm_state: "worker" });
      expect(read.json.data.reason).toMatch(/worker/);
      expect(read.json.data.managers).toEqual(["10.0.0.1:2377"]);
    }
    engine!.state.swarm = "manager";
    engine!.state.failNodes = true;
    const failed = await f.call("GET", "/api/v1/docker/nodes");
    expect(failed.status, failed.text).toBe(502);
    expect(failed.json.error).toMatchObject({ code: "docker_error", details: { cause: "engine_error" } });
    expect(failed.json.error.message).toContain("raft store is unavailable");
  });

  // SPECSFY: SPEC-0114 AC-021 US-005 FR-008 NFR-001
  test("AC-021 sem o socket do Docker as leituras respondem 503 docker_unavailable", async () => {
    const f = await start({ engine: false });
    const read = await f.call("GET", "/api/v1/docker/nodes");
    expect([read.status, read.json.error.code]).toEqual([503, "docker_unavailable"]);
  });
});
