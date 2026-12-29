/**
 * History of use of Proxmox in the MCP: each resource as its command, the
 * summary first and the points only when asked for, up to 120, the refusals,
 * the editions and the parity (spec 0107, AC-015 to AC-017).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const TOOL = "proxmox_metrics";
const COMMANDS = ["node", "guest", "storage", "top", "forecast"];
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const GB = 1024 ** 3;
const DAY = 86_400;

type Row = Record<string, any>;
const history = (count: number, step: number, row: (i: number) => Row): Row[] => Array.from({ length: count }, (_, i) => ({ time: EPOCH - (count - i) * step, ...row(i) }));
const guestUse = (cpu: number): Row => ({ cpu, mem: 2 * GB, maxmem: 4 * GB, disk: GB, maxdisk: 8 * GB, netin: 100, netout: 50, diskread: 10, diskwrite: 20 });
const filling = history(60, DAY / 2, (i) => ({ used: (50 + i / 2) * GB, total: (i < 30 ? 90 : 100) * GB }));
const HISTORY: Record<string, Row[]> = {
  "/nodes/pve1/rrddata": history(1440, 60, (i) => ({ cpu: (i % 10) / 10, loadavg: 1, memused: 4 * GB, memtotal: 16 * GB, netin: 100, netout: 50 })),
  "/nodes/pve1/qemu/100/rrddata": history(70, 1800, () => guestUse(0.2)),
  "/nodes/pve2/lxc/101/rrddata": history(70, 1800, (i) => guestUse(i === 5 ? 0.9 : 0.1)),
  "/nodes/pve1/storage/local/rrddata": filling,
  "/nodes/pve2/storage/local/rrddata": filling,
};

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ method: string; path: string; query: Row }>;
let calls: string[][];
/** The answer of each command that ran, to give the same one over HTTP. */
let answers: Map<string, CliRun>;
let clients: Client[];

/** Simulated cluster, as in proxmox-metrics-api.test.ts. */
function handle(method: string, path: string, query: Row): Response {
  requests.push({ method, path, query });
  const ok = (data: unknown) => Response.json({ data });
  const storage = (node: string) => ({ storage: "local", node, type: "storage", plugintype: "dir", content: "images", status: "available", disk: 80 * GB, maxdisk: 100 * GB, shared: 0 });
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
  if (path === "/cluster/resources") {
    return ok(query.type === "vm"
      ? [{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1", maxcpu: 2 }, { vmid: 101, type: "lxc", name: "dns", status: "running", node: "pve2", maxcpu: 1 }]
      : [storage("pve1"), storage("pve2")]);
  }
  if (HISTORY[path]) return ok(HISTORY[path]);
  return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
}

async function answer(argv: string[]): Promise<CliRun> {
  const fetch = async (url: string, init: { method: string }) => {
    const { pathname, searchParams } = new URL(url);
    return handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
  };
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, now: () => NOW })] } as Command;
  try {
    const { data } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const run = await answer(argv);
  answers.set(argv.join(" "), run);
  return run;
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

/** Client of the stdio assembly over a transport in memory: the SDK checks each call against the schema, as over stdio. */
async function connect(edition: EditionId | undefined = "server"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (input: Record<string, unknown>, client: Client) => (await client.callTool({ name: TOOL, arguments: input })) as unknown as Reply;
const succeeded = (reply: Reply): Row => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  // The text has what the structured content has: the points are in neither.
  expect(JSON.parse(reply.content[0]!.text)).toEqual(reply.structuredContent!);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};
/** Data of `proxmox metrics <argv> --json`. */
const command = async (...argv: string[]): Promise<Row> => {
  const { envelope } = await answer(["server", "proxmox", "metrics", ...argv]);
  expect(envelope!.ok, JSON.stringify(envelope)).toBe(true);
  return envelope!.data as Row;
};
/** A history without what grows with the number of points. */
function withoutPoints({ connection, metrics }: Row): Row {
  const { times: _times, epochs: _epochs, stepSeconds: _step, series, ...rest } = metrics;
  return { connection, metrics: { ...rest, series: series.map(({ values: _values, totals: _totals, ...s }: Row) => s) } };
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-metrics-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  requests = [];
  calls = [];
  answers = new Map();
  clients = [];
});
afterEach(async () => {
  for (const client of clients) await client.close();
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  // Nothing here may write.
  expect(requests.filter((r) => r.method !== "GET")).toEqual([]);
});

