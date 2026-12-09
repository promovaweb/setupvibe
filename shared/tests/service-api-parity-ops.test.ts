/**
 * Gaps between the API and the web of specs 0033 and 0034 (spec 0031,
 * FR-003, FR-006, FR-007 and FR-011): the TUI preferences in
 * `GET /api/v1/system`, the read routes of the netcheck and of one account,
 * the operations catalog derived from `shared/parity.ts` (403
 * `command_not_allowed` outside it), the Docker actions under the Docker
 * access, the Tailscale login by URL, `doctor --fix`, the password of `user
 * create` through `stdin_secret` and the refusal while an MCP operation runs.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { webOperations } from "../parity";
import { startApiFixture, until, type ApiFixture, API_KEY, SESSION_TOKEN } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

/** Runs still marked running. */
const running = (f: ApiFixture) => (f.db.query("SELECT COUNT(*) AS n FROM operations WHERE mode = 'run' AND status = 'running'").get() as { n: number }).n;

/** Plans and confirms one operation; returns the run answer. */
async function planAndRun(f: ApiFixture, body: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const planned = await f.call("POST", "/api/v1/operations", { body: { ...body, dry_run: true } });
  expect(planned.status, planned.text).toBe(201);
  return f.call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planned.json.data.id, ...extra } });
}

describe("leituras para a web", () => {
  // SPECSFY: SPEC-0031 AC-026 US-001 FR-003 NFR-004
  test("AC-026 GET /api/v1/system traz idioma e tema da TUI, a edição padrão, o binário e a atualização", async () => {
    fx = await startApiFixture({ edition: "server" });
    const plain = await fx.call("GET", "/api/v1/system");
    expect(plain.status).toBe(200);
    expect(plain.json.data.tui).toEqual({ language: "pt-BR", theme: "night", palette: "marinho" });
    expect(plain.json.data.default_edition).toBeNull();
    // Same data as the About screen: the binary and the update state (cache only in tests, never the network).
    expect(Object.keys(plain.json.data.binary).sort()).toEqual(["data_dir", "executable", "platform", "runtime"]);
    expect(plain.json.data.update.current).toMatch(/^\d+\.\d+\.\d+/);
    expect(typeof plain.json.data.update.updateAvailable).toBe("boolean");
    expect(["network", "cache", "offline", "unknown"]).toContain(plain.json.data.update.source);
    const home = process.env[HOME_VARIABLE]!;
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, "settings.json"), JSON.stringify({ tui: { language: "en", theme: "day" } }));
    writeFileSync(join(home, "edition.json"), JSON.stringify({ schemaVersion: 1, edition: "linux" }));
    const saved = await fx.call("GET", "/api/v1/system");
    expect(saved.json.data.tui).toEqual({ language: "en", theme: "day", palette: "marinho" });
    expect(saved.json.data.default_edition).toBe("linux");
    const doc = await fx.call("GET", "/api/v1/openapi.json");
    const schema = JSON.stringify(doc.json.paths["/api/v1/system"]);
    expect(schema).toContain("default_edition");
    expect(schema).toContain("theme");
  });

  // SPECSFY: SPEC-0031 AC-027 US-001 FR-003 NFR-004
  test("AC-027 netcheck do Tailscale e ficha de uma conta pelas mesmas leituras da TUI", async () => {
    const { moduleDeps } = await import("../service/api/routes/modules");
    const saved = { ...moduleDeps };
    moduleDeps.netcheck = async () => ({ udp: true, ipv4: true, ipv6: false, upnp: false, pmp: false, pcp: false, captivePortal: false, hardNat: false, preferred: "Sao Paulo", latencies: [{ region: "Sao Paulo", ms: 12 }] });
    moduleDeps.listAccounts = async () => [{ name: "ana", uid: 1001, gid: 1001, gecos: "Ana", home: "/home/ana", shell: "/bin/bash" }];
    moduleDeps.accountDetails = async () => ({ primary: "ana", groups: ["ana", "sudo"], rules: ["(ALL : ALL) ALL"], password: "P", changed: "Dec 01, 2026", expires: "never", inactive: "never", accountExpires: "never", minDays: "0", maxDays: "99999", warnDays: "7" });
    try {
      fx = await startApiFixture({ edition: "server" });
      // The Home read with the real overview (the route once passed the edition as the snapshot and answered 500).
      const home = await fx.call("GET", "/api/v1/overview");
      expect(home.status, home.text).toBe(200);
      expect(home.json.data.cards.map((card: { module: string }) => card.module)).toContain("inventory");
      const check = await fx.call("GET", "/api/v1/tailscale/netcheck");
      expect(check.status).toBe(200);
      expect(check.json.data).toMatchObject({ udp: true, preferred: "Sao Paulo" });
      moduleDeps.netcheck = async () => undefined;
      expect((await fx.call("GET", "/api/v1/tailscale/netcheck")).json.data).toBeNull();
      const ana = await fx.call("GET", "/api/v1/users/ana");
      expect(ana.status).toBe(200);
      expect(ana.json.data).toMatchObject({ name: "ana", uid: 1001, home: "/home/ana", shell: "/bin/bash", groups: ["ana", "sudo"], rules: ["(ALL : ALL) ALL"], passwordStatus: "P", maxDays: "99999" });
      expect((await fx.call("GET", "/api/v1/users/nobody")).status).toBe(404);
      const strange = await fx.call("GET", "/api/v1/users/..%2Fetc");
      expect([400, 404]).toContain(strange.status);
      const doc = await fx.call("GET", "/api/v1/openapi.json");
      expect(Object.keys(doc.json.paths)).toEqual(expect.arrayContaining(["/api/v1/tailscale/netcheck", "/api/v1/users/{name}"]));
    } finally {
      Object.assign(moduleDeps, saved);
    }
  });
});

