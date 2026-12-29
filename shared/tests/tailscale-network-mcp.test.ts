/**
 * MCP of the one Tailscale credential (spec 0117, lot 2, AC-018, AC-024,
 * AC-025 and AC-032): `tailscale_network` reads the credential without its
 * value, the machines, one machine, the plan of the policy, the command of
 * the key and the record of the entry; `tailscale_network_action` only
 * approves a machine, with the plan first. Over stdio and over the real
 * service on HTTP, in the four editions with the `tailscale` command, and
 * nowhere else. The parity table places every new command in the CLI, the
 * TUI, the web and the MCP, or says why it is not there (DEC-008 to DEC-010).
 *
 * The commands run in this process over a fake Tailscale API and a fake local
 * client; nothing reaches the network or the real `tailscale`.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { EditionId } from "../core/app/edition";
import { commandShape } from "../core/cli/lookup";
import { HOME_VARIABLE } from "../core/config/paths";
import { buildServer, type Registrar } from "../core/mcp/server";
import { editionRoutes } from "../service/api/routes";
import { openServiceLog } from "../service/log";
import { rotateMcpUrl } from "../service/mcp-http/token";
import { registerServiceTools, type ServiceToolDeps } from "../service/mcp-http/tools";
import { Router } from "../service/router";
import { startService, type ServiceOptions } from "../service/server";
import * as parity from "../parity";
import { everythingStored, leaked, TailscaleLab } from "./fixtures/tailscale-network";
import { FakeLive, freePort } from "./fixtures/service-api";

const TOOLS = ["tailscale_network", "tailscale_network_action"];
const SERVICE: EditionId[] = ["remote", "server", "linux", "omarchy"];
const WITHOUT: EditionId[] = ["macos", "windows", "wsl"];
/** The commands of spec 0117, after `tailscale`. */
const COMMANDS = ["credential show", "credential connect", "credential remove", "network prepare", "enroll", "key create", "devices", "device show", "device approve", "device expiry", "device remove"];
/** Keys of the TUI (DEC-010). */
const KEYS: Record<string, string> = { "credential connect": "C", "credential remove": "X", enroll: "e", "device show": "enter", "device approve": "A", "device expiry": "V", "device remove": "R", "network prepare": "t", "key create": "N" };

type Row = Record<string, any>;
let lab: TailscaleLab | undefined;
let clients: Client[] = [];
let answers: string[] = [];
let stops: Array<() => Promise<void>> = [];
let home = "";
const savedHome = process.env[HOME_VARIABLE];