/** Each history with the words of its command. */
const HISTORIES: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "node", node: "pve1" }, ["node", "pve1"]],
  [{ resource: "node", node: "pve1", timeframe: "week", cf: "max", metrics: ["cpu", "memory"] }, ["node", "pve1", "--timeframe", "week", "--cf", "max", "--metric", "cpu", "--metric", "memory"]],
  [{ resource: "guest", vmid: 101, timeframe: "hour", cf: "average", metrics: ["rootfs"] }, ["guest", "101", "--timeframe", "hour", "--cf", "average", "--metric", "rootfs"]],
  [{ resource: "storage", storage: "local", node: "pve2", timeframe: "month", metrics: ["usage"] }, ["storage", "local", "--node", "pve2", "--timeframe", "month", "--metric", "usage"]],
];
const LISTS: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "top" }, ["top"]],
  [{ resource: "top", metric: "network", by: "max", node: "pve2", limit: 1, timeframe: "week" }, ["top", "--metric", "network", "--by", "max", "--node", "pve2", "--limit", "1", "--timeframe", "week"]],
  [{ resource: "forecast" }, ["forecast"]],
  [{ resource: "forecast", storage: "local", node: "pve1", threshold: 90, timeframe: "year" }, ["forecast", "--storage", "local", "--node", "pve1", "--threshold", "90", "--timeframe", "year"]],
];

describe("tool", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the tool, whatever the Docker access, and SetupVibe registers 112", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toContain(TOOL);
        expect(listed).toHaveLength(54);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools).toHaveLength(112);
  });

  // SPECSFY: AC-015
  test("AC-015 node, guest and storage bring the summary of each metric as the command, with every field", async () => {
    const client = await connect();
    for (const [input, argv] of HISTORIES) {
      requests = [];
      const answered = succeeded(await call({ connection: "casa", ...input }, client));
      const own = requests;
      requests = [];
      expect(answered, JSON.stringify(input)).toEqual(withoutPoints(await command(...argv)));
      // The same requests: no field was lost on the way.
      expect(own, JSON.stringify(input)).toEqual(requests);
    }
    const { metrics } = succeeded(await call({ resource: "node", node: "pve1" }, client));
    expect(metrics).toMatchObject({ target: { kind: "node", name: "pve1" }, timeframe: "day", cf: "average" });
    expect(metrics.series[0]).toMatchObject({ metric: "cpu", unit: "ratio", summary: { min: 0, max: 0.9, coveragePercent: 100 }, trend: { direction: "stable" } });
  });

  // SPECSFY: AC-015
  test("AC-015 top and forecast answer as their commands, with every field", async () => {
    const client = await connect();
    for (const [input, argv] of LISTS) expect(succeeded(await call({ connection: "casa", ...input }, client)), JSON.stringify(input)).toEqual(await command(...argv));
    expect(succeeded(await call({ resource: "top" }, client)).top.consumers.map((c: Row) => c.vmid)).toEqual([100, 101]);
    expect(succeeded(await call({ resource: "forecast" }, client)).forecast).toMatchObject({ estimate: true, storages: [{ storage: "local", state: "filling" }, { storage: "local", state: "filling" }] });
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, answers the same and records nothing", async () => {
    const stdio = await connect();
    const inputs = [...HISTORIES, ...LISTS].map(([input]) => ({ connection: "casa", ...input })).concat([{ connection: "casa", resource: "node", node: "pve1", points: 12 } as never]);
    const expected: Row[] = [];
    for (const input of inputs) expected.push(succeeded(await call(input, stdio)));
    const fx = await startMcpFixture({ edition: "server" });
    try {
      fx.exec.script = (argv) => {
        const run = answers.get(argv.filter((word) => word !== "--json").join(" "))!;
        return { lines: [JSON.stringify(run.envelope)], exitCode: run.exitCode };
      };
      const http = await fx.client();
      const schema = async (client: Client) => (await client.listTools()).tools.filter((t) => t.name === TOOL).map((t) => [t.inputSchema, t.annotations, t.description]);
      expect(await schema(http)).toEqual(await schema(stdio));
      for (const [i, input] of inputs.entries()) expect(succeeded(await call(input, http)), JSON.stringify(input)).toEqual(expected[i]!);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      expect(fx.db.query("SELECT * FROM operations").all()).toEqual([]);
    } finally {
      await fx.stop();
    }
  });
});