describe("catálogo de operações derivado da paridade", () => {
  // SPECSFY: SPEC-0031 AC-028 US-003 FR-006 NFR-001 NFR-004
  test("AC-028 command fora da tabela de paridade recebe 403 command_not_allowed", async () => {
    fx = await startApiFixture({ edition: "server" });
    const { operationCatalog } = await import("../service/api/operations/catalog");
    for (const edition of ["remote", "server", "linux", "omarchy"] as const) {
      const fromParity = [...new Set(webOperations(edition).map((a) => a.command!.join(" ")))].sort();
      expect(operationCatalog(edition).map((e) => e.path.join(" ")).sort(), edition).toEqual(fromParity);
    }
    for (const command of [["self", "uninstall"], ["skill", "install"], ["credentials", "set"], ["service", "api-key", "create"]]) {
      const refused = await fx.call("POST", "/api/v1/operations", { body: { command, dry_run: true } });
      expect([refused.status, refused.json.error.code], command.join(" ")).toEqual([403, "command_not_allowed"]);
    }
    expect(fx.exec.runs).toHaveLength(0);
    expect(fx.log()).toContain("command_not_allowed");
  });

  // SPECSFY: SPEC-0031 AC-029 US-002 US-003 FR-006 FR-005
  test("AC-029 ações do Docker passam no catálogo só com o acesso ao Docker ligado", async () => {
    fx = await startApiFixture({ edition: "server", docker: false });
    const off = await fx.call("POST", "/api/v1/operations", { body: { command: ["docker", "container", "stop"], args: ["web"], dry_run: true } });
    expect([off.status, off.json.error.code]).toEqual([403, "docker_disabled"]);
    expect(fx.exec.runs).toHaveLength(0);
    fx.dockerEnabled.value = true;
    for (const command of [["docker", "container", "start"], ["docker", "container", "stop"], ["docker", "container", "restart"]]) {
      const run = await planAndRun(fx, { command, args: ["web"] });
      expect(run.status, command.join(" ")).toBe(202);
      await until(() => running(fx!) === 0);
    }
    for (const kind of ["container", "image", "volume", "network"]) {
      const run = await planAndRun(fx, { command: ["docker", kind, "remove"], args: ["x1"] });
      expect(run.status, kind).toBe(202);
      await until(() => running(fx!) === 0);
      expect(fx.exec.realRuns().at(-1)!.argv).toEqual(["server", "docker", kind, "remove", "x1", "--yes", "--json"]);
    }
  });

  // SPECSFY: SPEC-0031 AC-030 US-003 FR-006 NFR-004
  test("AC-030 tailscale login --url-only na Remote e doctor --fix passam; o login interativo fica no terminal", async () => {
    const { TERMINAL_ONLY } = await import("../service/api/operations/catalog");
    expect(TERMINAL_ONLY).not.toContain("tailscale login");
    expect(TERMINAL_ONLY).toContain("qemu vm console");
    fx = await startApiFixture({ edition: "remote" });
    const login = await fx.call("POST", "/api/v1/operations", { body: { command: ["tailscale", "login"], dry_run: true } });
    expect(login.status).toBe(201);
    expect(login.json.data.plan.argv).toEqual(["setupvibe", "remote", "tailscale", "login", "--url-only", "--json"]);
    const doctor = await planAndRun(fx, { command: ["doctor"], options: { fix: true } });
    expect(doctor.status).toBe(202);
    await until(() => fx!.exec.realRuns().length === 1);
    expect(fx.exec.realRuns()[0]!.argv).toEqual(["remote", "doctor", "--fix", "--json"]);
    await fx.stop();
    // Spec 0049 (DEC-001): the tailscale command, login included, exists in the four editions with the service.
    fx = await startApiFixture({ edition: "server" });
    const server = await fx.call("POST", "/api/v1/operations", { body: { command: ["tailscale", "login"], dry_run: true } });
    expect(server.status).toBe(201);
    expect(server.json.data.plan.argv).toEqual(["setupvibe", "server", "tailscale", "login", "--url-only", "--json"]);
  });
});

