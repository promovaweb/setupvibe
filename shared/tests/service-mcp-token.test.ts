/**
 * URL of the MCP over HTTP (spec 0032): `service mcp-url` shows the hash
 * only when it generates it, keeps only the SHA-256 digest in `credentials`
 * (kind `mcp_url`), and a rotation or revocation takes effect on the next
 * request. The log of the calls never holds the hash, the digest or the
 * arguments of a tool.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { AppError } from "../core/app/errors";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { serviceDeps } from "../commands/service";
import { INITIALIZE, MCP_HEADERS, startMcpFixture, type McpFixture } from "./fixtures/service-mcp";

let fx: McpFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

/** Runs `setupvibe server service mcp-url` in process. */
async function mcpUrl(options: Record<string, boolean> = {}) {
  const ctx: Context = { args: [], options, json: true, path: ["service", "mcp-url"], stdout: () => {}, stderr: () => {}, interactive: false };
  const command = find("server", ["service", "mcp-url"]);
  expect(command).toBeDefined();
  const saved = serviceDeps.interfaces;
  serviceDeps.interfaces = () => ({ eth0: [{ address: "192.0.2.10", netmask: "255.255.255.0", family: "IPv4", mac: "00:00:00:00:00:01", internal: false, cidr: "192.0.2.10/24" }] });
  try {
    let r: Result;
    try {
      r = (await withEdition("server", () => command!.run!(ctx))) as Result;
    } catch (error) {
      // The CLI turns a thrown AppError into its exit code.
      if (error instanceof AppError) return { code: error.code, data: {} as Record<string, any>, text: error.message };
      throw error;
    }
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, any>, text: typeof r.text === "function" ? r.text() : String(r.text ?? "") };
  } finally {
    serviceDeps.interfaces = saved;
  }
}

const credential = (f: McpFixture) => f.db.query("SELECT * FROM credentials WHERE kind = 'mcp_url'").get() as Record<string, any> | null;
const post = (f: McpFixture, hash: string) => f.fetch(`/mcp/${hash}`, { method: "POST", headers: MCP_HEADERS, body: INITIALIZE });

describe("generation", () => {
  // SPECSFY: SPEC-0032 AC-012 US-004 FR-002 FR-008 NFR-001
  test("--rotate shows the URL once and the database keeps only the digest and the prefix", async () => {
    fx = await startMcpFixture({ noUrl: true });
    expect(credential(fx)).toBeNull();
    const generated = await mcpUrl({ rotate: true });
    expect(generated.code).toBe(0);
    // Spec 0043, FR-001: the URL starts with the address the live service listens on (127.0.0.1 in the fixture), not the settings one.
    expect(String(generated.data.url)).toStartWith(`http://127.0.0.1:${fx.handle.port}/mcp/`);
    const match = /^http:\/\/127\.0\.0\.1:\d+\/mcp\/([A-Za-z0-9_-]{43})$/.exec(generated.data.url);
    expect(match).not.toBeNull();
    const hash = match![1]!;
    const row = credential(fx)!;
    expect(Buffer.from(row.digest).toString("hex")).toBe(createHash("sha256").update(hash).digest("hex"));
    expect(row.prefix).toBe(hash.slice(0, 8));
    expect(typeof row.created_at).toBe("string");
    expect(JSON.stringify(row)).not.toContain(hash);
    const status = await mcpUrl();
    expect(status.data).toMatchObject({ enabled: true, prefix: hash.slice(0, 8), created_at: row.created_at, last_used_at: null });
    const shown = JSON.stringify(status.data) + status.text;
    expect(shown).not.toContain(hash);
    expect(shown).not.toContain(Buffer.from(row.digest).toString("hex"));
    expect(shown).not.toContain("/mcp/");
  });

  // SPECSFY: SPEC-0032 AC-013 US-004 FR-002 FR-003 FR-008
  test("a rotation refuses the old URL at once and a revocation turns the MCP off", async () => {
    fx = await startMcpFixture();
    const oldHash = fx.hash;
    expect((await post(fx, oldHash)).status).toBe(200);
    const rotated = await mcpUrl({ rotate: true });
    const newHash = String(rotated.data.url).split("/").pop()!;
    expect((await post(fx, oldHash)).status).toBe(404);
    const client = await fx.client(`${fx.base}/mcp/${newHash}`);
    expect(client.getServerVersion()?.name).toBe("setupvibe");
    const revoked = await mcpUrl({ revoke: true });
    expect(revoked.code).toBe(0);
    expect((await post(fx, newHash)).status).toBe(404);
    expect((await mcpUrl()).data).toMatchObject({ enabled: false });
    expect((await mcpUrl({ rotate: true, revoke: true })).code).toBe(ExitCode.USAGE);
  });
});

describe("log", () => {
  // SPECSFY: SPEC-0032 AC-014 US-004 FR-007 NFR-001
  test("each POST is an http event with /mcp/*** and each tools/call an mcp_tool event without arguments or secrets", async () => {
    fx = await startMcpFixture({ edition: "server" });
    const client = await fx.client();
    await client.listTools();
    await client.callTool({ name: "install", arguments: { items: ["docker"] } });
    fx.live.push();
    await client.callTool({ name: "stats_live", arguments: {} });
    const lines = fx.log().trim().split("\n").map((l) => JSON.parse(l) as Record<string, any>);
    const http = lines.filter((l) => l.event === "http" && String(l.path).startsWith("/mcp/"));
    expect(http.length).toBeGreaterThanOrEqual(3);
    for (const l of http) {
      expect(l.path).toBe("/mcp/***");
      expect(typeof l.code).toBe("number");
      expect(typeof l.ms).toBe("number");
    }
    const tools = lines.filter((l) => l.event === "mcp_tool");
    expect(tools.map((l) => l.tool)).toEqual(["install", "stats_live"]);
    for (const l of tools) {
      expect(typeof l.isError).toBe("boolean");
      expect(typeof l.duration_ms).toBe("number");
      expect(JSON.stringify(l)).not.toContain("docker\"]");
    }
    const digest = createHash("sha256").update(fx.hash).digest("hex");
    const everything = fx.log() + JSON.stringify(fx.db.query("SELECT * FROM operations").all());
    expect(everything).not.toContain(fx.hash);
    expect(everything).not.toContain(digest);
  });
});