describe("points", () => {
  // SPECSFY: AC-016
  test("AC-016 without points the answer has only the summary and the trend of each metric", async () => {
    const client = await connect();
    for (const [input] of HISTORIES) {
      const { metrics } = succeeded(await call(input, client));
      expect(Object.keys(metrics).sort(), JSON.stringify(input)).toEqual(["cf", "series", "target", "timeframe", "warnings"]);
      expect(metrics.series.length).toBeGreaterThan(0);
      for (const s of metrics.series) expect(Object.keys(s).sort()).toEqual(["metric", "reason", "summary", "total", "trend", "unit"]);
    }
  });

  // SPECSFY: AC-016
  test("AC-016 with points the series comes as the command brings it, with that many at most", async () => {
    const client = await connect();
    for (const points of [1, 12, 120]) {
      const answered = succeeded(await call({ resource: "node", node: "pve1", points }, client));
      expect(answered, String(points)).toEqual(await command("node", "pve1", "--points", String(points)));
      expect(answered.metrics.times).toHaveLength(points);
      for (const s of answered.metrics.series) expect(s.values).toHaveLength(points);
    }
    // The summary is of every point, whatever the size of the series.
    const [short, none] = [succeeded(await call({ resource: "node", node: "pve1", points: 1 }, client)), succeeded(await call({ resource: "node", node: "pve1" }, client))];
    expect(withoutPoints(short)).toEqual(none);
  });

  // SPECSFY: AC-016
  test("AC-016 it is a read, without dry_run or confirm, and the schema says the limit", async () => {
    const client = await connect();
    const tool = (await client.listTools()).tools.find((t) => t.name === TOOL)!;
    expect(tool.annotations).toEqual({ readOnlyHint: true });
    const properties = tool.inputSchema.properties as Record<string, { maximum?: number; enum?: string[]; description?: string }>;
    expect(Object.keys(properties).sort()).toEqual(["by", "cf", "connection", "edition", "limit", "metric", "metrics", "node", "points", "resource", "storage", "threshold", "timeframe", "vmid"]);
    expect([properties.points!.maximum, properties.resource!.enum]).toEqual([120, COMMANDS]);
    for (const [name, { description }] of Object.entries(properties)) expect(description, name).toBeTruthy();
    for (const field of ["dry_run", "confirm"]) refusedBy(await call({ resource: "top", [field]: true }, client), field);
    expect(calls).toEqual([]);
  });
});

