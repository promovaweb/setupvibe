/**
 * API of the machine actions (spec 0119, batch 2: AC-003, AC-007, AC-023,
 * AC-024 and AC-032).
 *
 * Starts the real HTTP service on 127.0.0.1 on a free port with an isolated
 * SETUPVIBE_HOME and the lab of `fixtures/machines-actions-lab.ts`: fake SSH,
 * fake Swarm, fake boot id, fake `ansible-inventory` and fake clock. One case
 * runs the real binary (`bun main.ts`) through the spawn executor of the
 * service, only on reads and refusals that never open SSH. Nothing touches
 * the network, the real `ssh`, `~/.ssh`, the vault or `~/.setupvibe`.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { EditionId } from "../core/app/edition.ts";
import { commandShape } from "../core/cli/lookup.ts";
import { GLOBAL_KEY_HINTS } from "../core/tui/keys.ts";
import { recordMachineRun } from "../machines/runs.ts";
import { addMachine } from "../machines/store.ts";
import * as parity from "../parity.ts";
import { operationCatalog } from "../service/api/operations/catalog.ts";
import { createSpawnExecutor } from "../service/api/operations/runner.ts";
import { editionRoutes } from "../service/api/routes.ts";
import { ActionsLab, FAKE_KEY_SECRET, FULL_OUTPUT_SENTINEL, swarmNode } from "./fixtures/machines-actions-lab.ts";
import { everythingStored, leaked, PRIVATE_KEY_SENTINEL, SUDO_PASSWORD_SENTINEL } from "./fixtures/machines-service.ts";
import { startApiFixture, type ApiFixture, type Reply } from "./fixtures/service-api.ts";

const repo = join(import.meta.dir, "..", "..");
const SERVICE_EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];
const WITHOUT_EDITIONS: EditionId[] = ["macos", "windows", "wsl"];
const NEW_COMMANDS = ["ssh", "run", "update", "reboot", "remote-init", "ansible-inventory", "runs"];
/** TUI keys of DEC-010 (spec 0119). */
const NEW_KEYS: Record<string, string> = { ssh: "s", run: "x", update: "U", reboot: "B", "remote-init": "I", "ansible-inventory": "G", runs: "h" };

type Row = Record<string, any>;
let fx: ApiFixture | undefined;
let lab: ActionsLab | undefined;
let answers: string[] = [];

afterEach(async () => {
  await fx?.stop();
  lab?.restore();
  fx = lab = undefined;
  answers = [];
});

async function start(options: { edition?: EditionId; executor?: "lab" | "real" } = {}) {
  lab = new ActionsLab();
  const real = createSpawnExecutor(() => [process.execPath, join(repo, "main.ts")]);
  fx = await startApiFixture({ edition: options.edition ?? "server", executor: options.executor === "real" ? real : lab.actorExecutor });
  lab.install();
  if (options.executor !== "real") lab.seed();
  return { fx, lab };
}

async function call(method: string, path: string, init?: Parameters<ApiFixture["call"]>[2]): Promise<Reply> {
  const reply = await fx!.call(method, path, init);
  answers.push(reply.text);
  return reply;
}

async function command(argv: string[]): Promise<any> {
  const r = await lab!.cli(["server", "machines", ...argv, "--json"]);
  return r.envelope?.data;
}

/** No password, key, Tailscale secret or full command output anywhere: answers, service DB, log, home and argv. */
function noLeak(): void {
  const everything = [
    everythingStored(fx!.home, fx!.db, fx!.log()),
    ...answers,
    JSON.stringify(lab!.runs.map((r) => r.argv)),
    JSON.stringify(lab!.sshRequests.map((c) => c.argv)),
  ].join("\n");
  expect(leaked(everything)).toBeUndefined();
  expect(everything).not.toContain(FULL_OUTPUT_SENTINEL);
  expect(everything).not.toContain(FAKE_KEY_SECRET);
}

const plan = (body: Record<string, unknown>, auth: "session" | "key" = "session") => call("POST", "/api/v1/operations", { body: { ...body, dry_run: true }, auth });

