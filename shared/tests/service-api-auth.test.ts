/**
 * Protection of the API (spec 0031): the guard decisions of spec 0030 on the
 * routes of this spec, the actor of each operation and the service log
 * without credentials.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { API_KEY, API_KEY_PREFIX, KEY_DIGEST, SESSION_COOKIE, SESSION_TOKEN, startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

const install = { command: ["install"], args: ["docker"] };

describe("API protection", () => {
  // SPECSFY: SPEC-0031 AC-017 US-005 FR-002 NFR-001
  test("AC-017 chave aceita com a API ligada, api_disabled com ela desligada e a sessão segue valendo", async () => {
    fx = await startApiFixture();
    const on = await fx.call("GET", "/api/v1/system", { auth: "key" });
    expect(on.status).toBe(200);
    fx.guard.apiEnabled = false;
    const off = await fx.call("GET", "/api/v1/system", { auth: "key" });
    expect(off.status).toBe(403);
    expect(off.json.error.code).toBe("api_disabled");
    const session = await fx.call("GET", "/api/v1/system", { auth: "session" });
    expect(session.status).toBe(200);
    for (const reply of [on, off, session]) for (const secret of [API_KEY, KEY_DIGEST, SESSION_TOKEN]) expect(reply.text).not.toContain(secret);
  });

  // SPECSFY: SPEC-0031 AC-018 US-005 FR-002 NFR-003
  test("AC-018 sem conta devolve setup_required e a sexta chave errada do mesmo IP recebe 429", async () => {
    fx = await startApiFixture();
    fx.guard.account = false;
    const setup = await fx.call("GET", "/api/v1/system");
    expect(setup.status).toBe(409);
    expect(setup.json.error.code).toBe("setup_required");
    fx.guard.account = true;
    for (let i = 0; i < 5; i++) {
      const wrong = await fx.call("GET", "/api/v1/system", { auth: "none", headers: { Authorization: `Bearer svk_wrong${i}` } });
      expect(wrong.status).toBe(401);
      expect(wrong.json.error.code).toBe("invalid_key");
    }
    const limited = await fx.call("GET", "/api/v1/system", { auth: "key" });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });

  // SPECSFY: SPEC-0031 AC-019 US-005 FR-002 FR-006
  test("AC-019 POST de operação com cookie e Origin de outro host devolve cross_origin sem executar", async () => {
    fx = await startApiFixture();
    const reply = await fx.call("POST", "/api/v1/operations", { body: { ...install, dry_run: true }, headers: { Origin: "http://evil.example" } });
    expect(reply.status).toBe(403);
    expect(reply.json.error.code).toBe("cross_origin");
    expect(fx.exec.runs).toHaveLength(0);
  });

  // SPECSFY: SPEC-0031 AC-023 US-005 FR-010 NFR-001
  test("AC-023 operações por sessão e por chave entram no log com o ator e sem credenciais", async () => {
    fx = await startApiFixture();
    for (const auth of ["session", "key"] as const) {
      const planned = await fx.call("POST", `/api/v1/operations?token=${SESSION_TOKEN}`, { auth, body: { ...install, dry_run: true } });
      expect(planned.status).toBe(201);
      const run = await fx.call("POST", "/api/v1/operations", { auth, body: { ...install, confirm: true, plan_id: planned.json.data.id } });
      expect(run.status).toBe(202);
      await until(() => fx!.log().includes(`"id":"${run.json.data.id}"`) && fx!.log().split("\n").some((l) => l.includes("operation_finished") && l.includes(run.json.data.id)));
    }
    const lines = fx.log().trim().split("\n").map((l) => JSON.parse(l));
    const events = lines.filter((l) => String(l.event).startsWith("operation_"));
    for (const name of ["operation_planned", "operation_started", "operation_finished"]) expect(events.some((e) => e.event === name)).toBe(true);
    for (const e of events) {
      expect(e.id).toBeTruthy();
      expect(e.command).toBe("install");
      expect(e.status).toBeTruthy();
      expect(e.ip).toBeTruthy();
    }
    expect(events.some((e) => e.actor === "session")).toBe(true);
    expect(events.some((e) => e.actor === `key:${API_KEY_PREFIX}`)).toBe(true);
    const text = fx.log();
    for (const secret of [SESSION_TOKEN, SESSION_COOKIE, API_KEY, KEY_DIGEST, "Bearer", "token="]) expect(text).not.toContain(secret);
  });
});