afterEach(async () => {
  for (const client of clients) await client.close();
  for (const stop of stops) await stop();
  lab?.restore();
  if (home) rmSync(home, { recursive: true, force: true });
  if (savedHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedHome;
  clients = [];
  stops = [];
  answers = [];
  lab = undefined;
  home = "";
});

/** A home of its own and the lab, with a stored credential. */
async function prepare(edition: EditionId = "linux"): Promise<TailscaleLab> {
  home = mkdtempSync(join(tmpdir(), "sv-ts-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  lab = new TailscaleLab().install();
  await lab.connect(edition);
  return lab;
}

/** The tools over stdio, whose commands run in this process. */
async function stdio(edition: EditionId = "linux"): Promise<Client> {
  if (!lab) await prepare(edition);
  const registrar = buildServer({ defaultEdition: edition, runCli: lab!.runCli });
  const client = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([registrar.server.connect(a), client.connect(b)]);
  clients.push(client);
  return client;
}

/** The real service with the MCP over HTTP, whose executor runs the same commands. */
async function http(edition: EditionId = "linux"): Promise<{ client: Client; db: () => unknown; log: () => string }> {
  if (!lab) await prepare(edition);
  const log = openServiceLog({ stdout: false });
  const handle = await startService({
    host: "127.0.0.1", port: freePort(), router: new Router(), handleSignals: false, collector: false, log,
    auth: { announce: () => {}, passwordParams: { memoryCost: 1024, timeCost: 1 } },
    api: { edition, live: new FakeLive(), executor: lab!.executor, dockerSocket: join(home, "docker.sock"), dockerEnabled: () => false },
    mcp: {},
  } as ServiceOptions);
  stops.push(() => handle.stop());
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(rotateMcpUrl(handle.url, handle.db).url)));
  clients.push(client);
  return { client, db: () => handle.db, log: () => readFileSync(log.path, "utf8") };
}

async function call(client: Client, name: string, input: Row): Promise<{ data: any; isError: boolean; text: string }> {
  const reply = (await client.callTool({ name, arguments: input })) as Row;
  const text = JSON.stringify(reply);
  answers.push(text);
  const content = reply.structuredContent as Row | undefined;
  return { data: content?.data, isError: reply.isError === true, text };
}

/** What the command answers with `--json`. */
async function command(edition: EditionId, argv: string[]): Promise<any> {
  return (await lab!.cli([edition, "tailscale", ...argv, "--json"])).envelope?.data;
}

async function names(registrar: Registrar): Promise<string[]> {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await registrar.server.connect(a);
  const client = new Client({ name: "list", version: "1.0.0" });
  await client.connect(b);
  const { tools } = await client.listTools();
  await client.close();
  return tools.map((t) => t.name);
}

describe("AC-024 MCP: lê e aprova", () => {
  // SPECSFY: SPEC-0117 US-007 FR-011 NFR-001 AC-024
  test("AC-024 tailscale_network devolve o mesmo que os commands, sem o valor", async () => {
    const client = await stdio();
    const pairs: Array<[Row, string[]]> = [
      [{ resource: "credential" }, ["credential", "show"]],
      [{ resource: "devices" }, ["devices"]],
      [{ resource: "device", device: "web-2" }, ["device", "show", "web-2"]],
      [{ resource: "policy" }, ["network", "prepare", "--dry-run"]],
      [{ resource: "key" }, ["key", "create", "--dry-run"]],
    ];
    for (const [input, argv] of pairs) {
      const r = await call(client, "tailscale_network", input);
      expect(r.isError, `${input.resource}: ${r.text}`).toBe(false);
      expect(r.data, input.resource).toEqual(await command("linux", argv));
    }
    const enroll = await call(client, "tailscale_network", { resource: "enroll" });
    expect(enroll.data).toMatchObject({ available: false });
    expect((await call(client, "tailscale_network", { resource: "device" })).isError).toBe(true);
    expect(lab!.changes()).toEqual([]);
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0117 US-007 FR-011 NFR-001 AC-024
  test("AC-024 aprovar sem confirm devolve o plano e nada é enviado; com confirm: true a máquina é aprovada", async () => {
    const client = await stdio();
    const planned = await call(client, "tailscale_network_action", { action: "approve", device: "web-2" });
    expect(planned.isError, planned.text).toBe(false);
    expect(planned.data).toMatchObject({ dryRun: true, device: "nWEB2API" });
    expect(lab!.changes()).toEqual([]);
    const done = await call(client, "tailscale_network_action", { action: "approve", device: "web-2", confirm: true });
    expect(done.isError, done.text).toBe(false);
    expect(done.data).toMatchObject({ changed: true, authorized: true });
    expect(lab!.changes().map((c) => `${c.method} ${c.path}`)).toEqual(["POST /api/v2/device/nWEB2API/authorized"]);
    expect(lab!.runs.at(-1)!.argv).toContain("--yes");
    // A machine already approved changes nothing.
    const again = await call(client, "tailscale_network_action", { action: "approve", device: "vps-01", confirm: true });
    expect(again.data).toMatchObject({ changed: false });
    // An argument that looks like an option is refused before the command.
    expect((await call(client, "tailscale_network_action", { action: "approve", device: "--yes" })).isError).toBe(true);
  });

  // SPECSFY: SPEC-0117 US-007 FR-011 NFR-001 AC-024
  test("AC-024 as duas tools existem por stdio e por HTTP nas quatro edições, e o HTTP responde o mesmo", async () => {
    for (const edition of SERVICE) {
      const plain = await names(buildServer({ defaultEdition: edition }));
      const overHttp = await names(buildServer({ defaultEdition: edition, dockerTools: "actions", extraTools: (r) => registerServiceTools(r, {} as ServiceToolDeps, { docker: true }) }));
      for (const tool of TOOLS) {
        expect(plain, `${edition} stdio`).toContain(tool);
        expect(overHttp, `${edition} http`).toContain(tool);
      }
    }
    const service = await http("linux");
    const devices = await call(service.client, "tailscale_network", { resource: "devices" });
    expect(devices.isError, devices.text).toBe(false);
    expect(devices.data).toEqual(await command("linux", ["devices"]));
    const planned = await call(service.client, "tailscale_network_action", { action: "approve", device: "web-2" });
    expect(planned.data).toMatchObject({ dryRun: true });
    const done = await call(service.client, "tailscale_network_action", { action: "approve", device: "web-2", confirm: true });
    expect(done.isError, done.text).toBe(false);
    expect(lab!.changes().map((c) => c.path)).toEqual(["/api/v2/device/nWEB2API/authorized"]);
    expect(leaked([everythingStored(home, service.db() as never, service.log()), ...answers].join("\n"))).toBeUndefined();
  }, 30_000);
});

describe("AC-025 MCP: o que não existe", () => {
  // SPECSFY: SPEC-0117 US-007 FR-011 NFR-005 AC-025
  test("AC-025 nenhuma tool recebe nem devolve credencial ou chave", async () => {
    const client = await stdio();
    const { tools } = await client.listTools();
    for (const tool of tools.filter((t) => t.name.startsWith("tailscale"))) {
      // No field takes a value: the names of every field, nested ones included.
      const fields: string[] = [];
      const walk = (schema: Row | undefined) => {
        for (const [name, inner] of Object.entries((schema?.properties ?? {}) as Row)) {
          fields.push(name.toLowerCase());
          walk(inner as Row);
        }
      };
      walk(tool.inputSchema as Row);
      for (const word of ["secret", "clientid", "client_id", "token", "authkey", "auth_key", "key", "value", "password"]) expect(fields.filter((f) => f.includes(word)), `${tool.name} ${word}`).toEqual([]);
    }
    const key = await call(client, "tailscale_network", { resource: "key" });
    expect(key.data.command).toMatch(/tailscale key create --reveal$/);
    expect(key.text).not.toContain("tskey-auth-");
    expect(lab!.calls.some((c) => c.method === "POST" && c.path.endsWith("/keys"))).toBe(false);
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0117 US-007 FR-011 NFR-005 AC-025
  test("AC-025 o MCP não grava a política, não entra, não remove máquina, não muda o vencimento e não remove a credencial", async () => {
    const client = await stdio();
    const { tools } = await client.listTools();
    const action = tools.find((t) => t.name === "tailscale_network_action")!;
    expect((action.inputSchema.properties as Row).action.enum).toEqual(["approve"]);
    for (const other of ["remove", "expiry", "prepare", "enroll", "connect", "key", "credential_remove"]) {
      expect((await call(client, "tailscale_network_action", { action: other, device: "web-2", confirm: true })).isError, other).toBe(true);
    }
    const resource = (tools.find((t) => t.name === "tailscale_network")!.inputSchema.properties as Row).resource.enum as string[];
    expect(resource.sort()).toEqual(["credential", "device", "devices", "enroll", "key", "policy"]);
    // The manager of spec 0049 does not reach the API commands either.
    const manage = (tools.find((t) => t.name === "tailscale_manage")!.inputSchema.properties as Row).operation;
    expect(JSON.stringify(manage)).not.toMatch(/enroll|credential|device_remove|prepare/);
    expect(lab!.changes()).toEqual([]);
    expect(lab!.runs.some((r) => r.argv.includes("enroll") || r.argv.includes("remove") || r.argv.includes("expiry") || (r.argv.includes("prepare") && !r.argv.includes("--dry-run")))).toBe(false);
  });

  // SPECSFY: SPEC-0117 US-007 FR-011 NFR-005 AC-025
  test("AC-025 a paridade lista as ações fora do MCP como exceções de DEC-009, com o motivo", () => {
    const surfaces = (parity as Row).tailscaleNetworkSurfaces?.("linux") as Array<{ command: string; surfaces: Row }> | undefined;
    expect(surfaces?.map((s) => s.command).sort()).toEqual([...COMMANDS].sort());
    const outside = ["credential connect", "credential remove", "network prepare", "enroll", "key create", "device expiry", "device remove"];
    for (const name of outside) {
      const row = surfaces!.find((s) => s.command === name)!;
      expect(row.surfaces.mcp.at, name).toBeUndefined();
      expect(row.surfaces.mcp.reason, name).toMatch(/DEC-00[89]/);
    }
    expect(surfaces!.find((s) => s.command === "device approve")!.surfaces.mcp.at).toBe("tailscale_network_action approve");
    for (const name of ["credential show", "devices", "device show"]) expect(surfaces!.find((s) => s.command === name)!.surfaces.mcp.at, name).toMatch(/^tailscale_network /);
  });
});

describe("AC-032 Edições sem o módulo completo", () => {
  // SPECSFY: SPEC-0117 US-007 FR-010 FR-014 NFR-005 AC-032
  test("AC-032 os commands novos existem nas quatro edições e não em macOS, Windows e WSL", () => {
    for (const edition of SERVICE) for (const name of COMMANDS) expect(commandShape(edition, ["tailscale", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
    for (const edition of WITHOUT) for (const name of COMMANDS) expect(commandShape(edition, ["tailscale", ...name.split(" ")]), `${edition} ${name}`).toBeUndefined();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-014 NFR-005 AC-032
  test("AC-032 as rotas e as tools novas não existem em macOS, Windows e WSL, e a leitura do módulo segue", async () => {
    const paths = (edition: EditionId) => editionRoutes(edition).map((r) => `${r.method} ${r.path}`);
    for (const edition of SERVICE) {
      expect(paths(edition)).toContain("POST /api/v1/tailscale/credential");
      expect(paths(edition)).toContain("GET /api/v1/tailscale/network");
    }
    for (const edition of WITHOUT) {
      expect(paths(edition).filter((p) => /tailscale\/(credential|network|enroll)/.test(p)), edition).toEqual([]);
      for (const tool of TOOLS) expect(await names(buildServer({ defaultEdition: edition })), edition).not.toContain(tool);
    }
    expect(paths("macos")).toContain("GET /api/v1/tailscale");
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-014 NFR-005 AC-032
  test("AC-032 a paridade cobre cada command novo com a rota, a tool e a tecla, nas quatro edições", () => {
    for (const edition of SERVICE) {
      const surfaces = (parity as Row).tailscaleNetworkSurfaces(edition) as Array<{ command: string; surfaces: Row }>;
      const row = parity.parityRows(edition).find((r) => r.tui === "tailscale")!;
      for (const name of COMMANDS) {
        const place = surfaces.find((s) => s.command === name)!;
        expect(place.surfaces.cli.at, name).toBe(`tailscale ${name}`);
        expect(place.surfaces.web.at ?? place.surfaces.web.reason, name).toBeTruthy();
        expect(place.surfaces.mcp.at ?? place.surfaces.mcp.reason, name).toBeTruthy();
        expect(place.surfaces.tui.at, name).toMatch(/^tailscale /);
        const action = row.actions.find((a) => a.command?.join(" ") === `tailscale ${name}`);
        expect(action, `${edition} ${name}`).toBeDefined();
        if (KEYS[name]) expect(action!.key, name).toBe(KEYS[name]);
      }
      expect(row.actions.find((a) => a.command?.join(" ") === "tailscale key create")!.terminalOnly).toBe(true);
      expect(row.actions.find((a) => a.command?.join(" ") === "tailscale credential connect")!.route).toBe("POST /api/v1/tailscale/credential");
      expect(parity.webOperations(edition).map((a) => a.command!.join(" ")).filter((c) => c.startsWith("tailscale ") && COMMANDS.includes(c.slice(10))).sort()).toEqual(["tailscale credential remove", "tailscale device approve", "tailscale device expiry", "tailscale device remove", "tailscale enroll", "tailscale network prepare"]);
    }
    for (const edition of WITHOUT) expect((parity as Row).tailscaleNetworkSurfaces(edition)).toEqual([]);
  });
});