async function operate(body: Record<string, unknown>, auth: "session" | "key" = "session"): Promise<any> {
  const planned = await plan(body, auth);
  expect(planned.status, planned.text).toBe(201);
  expect(planned.json.data.status, planned.text).toBe("planned");
  const started = await call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planned.json.data.id }, auth });
  expect(started.status, started.text).toBe(202);
  for (;;) {
    const read = await call("GET", `/api/v1/operations/${started.json.data.id}`, { auth });
    if (read.json?.data?.status !== "running") return read.json.data;
    await Bun.sleep(5);
  }
}

/** Ways of naming a terminal command that must never reach it. */
function disguises(word: "ssh" | "run"): Array<Record<string, unknown>> {
  return [
    { command: ["machines", word], args: ["web-1"] },
    { command: ["machines", word], args: ["web-1", "--", "id"] },
    { command: ["machines", word], args: ["web-1"], options: { command: "id" } },
    { command: ["machines", word], args: ["--all"] },
    { command: ["machines", word.toUpperCase()], args: ["web-1"] },
    { command: ["Machines", word], args: ["web-1"] },
    { command: [`machines ${word}`], args: ["web-1"] },
    { command: ["machines", ` ${word}`], args: ["web-1"] },
    { command: ["machines", `${word} `], args: ["web-1"] },
    { command: ["machines", word, "--"], args: ["web-1"] },
  ];
}

