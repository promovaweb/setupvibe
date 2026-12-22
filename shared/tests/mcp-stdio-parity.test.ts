/**
 * Parity between the MCP over stdio and over HTTP (spec 0032): the HTTP
 * catalog of each service edition holds every stdio tool with the same input
 * schema, plus only the statistics and Docker tools; `mcp --list` keeps its
 * output and `--http` describes the HTTP catalog; the stdio server opens no
 * TCP socket and creates no service.db.
 */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { EditionId } from "../core/app/edition";
import { HOME_VARIABLE } from "../core/config/paths";
import { buildServer, type Registrar } from "../core/mcp/server";
import { registerServiceTools, type ServiceToolDeps } from "../service/mcp-http/tools";

const repo = join(import.meta.dir, "..", "..");
const STATS = ["stats_live", "stats_history", "stats_forecast", "stats_items", "disks", "directories"];
const DOCKER = ["docker_info", "docker_containers", "docker_services", "docker_networks", "docker_volumes", "docker_images"];

/** Deps that are never called: the catalog only registers the tools. */
const idleDeps = {} as ServiceToolDeps;

async function listed(registrar: Registrar) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await registrar.server.connect(serverSide);
  const client = new Client({ name: "parity", version: "1.0.0" });
  await client.connect(clientSide);
  const { tools } = await client.listTools();
  await client.close();
  return new Map(tools.map((t) => [t.name, t.inputSchema]));
}

function cli(args: string[], home: string) {
  const r = Bun.spawnSync([process.execPath, join(repo, "main.ts"), ...args], { env: { ...process.env, [HOME_VARIABLE]: join(home, ".setupvibe"), NO_COLOR: "1" }, stdout: "pipe", stderr: "pipe" });
  return { code: r.exitCode, json: JSON.parse(r.stdout.toString()) as { ok: boolean; data: any } };
}

describe("catalog parity", () => {
  for (const edition of ["remote", "server", "linux", "omarchy"] as EditionId[]) {
    // SPECSFY: SPEC-0032 AC-015 US-002 US-005 FR-004 FR-009 NFR-004
    test(`${edition}: every stdio tool is in the HTTP catalog with the same input schema`, async () => {
      const stdio = await listed(buildServer({ defaultEdition: edition }));
      const http = await listed(buildServer({ defaultEdition: edition, dockerTools: "actions", extraTools: (r) => registerServiceTools(r, idleDeps, { docker: true }) }));
      // Spec 0087: the six Docker reads come from the service catalog over HTTP, with its own input.
      for (const [name, schema] of stdio) if (!DOCKER.includes(name)) expect(http.get(name)).toEqual(schema);
      for (const name of DOCKER) expect(http.has(name)).toBe(true);
      const extra = [...http.keys()].filter((n) => !stdio.has(n)).sort();
      expect(extra).toEqual([...STATS].sort());
    });
  }
});

describe("mcp --list", () => {
  // SPECSFY: SPEC-0032 AC-016 US-005 FR-008 FR-009 NFR-004
  test("the stdio listing keeps its snapshot and --http adds the statistics and Docker tools", () => {
    const home = mkdtempSync(join(tmpdir(), "sv-parity-"));
    try {
      const plain = cli(["server", "mcp", "--list", "--json"], home);
      expect(plain.code).toBe(0);
      const { version: _version, ...catalog } = plain.json.data;
      expect(catalog).toMatchSnapshot();
      const names = (catalog.tools as Array<{ name: string }>).map((t) => t.name);
      expect(names.some((n) => n.startsWith("stats_"))).toBe(false);
      // Spec 0087 (MCP parity): the stdio catalog carries the Docker tools.
      for (const n of DOCKER) expect(names).toContain(n);
      const http = cli(["server", "mcp", "--list", "--http", "--json"], home);
      expect(http.code).toBe(0);
      const tools = http.json.data.tools as Array<{ name: string; requires?: string }>;
      for (const n of [...names, ...STATS, ...DOCKER]) expect(tools.map((t) => t.name)).toContain(n);
      for (const t of tools) expect(t.requires).toBe(DOCKER.includes(t.name) ? "docker" : undefined);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

/** TCP socket inodes of this machine (namespace) from /proc/net/tcp and tcp6. */
function tcpInodes(): Set<string> {
  const inodes = new Set<string>();
  for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n").slice(1)) {
      const inode = line.trim().split(/\s+/)[9];
      if (inode && inode !== "0") inodes.add(inode);
    }
  }
  return inodes;
}

/** Socket inodes held by a process. */
function socketInodes(pid: number): string[] {
  return readdirSync(`/proc/${pid}/fd`).flatMap((fd) => {
    try {
      const m = /^socket:\[(\d+)\]$/.exec(readlinkSync(`/proc/${pid}/fd/${fd}`));
      return m ? [m[1]!] : [];
    } catch {
      return [];
    }
  });
}

describe("stdio isolation", () => {
  // SPECSFY: SPEC-0032 AC-017 US-005 FR-009
  test("the stdio server answers initialize and tools/list without a TCP socket and without service.db", async () => {
    const stdioCatalog = await listed(buildServer({ defaultEdition: "server" }));
    expect([...stdioCatalog.keys()].some((n) => n.startsWith("stats_"))).toBe(false);
    const home = mkdtempSync(join(tmpdir(), "sv-stdio-"));
    const transport = new StdioClientTransport({ command: process.execPath, args: [join(repo, "main.ts"), "server", "mcp"], env: { ...process.env, [HOME_VARIABLE]: join(home, ".setupvibe") } as Record<string, string>, stderr: "ignore" });
    const client = new Client({ name: "stdio-isolation", version: "1.0.0" });
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      expect(tools.length).toBeGreaterThan(0);
      const pid = transport.pid!;
      expect(pid).toBeGreaterThan(0);
      if (existsSync(`/proc/${pid}/fd`)) {
        const tcp = tcpInodes();
        expect(socketInodes(pid).filter((inode) => tcp.has(inode))).toEqual([]);
      }
      expect(existsSync(join(home, ".setupvibe", "service.db"))).toBe(false);
    } finally {
      await client.close();
      rmSync(home, { recursive: true, force: true });
    }
  }, 20_000);
});