describe("senha do user create por stdin_secret", () => {
  const SECRET = "Senha-Da-Conta-Nova-0031";

  // SPECSFY: SPEC-0031 AC-031 US-003 FR-011 NFR-001
  test("AC-031 o segredo chega ao stdin do command e não fica no banco, no log nem na resposta", async () => {
    fx = await startApiFixture({ edition: "server" });
    const run = await planAndRun(fx, { command: ["user", "create"], args: ["ana"], options: { sudo: true } }, { stdin_secret: SECRET });
    expect(run.status, run.text).toBe(202);
    await until(() => fx!.exec.realRuns().length === 1);
    const real = fx.exec.realRuns()[0]!;
    expect(real.argv).toEqual(["server", "user", "create", "ana", "--sudo", "--password-stdin", "--json"]);
    expect(real.stdin).toBe(`${SECRET}\n`);
    expect(fx.exec.runs.filter((r) => r.argv.includes("--dry-run")).every((r) => r.stdin === undefined)).toBe(true);
    await until(() => running(fx!) === 0);
    const id = run.json.data.id as string;
    const view = await fx.call("GET", `/api/v1/operations/${id}`);
    const dump = JSON.stringify([fx.db.query("SELECT * FROM operations").all(), fx.db.query("SELECT * FROM operation_events").all()]);
    for (const text of [run.text, view.text, dump, fx.log()]) expect(text).not.toContain(SECRET);
  });

  // SPECSFY: SPEC-0031 AC-032 US-005 FR-011 FR-002 NFR-001
  test("AC-032 stdin_secret só com sessão: a chave da API é recusada sem executar", async () => {
    fx = await startApiFixture({ edition: "server" });
    const planned = await fx.call("POST", "/api/v1/operations", { auth: "key", body: { command: ["user", "create"], args: ["ana"], dry_run: true } });
    expect(planned.status).toBe(201);
    const refused = await fx.call("POST", "/api/v1/operations", { auth: "key", body: { command: ["user", "create"], args: ["ana"], confirm: true, plan_id: planned.json.data.id, stdin_secret: SECRET } });
    expect([refused.status, refused.json.error.code]).toEqual([403, "session_required"]);
    expect(fx.exec.realRuns()).toHaveLength(0);
    const log = fx.log();
    expect(log).not.toContain(SECRET);
    for (const value of [API_KEY, SESSION_TOKEN]) expect(log).not.toContain(value);
  });

  // SPECSFY: SPEC-0031 AC-033 US-003 FR-011 FR-006
  test("AC-033 user create confirmado exige stdin_secret e os outros commands o recusam", async () => {
    fx = await startApiFixture({ edition: "server" });
    const missing = await planAndRun(fx, { command: ["user", "create"], args: ["ana"] });
    expect([missing.status, missing.json.error.code, missing.json.error.details.field]).toEqual([400, "usage", "stdin_secret"]);
    const other = await planAndRun(fx, { command: ["install"], args: ["docker"] }, { stdin_secret: SECRET });
    expect([other.status, other.json.error.code, other.json.error.details.field]).toEqual([400, "usage", "stdin_secret"]);
    const empty = await planAndRun(fx, { command: ["user", "create"], args: ["ana"] }, { stdin_secret: "" });
    expect([empty.status, empty.json.error.details.field]).toEqual([400, "stdin_secret"]);
    const explicit = await fx.call("POST", "/api/v1/operations", { body: { command: ["user", "create"], args: ["ana"], options: { "password-stdin": true }, dry_run: true } });
    expect(explicit.status).toBe(201);
    expect(fx.exec.realRuns()).toHaveLength(0);
    expect(fx.log()).not.toContain(SECRET);
  });
});

