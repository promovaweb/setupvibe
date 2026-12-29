/**
 * MCP of the machine actions (spec 0119, batch 2: AC-025 and AC-026, with
 * the MCP scenarios of AC-003 and AC-007): `machines_action` gains only
 * `update` (plan by default, runs with `confirm: true`) and `machines` gains
 * `view: runs`, the history with machine and time filters. No terminal,
 * command, reboot, remote init or inventory (DEC-008).
 *
 * Over stdio with the lab, over the real HTTP service on 127.0.0.1 and over
 * the real binary (`bun main.ts server mcp`) on a temporary SETUPVIBE_HOME and
 * HOME, only on reads and refusals that never open SSH.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ACTOR_ENV_VARIABLE } from "../ansible/playbooks.ts";
import type { EditionId } from "../core/app/edition.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { buildServer } from "../core/mcp/server.ts";
import { recordMachineRun } from "../machines/runs.ts";
import { addMachine } from "../machines/store.ts";
import type { CliRun } from "./../mcp/tools.ts";
import * as parity from "../parity.ts";
import { openServiceLog } from "../service/log.ts";
import { rotateMcpUrl } from "../service/mcp-http/token.ts";
import { Router } from "../service/router.ts";
import { startService, type ServiceOptions } from "../service/server.ts";
import { ActionsLab, FULL_OUTPUT_SENTINEL } from "./fixtures/machines-actions-lab.ts";
import { everythingStored, leaked, SUDO_PASSWORD_SENTINEL } from "./fixtures/machines-service.ts";
import { FakeLive, freePort } from "./fixtures/service-api.ts";

const SERVICE: EditionId[] = ["remote", "server", "linux", "omarchy"];
const repo = join(import.meta.dir, "..", "..");

type Row = Record<string, any>;
let lab: ActionsLab | undefined;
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

function prepare(): ActionsLab {
  home = mkdtempSync(join(tmpdir(), "sv-mb2-mcp-"));
  lab = new ActionsLab().install(join(home, ".setupvibe"));
  lab.seed();
  return lab;
}

/** The stdio runner of the MCP over the lab, with the actor the real one sets (`runCliJson`). */
function mcpRunCli(l: ActionsLab) {
  return async (args: string[]): Promise<CliRun> => {
    const saved = process.env[ACTOR_ENV_VARIABLE];
    process.env[ACTOR_ENV_VARIABLE] = "mcp";
    try {
      return await l.runCli(args);
    } finally {
      if (saved === undefined) delete process.env[ACTOR_ENV_VARIABLE];
      else process.env[ACTOR_ENV_VARIABLE] = saved;
    }
  };
}

async function stdio(edition: EditionId = "server"): Promise<Client> {
  if (!lab) prepare();
  const registrar = buildServer({ defaultEdition: edition, runCli: mcpRunCli(lab!) });
  const client = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([registrar.server.connect(a), client.connect(b)]);
  clients.push(client);
  return client;
}

async function http(edition: EditionId = "server"): Promise<{ client: Client; db: () => unknown; log: () => string }> {
  if (!lab) prepare();
  const log = openServiceLog({ stdout: false });
  const handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router: new Router(),
    handleSignals: false,
    collector: false,
    log,
    auth: { announce: () => {}, passwordParams: { memoryCost: 1024, timeCost: 1 } },
    api: { edition, live: new FakeLive(), executor: lab!.actorExecutor, dockerSocket: join(home, "docker.sock"), dockerEnabled: () => false },
    mcp: {},
  } as ServiceOptions);
  stops.push(() => handle.stop());
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(rotateMcpUrl(handle.url, handle.db).url)));
  clients.push(client);
  return { client, db: () => handle.db, log: () => readFileSync(log.path, "utf8") };
}

async function call(client: Client, name: string, input: Row): Promise<{ data: any; content: Row | undefined; isError: boolean; text: string }> {
  const reply = (await client.callTool({ name, arguments: input })) as Row;
  const text = JSON.stringify(reply);
  answers.push(text);
  const content = reply.structuredContent as Row | undefined;
  return { data: content?.data, content, isError: reply.isError === true, text };
}

const aptSent = () => lab!.sshRequests.filter((c) => (c.stdin ?? "").includes("DPkg::Lock::Timeout=600 update"));