describe("limits, editions and parity", () => {
  // SPECSFY: AC-017
  test("AC-017 a resource that does not exist, what is missing and too many points are refused before the command", async () => {
    const client = await connect();
    for (const [input, ...texts] of [
      [{}, "resource"], [{ resource: "cluster" }, "resource"],
      [{ resource: "node" }, "node needs node"], [{ resource: "guest" }, "guest needs vmid"], [{ resource: "storage" }, "storage needs storage"],
      [{ resource: "node", node: "pve1", points: 121 }, "points", "120"], [{ resource: "node", node: "pve1", points: 500 }, "points", "120"], [{ resource: "node", node: "pve1", points: 0 }, "points"], [{ resource: "node", node: "pve1", points: 1.5 }, "points"],
      [{ resource: "guest", vmid: 1 }, "vmid"], [{ resource: "node", node: "--json" }, "node"], [{ resource: "storage", storage: "--json" }, "storage"],
      [{ resource: "top", timeframe: "decade" }, "timeframe"], [{ resource: "top", metric: "load" }, "metric"], [{ resource: "top", by: "min" }, "by"], [{ resource: "top", limit: 51 }, "limit"], [{ resource: "forecast", threshold: 101 }, "threshold"],
      [{ resource: "node", node: "pve1", cf: "min" }, "cf"], [{ resource: "node", node: "pve1", metrics: ["nada"] }, "metrics"], [{ resource: "node", node: "pve1", metrics: [] }, "metrics"], [{ resource: "node", node: "pve1", metrics: "cpu" }, "metrics"],
    ] as Array<[Record<string, unknown>, ...string[]]>) refusedBy(await call(input, client), ...texts);
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 a field that the resource does not take is refused by its name, not ignored", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { node: "pve1", vmid: 100, storage: "local", timeframe: "day", cf: "max", metrics: ["cpu"], points: 10, metric: "cpu", by: "max", limit: 5, threshold: 90 };
    const series = ["timeframe", "cf", "metrics", "points"];
    for (const [resource, needed, own] of [
      ["node", ["node"], ["node", ...series]], ["guest", ["vmid"], ["vmid", ...series]], ["storage", ["storage"], ["storage", "node", ...series]],
      ["top", [], ["metric", "by", "node", "limit", "timeframe"]], ["forecast", [], ["storage", "node", "threshold", "timeframe"]],
    ] as Array<[string, string[], string[]]>) {
      const base = Object.fromEntries(needed.map((f) => [f, values[f]]));
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await call({ resource, ...base, [field]: values[field] }, client), `${resource} does not take ${field}`);
    }
    refusedBy(await call({ resource: "top", follow: true }, client), "follow");
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command knows comes back as its error", async () => {
    const client = await connect();
    for (const [input, exitCode, text] of [
      [{ resource: "node", node: "pve9" }, ExitCode.NOT_FOUND, "pve1, pve2"], [{ resource: "guest", vmid: 999 }, ExitCode.NOT_FOUND, "999"], [{ resource: "storage", storage: "nada" }, ExitCode.NOT_FOUND, "local"],
      [{ resource: "storage", storage: "local" }, ExitCode.USAGE, "pve1, pve2"], [{ resource: "node", node: "pve1", metrics: ["disk-read"] }, ExitCode.USAGE, "disk-read"], [{ resource: "guest", vmid: 100, metrics: ["rootfs"] }, ExitCode.USAGE, "rootfs"],
    ] as Array<[Record<string, unknown>, number, string]>) {
      const reply = await call(input, client);
      refusedBy(reply, text);
      expect(reply.structuredContent, JSON.stringify(input)).toMatchObject({ ok: false, exitCode });
    }
  });

  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl do not have it and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => t.name === TOOL), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const edition of WITHOUT) expect((await call({ edition, resource: "top" }, open)).structuredContent, edition).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the five commands in the four editions, each one with its route, and the tool reaches all", async () => {
    for (const edition of WITH) {
      const { actions: rows } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      for (const name of COMMANDS) {
        expect(commandShape(edition, ["proxmox", "metrics", name]), `${edition} ${name}`).toBeDefined();
        const row = rows.find((a) => a.label === `proxmox metrics ${name}`);
        expect(row, `${edition} ${name}`).toMatchObject({ route: `GET /api/v1/proxmox/:connection/metrics/${name}`, changes: false });
        expect(row!.operation, `${edition} ${name}`).toBeUndefined();
      }
    }
    const client = await connect();
    for (const [input] of [...HISTORIES, ...LISTS]) await call(input, client);
    expect([...new Set(calls.map((argv) => argv[3]))].sort()).toEqual([...COMMANDS].sort());
  });
});
