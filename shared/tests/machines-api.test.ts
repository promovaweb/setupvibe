/**
 * API of managed SSH machines (spec 0118, batch 3: AC-029, AC-030, AC-032,
 * AC-033 and AC-042).
 *
 * Starts the real HTTP service on 127.0.0.1 on a free port with an isolated
 * SETUPVIBE_HOME and fake SSH/Tailscale dependencies. Also runs one case with
 * the real spawn executor against `bun main.ts`. Nothing touches the network,
 * real `ssh`, `~/.ssh`, the real vault or `~/.setupvibe`.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { EditionId } from "../core/app/edition.ts";
import { commandShape } from "../core/cli/lookup.ts";
import { createSpawnExecutor } from "../service/api/operations/runner.ts";
import { editionRoutes } from "../service/api/routes.ts";
import { HOST_KEY_FP } from "./machines-fakes.ts";
import { everythingStored, leaked, MachinesLab, SSH_PASSWORD_SENTINEL, SUDO_PASSWORD_SENTINEL } from "./fixtures/machines-service.ts";
import { startApiFixture, type ApiFixture, type Reply } from "./fixtures/service-api.ts";

const repo = join(import.meta.dir, "..", "..");
const SERVICE_EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];
const WITHOUT_EDITIONS: EditionId[] = ["macos", "windows", "wsl"];

let fx: ApiFixture | undefined;
let lab: MachinesLab | undefined;
let answers: string[] = [];

afterEach(async () => {
  await fx?.stop();
  lab?.restore();
  fx = lab = undefined;
  answers = [];
});

async function start(options: { edition?: EditionId; seed?: boolean; executor?: "lab" | "real" } = {}) {
  lab = new MachinesLab();
  const real = createSpawnExecutor(() => [process.execPath, join(repo, "main.ts")]);
  fx = await startApiFixture({ edition: options.edition ?? "server", executor: options.executor === "real" ? real : lab.executor });
  lab.install();
  if (options.seed !== false && options.executor !== "real") lab.seed();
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

function noLeak(): void {
  const everything = [
    everythingStored(fx!.home, fx!.db, fx!.log()),
    ...answers,
    JSON.stringify(lab!.runs.map((r) => r.argv)),
    JSON.stringify(lab!.sshCalls.map((c) => c.req.argv)),
  ].join("\n");
  expect(leaked(everything)).toBeUndefined();
}

const plan = (body: Record<string, unknown>) => call("POST", "/api/v1/operations", { body: { ...body, dry_run: true } });

async function operate(body: Record<string, unknown>): Promise<any> {
  const planned = await plan(body);
  expect(planned.status, planned.text).toBe(201);
  expect(planned.json.data.status, planned.text).toBe("planned");
  const started = await call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planned.json.data.id } });
  expect(started.status, started.text).toBe(202);
  for (;;) {
    const read = await call("GET", `/api/v1/operations/${started.json.data.id}`);
    if (read.json?.data?.status !== "running") return read.json.data;
    await Bun.sleep(5);
  }
}

describe("AC-032 API: leituras", () => {
  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-001 AC-032
  test("AC-032 rotas de leitura devolvem o mesmo JSON dos commands com --json, sem segredo", async () => {
    await start();
    const pairs: Array<[string, string[]]> = [
      ["/api/v1/machines", ["list"]],
      ["/api/v1/machines/web-1", ["show", "web-1"]],
      ["/api/v1/machines/keys", ["keys", "list"]],
      ["/api/v1/machines/import/ssh-config", ["import", "ssh-config"]],
    ];
    for (const [path, argv] of pairs) {
      const reply = await call("GET", path);
      expect(reply.status, `${path}: ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(await command(argv));
    }
    // API key can read too.
    expect((await call("GET", "/api/v1/machines", { auth: "key" })).status).toBe(200);
    // Import preview never opens SSH.
    expect(lab!.sshCalls).toEqual([]);
    noLeak();
  });

  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-001 AC-032
  test("AC-032 GET /api/v1/machines/:name/status devolve o último estado guardado e POST /api/v1/operations com machines status faz a leitura nova", async () => {
    await start();
    const before = await call("GET", "/api/v1/machines/web-1/status");
    expect(before.status, before.text).toBe(200);
    expect(before.json.data).toMatchObject({ machine: "web-1", lastState: null, lastCheckedAt: null });
    expect(lab!.sshCalls).toEqual([]);

    // Remote text with ANSI control chars and secrets is sanitized on live status read.
    lab!.behaviors.set("203.0.113.10", {
      sudo: "nopasswd",
      statusRaw: [
        "SV:os_name=\u001b[31mDebian\u001b[0m\u0007 tskey-auth-abc123",
        "SV:os_id=debian",
        "SV:os_version=13",
        "SV:kernel=6.12.74",
        "SV:uptime=3600",
        "SV:END",
      ].join("\n"),
    });

    const op = await operate({ command: ["machines", "status"], args: ["web-1"] });
    expect(op.status, JSON.stringify(op.result)).toBe("succeeded");
    expect(op.result.data.machines[0].status).toBe("up");
    expect(JSON.stringify(op.result.data)).not.toContain("\u001b");
    expect(JSON.stringify(op.result.data)).not.toContain("\u0007");
    expect(JSON.stringify(op.result.data)).not.toContain("tskey-auth-abc123");

    const after = await call("GET", "/api/v1/machines/web-1/status");
    expect(after.status, after.text).toBe(200);
    expect(after.json.data.lastCheckedAt).toBeTruthy();
    expect(after.json.data.lastState).toMatchObject({ status: "up" });
    noLeak();
  });

  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-001 AC-032
  test("AC-032 rotas validam nome e origem contra hífen, espaço, quebra de linha e caractere de controle", async () => {
    await start();
    for (const bad of ["-oProxyCommand=x", "bad name", "bad\nname", "bad\u0007name", "keys", "import", "new", "tailscale"]) {
      const encoded = encodeURIComponent(bad);
      const r = await call("GET", `/api/v1/machines/${encoded}`);
      if (bad === "keys") {
        // Static route /api/v1/machines/keys hits keys list, not :name
        expect(r.status).toBe(200);
        continue;
      }
      expect([400, 404], bad).toContain(r.status);
    }
    for (const badSource of ["-x", "unknown", "ssh config", "ssh\nconfig", "ssh\u0007config"]) {
      const r = await call("GET", `/api/v1/machines/import/${encodeURIComponent(badSource)}`);
      expect(r.status, badSource).toBe(400);
      expect(r.json.error.code).toBe("invalid_argument");
    }
    const badTag = await call("GET", "/api/v1/machines?tag=-evil");
    expect(badTag.status).toBe(400);
  });

  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-001 AC-032
  test("AC-032 executor real com bun main.ts responde GET /api/v1/machines em HTTP real", async () => {
    await start({ executor: "real", seed: false });
    const reply = await call("GET", "/api/v1/machines");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toEqual({ machines: [] });
  }, 30_000);
});

describe("AC-030 Vínculos com os outros módulos", () => {
  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030 detalhe traz vínculos com Swarm, Ansible, Proxmox e Tailscale com destino na web", async () => {
    await start();
    const reply = await call("GET", "/api/v1/machines/web-1");
    expect(reply.status, reply.text).toBe(200);
    const links = reply.json.data.machine.links as Array<Record<string, unknown>>;
    expect(links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "swarm", nodeId: "node-swarm-01", webPath: "/docker/nodes/node-swarm-01" }),
        expect.objectContaining({ kind: "ansible", project: "infra", environment: "prod", host: "web-1", webPath: "/ansible/infra/prod/hosts/web-1" }),
        expect.objectContaining({ kind: "proxmox", connection: "lab", node: "pve1", vmid: 101, webPath: "/proxmox/lab/pve1/101" }),
        expect.objectContaining({ kind: "tailscale", nodeId: "nWEB1TS", webPath: "/tailscale/machines/nWEB1TS" }),
      ]),
    );
  });
});

describe("AC-029 sudo com senha pela web e catálogo", () => {
  // SPECSFY: SPEC-0118 US-007 FR-013 FR-016 FR-017 AC-029
  test("AC-029 máquina que pede senha do sudo é recusada com o command da CLI e as outras seguem", async () => {
    await start();
    const op = await operate({ command: ["machines", "tailscale", "install"], args: ["web-1", "web-sudo"] });
    // ExitCode.PARTIAL (10) because web-sudo was refused while web-1 connected
    expect(op.exit_code).toBe(10);
    const results = op.result.data.results as Array<Record<string, unknown>>;
    const okMachine = results.find((r) => r.machine === "web-1")!;
    const sudoMachine = results.find((r) => r.machine === "web-sudo")!;
    expect(okMachine.status).toBe("connected");
    expect(sudoMachine.status).toBe("refused");
    expect(sudoMachine.reason).toBe("sudo");
    expect(String(sudoMachine.hint)).toContain("machines tailscale install web-sudo");
    noLeak();
  });

  // SPECSFY: SPEC-0118 US-007 FR-013 FR-016 FR-017 AC-029
  test("AC-029 catálogo recusa --sudo-stdin e qualquer opção de senha ou chave privada para machines", async () => {
    await start();
    for (const option of ["sudo-stdin", "password-stdin", "password", "sudo-password", "passphrase", "private-key", "reveal"]) {
      const r = await plan({ command: ["machines", "tailscale", "install"], args: ["web-1"], options: { [option]: SUDO_PASSWORD_SENTINEL } });
      expect(r.status, option).toBe(400);
      expect(["invalid_argument", "unknown_option"]).toContain(r.json.error.code);
      expect(r.text).not.toContain(SUDO_PASSWORD_SENTINEL);
    }
    // --sudo-stdin is blocked on every command, not just machines.
    const anyCmd = await plan({ command: ["doctor"], options: { "sudo-stdin": true } });
    expect(anyCmd.status).toBe(400);
    expect(anyCmd.json.error.code).toBe("unknown_option");
    expect(lab!.runs).toEqual([]);
    noLeak();
  });
});

describe("AC-033 API: operações e recusas", () => {
  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-003 AC-033
  test("AC-033 operações permitidas passam com plano e confirmação, remove exige confirm-name e trust exige fingerprint", async () => {
    await start();
    // add & edit
    const added = await operate({ command: ["machines", "add"], args: ["db-1"], options: { address: "203.0.113.20", user: "admin", tag: ["db", "prod"] } });
    expect(added.status, JSON.stringify(added.result)).toBe("succeeded");
    const edited = await operate({ command: ["machines", "edit"], args: ["db-1"], options: { port: 2222, untag: ["prod"] } });
    expect(edited.status, JSON.stringify(edited.result)).toBe("succeeded");
    expect((await call("GET", "/api/v1/machines/db-1")).json.data.machine).toMatchObject({ port: 2222, tags: ["db"] });

    // remove without confirm-name fails on confirm
    const remPlan = await plan({ command: ["machines", "remove"], args: ["db-1"] });
    expect(remPlan.status).toBe(201);
    const remNoConfirm = await call("POST", "/api/v1/operations", { body: { command: ["machines", "remove"], args: ["db-1"], confirm: true, plan_id: remPlan.json.data.id } });
    expect(remNoConfirm.status).toBe(400);

    // remove with confirm-name succeeds
    const removed = await operate({ command: ["machines", "remove"], args: ["db-1"], options: { "confirm-name": "db-1" } });
    expect(removed.status, JSON.stringify(removed.result)).toBe("succeeded");
    expect((await call("GET", "/api/v1/machines/db-1")).status).toBe(404);

    // trust without --fingerprint is refused on confirm
    const trustPlan = await plan({ command: ["machines", "trust"], args: ["web-untrusted"] });
    expect(trustPlan.status).toBe(201);
    // The plan of the web carries the keys the host presented and writes nothing.
    expect(trustPlan.json.data.plan, trustPlan.text).toMatchObject({ preview: true, data: { alreadyTrusted: false, trusted: false } });
    expect(trustPlan.json.data.plan.data.keys.map((k: { fingerprint: string }) => k.fingerprint)).toContain(HOST_KEY_FP);
    expect(readFileSync(lab!.knownHosts, "utf8")).not.toContain("203.0.113.12");
    const changedPlan = await plan({ command: ["machines", "trust"], args: ["web-changed"] });
    expect(changedPlan.json.data.status, changedPlan.text).toBe("failed");
    expect(changedPlan.json.data.result.error.details.reason).toBe("identity-changed");
    const trustNoFp = await call("POST", "/api/v1/operations", { body: { command: ["machines", "trust"], args: ["web-untrusted"], confirm: true, plan_id: trustPlan.json.data.id } });
    expect(trustNoFp.status).toBe(400);
    expect(trustNoFp.json.error.code).toBe("invalid_argument");

    // trust with wrong fingerprint fails and leaves known_hosts untouched
    const khBefore = readFileSync(lab!.knownHosts, "utf8");
    const wrongTrust = await plan({ command: ["machines", "trust"], args: ["web-untrusted"], options: { fingerprint: "SHA256:WrongFingerprint000000000000000000000000000" } });
    expect(wrongTrust.json.data.status, wrongTrust.text).toBe("failed");
    expect(readFileSync(lab!.knownHosts, "utf8")).toBe(khBefore);

    // trust with matching fingerprint writes known_hosts
    const goodTrust = await operate({ command: ["machines", "trust"], args: ["web-untrusted"], options: { fingerprint: HOST_KEY_FP } });
    expect(goodTrust.status, JSON.stringify(goodTrust.result)).toBe("succeeded");
    expect(readFileSync(lab!.knownHosts, "utf8")).toContain("203.0.113.12");

    // trust on identity-changed is refused and known_hosts is untouched
    const khBeforeChanged = readFileSync(lab!.knownHosts, "utf8");
    const changedTrust = await plan({ command: ["machines", "trust"], args: ["web-changed"], options: { fingerprint: HOST_KEY_FP } });
    expect(changedTrust.json.data.status, changedTrust.text).toBe("failed");
    expect(readFileSync(lab!.knownHosts, "utf8")).toBe(khBeforeChanged);

    // import, keys install, keys remove and tailscale use-address are in the catalog
    for (const body of [
      { command: ["machines", "import"], args: ["ssh-config"], options: { pick: "app-cfg" } },
      { command: ["machines", "keys", "install"], args: ["web-1"], options: { key: lab!.keyPublicPath } },
      { command: ["machines", "keys", "remove"], args: ["web-1"], options: { key: lab!.keyPublicPath, "confirm-name": "web-1" } },
      { command: ["machines", "tailscale", "use-address"], args: ["web-1"] },
    ]) {
      const p = await plan(body);
      expect(p.status, `${JSON.stringify(body.command)}: ${p.text}`).toBe(201);
    }
    noLeak();
  });

  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-003 AC-033
  test("AC-033 machines keys create é recusado com a indicação da CLI e entradas perigosas são bloqueadas", async () => {
    await start();
    const keyCreate = await plan({ command: ["machines", "keys", "create"], args: ["deploy"] });
    expect(keyCreate.status).toBe(400);
    expect(keyCreate.json.error.code).toBe("invalid_argument");
    expect(keyCreate.json.error.message).toContain("machines keys create");

    // Address, user and name starting with -, with space, newline or control char are refused before running
    for (const opts of [
      { address: "-oProxyCommand=id", user: "deploy" },
      { address: "203.0.113.50 extra", user: "deploy" },
      { address: "203.0.113.50\nfoo", user: "deploy" },
      { address: "203.0.113.50\u0007", user: "deploy" },
      { address: "203.0.113.50", user: "-root" },
      { address: "203.0.113.50", user: "root user" },
      { address: "203.0.113.50", user: "root\u001b" },
    ]) {
      const r = await plan({ command: ["machines", "add"], args: ["safe-1"], options: opts });
      expect(r.status, JSON.stringify(opts)).toBe(400);
      expect(r.json.error.code).toBe("invalid_argument");
    }
    const badArg = await plan({ command: ["machines", "add"], args: ["-bad"], options: { address: "203.0.113.50", user: "deploy" } });
    expect(badArg.status).toBe(400);
    expect(lab!.runs).toEqual([]);
    expect(SSH_PASSWORD_SENTINEL.length).toBeGreaterThan(0);
  });

  // SPECSFY: SPEC-0118 US-009 FR-016 NFR-003 AC-033
  test("AC-033 as rotas novas estão no OpenAPI sob a tag machines", async () => {
    await start({ seed: false });
    const doc = (await call("GET", "/api/v1/openapi.json")).json;
    expect(doc.tags.some((t: { name: string }) => t.name === "machines")).toBe(true);
    for (const path of ["/api/v1/machines", "/api/v1/machines/keys", "/api/v1/machines/import/{source}", "/api/v1/machines/{name}/status", "/api/v1/machines/{name}"]) {
      expect(doc.paths[path]?.get, path).toBeDefined();
      expect(doc.paths[path].get.tags).toContain("machines");
    }
  });
});

describe("AC-042 Edições sem o módulo", () => {
  // SPECSFY: SPEC-0118 US-009 FR-016 FR-019 FR-020 NFR-006 AC-042
  test("AC-042 commands e rotas de machines existem só nas quatro edições; nas outras a rota responde 404", async () => {
    for (const edition of SERVICE_EDITIONS) {
      expect(commandShape(edition, ["machines", "list"]), edition).toBeDefined();
      const paths = editionRoutes(edition).map((r) => `${r.method} ${r.path}`);
      expect(paths, edition).toContain("GET /api/v1/machines");
      expect(paths, edition).toContain("GET /api/v1/machines/keys");
      expect(paths, edition).toContain("GET /api/v1/machines/:name/status");
    }
    for (const edition of WITHOUT_EDITIONS) {
      expect(commandShape(edition, ["machines", "list"]), edition).toBeUndefined();
      const paths = editionRoutes(edition).map((r) => `${r.method} ${r.path}`);
      expect(paths.filter((p) => p.includes("/api/v1/machines")), edition).toEqual([]);
    }
    await start({ edition: "macos", seed: false });
    const reply = await call("GET", "/api/v1/machines");
    expect(reply.status).toBe(404);
  });
});
