/**
 * The sudo password typed in the web (spec 0036, FR-001 to FR-007): the plan
 * says whether the operation needs root and whether sudo asks for a
 * password, the confirmed run takes `sudo_secret` only from a session, the
 * service checks it once before running (403 `sudo_denied`, plan kept), counts
 * wrong passwords in its own limiter (429 after five), hands the password to
 * the executor on the sudo channel (fd 3 of the real executor) and runs
 * `sudo -k` at the end. The value never reaches the database, the log, an
 * answer or a live event.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { sudoDeps } from "../service/api/operations/sudo";
import { submitOperation } from "../service/api/operations";
import { installApi } from "../service/api/routes";
import { Router } from "../service/router";
import { startApiFixture, until, type ApiFixture, type FakeScript, SESSION_COOKIE } from "./fixtures/service-api";

const GOOD = "Senha-Do-Sudo-0036";
const WRONG = "Errada-Do-Sudo-0036";

let fx: ApiFixture | undefined;
const original = { ...sudoDeps };
const sudo = { root: false, passwordless: false, validations: [] as string[], passwordlessCalls: 0, forgets: 0 };

beforeEach(() => {
  Object.assign(sudo, { root: false, passwordless: false, validations: [], passwordlessCalls: 0, forgets: 0 });
  sudoDeps.isRoot = () => sudo.root;
  sudoDeps.passwordless = () => (sudo.passwordlessCalls++, sudo.passwordless);
  sudoDeps.validate = async (secret: string) => (sudo.validations.push(secret), secret === GOOD);
  sudoDeps.forget = () => {
    sudo.forgets++;
  };
});

afterEach(async () => {
  Object.assign(sudoDeps, original);
  await fx?.stop();
  fx = undefined;
});

/** Dry runs answer a plan that runs sudo (or not); real runs succeed, or end like a sudo without a password. */
function scriptWith(sudoRequired: boolean, realExit = 0) {
  return (argv: string[]): FakeScript => {
    if (argv.includes("--dry-run")) return { lines: [JSON.stringify({ ok: true, command: "install", data: { dryRun: true, sudoRequired, steps: [{ id: "apt", description: "Install git", commands: ["sudo apt-get install -y git"] }] } })], exitCode: 0 };
    if (realExit === 13) return { lines: [JSON.stringify({ ok: false, command: "install", error: { code: 13, name: "SUDO_PASSWORD", message: "sudo asks for a password and there is no terminal to type it." } })], exitCode: 13 };
    return { lines: [JSON.stringify({ item: "apt", status: "ok" }), JSON.stringify({ ok: true, command: "install", data: { installed: ["git"] } })], exitCode: 0 };
  };
}

const running = (f: ApiFixture) => (f.db.query("SELECT COUNT(*) AS n FROM operations WHERE mode = 'run' AND status = 'running'").get() as { n: number }).n;

async function plan(f: ApiFixture, body: Record<string, unknown> = { command: ["install"], args: ["git"] }, headers: Record<string, string> = {}) {
  const planned = await f.call("POST", "/api/v1/operations", { body: { ...body, dry_run: true }, headers });
  expect(planned.status, planned.text).toBe(201);
  return planned;
}

async function confirm(f: ApiFixture, planId: string, extra: Record<string, unknown> = {}, init: { auth?: "session" | "key"; headers?: Record<string, string> } = {}, body: Record<string, unknown> = { command: ["install"], args: ["git"] }) {
  return f.call("POST", "/api/v1/operations", { ...init, body: { ...body, confirm: true, plan_id: planId, ...extra } });
}