describe("uma operação por vez entre API, MCP e terminal", () => {
  // SPECSFY: SPEC-0031 AC-034 US-003 FR-007 NFR-003
  test("AC-034 operação running do MCP no banco faz a API responder locked", async () => {
    fx = await startApiFixture({ edition: "server" });
    const { startRun } = await import("../service/api/operations/store");
    const mcp = startRun(fx.db, { edition: "server", command: ["install"], args: ["git"], options: {}, actor: "mcp", planId: null }, Date.now());
    const blocked = await planAndRun(fx, { command: ["install"], args: ["docker"] });
    expect([blocked.status, blocked.json.error.code, blocked.json.error.details.running]).toEqual([409, "locked", mcp.id]);
    expect(fx.exec.realRuns()).toHaveLength(0);
    fx.db.query("UPDATE operations SET status = 'succeeded' WHERE id = ?").run(mcp.id);
    expect((await planAndRun(fx, { command: ["install"], args: ["docker"] })).status).toBe(202);
  });
});

describe("executor de verdade e envelope indentado", () => {
  // SPECSFY: SPEC-0031 AC-035 US-003 FR-006 FR-007 FR-010
  test("AC-035 o executor real lê o envelope de várias linhas e os eventos NDJSON viram eventos da operação", async () => {
    const { lastEnvelope } = await import("../core/cli/envelope");
    const indented = JSON.stringify({ ok: true, command: "doctor", data: { findings: [{ id: "a" }] } }, null, 2);
    const events = [JSON.stringify({ time: "t", item: "s1", action: "install", status: "ok" }), JSON.stringify({ time: "t", item: "s2", action: "install", status: "ok" })];
    expect(lastEnvelope(indented)).toMatchObject({ ok: true, command: "doctor" });
    expect(lastEnvelope([...events, indented].join("\n"))).toMatchObject({ ok: true, data: { findings: [{ id: "a" }] } });
    expect(lastEnvelope([...events, JSON.stringify({ ok: false, error: { code: 2 } })].join("\n"))).toMatchObject({ ok: false });
    expect(lastEnvelope(events.join("\n"))).toBeUndefined();
    const { lastEnvelope: mcpEnvelope } = await import("../mcp/tools");
    expect(mcpEnvelope([...events, indented].join("\n"))).toEqual(lastEnvelope([...events, indented].join("\n")) as never);

    const { createSpawnExecutor } = await import("../service/api/operations/runner");
    const real = createSpawnExecutor(() => [process.execPath, join(import.meta.dir, "../../main.ts")]);
    const lines: string[] = [];
    const end = await real(["server", "doctor", "--fix", "--dry-run", "--json"], (line) => lines.push(line)).done;
    expect(end.exitCode).toBe(0);
    const envelope = lastEnvelope(end.stdout);
    expect(envelope?.ok).toBe(true);
    expect((envelope?.data as { dryRun?: boolean }).dryRun).toBe(true);
    expect(end.stdout.split("\n").length).toBeGreaterThan(3);

    // Plan through the real executor: the preview of the binary arrives as an indented envelope.
    fx = await startApiFixture({ edition: "server", executor: real });
    const planned = await fx.call("POST", "/api/v1/operations", { body: { command: ["doctor"], options: { fix: true }, dry_run: true } });
    expect(planned.status, planned.text).toBe(201);
    expect(planned.json.data.status).toBe("planned");
    expect(planned.json.data.plan).toMatchObject({ preview: true, data: { dryRun: true } });
    await fx.stop();

    // A run whose command prints NDJSON steps and then the indented envelope keeps the steps and the result.
    fx = await startApiFixture({ edition: "server" });
    const envelope2 = JSON.stringify({ ok: true, command: "install", data: { dryRun: false, results: [{ id: "s1", status: "ok" }] } }, null, 2);
    fx.exec.script = (argv) => (argv.includes("--dry-run") ? { lines: JSON.stringify({ ok: true, command: "install", data: { dryRun: true, steps: [] } }, null, 2).split("\n") } : { lines: [...events, ...envelope2.split("\n")], exitCode: 0 });
    const run = await planAndRun(fx, { command: ["install"], args: ["docker"] });
    expect(run.status).toBe(202);
    await until(() => running(fx!) === 0);
    const done = await fx.call("GET", `/api/v1/operations/${run.json.data.id}`);
    expect(done.json.data.status).toBe("succeeded");
    expect(done.json.data.result).toMatchObject({ ok: true, data: { results: [{ id: "s1" }] } });
    expect(done.json.data.events.map((e: { event: { item: string } }) => e.event.item)).toEqual(["s1", "s2"]);
  }, 30_000);
});

