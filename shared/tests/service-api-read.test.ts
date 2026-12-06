/**
 * Read routes of the API (spec 0031): system, modules, logs, live reading
 * and history, through the real service with the fixture of
 * fixtures/service-api.ts.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withEdition } from "../core/app/edition";
import { availableScreens } from "../core/tui/screens/index";
import { seedCpuWeek, startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

const p95 = (values: number[]) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]!;

describe("API read routes", () => {
  // SPECSFY: SPEC-0031 AC-001 US-001 FR-001 FR-003 NFR-002
  test("AC-001 GET /api/v1/system com sessão devolve o envelope e os campos do sistema abaixo de 200 ms", async () => {
    fx = await startApiFixture({ edition: "server" });
    const reply = await fx.call("GET", "/api/v1/system");
    expect(reply.status).toBe(200);
    expect(reply.json.ok).toBe(true);
    for (const field of ["version", "edition", "os", "kernel", "arch", "uptime_sec"]) expect(reply.json.data).toHaveProperty(field);
    expect(reply.json.data.edition).toBe("server");
    const times: number[] = [];
    for (let i = 0; i < 100; i++) times.push((await fx.call("GET", "/api/v1/system")).ms);
    expect(p95(times)).toBeLessThan(200);
  });

  // SPECSFY: SPEC-0031 AC-002 US-001 FR-001 FR-003 NFR-004
  test("AC-002 GET /api/v1/modules segue availableScreens da edição e /qemu fora da Omarchy devolve 404", async () => {
    fx = await startApiFixture({ edition: "linux" });
    const reply = await fx.call("GET", "/api/v1/modules");
    expect(reply.status).toBe(200);
    const expected = withEdition("linux", () => availableScreens().map((s) => s.id));
    expect(reply.json.data.map((m: { id: string }) => m.id)).toEqual(expected);
    for (const module of reply.json.data) expect(module.route).toMatch(/^\/api\/v1\//);
    const qemu = await fx.call("GET", "/api/v1/qemu");
    expect(qemu.status).toBe(404);
    expect(qemu.json.error.code).toBe("not_found");
  });

  // SPECSFY: SPEC-0031 AC-003 US-001 FR-001 FR-003 NFR-001
  test("AC-003 GET /api/v1/logs com travessia de diretório devolve 400 usage sem ler fora de logs", async () => {
    fx = await startApiFixture();
    const logs = join(fx.home, ".setupvibe", "logs");
    mkdirSync(logs, { recursive: true });
    writeFileSync(join(logs, "2026-12-06T10-00-00-000Z-install.log"), `${JSON.stringify({ time: "2026-12-06T10:00:00.000Z", item: "git", action: "install", status: "ok" })}\n`);
    const bad = await fx.call("GET", "/api/v1/logs?run=../../etc/passwd");
    expect(bad.status).toBe(400);
    expect(bad.json.error.code).toBe("usage");
    expect(bad.json.error.details.field).toBe("run");
    expect(bad.text).not.toContain("root:");
    const good = await fx.call("GET", "/api/v1/logs?run=2026-12-06T10-00-00-000Z-install.log");
    expect(good.status).toBe(200);
    expect(good.json.data.runs).toContain("2026-12-06T10-00-00-000Z-install.log");
    expect(good.json.data.events[0]).toMatchObject({ item: "git", action: "install", status: "ok" });
  });

  // SPECSFY: SPEC-0031 AC-004 US-001 FR-004 NFR-002
  test("AC-004 histórico de 7 dias de cpu com passo de 3600 s devolve 168 pontos abaixo de 500 ms", async () => {
    const now = Math.floor(Date.now() / 60_000) * 60;
    fx = await startApiFixture({ seed: (db) => seedCpuWeek(db, now) });
    const from = new Date((now - 7 * 86_400) * 1000).toISOString();
    const to = new Date(now * 1000).toISOString();
    const reply = await fx.call("GET", `/api/v1/stats/history?metric=cpu&from=${from}&to=${to}&step=3600`);
    expect(reply.status).toBe(200);
    expect(reply.json.data.metric).toBe("cpu");
    expect(reply.json.data.step).toBe(3600);
    expect(reply.json.data.points).toHaveLength(168);
    for (const field of ["at", "avg", "min", "max"]) expect(reply.json.data.points[0]).toHaveProperty(field);
    expect(reply.ms).toBeLessThan(500);
  });

  // SPECSFY: SPEC-0031 AC-005 FR-001 FR-004 NFR-003
  test("AC-005 histórico com intervalo, passo ou métrica fora do limite devolve 400 com o campo", async () => {
    fx = await startApiFixture();
    const now = Date.now();
    const old = await fx.call("GET", `/api/v1/stats/history?metric=cpu&from=${now - 8 * 86_400_000}&to=${now}&step=3600`);
    expect(old.status).toBe(400);
    expect(old.json.error.code).toBe("usage");
    expect(old.json.error.details.field).toBe("from");
    const step = await fx.call("GET", `/api/v1/stats/history?metric=cpu&from=${now - 3_600_000}&to=${now}&step=10`);
    expect(step.status).toBe(400);
    expect(step.json.error.details.field).toBe("step");
    const metric = await fx.call("GET", `/api/v1/stats/history?metric=senha&from=${now - 3_600_000}&to=${now}&step=60`);
    expect(metric.status).toBe(400);
    expect(metric.json.error.details.field).toBe("metric");
    expect(metric.json.error.details.accepted).toContain("cpu");
  });

  // SPECSFY: SPEC-0031 AC-006 US-001 FR-004 NFR-002
  test("AC-006 stats/live devolve 503 no_reading antes da primeira leitura e 200 depois", async () => {
    fx = await startApiFixture();
    const before = await fx.call("GET", "/api/v1/stats/live");
    expect(before.status).toBe(503);
    expect(before.json.error.code).toBe("no_reading");
    expect(before.headers.get("retry-after")).toBe("2");
    fx.live.push();
    const after = await fx.call("GET", "/api/v1/stats/live");
    expect(after.status).toBe(200);
    for (const field of ["cpu", "per_core", "mem", "swap", "load", "net", "disks", "measured_at"]) expect(after.json.data).toHaveProperty(field);
  });
});
