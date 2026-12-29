/**
 * MCP of managed SSH machines (spec 0118, batch 3: AC-029, AC-034, AC-035 and
 * AC-042): `machines` reads the list, one machine, public keys without private
 * key paths, and the last saved status; `machines_action` runs `status` (read
 * only, no confirmation) and `tailscale-install` (plan by default, runs only
 * with `confirm: true`). Both over stdio and over the real HTTP service on
 * 127.0.0.1, only in remote, server, linux and omarchy.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { EditionId } from "../core/app/edition.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { buildServer, type Registrar } from "../core/mcp/server.ts";
import { openServiceLog } from "../service/log.ts";
import { rotateMcpUrl } from "../service/mcp-http/token.ts";
import { registerServiceTools, type ServiceToolDeps } from "../service/mcp-http/tools.ts";
import { Router } from "../service/router.ts";
import { startService, type ServiceOptions } from "../service/server.ts";
import * as parity from "../parity.ts";
import { everythingStored, leaked, MachinesLab, SUDO_PASSWORD_SENTINEL } from "./fixtures/machines-service.ts";
import { FakeLive, freePort } from "./fixtures/service-api.ts";

const TOOLS = ["machines", "machines_action"];
const SERVICE: EditionId[] = ["remote", "server", "linux", "omarchy"];
const WITHOUT: EditionId[] = ["macos", "windows", "wsl"];
const COMMANDS = [
  "list", "show", "add", "edit", "remove", "import", "trust", "status",
  "keys list", "keys create", "keys install", "keys remove",
  "tailscale install", "tailscale use-address",
  // Spec 0119: the daily actions, with their own test in machines-actions-mcp.test.ts.
  "ssh", "run", "update", "reboot", "remote-init", "ansible-inventory", "runs",
];
/** TUI keys defined in DEC-010. */
const KEYS: Record<string, string> = {
  show: "enter",
  add: "n",
  import: "i",
  edit: "e",
  remove: "R",
  trust: "c",
  status: "u",
  "tailscale install": "t",
  "tailscale use-address": "w",
  "keys install": "k",
  "keys create": "n",
  "keys remove": "X",
};

type Row = Record<string, any>;
let lab: MachinesLab | undefined;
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

async function prepare(): Promise<MachinesLab> {
  home = mkdtempSync(join(tmpdir(), "sv-ma3-mcp-"));
  const svHome = join(home, ".setupvibe");
  lab = new MachinesLab().install(svHome);
  lab.seed();
  return lab;
}

async function stdio(edition: EditionId = "linux"): Promise<Client> {
  if (!lab) await prepare();
  const registrar = buildServer({ defaultEdition: edition, runCli: lab!.runCli });
  const client = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([registrar.server.connect(a), client.connect(b)]);
  clients.push(client);
  return client;
}