describe("passos ao vivo e dados da web", () => {
  // SPECSFY: SPEC-0031 AC-036 US-004 FR-008 FR-010
  test("AC-036 executePlan com --json escreve um evento NDJSON por passo antes do envelope e o texto não muda", async () => {
    const { executePlan } = await import("../commands/execute");
    const { dryRunner } = await import("../exec/runner");
    const steps = [{ id: "s1", description: "Passo um", commands: [{ argv: ["true"] }] }, { id: "s2", description: "Passo dois", commands: [{ argv: ["true"] }] }];
    const written: string[] = [];
    const errors: string[] = [];
    const original = process.stdout.write.bind(process.stdout);
    (process.stdout as { write: unknown }).write = (chunk: string) => (written.push(String(chunk)), true);
    try {
      const home = process.env[HOME_VARIABLE];
      const scratch = (await import("node:fs")).mkdtempSync(join((await import("node:os")).tmpdir(), "sv-events-"));
      process.env[HOME_VARIABLE] = scratch;
      try {
        const json = await executePlan({ args: [], options: {}, json: true, path: ["install"], stdout: () => {}, stderr: (t) => errors.push(t), interactive: false }, "install", steps as never, {}, dryRunner());
        expect(json.code ?? 0).toBe(0);
        const text = await executePlan({ args: [], options: {}, json: false, path: ["install"], stdout: () => {}, stderr: (t) => errors.push(t), interactive: false }, "install", steps as never, {}, dryRunner());
        expect(text.code ?? 0).toBe(0);
      } finally {
        if (home === undefined) delete process.env[HOME_VARIABLE];
        else process.env[HOME_VARIABLE] = home;
        (await import("node:fs")).rmSync(scratch, { recursive: true, force: true });
      }
    } finally {
      (process.stdout as { write: unknown }).write = original;
    }
    const events = written.join("").trim().split("\n").map((line) => JSON.parse(line));
    expect(events.map((e) => [e.item, e.action, e.status])).toEqual([["s1", "install", "ok"], ["s2", "install", "ok"]]);
    // Text mode: the steps go to stderr for people, nothing extra on stdout.
    expect(errors.filter((line) => line.includes("Passo"))).toHaveLength(2);
  });

  // SPECSFY: SPEC-0031 AC-037 US-001 FR-003 NFR-004
  test("AC-037 cada item do inventário traz a homepage do item", async () => {
    fx = await startApiFixture({ edition: "server" });
    const inventory = await fx.call("GET", "/api/v1/inventory");
    expect(inventory.status).toBe(200);
    const items = inventory.json.data.categories.flatMap((c: { items: Array<{ id: string; homepage?: string }> }) => c.items);
    if (inventory.json.data.system) {
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) expect(typeof item.homepage, item.id).toBe("string");
    }
    const { inventoryData } = await import("../service/api/routes/modules");
    const data = inventoryData("server");
    for (const category of data.categories) for (const item of category.items) expect(item.homepage).toMatch(/^https?:\/\//);
  });
});