describe("AC-003 Terminal fora da web e do MCP", () => {
  // SPECSFY: SPEC-0119 US-001 FR-001 FR-011 NFR-007 AC-003
  test("AC-003 machines ssh é recusado no catálogo, com sessão e com chave, com a indicação da CLI", async () => {
    await start();
    for (const auth of ["session", "key"] as const) {
      for (const body of disguises("ssh")) {
        const r = await plan(body, auth);
        expect([400, 403], `${auth} ${JSON.stringify(body)}: ${r.text}`).toContain(r.status);
      }
      const plain = await plan({ command: ["machines", "ssh"], args: ["web-1"] }, auth);
      expect(plain.json.error.message, plain.text).toContain("machines ssh");
      expect(plain.json.error.message).toMatch(/terminal|CLI/);
    }
    expect(lab!.runs).toEqual([]);
    expect(lab!.sshRequests).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 FR-011 NFR-007 AC-003
  test("AC-003 o detalhe da máquina traz o command do terminal e a paridade diz por que a web não abre terminal", async () => {
    await start();
    const shown = await call("GET", "/api/v1/machines/web-1");
    expect(shown.status, shown.text).toBe(200);
    expect(shown.json.data.terminal).toBe("setupvibe server machines ssh web-1");
    expect(shown.json.data).toEqual(await command(["show", "web-1"]));
    const surfaces = parity.machinesSurfaces("server");
    const ssh = surfaces.find((s) => s.command === "ssh")!;
    expect(ssh.surfaces.web.at).toBeUndefined();
    expect(ssh.surfaces.web.reason).toMatch(/DEC-009/);
    expect(ssh.surfaces.mcp.reason).toMatch(/DEC-008/);
    expect(ssh.surfaces.tui.at).toBe("machines List [s]");
    expect(lab!.sshRequests).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 FR-011 NFR-007 AC-003
  test("AC-003 machines ssh não é operação da web em nenhuma edição e fica só como terminal na paridade", () => {
    for (const edition of SERVICE_EDITIONS) {
      expect(commandShape(edition, ["machines", "ssh"]), edition).toBeDefined();
      expect(parity.webOperations(edition).some((a) => a.command?.join(" ") === "machines ssh"), edition).toBe(false);
      expect(operationCatalog(edition).some((e) => e.path.join(" ") === "machines ssh"), edition).toBe(false);
      const row = parity.parityRows(edition).find((r) => r.tui === "machines")!;
      expect(row.actions.find((a) => a.command?.join(" ") === "machines ssh")?.terminalOnly, edition).toBe(true);
    }
  });
});

describe("AC-007 Comando livre fora da web, da API e do MCP", () => {
  // SPECSFY: SPEC-0119 US-002 FR-002 FR-009 FR-010 AC-007
  test("AC-007 machines run é recusado no catálogo com qualquer argumento, opção ou grafia", async () => {
    await start();
    for (const auth of ["session", "key"] as const) {
      for (const body of disguises("run")) {
        const r = await plan(body, auth);
        expect([400, 403], `${auth} ${JSON.stringify(body)}: ${r.text}`).toContain(r.status);
      }
      const plain = await plan({ command: ["machines", "run"], args: ["web-1"], options: { tag: "prod" } }, auth);
      expect(plain.json.error.message, plain.text).toContain("machines run");
      // Confirmed run without a plan is refused too.
      const direct = await call("POST", "/api/v1/operations", { body: { command: ["machines", "run"], args: ["web-1"], confirm: true, plan_id: "x" }, auth });
      expect([400, 403]).toContain(direct.status);
    }
    expect(lab!.runs).toEqual([]);
    expect(lab!.sshRequests).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-009 FR-010 AC-007
  test("AC-007 outra operação não carrega um comando escondido em argumentos ou opções", async () => {
    await start();
    // The same operation with a plain machine name is planned: the refusals below are about the hidden command.
    const plain = await plan({ command: ["machines", "update"], args: ["web-1"] });
    expect(plain.json?.data?.status, plain.text).toBe("planned");
    for (const body of [
      { command: ["machines", "update"], args: ["web-1", "--", "id"] },
      { command: ["machines", "update"], args: ["web-1;id"], options: {} },
      { command: ["machines", "update"], args: ["web-1"], options: { "--": "id" } },
      { command: ["machines", "update"], args: ["web-1"], options: { command: "id" } },
      { command: ["machines", "reboot"], args: ["web-1 id"], options: { "confirm-name": "web-1" } },
      { command: ["machines", "update"], args: ["web-1$(id)"] },
    ]) {
      const r = await plan(body);
      const refused = r.status === 400 || r.status === 403 || (r.status === 201 && r.json.data.status === "failed");
      expect(refused, `${JSON.stringify(body)}: ${r.text}`).toBe(true);
    }
    expect(lab!.sshRequests.filter((c) => (c.stdin ?? "").includes("id\n") && !(c.stdin ?? "").includes("SV"))).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-009 FR-010 AC-007
  test("AC-007 a paridade guarda machines run só para a CLI e a TUI, com a tecla x e o motivo nas outras superfícies", () => {
    for (const edition of SERVICE_EDITIONS) {
      const run = parity.machinesSurfaces(edition).find((s) => s.command === "run")!;
      expect(run, edition).toBeDefined();
      expect(run.surfaces.cli.at).toBe("machines run");
      expect(run.surfaces.tui.at).toBe("machines List [x]");
      expect(run.surfaces.web.reason).toMatch(/DEC-009/);
      expect(run.surfaces.mcp.reason).toMatch(/DEC-008/);
      expect(parity.webCommandAllowed(edition, ["machines", "run", "web-1", "--", "id"])).toBe(false);
    }
  });
});

describe("AC-023 API: leituras e operações", () => {
  // SPECSFY: SPEC-0119 US-008 FR-007 FR-009 NFR-001 AC-023
  test("AC-023 machines update pela API roda com plano e confirmação, registra a origem web e não devolve a saída completa", async () => {
    await start();
    const op = await operate({ command: ["machines", "update"], args: ["web-1", "web-sudo"] });
    expect(op.exit_code, JSON.stringify(op.result)).toBe(10);
    const results = op.result.data.results as Row[];
    expect(results.find((r) => r.machine === "web-1")).toMatchObject({ state: "ok", upgraded: 3, rebootRequired: true });
    const refused = results.find((r) => r.machine === "web-sudo")!;
    expect(refused).toMatchObject({ state: "refused", reason: "sudo" });
    expect(String(refused.hint)).toContain("machines update web-sudo");

    const byKey = await operate({ command: ["machines", "update"], args: ["app-2"] }, "key");
    expect(byKey.status, JSON.stringify(byKey.result)).toBe("succeeded");

    const runs = (await command(["runs"])).runs as Row[];
    expect(runs.map((r) => `${r.machine}:${r.origin}`).sort()).toEqual(["app-2:web", "web-1:web", "web-sudo:web"]);
    noLeak();
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-009 NFR-001 AC-023
  test("AC-023 GET /api/v1/machines/runs e /api/v1/machines/:name/runs devolvem o JSON de machines runs --json, com filtros validados", async () => {
    await start();
    await operate({ command: ["machines", "update"], args: ["web-1", "app-2"] });
    const pairs: Array<[string, string[]]> = [
      ["/api/v1/machines/runs", ["runs"]],
      ["/api/v1/machines/runs?action=update&limit=1", ["runs", "--action", "update", "--limit", "1"]],
      ["/api/v1/machines/runs?since=2026-01-01T00:00:00.000Z", ["runs", "--since", "2026-01-01T00:00:00.000Z"]],
      ["/api/v1/machines/web-1/runs", ["runs", "--machine", "web-1"]],
    ];
    for (const [path, argv] of pairs) {
      const reply = await call("GET", path);
      expect(reply.status, `${path}: ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(await command(argv));
    }
    expect((await call("GET", "/api/v1/machines/runs")).json.data.runs.length).toBe(2);
    expect((await call("GET", "/api/v1/machines/web-1/runs")).json.data.runs.map((r: Row) => r.machine)).toEqual(["web-1"]);
    expect((await call("GET", "/api/v1/machines/runs", { auth: "key" })).status).toBe(200);

    for (const bad of ["since=yesterday", "since=-1", "limit=0", "limit=abc", "limit=5001", "action=exec", "action=-x", "machine=-oProxy"]) {
      const r = await call("GET", `/api/v1/machines/runs?${bad}`);
      expect(r.status, `${bad}: ${r.text}`).toBe(400);
    }
    expect((await call("GET", "/api/v1/machines/nobody/runs")).status).toBe(404);
    expect((await call("GET", "/api/v1/machines/-bad/runs")).status).toBe(400);
    noLeak();
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-009 NFR-001 AC-023
  test("AC-023 /api/v1/machines/runs não é lida como a máquina runs, e o nome runs é proibido no cadastro", async () => {
    await start();
    const runs = await call("GET", "/api/v1/machines/runs");
    expect(runs.status, runs.text).toBe(200);
    expect(runs.json.data).toEqual({ runs: [] });
    const add = await plan({ command: ["machines", "add"], args: ["runs"], options: { address: "203.0.113.30", user: "deploy" } });
    expect(add.status === 400 || add.json?.data?.status === "failed", add.text).toBe(true);
    const cli = await lab!.cli(["server", "machines", "add", "runs", "--address", "203.0.113.30", "--user", "deploy", "--json"]);
    expect(cli.exitCode).toBe(2);
    expect((await call("GET", "/api/v1/machines/runs/status")).status).toBe(400);
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-009 NFR-001 AC-023
  test("AC-023 reboot, remote-init e ansible-inventory rodam de ponta a ponta pelo serviço com plano e confirmação", async () => {
    await start();
    // Reboot: the same confirm-name in the plan and in the run.
    const reboot = await operate({ command: ["machines", "reboot"], args: ["app-2"], options: { "confirm-name": "app-2" } });
    expect(reboot.status, JSON.stringify(reboot.result)).toBe("succeeded");
    expect(reboot.result.data.results[0]).toMatchObject({ machine: "app-2", state: "ok", rebootState: "reboot-requested" });
    expect(lab!.sshRequests.some((c) => (c.stdin ?? "").includes("systemctl reboot"))).toBe(true);

    // Remote init with a public key file and a key-only account.
    const init = await operate({ command: ["machines", "remote-init"], args: ["app-2"], options: { user: "dev", "ssh-key": lab!.keyPublicPath, nopasswd: true } });
    expect(init.status, JSON.stringify(init.result)).toBe("succeeded");
    expect(init.result.data.result).toMatchObject({ machine: "app-2", state: "ok" });

    // Ansible inventory written by applyEdit through the service.
    const inv = await operate({ command: ["machines", "ansible-inventory"], args: ["app-2"], options: { project: "infra", environment: "prod", group: "web" } });
    expect(inv.status, JSON.stringify(inv.result)).toBe("succeeded");
    expect(readFileSync(join(lab!.projectDir, "inventory", "prod", "hosts.yml"), "utf8")).toContain("203.0.113.14");

    const actions = ((await command(["runs", "--machine", "app-2"])).runs as Row[]).map((r) => `${r.action}:${r.origin}`).sort();
    expect(actions).toEqual(["ansible-inventory:web", "reboot:web", "remote-init:web"]);
    noLeak();
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-009 NFR-001 AC-023
  test("AC-023 o formato que a web envia, com yes no plano e na execução, é aceito nas três ações que o usam", async () => {
    await start();
    const update = await operate({ command: ["machines", "update"], args: ["app-2"], options: { yes: true } });
    expect(update.status, JSON.stringify(update.result)).toBe("succeeded");
    const init = await operate({ command: ["machines", "remote-init"], args: ["app-2"], options: { user: "dev", yes: true, "ssh-key": lab!.keyPublicPath, nopasswd: true } });
    expect(init.status, JSON.stringify(init.result)).toBe("succeeded");
    const inv = await operate({ command: ["machines", "ansible-inventory"], args: ["app-2"], options: { project: "infra", environment: "prod", group: "web", yes: true } });
    expect(inv.status, JSON.stringify(inv.result)).toBe("succeeded");
    noLeak();
  });
});

describe("AC-024 API: recusas", () => {
  // SPECSFY: SPEC-0119 US-008 FR-009 NFR-003 AC-024
  test("AC-024 --password-stdin e --sudo-stdin são recusados em todo command de machines, sem repetir o valor", async () => {
    await start();
    const commands = operationCatalog("server").filter((e) => e.path[0] === "machines").map((e) => e.path);
    expect(commands.map((p) => p.join(" "))).toEqual(expect.arrayContaining(["machines update", "machines reboot", "machines remote-init", "machines ansible-inventory"]));
    for (const path of [...commands, ["machines", "ssh"], ["machines", "run"]]) {
      for (const option of ["password-stdin", "sudo-stdin", "--password-stdin", "--sudo-stdin"]) {
        const r = await plan({ command: path, args: ["web-1"], options: { [option]: SUDO_PASSWORD_SENTINEL } });
        expect([400, 403], `${path.join(" ")} ${option}: ${r.text}`).toContain(r.status);
        expect(r.text).not.toContain(SUDO_PASSWORD_SENTINEL);
      }
    }
    expect(lab!.runs).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-009 NFR-003 AC-024
  test("AC-024 machines reboot exige --confirm-name com todos os nomes, igual no plano e na execução, e segue a proteção do Swarm", async () => {
    await start();
    // Without confirm-name: the plan works, the run is refused.
    const noName = await plan({ command: ["machines", "reboot"], args: ["app-2"] });
    expect(noName.status, noName.text).toBe(201);
    const runNoName = await call("POST", "/api/v1/operations", { body: { command: ["machines", "reboot"], args: ["app-2"], confirm: true, plan_id: noName.json.data.id } });
    expect(runNoName.status).toBe(400);
    // A name missing from the list.
    const partial = await plan({ command: ["machines", "reboot"], args: ["app-2", "web-1"], options: { "confirm-name": "app-2" } });
    const runPartial = await call("POST", "/api/v1/operations", { body: { command: ["machines", "reboot"], args: ["app-2", "web-1"], options: { "confirm-name": "app-2" }, confirm: true, plan_id: partial.json.data.id } });
    expect(runPartial.status, runPartial.text).toBe(400);
    // The run must carry the options of the plan.
    const named = await plan({ command: ["machines", "reboot"], args: ["app-2"], options: { "confirm-name": "app-2" } });
    const otherOptions = await call("POST", "/api/v1/operations", { body: { command: ["machines", "reboot"], args: ["app-2"], options: { "confirm-name": "app-2", wait: true }, confirm: true, plan_id: named.json.data.id } });
    expect(otherOptions.status).toBe(409);
    expect(lab!.sshRequests.some((c) => (c.stdin ?? "").includes("systemctl reboot"))).toBe(false);

    // Swarm: rebooting the only manager is refused in the plan.
    lab!.swarm = [swarmNode("node-swarm-01", "web-1", "203.0.113.10:2377", "manager"), swarmNode("node-w", "app-2", "203.0.113.14:2377", "worker")];
    const allManagers = await plan({ command: ["machines", "reboot"], args: ["web-1"], options: { "confirm-name": "web-1" } });
    expect(allManagers.json.data.status, allManagers.text).toBe("failed");
    expect(JSON.stringify(allManagers.json.data.result)).toContain("swarm-quorum");
    // This machine is refused too.
    await operate({ command: ["machines", "add"], args: ["self-1"], options: { address: "127.0.0.1", user: "deploy" } });
    const self = await plan({ command: ["machines", "reboot"], args: ["self-1"], options: { "confirm-name": "self-1" } });
    expect(self.json.data.status, self.text).toBe("failed");
    expect(lab!.sshRequests.some((c) => (c.stdin ?? "").includes("systemctl reboot"))).toBe(false);
    noLeak();
  });

  // SPECSFY: SPEC-0119 US-008 FR-009 NFR-003 AC-024
  test("AC-024 --ssh-key do remote-init lê só chave pública válida e nunca devolve o conteúdo de outro arquivo", async () => {
    await start();
    for (const [path, expectRefusal] of [
      [lab!.keyPrivatePath, true],
      [lab!.notAKeyPath, true],
      [lab!.knownHosts, true],
      ["/etc/shadow", true],
      ["relative/key.pub", true],
      [lab!.pubWithSpace, false],
    ] as Array<[string, boolean]>) {
      const r = await plan({ command: ["machines", "remote-init"], args: ["app-2"], options: { user: "dev", "ssh-key": path, nopasswd: true } });
      const refused = r.status === 400 || r.json?.data?.status === "failed";
      expect(refused, `${path}: ${r.text}`).toBe(expectRefusal);
      expect(r.text).not.toContain("MA3_PRIVATE_KEY_SECRET_SENTINEL_0118");
      expect(r.text).not.toContain(FAKE_KEY_SECRET);
    }
    expect(PRIVATE_KEY_SENTINEL.length).toBeGreaterThan(0);
    // The account password never goes through the API.
    const pw = await plan({ command: ["machines", "remote-init"], args: ["app-2"], options: { user: "dev", "password-stdin": true } });
    expect(pw.status).toBe(400);
    // A user that could become an option is refused before running.
    const badUser = await plan({ command: ["machines", "remote-init"], args: ["app-2"], options: { user: "-oProxyCommand=id" } });
    expect(badUser.status).toBe(400);
    noLeak();
  });

  // SPECSFY: SPEC-0119 US-008 FR-009 NFR-003 AC-024
  test("AC-024 a senha do sudo desta máquina é recusada em operação de machines, sem ser conferida nem repetida, e o plano continua válido", async () => {
    await start();
    const body = { command: ["machines", "update"], args: ["web-1"] };
    const planned = await plan(body);
    expect(planned.json.data.status, planned.text).toBe("planned");
    const run = { ...body, confirm: true, plan_id: planned.json.data.id };
    const refused = await call("POST", "/api/v1/operations", { body: { ...run, sudo_secret: SUDO_PASSWORD_SENTINEL } });
    expect(refused.status, refused.text).toBe(400);
    expect(refused.json.error.message).toContain("sudo_secret");
    expect(refused.text).not.toContain(SUDO_PASSWORD_SENTINEL);
    expect((await call("POST", "/api/v1/operations", { body: run })).status).toBe(202);
  });
});

describe("AC-032 Edições e cobertura", () => {
  // SPECSFY: SPEC-0119 US-008 FR-012 FR-013 NFR-006 AC-032
  test("AC-032 os commands novos existem só em remote, server, linux e omarchy, e as rotas só lá", async () => {
    for (const edition of SERVICE_EDITIONS) {
      for (const name of NEW_COMMANDS) expect(commandShape(edition, ["machines", name]), `${edition} ${name}`).toBeDefined();
      const paths = editionRoutes(edition).map((r) => `${r.method} ${r.path}`);
      expect(paths, edition).toContain("GET /api/v1/machines/runs");
      expect(paths, edition).toContain("GET /api/v1/machines/:name/runs");
      // The static route comes before /:name.
      expect(paths.indexOf("GET /api/v1/machines/runs")).toBeLessThan(paths.indexOf("GET /api/v1/machines/:name"));
    }
    for (const edition of WITHOUT_EDITIONS) {
      for (const name of NEW_COMMANDS) expect(commandShape(edition, ["machines", name]), `${edition} ${name}`).toBeUndefined();
      expect(editionRoutes(edition).filter((r) => r.path.includes("/api/v1/machines")), edition).toEqual([]);
      expect(operationCatalog(edition).filter((e) => e.path[0] === "machines"), edition).toEqual([]);
    }
    await start({ edition: "macos" });
    expect((await call("GET", "/api/v1/machines/runs")).status).toBe(404);
    const op = await plan({ command: ["machines", "update"], args: ["web-1"] });
    expect([400, 403]).toContain(op.status);
  });

  // SPECSFY: SPEC-0119 US-008 FR-012 FR-013 NFR-006 AC-032
  test("AC-032 as teclas novas da TUI não colidem com as da spec 0118 nem com as globais, e as rotas estão no OpenAPI", async () => {
    const global = new Set([...GLOBAL_KEY_HINTS(9, false).map((k) => k.key), "M", "esc"]);
    for (const edition of SERVICE_EDITIONS) {
      const row = parity.parityRows(edition).find((r) => r.tui === "machines")!;
      const listKeys = row.actions.filter((a) => a.key && !a.command?.join(" ").startsWith("machines keys ")).map((a) => a.key!);
      for (const [cmd, key] of Object.entries(NEW_KEYS)) {
        const action = row.actions.find((a) => a.command?.join(" ") === `machines ${cmd}`);
        expect(action?.key, `${edition} ${cmd}`).toBe(key);
        expect(global.has(key), key).toBe(false);
        expect(listKeys.filter((k) => k === key).length, `${edition} ${key}`).toBe(1);
      }
    }
    await start({ edition: "server" });
    const doc = (await call("GET", "/api/v1/openapi.json")).json;
    for (const path of ["/api/v1/machines/runs", "/api/v1/machines/{name}/runs"]) {
      expect(doc.paths[path]?.get, path).toBeDefined();
      expect(doc.paths[path].get.tags).toContain("machines");
    }
  });

  // SPECSFY: SPEC-0119 US-008 FR-012 FR-013 NFR-006 AC-032
  test("AC-032 serviço real com o binário de verdade lê o histórico por HTTP e recusa ssh e run, sem abrir SSH", async () => {
    await start({ executor: "real" });
    addMachine({ name: "far-1", address: "192.0.2.10", user: "deploy" });
    recordMachineRun({ machine: "far-1", action: "update", origin: "mcp", startedAt: "2026-12-29T10:00:00.000Z", finishedAt: "2026-12-29T10:00:05.000Z", code: 0, state: "ok", summary: "Upgraded 2 package(s)." });
    const all = await call("GET", "/api/v1/machines/runs");
    expect(all.status, all.text).toBe(200);
    expect(all.json.data.runs.map((r: Row) => `${r.machine}:${r.action}:${r.origin}`)).toEqual(["far-1:update:mcp"]);
    const one = await call("GET", "/api/v1/machines/far-1/runs?since=2026-12-29T00:00:00.000Z");
    expect(one.status, one.text).toBe(200);
    expect(one.json.data.runs.length).toBe(1);
    expect((await call("GET", "/api/v1/machines/runs?limit=0")).status).toBe(400);
    for (const word of ["ssh", "run"]) {
      const r = await plan({ command: ["machines", word], args: ["far-1"] });
      expect([400, 403], r.text).toContain(r.status);
    }
  }, 60_000);
});