async function http(edition: EditionId = "linux"): Promise<{ client: Client; db: () => unknown; log: () => string }> {
  if (!lab) await prepare();
  const log = openServiceLog({ stdout: false });
  const handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router: new Router(),
    handleSignals: false,
    collector: false,
    log,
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

async function call(client: Client, name: string, input: Row): Promise<{ data: any; content: Row | undefined; isError: boolean; text: string }> {
  const reply = (await client.callTool({ name, arguments: input })) as Row;
  const text = JSON.stringify(reply);
  answers.push(text);
  const content = reply.structuredContent as Row | undefined;
  return { data: content?.data, content, isError: reply.isError === true, text };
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

describe("AC-034 MCP: lê e instala o Tailscale", () => {
  // SPECSFY: SPEC-0118 US-009 FR-017 NFR-006 AC-034
  test("AC-034 tool machines lê lista, detalhe, chaves públicas sem caminho de privada e último estado", async () => {
    const client = await stdio();
    const list = await call(client, "machines", { resource: "list" });
    expect(list.isError, list.text).toBe(false);
    expect(list.data.machines.map((m: Row) => m.name)).toContain("web-1");

    const show = await call(client, "machines", { resource: "show", name: "web-1" });
    expect(show.isError, show.text).toBe(false);
    expect(show.data.machine.name).toBe("web-1");
    expect(show.data.machine.links.length).toBeGreaterThan(0);

    const keys = await call(client, "machines", { resource: "keys" });
    expect(keys.isError, keys.text).toBe(false);
    expect(keys.data.keys.length).toBeGreaterThan(0);
    for (const k of keys.data.keys as Row[]) {
      expect("privatePath" in k).toBe(false);
      expect(k.publicPath).toBeTruthy();
      expect(k.fingerprint).toBeTruthy();
    }

    const status = await call(client, "machines", { resource: "status", name: "web-1" });
    expect(status.isError, status.text).toBe(false);
    expect(status.data).toMatchObject({ machine: "web-1", lastState: null, lastCheckedAt: null });

    // Validation rejects -, space, newline and control characters
    for (const bad of ["-evil", "bad name", "bad\nname", "bad\u0007name"]) {
      expect((await call(client, "machines", { resource: "show", name: bad })).isError, bad).toBe(true);
    }
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0118 US-009 FR-017 NFR-006 AC-034
  test("AC-034 machines_action status lê de novo sem confirmação e tailscale-install exige confirm: true", async () => {
    const client = await stdio();
    // status runs immediately without confirm
    const live = await call(client, "machines_action", { action: "status", names: ["web-1"] });
    expect(live.isError, live.text).toBe(false);
    expect(live.data.machines[0]).toMatchObject({ machine: "web-1", status: "up" });

    // tailscale-install defaults to plan (dryRun) and creates no key
    const planned = await call(client, "machines_action", { action: "tailscale-install", names: ["web-1"] });
    expect(planned.isError, planned.text).toBe(false);
    expect(planned.content?.dryRun).toBe(true);
    expect(planned.data.applied).toBe(false);
    expect(lab!.tailscale.created).toEqual([]);

    // with confirm: true, installs and connects
    const installed = await call(client, "machines_action", { action: "tailscale-install", names: ["web-1"], confirm: true });
    expect(installed.isError, installed.text).toBe(false);
    expect(installed.content?.dryRun).toBe(false);
    expect(installed.data.results[0]).toMatchObject({ machine: "web-1", status: "connected" });
    expect(lab!.tailscale.created.length).toBe(1);
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0118 US-009 FR-017 NFR-006 AC-034
  test("AC-034 as duas tools funcionam por stdio e por HTTP no serviço real", async () => {
    for (const edition of SERVICE) {
      const plain = await names(buildServer({ defaultEdition: edition }));
      const overHttp = await names(buildServer({ defaultEdition: edition, dockerTools: "actions", extraTools: (r) => registerServiceTools(r, {} as ServiceToolDeps, { docker: true }) }));
      for (const tool of TOOLS) {
        expect(plain, `${edition} stdio`).toContain(tool);
        expect(overHttp, `${edition} http`).toContain(tool);
      }
    }
    const service = await http("linux");
    const list = await call(service.client, "machines", { resource: "list" });
    expect(list.isError, list.text).toBe(false);
    expect(list.data.machines.map((m: Row) => m.name)).toContain("web-1");

    const planned = await call(service.client, "machines_action", { action: "tailscale-install", names: ["web-1"] });
    expect(planned.isError, planned.text).toBe(false);
    expect(planned.content?.dryRun).toBe(true);

    const installed = await call(service.client, "machines_action", { action: "tailscale-install", names: ["web-1"], confirm: true });
    expect(installed.isError, installed.text).toBe(false);
    expect(installed.data.results[0]).toMatchObject({ machine: "web-1", status: "connected" });
    expect(leaked([everythingStored(home, service.db() as never, service.log()), ...answers].join("\n"))).toBeUndefined();
  }, 30_000);
});

describe("AC-029 MCP: sudo com senha recusado", () => {
  // SPECSFY: SPEC-0118 US-007 FR-013 FR-016 FR-017 AC-029
  test("AC-029 machines_action devolve máquina com sudo recusada com o command da CLI e não aceita senha", async () => {
    const client = await stdio();
    const res = await call(client, "machines_action", { action: "tailscale-install", names: ["web-1", "web-sudo"], confirm: true });
    expect(res.data?.results).toBeDefined();
    const results = res.data.results as Row[];
    expect(results.find((r) => r.machine === "web-1")?.status).toBe("connected");
    const refused = results.find((r) => r.machine === "web-sudo")!;
    expect(refused.status).toBe("refused");
    expect(refused.reason).toBe("sudo");
    expect(String(refused.hint)).toContain("machines tailscale install web-sudo");

    // Any password/sudo field is rejected by strict schema
    for (const field of ["password", "sudo_password", "sudo_secret", "private_key", "passphrase"]) {
      const rejected = await call(client, "machines_action", { action: "tailscale-install", names: ["web-1"], [field]: SUDO_PASSWORD_SENTINEL });
      expect(rejected.isError, field).toBe(true);
    }
    expect(leaked(answers.join("\n"))).toBeUndefined();
  });
});

describe("AC-035 MCP: o que não existe", () => {
  // SPECSFY: SPEC-0118 US-009 FR-017 NFR-003 AC-035
  test("AC-035 nenhum campo aceita senha, chave ou comando livre, e só existem status, tailscale-install e o update da spec 0119", async () => {
    const client = await stdio();
    const { tools } = await client.listTools();
    for (const tool of tools.filter((t) => TOOLS.includes(t.name))) {
      const fields: string[] = [];
      const walk = (schema: Row | undefined) => {
        for (const [name, inner] of Object.entries((schema?.properties ?? {}) as Row)) {
          fields.push(name.toLowerCase());
          walk(inner as Row);
        }
      };
      walk(tool.inputSchema as Row);
      for (const forbidden of ["password", "sudo", "secret", "token", "key", "passphrase", "command", "cmd", "shell", "script", "fingerprint", "ignore", "force"]) {
        expect(fields.filter((f) => f.includes(forbidden)), `${tool.name} ${forbidden}`).toEqual([]);
      }
    }
    const actionTool = tools.find((t) => t.name === "machines_action")!;
    // Spec 0119 adds update (DEC-008); machines-actions-mcp.test.ts covers it.
    expect(((actionTool.inputSchema.properties as Row).action.enum as string[]).sort()).toEqual(["status", "tailscale-install", "update"]);

    for (const disallowed of ["add", "edit", "remove", "import", "trust", "keys-create", "keys-install", "keys-remove", "use-address", "exec", "reboot", "terminal"]) {
      expect((await call(client, "machines_action", { action: disallowed, names: ["web-1"], confirm: true })).isError, disallowed).toBe(true);
    }
  });

  // SPECSFY: SPEC-0118 US-009 FR-017 NFR-003 AC-035
  test("AC-035 identidade desconhecida e identidade trocada são recusadas no MCP sem alterar known_hosts", async () => {
    const client = await stdio();
    const khBefore = readFileSync(lab!.knownHosts, "utf8");

    const unknownStatus = await call(client, "machines_action", { action: "status", names: ["web-untrusted"] });
    expect(unknownStatus.data.machines[0]).toMatchObject({ machine: "web-untrusted", status: "refused", reason: "identity-unknown" });
    expect(String(unknownStatus.data.machines[0].hint)).toContain("machines trust");

    const unknownInstall = await call(client, "machines_action", { action: "tailscale-install", names: ["web-untrusted"], confirm: true });
    expect(unknownInstall.data.plan.machines[0]).toMatchObject({ machine: "web-untrusted", action: "refuse", reason: "identity-unknown" });

    const changedStatus = await call(client, "machines_action", { action: "status", names: ["web-changed"] });
    expect(changedStatus.data.machines[0]).toMatchObject({ machine: "web-changed", status: "refused", reason: "identity-changed" });
    expect(readFileSync(lab!.knownHosts, "utf8")).toBe(khBefore);
  });

  // SPECSFY: SPEC-0118 US-009 FR-017 NFR-003 AC-035
  test("AC-035 a paridade declara todas as ausências no MCP como exceções de DEC-008/DEC-009 e registra as teclas de DEC-010", () => {
    for (const edition of SERVICE) {
      const surfaces = (parity as Row).machinesSurfaces?.(edition) as Array<{ command: string; surfaces: Row }> | undefined;
      expect(surfaces?.map((s) => s.command).sort()).toEqual([...COMMANDS].sort());

      const outsideMcp = ["add", "edit", "remove", "import", "trust", "keys create", "keys install", "keys remove", "tailscale use-address"];
      for (const name of outsideMcp) {
        const row = surfaces!.find((s) => s.command === name)!;
        expect(row.surfaces.mcp.at, name).toBeUndefined();
        expect(row.surfaces.mcp.reason, name).toMatch(/DEC-00[89]/);
      }
      expect(surfaces!.find((s) => s.command === "list")!.surfaces.mcp.at).toBe("machines list");
      expect(surfaces!.find((s) => s.command === "show")!.surfaces.mcp.at).toBe("machines show");
      expect(surfaces!.find((s) => s.command === "keys list")!.surfaces.mcp.at).toBe("machines keys");
      expect(surfaces!.find((s) => s.command === "status")!.surfaces.mcp.at).toBe("machines_action status");
      expect(surfaces!.find((s) => s.command === "tailscale install")!.surfaces.mcp.at).toBe("machines_action tailscale-install");

      const parityRow = parity.parityRows(edition).find((r) => r.tui === "machines")!;
      expect(parityRow).toBeDefined();
      expect(parityRow.web).toBe("/machines");
      for (const [cmd, key] of Object.entries(KEYS)) {
        const action = parityRow.actions.find((a) => a.command?.join(" ") === `machines ${cmd}`);
        expect(action, `${edition} machines ${cmd}`).toBeDefined();
        expect(action!.key, cmd).toBe(key);
      }
      expect(parityRow.actions.find((a) => a.command?.join(" ") === "machines keys create")!.terminalOnly).toBe(true);
    }
    for (const edition of WITHOUT) {
      expect((parity as Row).machinesSurfaces?.(edition)).toEqual([]);
    }
  });
});

describe("AC-042 Edições sem o módulo no MCP", () => {
  // SPECSFY: SPEC-0118 US-009 FR-016 FR-019 FR-020 NFR-006 AC-042
  test("AC-042 as quatro edições registram machines e machines_action, e macOS, Windows e WSL não", async () => {
    for (const edition of SERVICE) {
      const registered = await names(buildServer({ defaultEdition: edition }));
      for (const tool of TOOLS) {
        expect(registered, edition).toContain(tool);
      }
    }
    for (const edition of WITHOUT) {
      const registered = await names(buildServer({ defaultEdition: edition }));
      for (const tool of TOOLS) {
        expect(registered, edition).not.toContain(tool);
      }
    }
  });
});
