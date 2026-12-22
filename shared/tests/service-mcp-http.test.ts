/**
 * MCP over HTTP (spec 0032): connection and catalog through the URL with the
 * hash, uniform refusal, own failure limiter, Origin, methods, body size and
 * the URL kept across a restart. Each case runs the real service on an
 * ephemeral loopback port with an MCP SDK client over Streamable HTTP.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { manifest } from "../core/app/manifest";
import { describeServer } from "../core/mcp/server";
import { INITIALIZE, MCP_HEADERS, p95, rpc, startMcpFixture, type McpFixture } from "./fixtures/service-mcp";

const STATS_TOOLS = ["stats_live", "stats_history", "stats_forecast", "stats_items", "disks", "directories"];
const otherHash = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

let fx: McpFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

describe("connection", () => {
  // SPECSFY: SPEC-0032 AC-001 US-001 FR-001 FR-004 FR-005 NFR-002
  test("an SDK client initializes and lists the stdio tools of server plus the statistics, each under 300 ms", async () => {
    fx = await startMcpFixture({ edition: "server" });
    const started = performance.now();
    const client = await fx.client();
    const initMs = performance.now() - started;
    expect(client.getServerVersion()).toMatchObject({ name: "setupvibe", version: manifest.version });
    const listed = await client.listTools();
    const names = listed.tools.map((t) => t.name);
    // Spec 0087: with the Docker access off, no docker_* tool is listed over HTTP.
    for (const t of describeServer("server").tools.filter((tool) => !tool.name.startsWith("docker_"))) expect(names).toContain(t.name);
    for (const t of STATS_TOOLS) expect(names).toContain(t);
    expect(names.some((n) => n.startsWith("docker_"))).toBe(false);
    expect(initMs).toBeLessThan(300);
    const times: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      await client.listTools();
      times.push(performance.now() - t0);
    }
    expect(p95(times)).toBeLessThan(300);
  });
});

describe("refusal", () => {
  // SPECSFY: SPEC-0032 AC-002 US-001 FR-003 NFR-001
  test("a wrong hash and a revoked URL answer 404 with the body of an unknown route", async () => {
    fx = await startMcpFixture();
    const unknown = await fx.fetch("/no-such-route", { method: "POST", headers: MCP_HEADERS, body: INITIALIZE });
    const unknownBody = await unknown.text();
    const wrong = await fx.fetch(`/mcp/${otherHash()}`, { method: "POST", headers: MCP_HEADERS, body: INITIALIZE });
    expect(wrong.status).toBe(404);
    expect(await wrong.text()).toBe(unknownBody);
    const { revokeMcpUrl } = await import("../service/mcp-http/token");
    revokeMcpUrl(fx.db);
    const old = await fx.fetch(`/mcp/${fx.hash}`, { method: "POST", headers: MCP_HEADERS, body: INITIALIZE });
    const text = await old.text();
    expect(old.status).toBe(404);
    expect(text).toBe(unknownBody);
    expect(text.toLowerCase()).not.toContain("mcp");
    expect(text).not.toContain(fx.hash);
    expect(text.toLowerCase()).not.toContain("digest");
  });
});

describe("limits", () => {
  // SPECSFY: SPEC-0032 AC-003 US-001 FR-003 FR-007 NFR-003
  test("the sixth try after five wrong hashes gets 429, the log masks the path, the login keeps working and a foreign Origin gets 403", async () => {
    fx = await startMcpFixture();
    for (let i = 0; i < 5; i++) {
      const r = await fx.fetch(`/mcp/${otherHash()}`, { method: "POST", headers: MCP_HEADERS, body: INITIALIZE });
      expect(r.status).toBe(404);
    }
    const blocked = await fx.fetch(`/mcp/${fx.hash}`, { method: "POST", headers: MCP_HEADERS, body: INITIALIZE });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    const log = fx.log();
    expect(log).toContain('"path":"/mcp/***"');
    expect(log).not.toContain(fx.hash);
    // The limiter is its own: the login of the same IP is not refused with 429 and auth_attempts (spec 0039) stays empty.
    const login = await fx.fetch("/api/v1/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "luiz", password: "wrong-password" }) });
    expect(login.status).not.toBe(429);
    expect((fx.db.query("SELECT COUNT(*) AS n FROM auth_attempts").get() as { n: number }).n).toBeLessThanOrEqual(1);

    const other = await startMcpFixture();
    try {
      const evil = await other.fetch(`/mcp/${other.hash}`, { method: "POST", headers: { ...MCP_HEADERS, Origin: "http://evil.example" }, body: rpc("tools/call", { name: "install", arguments: { items: ["docker"] } }) });
      expect(evil.status).toBe(403);
      expect(other.exec.runs.length).toBe(0);
    } finally {
      await other.stop();
    }
  });

  // SPECSFY: SPEC-0032 AC-004 US-001 FR-001 NFR-003
  test("GET and DELETE answer 405 with Allow POST and a body over 1 MiB answers 413", async () => {
    fx = await startMcpFixture();
    for (const method of ["GET", "DELETE"]) {
      const r = await fx.fetch(`/mcp/${fx.hash}`, { method, headers: { Accept: "text/event-stream" } });
      expect(r.status).toBe(405);
      expect(r.headers.get("allow")).toBe("POST");
    }
    const big = `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"install","arguments":{"items":["${"a".repeat(1024 * 1024)}"]}}}`;
    const r = await fx.fetch(`/mcp/${fx.hash}`, { method: "POST", headers: MCP_HEADERS, body: big });
    expect(r.status).toBe(413);
    expect(fx.exec.runs.length).toBe(0);
  });
});

describe("persistence", () => {
  // SPECSFY: SPEC-0032 AC-018 US-001 US-004 FR-001 FR-002
  test("the URL keeps working after a restart and last_used_at moves at most once a minute", async () => {
    let now = Date.parse("2026-12-06T12:00:00Z");
    fx = await startMcpFixture({ now: () => now });
    await fx.restart();
    const client = await fx.client();
    expect(client.getServerVersion()?.name).toBe("setupvibe");
    const lastUsed = () => (fx!.db.query("SELECT last_used_at FROM credentials WHERE kind = 'mcp_url'").get() as { last_used_at: string | null }).last_used_at;
    const first = lastUsed();
    expect(first).toBe(new Date(now).toISOString());
    now += 30_000;
    await client.listTools();
    expect(lastUsed()).toBe(first);
    now += 31_000;
    await client.listTools();
    expect(lastUsed()).toBe(new Date(now).toISOString());
  });
});