describe("plano com sudo", () => {
  // SPECSFY: SPEC-0036 AC-001 US-001 FR-001 NFR-003
  test("AC-001 o plano traz plan.sudo required true e passwordless false com sudo que pede senha", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const planned = await plan(fx);
    expect(planned.json.data.plan.sudo).toEqual({ required: true, passwordless: false });
    expect(sudo.passwordlessCalls).toBe(1);
    expect(planned.json.data.plan.preview).toBe(true);
  });

  // SPECSFY: SPEC-0036 AC-002 US-001 FR-001
  test("AC-002 plan.sudo traz required false sem root e passwordless true com sudo sem senha", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(false);
    expect((await plan(fx)).json.data.plan.sudo.required).toBe(false);
    fx.exec.script = scriptWith(true);
    sudo.passwordless = true;
    expect((await plan(fx)).json.data.plan.sudo).toEqual({ required: true, passwordless: true });
  });

  // SPECSFY: SPEC-0036 AC-003 US-001 FR-001 FR-004
  test("AC-003 com o serviço como root o plano traz passwordless true sem consultar o sudo", async () => {
    fx = await startApiFixture({ edition: "server" });
    fx.exec.script = scriptWith(true);
    sudo.root = true;
    const planned = await plan(fx);
    expect(planned.json.data.plan.sudo).toEqual({ required: true, passwordless: true });
    expect(sudo.passwordlessCalls).toBe(0);
  });
});

describe("senha do sudo na execução", () => {
  // SPECSFY: SPEC-0036 AC-004 US-001 FR-002 FR-003 FR-007 NFR-001
  test("AC-004 a senha certa é validada uma vez, vai ao canal do sudo do executor e o serviço roda sudo -k no fim", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const planned = await plan(fx);
    const run = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD });
    expect(run.status, run.text).toBe(202);
    expect(sudo.validations).toEqual([GOOD]);
    await until(() => fx!.exec.realRuns().length === 1 && running(fx!) === 0);
    const real = fx.exec.realRuns()[0]!;
    expect(real.sudo).toBe(GOOD);
    expect(real.stdin).toBeUndefined();
    expect(real.argv.join(" ")).not.toContain(GOOD);
    await until(() => sudo.forgets === 1);
    expect(fx.exec.runs.filter((r) => r.argv.includes("--dry-run")).every((r) => r.sudo === undefined)).toBe(true);
  });

  // SPECSFY: SPEC-0036 AC-005 US-001 US-002 FR-002 FR-006 NFR-002
  test("AC-005 a senha errada responde 403 sudo_denied, nada executa e o plano segue válido", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const planned = await plan(fx);
    const denied = await confirm(fx, planned.json.data.id, { sudo_secret: WRONG });
    expect([denied.status, denied.json.error.code]).toEqual([403, "sudo_denied"]);
    expect(denied.text).not.toContain(WRONG);
    expect(fx.exec.realRuns()).toHaveLength(0);
    const row = fx.db.query("SELECT status FROM operations WHERE id = ?").get(planned.json.data.id) as { status: string };
    expect(row.status).toBe("planned");
    const run = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD });
    expect(run.status, run.text).toBe(202);
    await until(() => fx!.exec.realRuns().length === 1);
  });

  // SPECSFY: SPEC-0036 AC-006 US-001 FR-004 NFR-003
  test("AC-006 sem sudo_secret a operação começa sem canal do sudo e termina com 13 e SUDO_PASSWORD", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true, 13);
    const planned = await plan(fx);
    const run = await confirm(fx, planned.json.data.id);
    expect(run.status, run.text).toBe(202);
    await until(() => running(fx!) === 0 && fx!.exec.realRuns().length === 1);
    expect(fx.exec.realRuns()[0]!.sudo).toBeUndefined();
    const view = await fx.call("GET", `/api/v1/operations/${run.json.data.id}`);
    expect([view.json.data.status, view.json.data.exit_code, view.json.data.result.error.name]).toEqual(["failed", 13, "SUDO_PASSWORD"]);
    expect(sudo.validations).toHaveLength(0);
    expect(sudo.forgets).toBe(0);
  });

  // SPECSFY: SPEC-0036 AC-014 US-001 FR-004 FR-005
  test("AC-014 com o serviço como root sudo_secret é ignorado com o aviso sudo_secret_ignored", async () => {
    fx = await startApiFixture({ edition: "server" });
    fx.exec.script = scriptWith(true);
    sudo.root = true;
    const planned = await plan(fx);
    const run = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD });
    expect(run.status, run.text).toBe(202);
    expect(run.json.data.notices).toEqual(["sudo_secret_ignored"]);
    await until(() => fx!.exec.realRuns().length === 1);
    expect(fx.exec.realRuns()[0]!.sudo).toBeUndefined();
    expect(sudo.validations).toHaveLength(0);
    expect(run.text).not.toContain(GOOD);
  });

  // SPECSFY: SPEC-0036 AC-011 US-001 FR-003 NFR-001
  test("AC-011 stdin_secret no stdin e sudo_secret no canal do sudo na mesma operação", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const body = { command: ["user", "create"], args: ["ana"] };
    const planned = await plan(fx, body);
    const run = await confirm(fx, planned.json.data.id, { stdin_secret: "Senha-Da-Ana", sudo_secret: GOOD }, {}, body);
    expect(run.status, run.text).toBe(202);
    await until(() => fx!.exec.realRuns().length === 1);
    const real = fx.exec.realRuns()[0]!;
    expect(real.stdin).toBe("Senha-Da-Ana\n");
    expect(real.sudo).toBe(GOOD);
  });
});

