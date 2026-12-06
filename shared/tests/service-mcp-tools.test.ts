/**
 * Tools of the MCP over HTTP (spec 0032): the stdio tools run through the
 * operations of spec 0031 (plan, confirmation, one at a time, progress),
 * and the statistics and Docker tools read the same data as the API, with
 * the Docker ones present only while the access is on.
 */
import { afterEach, describe, expect, test } from "bun:test";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { insertMeasurements } from "../service/db";
import { startRun } from "../service/api/operations/store";
import { statsHistory } from "../service/api/routes/stats";
import { seedCpuWeek } from "./fixtures/service-api";
import { p95, startMcpFixture, type McpFixture } from "./fixtures/service-mcp";

const DOCKER_TOOLS = ["docker_info", "docker_containers", "docker_services", "docker_networks", "docker_volumes", "docker_images"];

let fx: McpFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

type ToolResult = { structuredContent?: Record<string, any>; isError?: boolean; content?: Array<{ type: string; text?: string }> };
const call = (client: Client, name: string, args: Record<string, unknown> = {}) => client.callTool({ name, arguments: args }) as Promise<ToolResult>;
const operations = (f: McpFixture) => f.db.query("SELECT * FROM operations ORDER BY created_at, id").all() as Array<Record<string, any>>;

/** Calls a tool that must not exist: the protocol error, or the error result the SDK returns for it. */
async function missingTool(client: Client, name: string): Promise<string> {
  try {
    const r = await call(client, name);
    expect(r.isError).toBe(true);
    return r.content?.map((c) => c.text ?? "").join(" ") ?? "";
  } catch (error) {
    return (error as Error).message;
  }
}

describe("commands through the operations", () => {
  // SPECSFY: SPEC-0032 AC-005 US-002 FR-004 FR-007 NFR-004
  test("install without dry_run returns the plan and records one plan operation by mcp", async () => {
    fx = await startMcpFixture({ edition: "server" });
    const client = await fx.client();
    const r = await call(client, "install", { items: ["docker"] });
    expect(r.isError).toBe(false);
    expect(r.structuredContent).toMatchObject({ exitCode: 0, ok: true, data: { dryRun: true } });
    expect(fx.exec.runs.map((x) => x.argv)).toEqual([["server", "install", "docker", "--dry-run", "--json"]]);
    const ops = operations(fx);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ mode: "plan", actor: "mcp", status: "planned", command: '["install"]', args: '["docker"]' });
    expect(JSON.stringify(ops)).not.toContain(fx.hash);
  });

  // SPECSFY: SPEC-0032 AC-006 US-002 FR-004
  test("remove needs confirm like stdio and the confirmed run is recorded as succeeded", async () => {
    fx = await startMcpFixture({ edition: "server" });
    const client = await fx.client();
    const refused = await call(client, "remove", { items: ["htop"], dry_run: false });
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent?.error).toBe("Removal needs confirm: true. Show the dry-run plan to the user and ask first.");
    expect(fx.exec.runs).toHaveLength(0);
    const done = await call(client, "remove", { items: ["htop"], dry_run: false, confirm: true });
    expect(done.isError).toBe(false);
    expect(fx.exec.runs.map((x) => x.argv)).toEqual([["server", "remove", "htop", "--yes", "--json"]]);
    const run = operations(fx).find((o) => o.mode === "run");
    expect(run).toMatchObject({ mode: "run", actor: "mcp", status: "succeeded", plan_id: null, exit_code: 0 });
  });

  // SPECSFY: SPEC-0032 AC-007 US-002 FR-004 NFR-003
  test("another running operation gives LOCKED, and a long tool sends progress with the idle timeout off", async () => {
    fx = await startMcpFixture({ edition: "server", progressMs: 50 });
    const client = await fx.client();
    const web = startRun(fx.db, { edition: "server", command: ["update"], args: [], options: {}, actor: "session", planId: null });
    const locked = await call(client, "update", { dry_run: false });
    expect(locked.isError).toBe(true);
    expect(locked.structuredContent).toMatchObject({ exitCode: 30, ok: false, error: { name: "LOCKED" } });
    expect(fx.exec.runs).toHaveLength(0);
    fx.db.query("UPDATE operations SET status = 'succeeded' WHERE id = ?").run(web.id);

    const base = fx.exec.script;
    fx.exec.script = (argv) => ({ ...base(argv), delayMs: 400 });
    const progress: number[] = [];
    const before = fx.timeoutsOff;
    const r = (await client.callTool({ name: "update", arguments: { dry_run: false } }, undefined, { onprogress: (p) => void progress.push(p.progress), timeout: 10_000 })) as ToolResult;
    expect(r.isError).toBe(false);
    expect(progress.length).toBeGreaterThanOrEqual(3);
    expect(fx.timeoutsOff).toBeGreaterThan(before);
    expect(operations(fx).at(-1)).toMatchObject({ mode: "run", actor: "mcp", status: "succeeded" });
  });
});

