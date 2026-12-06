/**
 * Operations of the API (spec 0031): plan with --dry-run, confirmed run with
 * the plan id, refusals of the catalog, one operation at a time, cancel and
 * a failing command, all with the fake executor.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { API_KEY, KEY_DIGEST, SESSION_TOKEN, startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

const install = { command: ["install"], args: ["docker"] };

async function plan(f: ApiFixture, body: Record<string, unknown> = install) {
  const reply = await f.call("POST", "/api/v1/operations", { body: { ...body, dry_run: true } });
  expect(reply.status).toBe(201);
  return reply.json.data as { id: string; status: string; plan: unknown; expires_at: string };
}

async function finished(f: ApiFixture, id: string) {
  let last: any;
  await until(() => false, 0).catch(() => {});
  const end = Date.now() + 3000;
  while (Date.now() < end) {
    last = (await f.call("GET", `/api/v1/operations/${id}`)).json;
    if (last?.data && !["running", "planned"].includes(last.data.status)) return last.data;
    await Bun.sleep(20);
  }
  throw new Error(`operation ${id} did not finish: ${JSON.stringify(last)}`);
}

describe("API operations", () => {
  // SPECSFY: SPEC-0031 AC-010 US-003 FR-006 NFR-004
  test("AC-010 dry_run devolve o plano sem executar e o executor recebe só o --dry-run", async () => {
    fx = await startApiFixture({ edition: "server" });
    const data = await plan(fx);
    expect(data.id).toBeTruthy();
    expect(data.status).toBe("planned");
    expect(data.plan).toBeTruthy();
    expect(Date.parse(data.expires_at) - Date.now()).toBeGreaterThan(9 * 60_000);
    expect(fx.exec.runs.map((r) => r.argv)).toEqual([["server", "install", "docker", "--dry-run", "--json"]]);
  });

  // SPECSFY: SPEC-0031 AC-011 US-003 FR-006 FR-007
  test("AC-011 confirm com plan_id executa o mesmo command e termina succeeded com o envelope", async () => {
    fx = await startApiFixture({ edition: "server" });
    const planned = await plan(fx);
    const run = await fx.call("POST", "/api/v1/operations", { body: { ...install, confirm: true, plan_id: planned.id } });
    expect(run.status).toBe(202);
    expect(run.json.data.status).toBe("running");
    expect(fx.exec.realRuns().map((r) => r.argv)).toEqual([["server", "install", "docker", "--json"]]);
    const done = await finished(fx, run.json.data.id);
    expect(done.status).toBe("succeeded");
    expect(done.exit_code).toBe(0);
    expect(done.result.ok).toBe(true);
    expect(done.events.length).toBeGreaterThan(0);
    const list = await fx.call("GET", "/api/v1/operations");
    expect(list.json.data.map((o: { id: string }) => o.id)).toContain(run.json.data.id);
    const again = await fx.call("POST", "/api/v1/operations", { body: { ...install, confirm: true, plan_id: planned.id } });
    expect(again.status).toBe(409);
  });

  // SPECSFY: SPEC-0031 AC-012 US-003 FR-006 FR-010 NFR-001 NFR-003
  test("AC-012 pedidos fora do contrato não executam e o log registra a recusa sem os argumentos", async () => {
    fx = await startApiFixture({ edition: "server" });
    const noPlan = await fx.call("POST", "/api/v1/operations", { body: { ...install, confirm: true } });
    expect([noPlan.status, noPlan.json.error.code]).toEqual([400, "plan_required"]);
    const planned = await plan(fx);
    const other = await fx.call("POST", "/api/v1/operations", { body: { command: ["install"], args: ["git"], confirm: true, plan_id: planned.id } });
    expect([other.status, other.json.error.code]).toEqual([409, "plan_mismatch"]);
    fx.db.query("UPDATE operations SET expires_at = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), planned.id);
    const expired = await fx.call("POST", "/api/v1/operations", { body: { ...install, confirm: true, plan_id: planned.id } });
    expect([expired.status, expired.json.error.code]).toEqual([409, "plan_expired"]);
    const secret = "segredo-do-argumento-xyz";
    const credentials = await fx.call("POST", "/api/v1/operations", { body: { command: ["credentials", "set"], args: [secret], dry_run: true } });
    // Outside the commands of shared/parity.ts since the integration batch (SPEC-0031 FR-005, AC-028).
    expect([credentials.status, credentials.json.error.code]).toEqual([403, "command_not_allowed"]);
    const option = await fx.call("POST", "/api/v1/operations", { body: { command: ["install"], args: ["docker"], options: { "--shell-hook": true }, dry_run: true } });
    expect([option.status, option.json.error.code]).toEqual([400, "unknown_option"]);
    const big = await fx.call("POST", "/api/v1/operations", { raw: JSON.stringify({ command: ["install"], args: ["x".repeat(70 * 1024)], dry_run: true }) });
    expect([big.status, big.json.error.code]).toEqual([413, "body_too_large"]);
    expect(fx.exec.realRuns()).toHaveLength(0);
    const log = fx.log();
    expect(log).toContain("operation_refused");
    expect(log).not.toContain(secret);
    for (const value of [SESSION_TOKEN, API_KEY, KEY_DIGEST]) expect(log).not.toContain(value);
  });

  // SPECSFY: SPEC-0031 AC-013 US-003 FR-007 NFR-003
  test("AC-013 segunda operação recusada com locked e DELETE cancela a primeira com SIGINT", async () => {
    fx = await startApiFixture({ edition: "server" });
    const base = fx.exec.script;
    fx.exec.script = (argv) => (argv.includes("--dry-run") ? base(argv) : { lines: [JSON.stringify({ event: "step", status: "start" })], hang: true });
    const first = await plan(fx);
    const run = await fx.call("POST", "/api/v1/operations", { body: { ...install, confirm: true, plan_id: first.id } });
    expect(run.status).toBe(202);
    const second = await plan(fx, { command: ["install"], args: ["git"] });
    const blocked = await fx.call("POST", "/api/v1/operations", { body: { command: ["install"], args: ["git"], confirm: true, plan_id: second.id } });
    expect(blocked.status).toBe(409);
    expect(blocked.json.error.code).toBe("locked");
    expect(blocked.json.error.details.running).toBe(run.json.data.id);
    const cancel = await fx.call("DELETE", `/api/v1/operations/${run.json.data.id}`);
    expect(cancel.status).toBe(200);
    expect(fx.exec.realRuns()[0]!.signals).toEqual(["SIGINT"]);
    const done = await finished(fx, run.json.data.id);
    expect(done.status).toBe("cancelled");
    expect(done.exit_code).toBe(130);
  });

  // SPECSFY: SPEC-0031 AC-024 US-003 FR-007 FR-010
  test("AC-024 command que sai com 13 termina failed com o erro SUDO_PASSWORD e grava a operação", async () => {
    fx = await startApiFixture({ edition: "server" });
    const base = fx.exec.script;
    fx.exec.script = (argv) => (argv.includes("--dry-run") ? base(argv) : { lines: [JSON.stringify({ ok: false, error: { code: 13, name: "SUDO_PASSWORD", message: "sudo asks for a password." } })], exitCode: 13 });
    const planned = await plan(fx);
    const run = await fx.call("POST", "/api/v1/operations", { body: { ...install, confirm: true, plan_id: planned.id } });
    const done = await finished(fx, run.json.data.id);
    expect(done.status).toBe("failed");
    expect(done.exit_code).toBe(13);
    expect(done.result.error.name).toBe("SUDO_PASSWORD");
    const row = fx.db.query("SELECT actor, command, args, started_at, finished_at FROM operations WHERE id = ?").get(run.json.data.id) as Record<string, string> & { command: string; args: string };
    expect(row.actor).toBe("session");
    expect(JSON.parse(row.command)).toEqual(["install"]);
    expect(JSON.parse(row.args)).toEqual(["docker"]);
    expect(row.started_at).toBeTruthy();
    expect(row.finished_at).toBeTruthy();
  });

  // SPECSFY: SPEC-0031 FR-007 FR-010
  test("migration 0003 cria operations e operation_events e grava a versão 3", async () => {
    fx = await startApiFixture();
    const tables = (fx.db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((t) => t.name);
    expect(tables).toEqual(expect.arrayContaining(["operations", "operation_events"]));
    const versions = (fx.db.query("SELECT version FROM schema_migrations").all() as Array<{ version: number }>).map((v) => v.version);
    expect(versions).toContain(3);
  });
});
