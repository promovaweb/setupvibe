/**
 * Docker Swarm resources in the MCP (spec 0114, AC-022 to AC-024): the read
 * tool `docker_swarm`, with each resource as its command, the action tool
 * `docker_swarm_action`, planned by default and run only with `confirm`, what
 * is left to a person (drain, pause, promote, demote, node removal, token
 * rotation, secrets), the editions and the parity of the new commands.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import type { CliRun } from "../mcp/tools";
import { parityRows, SWARM_SURFACES, swarmSurfaces, webCommandAllowed } from "../parity";

const READ = "docker_swarm";
const ACTION = "docker_swarm_action";
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const WORKER_TOKEN = "SWMTKN-1-worker-mcp-token-never-leaks-5151";
const CONFIG_TEXT = "upstream app { server web:80; } # mcp-config-0114\n";
const REAL = { dry_run: false, confirm: true };

type Row = Record<string, any>;

/** A Swarm manager with two nodes, one network, one volume, one secret and one config. */
function startEngine(socket: string) {
  const calls: Array<{ method: string; path: string; query: string; body?: any }> = [];
  const nodes: Row[] = [
    { ID: "node-111111111111aaaa", Version: { Index: 10 }, Spec: { Labels: {}, Role: "manager", Availability: "active" }, Description: { Hostname: "web-1", Engine: { EngineVersion: "27.4.1" } }, Status: { State: "ready", Addr: "10.0.0.1" }, ManagerStatus: { Leader: true, Reachability: "reachable", Addr: "10.0.0.1:2377" } },
    { ID: "node-222222222222bbbb", Version: { Index: 15 }, Spec: { Labels: { zone: "rj" }, Role: "worker", Availability: "drain" }, Description: { Hostname: "web-2", Engine: { EngineVersion: "27.4.1" } }, Status: { State: "ready", Addr: "10.0.0.2" } },
  ];
  const secrets: Row[] = [{ ID: "sec-111111111111aaaa", Version: { Index: 1 }, CreatedAt: "2026-12-10T10:00:00Z", UpdatedAt: "2026-12-10T10:00:00Z", Spec: { Name: "db_password", Labels: {} } }];
  const configs: Row[] = [{ ID: "cfg-111111111111aaaa", Version: { Index: 1 }, CreatedAt: "2026-12-12T10:00:00Z", UpdatedAt: "2026-12-12T10:00:00Z", Spec: { Name: "nginx_conf", Labels: {}, Data: Buffer.from("server { listen 80; }\n").toString("base64") } }];
  const networks: Row[] = [{ Id: "net-app-333333333333", Name: "app", Driver: "overlay", Scope: "swarm", Attachable: true, Internal: false, IPAM: { Config: [{ Subnet: "10.10.0.0/24" }] }, Labels: {}, Containers: {} }];
  const volumes: Row[] = [{ Name: "pgdata", Driver: "local", Mountpoint: "/var/lib/docker/volumes/pgdata/_data", Scope: "local", Labels: {} }];
  const services: Row[] = [{ ID: "svc-web-1", Spec: { Name: "n8n_web", Labels: { "com.docker.stack.namespace": "n8n" }, TaskTemplate: { Networks: [{ Target: "net-app-333333333333" }], ContainerSpec: { Secrets: [{ SecretID: "sec-111111111111aaaa", SecretName: "db_password", File: { Name: "/run/secrets/db_password" } }] } } } }];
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
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true, NodeID: "node-111111111111aaaa", RemoteManagers: [{ NodeID: "node-111111111111aaaa", Addr: "10.0.0.1:2377" }] } });
      if (req.method === "GET" && path === "/nodes") return Response.json(nodes);
      const update = path.match(/^\/nodes\/([^/]+)\/update$/);
      if (req.method === "POST" && update) {
        const found = nodes.find((n) => n.ID === update[1])!;
        found.Spec = { Labels: body.Labels ?? {}, Role: body.Role, Availability: body.Availability };
        found.Version.Index += 1;
        return new Response(null, { status: 200 });
      }
      if (req.method === "GET" && path === "/tasks") return Response.json([]);
      if (req.method === "GET" && path === "/services") return Response.json(services);
      if (req.method === "GET" && path === "/swarm") return Response.json({ ID: "s1", Version: { Index: 42 }, Spec: {}, JoinTokens: { Worker: WORKER_TOKEN, Manager: `${WORKER_TOKEN}-m` } });
      if (req.method === "GET" && path === "/networks") return Response.json(networks);
      const net = path.match(/^\/networks\/([^/]+)$/);
      if (req.method === "GET" && net) {
        const found = networks.find((n) => n.Id === net[1] || n.Name === net[1]);
        return found ? Response.json(found) : Response.json({ message: "network not found" }, { status: 404 });
      }
      if (req.method === "POST" && path === "/networks/create") {
        networks.push({ Id: "net-new-444444444444", Name: body.Name, Driver: body.Driver, Scope: "swarm", Attachable: Boolean(body.Attachable), Internal: Boolean(body.Internal), IPAM: body.IPAM ?? { Config: [] }, Labels: body.Labels ?? {}, Containers: {} });
        return Response.json({ Id: "net-new-444444444444" }, { status: 201 });
      }
      if (req.method === "GET" && path === "/volumes") return Response.json({ Volumes: volumes });
      const vol = path.match(/^\/volumes\/([^/]+)$/);
      if (req.method === "GET" && vol) {
        const found = volumes.find((v) => v.Name === vol[1]);
        return found ? Response.json(found) : Response.json({ message: "no such volume" }, { status: 404 });
      }
      if (req.method === "POST" && path === "/volumes/create") {
        volumes.push({ Name: body.Name, Driver: body.Driver ?? "local", Labels: body.Labels ?? {} });
        return Response.json({ Name: body.Name, Driver: body.Driver ?? "local" }, { status: 201 });
      }
      if (req.method === "GET" && path === "/containers/json") return Response.json([]);
      if (req.method === "GET" && path === "/secrets") return Response.json(secrets);
      if (req.method === "GET" && path === "/configs") return Response.json(configs);
      if (req.method === "POST" && path === "/configs/create") {
        configs.push({ ID: "cfg-new-555555555555", Version: { Index: 1 }, Spec: { Name: body.Name, Labels: body.Labels ?? {}, Data: body.Data } });
        return Response.json({ ID: "cfg-new-555555555555" }, { status: 201 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });
  return { calls, nodes, writes: () => calls.filter((c) => c.method !== "GET"), stop: () => server.stop(true) };
}