describe("statistics", () => {
  // SPECSFY: SPEC-0032 AC-008 US-003 FR-005 NFR-002
  test("stats_history returns the points of the API in under 200 ms and refuses a step of 10", async () => {
    fx = await startMcpFixture();
    const now = Math.floor(Date.now() / 1000);
    seedCpuWeek(fx.db, now);
    const query = { metric: "cpu", from: new Date((now - 86_400) * 1000).toISOString(), to: new Date(now * 1000).toISOString(), step: 3600 };
    const client = await fx.client();
    const times: number[] = [];
    let r: ToolResult | undefined;
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      r = await call(client, "stats_history", query);
      times.push(performance.now() - t0);
    }
    expect(r!.isError).toBeFalsy();
    expect(r!.structuredContent!.points).toHaveLength(24);
    expect(r!.structuredContent!.points).toEqual(statsHistory(fx.db, { ...query, step: "3600" }).points);
    expect(p95(times)).toBeLessThan(200);
    const bad = await call(client, "stats_history", { ...query, step: 10 });
    expect(bad.isError).toBe(true);
    expect(bad.structuredContent).toMatchObject({ exitCode: 2, field: "step" });
  });

  // SPECSFY: SPEC-0032 AC-009 US-003 FR-005
  test("stats_live asks to retry in 2 s before the first reading and returns it after", async () => {
    fx = await startMcpFixture();
    const client = await fx.client();
    const early = await call(client, "stats_live");
    expect(early.isError).toBe(true);
    expect(early.structuredContent).toMatchObject({ retry_after_sec: 2 });
    fx.live.push();
    const r = await call(client, "stats_live");
    expect(r.isError).toBeFalsy();
    for (const key of ["cpu", "mem", "swap", "load", "net", "disks", "measured_at"]) expect(r.structuredContent).toHaveProperty(key);
  });
});

describe("docker", () => {
  // SPECSFY: SPEC-0032 AC-010 US-003 FR-006 NFR-002
  test("with the access on, the six Docker tools are listed and docker_volumes brings the measured sizes", async () => {
    fx = await startMcpFixture({ docker: true, engine: { volumes: [{ name: "v1", size: 10 }, { name: "v2", size: 20 }, { name: "v3", size: 30 }] } });
    const measured = Math.floor(Date.now() / 1000);
    insertMeasurements(fx.db, ["v1", "v2", "v3"].map((name, i) => ({ measured_at: measured, kind: "docker_volume" as const, name, path: null, size_bytes: (i + 1) * 10, duration_ms: 1 })));
    const client = await fx.client();
    const names = (await client.listTools()).tools.map((t) => t.name);
    for (const t of DOCKER_TOOLS) expect(names).toContain(t);
    const times: number[] = [];
    let r: ToolResult | undefined;
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      r = await call(client, "docker_volumes");
      times.push(performance.now() - t0);
    }
    expect(r!.isError).toBeFalsy();
    const volumes = r!.structuredContent!.volumes as Array<Record<string, unknown>>;
    expect(volumes).toHaveLength(3);
    for (const v of volumes) {
      expect(v).toHaveProperty("name");
      expect(v).toHaveProperty("driver");
      expect(typeof v.size_bytes).toBe("number");
      expect(typeof v.size_measured_at).toBe("string");
    }
    expect(p95(times)).toBeLessThan(200);
  });

  // SPECSFY: SPEC-0032 AC-011 US-003 FR-006 NFR-001
  test("with the access off, no Docker tool exists and the socket is never opened", async () => {
    fx = await startMcpFixture({ docker: false, engine: {} });
    const client = await fx.client();
    const names = (await client.listTools()).tools.map((t) => t.name);
    expect(names.some((n) => n.startsWith("docker_"))).toBe(false);
    expect(await missingTool(client, "docker_containers")).toMatch(/not found/i);
    expect(fx.engine!.calls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0032 AC-019 US-003 FR-006 NFR-001
  test("turning the access off removes the Docker tools on the next request", async () => {
    fx = await startMcpFixture({ docker: true, engine: {} });
    const client = await fx.client();
    expect((await client.listTools()).tools.map((t) => t.name)).toContain("docker_images");
    const calls = fx.engine!.calls.length;
    fx.dockerEnabled.value = false;
    const names = (await client.listTools()).tools.map((t) => t.name);
    expect(names.some((n) => n.startsWith("docker_"))).toBe(false);
    expect(await missingTool(client, "docker_images")).toMatch(/not found/i);
    expect(fx.engine!.calls.length).toBe(calls);
  });
});