describe("AC-025 MCP atualiza com confirm", () => {
  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-006 AC-025
  test("AC-025 machines_action update devolve o plano por padrão, sem mandar o apt-get", async () => {
    const client = await stdio();
    const planned = await call(client, "machines_action", { action: "update", names: ["web-1"] });
    expect(planned.isError, planned.text).toBe(false);
    expect(planned.content?.dryRun).toBe(true);
    expect(planned.data.applied).toBe(false);
    expect(planned.data.plan.machines[0]).toMatchObject({ machine: "web-1", action: "update", sudo: "nopasswd" });
    expect(aptSent()).toEqual([]);
    const byTag = await call(client, "machines_action", { action: "update", tag: "app" });
    expect(byTag.data.plan.machines.map((m: Row) => m.machine)).toEqual(["app-2"]);
    expect(aptSent()).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-006 AC-025
  test("AC-025 com confirm: true a atualização roda, traz cada máquina e o registro sai com origem mcp", async () => {
    const client = await stdio();
    const done = await call(client, "machines_action", { action: "update", names: ["web-1", "app-2"], confirm: true });
    expect(done.isError, done.text).toBe(false);
    expect(done.content?.dryRun).toBe(false);
    expect((done.data.results as Row[]).map((r) => `${r.machine}:${r.state}:${r.upgraded}`).sort()).toEqual(["app-2:ok:3", "web-1:ok:3"]);
    expect(aptSent().length).toBe(2);
    const runs = await call(client, "machines", { view: "runs" });
    expect(runs.isError, runs.text).toBe(false);
    expect((runs.data.runs as Row[]).map((r) => `${r.machine}:${r.action}:${r.origin}`).sort()).toEqual(["app-2:update:mcp", "web-1:update:mcp"]);
    expect(done.text).not.toContain(FULL_OUTPUT_SENTINEL);
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-006 AC-025
  test("AC-025 machines lê o histórico com view: runs, filtro de máquina e de tempo, por stdio e por HTTP no serviço real", async () => {
    const client = await stdio();
    await call(client, "machines_action", { action: "update", names: ["web-1", "app-2"], confirm: true });
    const one = await call(client, "machines", { view: "runs", machine: "web-1" });
    expect((one.data.runs as Row[]).map((r) => r.machine)).toEqual(["web-1"]);
    const recent = await call(client, "machines", { view: "runs", since: "2026-12-29T00:00:00.000Z" });
    expect(recent.data.runs.length).toBe(2);
    const future = await call(client, "machines", { view: "runs", since: "2027-01-01T00:00:00.000Z" });
    expect(future.data.runs).toEqual([]);
    for (const bad of [{ since: "yesterday" }, { machine: "-oProxy" }, { limit: 0 }, { view: "logs" }, { view: "runs", resource: "list" }]) {
      expect((await call(client, "machines", { view: "runs", ...bad })).isError, JSON.stringify(bad)).toBe(true);
    }

    const service = await http("server");
    const overHttp = await call(service.client, "machines", { view: "runs", machine: "app-2" });
    expect(overHttp.isError, overHttp.text).toBe(false);
    expect((overHttp.data.runs as Row[]).map((r) => r.machine)).toEqual(["app-2"]);
    const planned = await call(service.client, "machines_action", { action: "update", names: ["app-2"] });
    expect(planned.content?.dryRun).toBe(true);
    const ran = await call(service.client, "machines_action", { action: "update", names: ["app-2"], confirm: true });
    expect(ran.isError, ran.text).toBe(false);
    const after = await call(service.client, "machines", { view: "runs", machine: "app-2" });
    expect((after.data.runs as Row[]).map((r) => r.origin)).toEqual(["mcp", "mcp"]);
    const stored = everythingStored(home, service.db() as never, service.log());
    expect(leaked([stored, ...answers].join("\n"))).toBeUndefined();
    expect(stored).not.toContain(FULL_OUTPUT_SENTINEL);
  }, 30_000);
});

describe("AC-026 MCP: o que não existe", () => {
  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-003 AC-026
  test("AC-026 o MCP não tem terminal, comando, reiniciar, remote init nem inventário, e nenhum campo aceita segredo ou comando", async () => {
    const client = await stdio();
    const { tools } = await client.listTools();
    const action = tools.find((t) => t.name === "machines_action")!;
    expect(((action.inputSchema.properties as Row).action.enum as string[]).sort()).toEqual(["status", "tailscale-install", "update"]);
    const read = tools.find((t) => t.name === "machines")!;
    expect((read.inputSchema.properties as Row).view.enum).toEqual(["runs"]);
    for (const tool of tools.filter((t) => t.name === "machines" || t.name === "machines_action")) {
      const fields = Object.keys((tool.inputSchema.properties ?? {}) as Row).map((f) => f.toLowerCase());
      for (const forbidden of ["password", "sudo", "secret", "key", "command", "cmd", "shell", "script", "timeout", "user", "wait", "project"]) {
        expect(fields.filter((f) => f.includes(forbidden)), `${tool.name} ${forbidden}`).toEqual([]);
      }
    }
    for (const disallowed of ["ssh", "terminal", "run", "exec", "command", "reboot", "remote-init", "remote init", "ansible-inventory", "inventory", "runs"]) {
      const r = await call(client, "machines_action", { action: disallowed, names: ["app-2"], confirm: true });
      expect(r.isError, disallowed).toBe(true);
    }
    expect(lab!.runs).toEqual([]);
    expect(lab!.sshRequests).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-003 AC-026
  test("AC-026 a paridade lista as ausências no MCP como exceções de DEC-008 e o update e o histórico como tools", () => {
    for (const edition of SERVICE) {
      const surfaces = parity.machinesSurfaces(edition);
      for (const name of ["ssh", "run", "reboot", "remote-init", "ansible-inventory"]) {
        const row = surfaces.find((s) => s.command === name)!;
        expect(row, `${edition} ${name}`).toBeDefined();
        expect(row.surfaces.mcp.at, name).toBeUndefined();
        expect(row.surfaces.mcp.reason, name).toMatch(/DEC-008/);
      }
      expect(surfaces.find((s) => s.command === "update")!.surfaces.mcp.at).toBe("machines_action update");
      expect(surfaces.find((s) => s.command === "runs")!.surfaces.mcp.at).toBe("machines view runs");
      expect(surfaces.find((s) => s.command === "runs")!.surfaces.web.at).toBe("GET /api/v1/machines/runs");
      expect(surfaces.find((s) => s.command === "update")!.surfaces.web.at).toBe("operation machines update");
    }
    for (const edition of ["macos", "windows", "wsl"] as EditionId[]) expect(parity.machinesSurfaces(edition)).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-003 AC-026
  test("AC-026 a atualização pelo MCP recusa a máquina que pede a senha do sudo, com o command da CLI, e não aceita senha", async () => {
    const client = await stdio();
    const res = await call(client, "machines_action", { action: "update", names: ["web-1", "web-sudo"], confirm: true });
    const results = res.data.results as Row[];
    expect(results.find((r) => r.machine === "web-1")?.state).toBe("ok");
    const refused = results.find((r) => r.machine === "web-sudo")!;
    expect(refused).toMatchObject({ state: "refused", reason: "sudo" });
    expect(String(refused.hint)).toContain("setupvibe server machines update web-sudo");
    expect(aptSent().length).toBe(1);
    for (const field of ["password", "sudo_password", "sudo_secret", "stdin_secret", "private_key"]) {
      const rejected = await call(client, "machines_action", { action: "update", names: ["web-sudo"], confirm: true, [field]: SUDO_PASSWORD_SENTINEL });
      expect(rejected.isError, field).toBe(true);
    }
    expect(aptSent().length).toBe(1);
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0119 US-008 FR-010 NFR-003 AC-026
  test("AC-026 o binário real pelo stdio lê o histórico e recusa máquina sem identidade confirmada, sem abrir SSH", async () => {
    home = mkdtempSync(join(tmpdir(), "sv-mb2-real-"));
    const svHome = join(home, ".setupvibe");
    process.env[HOME_VARIABLE] = svHome;
    addMachine({ name: "far-1", address: "192.0.2.10", user: "deploy" }, { home });
    recordMachineRun({ machine: "far-1", action: "update", origin: "web", startedAt: "2026-12-29T10:00:00.000Z", finishedAt: "2026-12-29T10:00:05.000Z", code: 0, state: "ok", summary: "Upgraded 2 package(s)." });
    const client = new Client({ name: "real", version: "1.0.0" });
    const env = { ...(process.env as Record<string, string>), HOME: home, [HOME_VARIABLE]: svHome };
    delete env[ACTOR_ENV_VARIABLE];
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(repo, "main.ts"), "server", "mcp"], env, stderr: "pipe" }));
    clients.push(client);
    const runs = await call(client, "machines", { view: "runs", machine: "far-1" });
    expect(runs.isError, runs.text).toBe(false);
    expect((runs.data.runs as Row[]).map((r) => `${r.machine}:${r.origin}`)).toEqual(["far-1:web"]);
    const refused = await call(client, "machines_action", { action: "update", names: ["far-1"], confirm: true });
    expect(refused.data.plan.machines[0]).toMatchObject({ machine: "far-1", action: "refuse", reason: "identity-unknown" });
    expect(refused.data.applied).toBe(false);
    const { tools } = await client.listTools();
    expect(((tools.find((t) => t.name === "machines_action")!.inputSchema.properties as Row).action.enum as string[]).sort()).toEqual(["status", "tailscale-install", "update"]);
  }, 60_000);
});