let dir: string;
let engine: ReturnType<typeof startEngine>;
let calls: string[][];
let clients: Client[];
/** What a file named in `--file` held while the command ran, and its mode. */
let seenFiles: Array<{ path: string; text: string; mode: number }>;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

/** Runs the argv of a tool through the real parser and the registered command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const file = argv.indexOf("--file");
  if (file >= 0) {
    const path = argv[file + 1]!;
    seenFiles.push({ path, text: readFileSync(path, "utf8"), mode: statSync(path).mode & 0o777 });
  }
  try {
    const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    const copy = JSON.parse(JSON.stringify(data ?? null));
    return { exitCode: code, envelope: code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data: copy } : { ok: true, data: copy } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

async function connect(edition: EditionId | undefined = "server", dockerTools?: "all" | "actions" | "none"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli, ...(dockerTools ? { dockerTools } : {}) }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>) => (await (await connect()).callTool({ name, arguments: input })) as unknown as Reply;
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply).slice(0, 600)).toBeFalsy();
  return reply.structuredContent!.data;
};
const refused = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply).slice(0, 600)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-swarm-mcp-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
  engine = startEngine(join(dir, "docker.sock"));
  calls = [];
  clients = [];
  seenFiles = [];
});

afterEach(async () => {
  for (const client of clients) await client.close();
  engine.stop();
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("leituras do Swarm no MCP", () => {
  // SPECSFY: SPEC-0114 AC-022 US-005 FR-009
  test("AC-022 docker_swarm e docker_swarm_action aparecem nas quatro edições com Docker, no stdio e no HTTP com o acesso ligado", async () => {
    for (const edition of WITH) {
      const names = (await (await connect(edition)).listTools()).tools.map((t) => t.name);
      expect(names, edition).toContain(READ);
      expect(names, edition).toContain(ACTION);
    }
    const http = buildServer({ defaultEdition: "server", dockerTools: "actions" }).catalog.tools.map((t) => t.name);
    expect(http).toContain(READ);
    expect(http).toContain(ACTION);
    const off = buildServer({ defaultEdition: "server", dockerTools: "none" }).catalog.tools.map((t) => t.name);
    expect(off).not.toContain(READ);
    expect(off).not.toContain(ACTION);
  });

  // SPECSFY: SPEC-0114 AC-022 US-005 FR-009
  test("AC-022 cada recurso traz a leitura do seu command", async () => {
    const cases: Array<[Record<string, unknown>, string[]]> = [
      [{ resource: "nodes" }, ["docker", "nodes"]],
      [{ resource: "node", ref: "web-2" }, ["docker", "node", "show", "web-2"]],
      [{ resource: "join" }, ["docker", "swarm", "join", "worker"]],
      [{ resource: "join", role: "manager" }, ["docker", "swarm", "join", "manager"]],
      [{ resource: "network", ref: "app" }, ["docker", "network", "show", "app"]],
      [{ resource: "volume", ref: "pgdata" }, ["docker", "volume", "show", "pgdata"]],
      [{ resource: "secrets" }, ["docker", "secrets"]],
      [{ resource: "secret", ref: "db_password" }, ["docker", "secret", "show", "db_password"]],
      [{ resource: "configs" }, ["docker", "configs"]],
      [{ resource: "config", ref: "nginx_conf", content: true }, ["docker", "config", "show", "nginx_conf"]],
    ];
    for (const [input, argv] of cases) {
      const data = succeeded(await call(READ, input));
      expect(calls.at(-1), JSON.stringify(input)).toEqual(["server", ...argv]);
      expect(data).toEqual((await runCli(["server", ...argv])).envelope!.data);
    }
    expect(succeeded(await call(READ, { resource: "node", ref: "web-2" })).node.labels).toEqual({ zone: "rj" });
    refused(await call(READ, { resource: "node" }), "node needs ref");
    refused(await call(READ, { resource: "nodes", ref: "web-2" }), "nodes does not take ref");
    refused(await call(READ, { resource: "secrets", reveal: true }), "reveal");
  });

  // SPECSFY: SPEC-0114 AC-022 US-005 FR-009 NFR-003 NFR-004
  test("AC-022 join sem o token, segredo sem valor e o conteúdo da config só com content: true e o aviso", async () => {
    const join = await call(READ, { resource: "join" });
    expect(succeeded(join).reveal_command).toBe("setupvibe server docker swarm join worker --reveal");
    expect(join.content[0]!.text).not.toContain(WORKER_TOKEN);
    expect(join.content[0]!.text).not.toContain("SWMTKN");
    expect(calls.flat()).not.toContain("--reveal");
    expect(engine.calls.some((c) => c.path === "/swarm")).toBe(false);
    const secret = succeeded(await call(READ, { resource: "secret", ref: "db_password" }));
    expect(Object.keys(secret.secret)).not.toContain("value");
    expect(secret.notice).toMatch(/never returns the value/);
    const bare = succeeded(await call(READ, { resource: "config", ref: "nginx_conf" }));
    expect(calls.at(-1)).toContain("--no-content");
    expect(bare.content).toBeNull();
    expect(bare.warning).toMatch(/sensitive/);
    const full = succeeded(await call(READ, { resource: "config", ref: "nginx_conf", content: true }));
    expect(full.content).toBe("server { listen 80; }\n");
    expect(full.warning).toMatch(/sensitive/);
  });
});

describe("mudanças do Swarm no MCP", () => {
  // SPECSFY: SPEC-0114 AC-023 US-005 FR-009 NFR-002
  test("AC-023 criar rede devolve o plano por padrão, sem nada no Engine, e só cria com dry_run falso e confirm", async () => {
    const input = { resource: "network", action: "create", name: "front", driver: "overlay", attachable: true, subnet: "10.30.0.0/24", labels: { team: "web" } };
    const planned = succeeded(await call(ACTION, input));
    expect(planned.dryRun).toBe(true);
    expect(calls.at(-1)).toEqual(["server", "docker", "network", "create", "front", "--driver", "overlay", "--attachable", "--subnet", "10.30.0.0/24", "--label=team=web", "--dry-run"]);
    expect(engine.writes()).toEqual([]);
    const before = calls.length;
    refused(await call(ACTION, { ...input, dry_run: false }), "confirm: true");
    expect(calls.length).toBe(before);
    expect(engine.writes()).toEqual([]);
    succeeded(await call(ACTION, { ...input, ...REAL }));
    expect(calls.at(-1)!.at(-1)).toBe("--yes");
    expect(engine.writes().at(-1)).toMatchObject({ path: "/networks/create", body: { Name: "front", Driver: "overlay", Attachable: true, Labels: { team: "web" } } });
  });

  // SPECSFY: SPEC-0114 AC-023 US-005 FR-009 NFR-002
  test("AC-023 volume, etiqueta de nó e devolver um nó para active seguem a mesma regra", async () => {
    const cases: Array<[Record<string, unknown>, string[], string]> = [
      [{ resource: "volume", action: "create", name: "cache", labels: { app: "n8n" } }, ["docker", "volume", "create", "cache", "--label=app=n8n"], "/volumes/create"],
      [{ resource: "node", action: "label_add", ref: "web-2", key: "zone", value: "sp" }, ["docker", "node", "label", "add", "web-2", "zone=sp"], "/nodes/node-222222222222bbbb/update"],
      [{ resource: "node", action: "label_remove", ref: "web-2", key: "zone" }, ["docker", "node", "label", "remove", "web-2", "zone"], "/nodes/node-222222222222bbbb/update"],
      [{ resource: "node", action: "availability", ref: "web-2", availability: "active" }, ["docker", "node", "availability", "web-2", "active"], "/nodes/node-222222222222bbbb/update"],
    ];
    for (const [input, argv, path] of cases) {
      const writes = engine.writes().length;
      succeeded(await call(ACTION, input));
      expect(calls.at(-1)).toEqual(["server", ...argv, "--dry-run"]);
      expect(engine.writes().length).toBe(writes);
      refused(await call(ACTION, { ...input, dry_run: false }), "confirm: true");
      succeeded(await call(ACTION, { ...input, ...REAL }));
      expect(calls.at(-1)).toEqual(["server", ...argv, "--yes"]);
      expect(engine.writes().at(-1)!.path).toBe(path);
    }
    expect(engine.nodes[1]!.Spec.Availability).toBe("active");
    expect(engine.nodes[1]!.Spec.Labels).toEqual({});
  });

  // SPECSFY: SPEC-0114 AC-023 US-005 FR-009 NFR-004
  test("AC-023 a config vai num arquivo temporário 0600, apagado no fim, e nunca no argv", async () => {
    succeeded(await call(ACTION, { resource: "config", action: "create", name: "proxy_conf", content: CONFIG_TEXT }));
    succeeded(await call(ACTION, { resource: "config", action: "create", name: "proxy_conf", content: CONFIG_TEXT, ...REAL }));
    expect(seenFiles).toHaveLength(2);
    for (const seen of seenFiles) {
      expect(seen.text).toBe(CONFIG_TEXT);
      expect(seen.mode).toBe(0o600);
      expect(existsSync(seen.path)).toBe(false);
    }
    expect(calls.flat().join(" ")).not.toContain("mcp-config-0114");
    expect(Buffer.from(engine.writes().at(-1)!.body.Data, "base64").toString()).toBe(CONFIG_TEXT);
  });
});

describe("limites do Swarm no MCP", () => {
  // SPECSFY: SPEC-0114 AC-024 US-005 FR-009 NFR-002
  test("AC-024 esvaziar, pausar, promover, rebaixar, remover nó, trocar o token e segredo são recusados com o motivo, sem rodar nada", async () => {
    const cases: Array<Record<string, unknown>> = [
      { resource: "node", action: "availability", ref: "web-2", availability: "drain" },
      { resource: "node", action: "availability", ref: "web-2", availability: "pause" },
      { resource: "node", action: "promote", ref: "web-2" },
      { resource: "node", action: "demote", ref: "web-1" },
      { resource: "node", action: "remove", ref: "web-2" },
      { resource: "swarm", action: "rotate", role: "worker" },
      { resource: "secret", action: "create", name: "db_root" },
      { resource: "secret", action: "remove", ref: "db_password" },
      { resource: "config", action: "remove", ref: "nginx_conf" },
    ];
    for (const input of cases) {
      for (const extra of [{}, REAL]) {
        refused(await call(ACTION, { ...input, ...extra }), "a person", "CLI", "TUI", "web");
      }
    }
    expect(calls).toEqual([]);
    expect(engine.writes()).toEqual([]);
  });

  // SPECSFY: SPEC-0114 AC-024 US-005 FR-009 NFR-005
  test("AC-024 as duas tools não existem nas edições macos, windows e wsl", async () => {
    for (const edition of WITHOUT) {
      const names = (await (await connect(edition)).listTools()).tools.map((t) => t.name);
      expect(names, edition).not.toContain(READ);
      expect(names, edition).not.toContain(ACTION);
    }
    const unified = await connect(undefined);
    const answer = (await unified.callTool({ name: READ, arguments: { resource: "nodes", edition: "macos" } })) as unknown as Reply;
    refused(answer, "macos");
    expect(calls).toEqual([]);
  });

  // SPECSFY: SPEC-0114 AC-024 US-005 FR-009 NFR-005
  test("AC-024 a paridade tem cada command novo de docker nas quatro edições, com o lugar na CLI, na TUI, na web e no MCP ou o motivo", () => {
    const fresh = (edition: EditionId) => withEdition(edition, () => {
      const docker = root.subcommands!.find((s) => s.name === "docker")!;
      const out: string[] = [];
      const walk = (cmd: Command, prefix: string[]) => {
        const next = [...prefix, cmd.name];
        if (cmd.run) out.push(next.slice(1).join(" "));
        for (const sub of cmd.subcommands ?? []) walk(sub, next);
      };
      walk(docker, []);
      return out;
    });
    const commands = SWARM_SURFACES.map((s) => s.command).sort();
    expect(commands).toEqual(["config create", "config remove", "config show", "configs", "network create", "network show", "node availability", "node demote", "node label add", "node label remove", "node promote", "node remove", "node show", "nodes", "secret create", "secret remove", "secret show", "secrets", "swarm join", "swarm rotate", "volume create", "volume show"]);
    for (const edition of WITH) {
      expect(fresh(edition)).toEqual(expect.arrayContaining(commands));
      const places = swarmSurfaces(edition);
      expect(places.map((p) => p.command).sort()).toEqual(commands);
      for (const { command, surfaces } of places) {
        expect(surfaces.cli.at).toBe(`docker ${command}`);
        expect(surfaces.tui.at, command).toMatch(/^docker \[.+\]$/);
        expect(surfaces.web.at, command).toBeTruthy();
        expect(Boolean(surfaces.mcp.at) !== Boolean(surfaces.mcp.reason), command).toBe(true);
        if (surfaces.mcp.at) expect(surfaces.mcp.at).toMatch(/^docker_swarm(_action)? /);
      }
    }
    expect(swarmSurfaces("macos")).toEqual([]);
    const byCommand = Object.fromEntries(swarmSurfaces("server").map((p) => [p.command, p.surfaces.mcp]));
    expect(byCommand["node availability"]!.at).toBe("docker_swarm_action node availability active");
    expect(byCommand["swarm rotate"]!.reason).toMatch(/person/);
    expect(byCommand["secret create"]!.reason).toMatch(/person/);
  });

  // SPECSFY: SPEC-0114 AC-024 US-005 FR-008 NFR-005
  test("AC-024 a linha docker da paridade tem a tecla de DEC-009 e a rota ou a operação de cada command novo, e segredo e config com valor só pela rota", () => {
    const keys: Record<string, string> = { "node availability": "a", "node promote": "p", "node demote": "D", "node label add": "e", "node label remove": "e", "node remove": "x", "swarm join": "J", "swarm rotate": "r", "network create": "n", "volume create": "n", "secret create": "n", "config create": "n", "secret remove": "x", "config remove": "x" };
    for (const edition of WITH) {
      const docker = parityRows(edition).find((row) => row.tui === "docker")!;
      for (const surface of SWARM_SURFACES) {
        const path = ["docker", ...surface.command.split(" ")];
        if (keys[surface.command]) expect(surface.key, surface.command).toBe(keys[surface.command]!);
        if (surface.web.startsWith("GET ")) {
          expect(docker.actions.some((a) => a.route === surface.web && a.key === surface.key), surface.command).toBe(true);
          continue;
        }
        const action = docker.actions.find((a) => a.command?.join(" ") === path.join(" "))!;
        expect(action, surface.command).toBeDefined();
        expect(action.key).toBe(surface.key);
        if (surface.web === "operation") {
          expect(action.operation, surface.command).toBe(true);
          expect(webCommandAllowed(edition, [...path, "x1", ...(action.required ?? [])]), surface.command).toBe(true);
        } else {
          expect(action.operation, surface.command).toBeUndefined();
          expect(action.route).toBe(surface.web);
          expect(webCommandAllowed(edition, [...path, "x1", "--yes"]), surface.command).toBe(false);
        }
      }
    }
    expect(parityRows("macos")).toEqual([]);
  });
});