describe("proteção da senha do sudo", () => {
  // SPECSFY: SPEC-0036 AC-007 US-002 FR-005
  test("AC-007 chave da API e MCP recebem 403 session_required com sudo_secret", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const planned = await fx.call("POST", "/api/v1/operations", { auth: "key", body: { command: ["install"], args: ["git"], dry_run: true } });
    expect(planned.status).toBe(201);
    const refused = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD }, { auth: "key" });
    expect([refused.status, refused.json.error.code, refused.json.error.details.field]).toEqual([403, "session_required", "sudo_secret"]);
    const api = installApi({ router: new Router(), edition: "linux", db: () => fx!.db, live: fx.live, executor: fx.exec.exec });
    const mcp = submitOperation(api.runtime, { command: ["install"], args: ["git"], confirm: true, sudo_secret: GOOD }, { actor: "mcp", ip: "127.0.0.1", skipPlan: true });
    await expect(mcp).rejects.toMatchObject({ status: 403, code: "session_required" });
    expect(fx.exec.realRuns()).toHaveLength(0);
    expect(sudo.validations).toHaveLength(0);
  });

  // SPECSFY: SPEC-0036 AC-008 US-002 FR-006 NFR-002
  test("AC-008 cinco senhas erradas da sessão levam a 429 too_many_attempts sem validar a sexta", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const planned = await plan(fx);
    for (let i = 1; i <= 5; i++) {
      const denied = await confirm(fx, planned.json.data.id, { sudo_secret: WRONG }, { headers: { "X-Forwarded-For": `10.0.0.${i}` } });
      expect(denied.status).toBe(403);
    }
    const blocked = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD }, { headers: { "X-Forwarded-For": "10.0.0.9" } });
    expect([blocked.status, blocked.json.error.code]).toEqual([429, "too_many_attempts"]);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(sudo.validations).toHaveLength(5);
    expect(fx.exec.realRuns()).toHaveLength(0);
  });

  // SPECSFY: SPEC-0036 AC-018 US-002 FR-006 NFR-002
  test("AC-018 o limitador do sudo não grava em login_attempts e conta por IP entre sessões", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const tokens = ["sess-0036-a-abcdefghijklmnop", "sess-0036-b-abcdefghijklmnop", "sess-0036-c-abcdefghijklmnop"];
    for (const token of tokens) fx.guard.sessions.add(token);
    const planned = await plan(fx);
    for (let i = 0; i < 5; i++) {
      const cookie = `setupvibe_session=${tokens[i % 2]}`;
      const denied = await confirm(fx, planned.json.data.id, { sudo_secret: WRONG }, { headers: { Cookie: cookie, "X-Forwarded-For": "10.9.9.9" } });
      expect(denied.status).toBe(403);
    }
    const other = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD }, { headers: { Cookie: `setupvibe_session=${tokens[2]}`, "X-Forwarded-For": "10.9.9.9" } });
    expect([other.status, other.json.error.code]).toEqual([429, "too_many_attempts"]);
    const fresh = await confirm(fx, planned.json.data.id, { sudo_secret: GOOD }, { headers: { Cookie: SESSION_COOKIE, "X-Forwarded-For": "10.1.1.1" } });
    expect(fresh.status, fresh.text).toBe(202);
    expect((fx.db.query("SELECT COUNT(*) AS n FROM login_attempts").get() as { n: number }).n).toBe(0);
  });

  // SPECSFY: SPEC-0036 AC-009 US-002 FR-005 FR-007 NFR-001
  test("AC-009 o valor da senha não aparece no banco, no log, nas respostas nem nos eventos publicados", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const answers: string[] = [];
    const first = await plan(fx);
    answers.push(first.text);
    const denied = await confirm(fx, first.json.data.id, { sudo_secret: WRONG });
    answers.push(denied.text);
    const run = await confirm(fx, first.json.data.id, { sudo_secret: GOOD });
    answers.push(run.text);
    await until(() => running(fx!) === 0 && fx!.exec.realRuns().length === 1);
    answers.push((await fx.call("GET", `/api/v1/operations/${run.json.data.id}`)).text, (await fx.call("GET", "/api/v1/operations")).text);

    // The live events of a run, read from the same runtime the routes use.
    const api = installApi({ router: new Router(), edition: "linux", db: () => fx!.db, live: fx.live, executor: fx.exec.exec });
    const events: string[] = [];
    const publish = api.runtime.hub.publish;
    api.runtime.hub.publish = (topic, data) => (events.push(JSON.stringify({ topic, data })), publish(topic, data));
    const second = await submitOperation(api.runtime, { command: ["install"], args: ["git"], dry_run: true }, { actor: "session", ip: "127.0.0.1", session: true });
    const direct = await submitOperation(api.runtime, { command: ["install"], args: ["git"], confirm: true, plan_id: (second.data as { id: string }).id, sudo_secret: GOOD }, { actor: "session", ip: "127.0.0.1", session: true });
    expect(direct.status).toBe(202);
    await until(() => running(fx!) === 0 && events.some((e) => e.includes("succeeded")));

    const dump = JSON.stringify([fx.db.query("SELECT * FROM operations").all(), fx.db.query("SELECT * FROM operation_events").all()]);
    for (const text of [...answers, ...events, dump, fx.log()]) {
      expect(text).not.toContain(GOOD);
      expect(text).not.toContain(WRONG);
    }
    expect(fx.log()).toContain("sudo_denied");
  });

  // SPECSFY: SPEC-0036 AC-016 US-002 FR-002 FR-005
  test("AC-016 sudo_secret inválido ou junto do plano responde 400 usage sem repetir o valor", async () => {
    fx = await startApiFixture({ edition: "linux" });
    fx.exec.script = scriptWith(true);
    const planned = await plan(fx);
    for (const value of ["", "linha\nquebrada", "x".repeat(4097), 42]) {
      const bad = await confirm(fx, planned.json.data.id, { sudo_secret: value });
      expect([bad.status, bad.json.error.code, bad.json.error.details.field]).toEqual([400, "usage", "sudo_secret"]);
      if (typeof value === "string" && value) expect(bad.text).not.toContain(value.slice(0, 20));
    }
    const withPlan = await fx.call("POST", "/api/v1/operations", { body: { command: ["install"], args: ["git"], dry_run: true, sudo_secret: GOOD } });
    expect([withPlan.status, withPlan.json.error.details.field]).toEqual([400, "sudo_secret"]);
    expect(withPlan.text).not.toContain(GOOD);
    expect(sudo.validations).toHaveLength(0);
    expect(fx.exec.realRuns()).toHaveLength(0);
  });
});
