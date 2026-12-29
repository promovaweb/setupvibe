/**
 * Docker log history in the MCP (spec 0115, AC-015 to AC-017): the sources and
 * the detail of one, the read with a time filter and the line cap of the MCP,
 * the guard turned on with the plan by default and the run only with
 * `confirm`, what is left to a person (turning it off and clearing), the
 * editions and the parity of the commands.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import type { Database } from "bun:sqlite";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { dockerLogsDir, enableLogHistorySource, MAX_MCP_HISTORY_READ_LIMIT, sourceDirName } from "../docker/log-history";
import type { CliRun } from "../mcp/tools";
import { LOG_HISTORY_SURFACES, logHistorySurfaces, parityRows, webCommandAllowed } from "../parity";
import { createAccount } from "../service/auth/store";
import { openServiceDb } from "../service/db";

const SOURCES = "docker_log_history_sources";
const READ = "docker_log_history_read";
const ENABLE = "docker_log_history_enable";
const TOOLS = [SOURCES, READ, ENABLE];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;

type Row = Record<string, any>;

/** A Docker Engine with one container, for the plan and the run of enable. */
function startEngine(socket: string): { stop(): void } {
  const server: Server<undefined> = Bun.serve({
    unix: socket,
    fetch(req) {
      const path = decodeURIComponent(new URL(req.url).pathname.replace(/^\/v\d+\.\d+/, ""));
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "inactive" } });
      if (path === "/containers/web-1/json") return Response.json({ Id: "ctr-web-1-mcp", Name: "/web-1", Config: { Tty: false } });
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });
  return { stop: () => server.stop(true) };
}

/** 300 lines of app_web on 2026-12-28, odd ones on stderr, and 2 on 2026-12-27. */
function seed(db: Database): void {
  enableLogHistorySource(db, { kind: "service", sourceKey: "app_web", targetId: "svc-app" }, 7);
  const id = (db.query("SELECT id FROM docker_log_sources WHERE source_key = 'app_web'").get() as { id: number }).id;
  const folder = sourceDirName("service", "app_web");
  mkdirSync(join(dockerLogsDir(), folder), { recursive: true, mode: 0o700 });
  const days: Record<string, Row[]> = {
    "2026-12-27": [{ ts: "2026-12-27T23:00:00.000000000Z", stream: "stdout", line: "old one" }, { ts: "2026-12-27T23:00:01.000000000Z", stream: "stderr", line: "old two" }],
    "2026-12-28": Array.from({ length: 300 }, (_v, i) => ({ ts: `2026-12-28T10:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000000000Z`, stream: i % 2 ? "stderr" : "stdout", line: `${i % 2 ? "upstream timeout" : "GET /"} ${i}`, task: "app_web.1.t1", node: "node-1" })),
  };
  for (const [day, lines] of Object.entries(days)) {
    const text = lines.map((l) => JSON.stringify(l)).join("\n") + "\n";
    writeFileSync(join(dockerLogsDir(), folder, `${day}.jsonl`), text, { mode: 0o600 });
    db.query("INSERT INTO docker_log_days (source_id, day, file_rel, line_count, size_bytes, first_ts, last_ts, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, day, `${folder}/${day}.jsonl`, lines.length, Buffer.byteLength(text), lines[0]!.ts, lines.at(-1)!.ts, "2026-12-28T12:00:00.000Z");
  }
}

let dir: string;
let engine: ReturnType<typeof startEngine>;
let calls: string[][];
let clients: Client[];
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

/** Runs the argv of a tool through the real parser and the registered command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  try {
    const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    const copy = JSON.parse(JSON.stringify(data ?? null));
    return { exitCode: code, envelope: code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data: copy } : { ok: true, data: copy } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

async function connect(edition: EditionId | undefined = "server", dockerTools?: "all" | "actions" | "none"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli, ...(dockerTools ? { dockerTools } : {}) }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>, dockerTools?: "all" | "actions") => (await (await connect("server", dockerTools)).callTool({ name, arguments: input })) as unknown as Reply;
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply).slice(0, 600)).toBeFalsy();
  return reply.structuredContent!.data;
};
const refused = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply).slice(0, 600)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};
const withDb = <T>(fn: (db: Database) => T): T => {
  const db = openServiceDb();
  try {
    return fn(db);
  } finally {
    db.close();
  }
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-history-mcp-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
  engine = startEngine(join(dir, "docker.sock"));
  calls = [];
  clients = [];
  withDb(seed);
});

afterEach(async () => {
  for (const client of clients) await client.close();
  engine.stop();
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("leitura do histórico no MCP", () => {
  // SPECSFY: SPEC-0115 AC-015 US-003 FR-007 NFR-005
  test("AC-015 as três tools aparecem nas quatro edições com serviço, no stdio e no HTTP, e somem com o Docker desligado no HTTP", async () => {
    for (const edition of WITH) {
      const names = (await (await connect(edition)).listTools()).tools.map((t) => t.name);
      for (const tool of TOOLS) expect(names, `${edition} ${tool}`).toContain(tool);
    }
    const http = buildServer({ defaultEdition: "server", dockerTools: "actions" }).catalog.tools.map((t) => t.name);
    for (const tool of TOOLS) expect(http).toContain(tool);
    const off = buildServer({ defaultEdition: "server", dockerTools: "none" }).catalog.tools.map((t) => t.name);
    for (const tool of TOOLS) expect(off).not.toContain(tool);
  });

  // SPECSFY: SPEC-0115 AC-015 US-003 FR-007
  test("AC-015 docker_log_history_sources traz as fontes com retenção e tamanho, e com kind e ref os dias e as lacunas", async () => {
    const list = succeeded(await call(SOURCES, {}));
    expect(calls.at(-1)).toEqual(["server", "docker", "logs", "history", "sources"]);
    expect(list.sources.map((s: Row) => [s.kind, s.source_key, s.retention_days, s.total_lines])).toEqual([["service", "app_web", 7, 302]]);
    expect(list.max_mb).toBe(500);
    expect(list.sensitive_data_warning).toMatch(/sensitive/);
    const detail = succeeded(await call(SOURCES, { kind: "service", ref: "app_web" }));
    expect(calls.at(-1)).toEqual(["server", "docker", "logs", "history", "show", "service", "app_web"]);
    expect(detail.days.map((d: Row) => d.day)).toEqual(["2026-12-27", "2026-12-28"]);
    expect(detail.gaps).toEqual([]);
    refused(await call(SOURCES, { kind: "service" }), "ref");
    refused(await call(SOURCES, { kind: "service", ref: "nothing" }), "No log history");
  });

  // SPECSFY: SPEC-0115 AC-015 US-003 FR-007 NFR-005
  test("AC-015 docker_log_history_read filtra por tempo, texto e saída, respeita o teto de linhas do MCP e responde igual no stdio e no HTTP", async () => {
    const input = { kind: "service", ref: "app_web", from: "2026-12-28T10:00:00Z", to: "2026-12-28T10:59:59Z", query: "timeout", stream: "stderr", limit: 40 };
    const stdio = await call(READ, input);
    const data = succeeded(stdio);
    expect(calls.at(-1)).toEqual(["server", "docker", "logs", "history", "read", "service", "app_web", `--from=${input.from}`, `--to=${input.to}`, "--query=timeout", "--stream=stderr", "--limit", "40"]);
    // A text that starts with - is a text, not an option.
    expect(succeeded(await call(READ, { kind: "service", ref: "app_web", query: "--yes" })).entries).toEqual([]);
    expect(data.entries).toHaveLength(40);
    expect(data.entries.every((e: Row) => e.stream === "stderr" && e.line.includes("timeout"))).toBe(true);
    expect(data.next_cursor).toBeString();
    expect(data.sensitive_data_warning).toMatch(/sensitive/);
    const next = succeeded(await call(READ, { kind: "service", ref: "app_web", cursor: data.next_cursor, stream: "stderr", limit: 40 }));
    expect(next.entries[0].ts > data.entries.at(-1).ts).toBe(true);
    const http = await call(READ, input, "actions");
    expect(http.structuredContent).toEqual(stdio.structuredContent!);
    const standard = succeeded(await call(READ, { kind: "service", ref: "app_web" }));
    expect(standard.entries).toHaveLength(200);
    expect(calls.at(-1)).toContain("200");
    const before = calls.length;
    refused(await call(READ, { kind: "service", ref: "app_web", limit: MAX_MCP_HISTORY_READ_LIMIT + 1 }), `${MAX_MCP_HISTORY_READ_LIMIT}`);
    refused(await call(READ, { kind: "service", ref: "app_web", limit: 0 }), "limit");
    expect(calls.length).toBe(before);
    const day = succeeded(await call(READ, { kind: "service", ref: "app_web", day: "2026-12-27" }));
    expect(day.entries.map((e: Row) => e.line)).toEqual(["old one", "old two"]);
    refused(await call(READ, { kind: "service", ref: "app_web", from: "not-a-time" }), "Invalid");
  });

  // SPECSFY: SPEC-0115 AC-015 FR-007 NFR-001
  test("AC-015 com o acesso ao Docker desligado as leituras respondem que ele está desligado, sem nenhuma linha", async () => {
    withDb((db) => createAccount(db, { pinHash: "x", settings: { apiEnabled: false, dockerEnabled: false } }));
    for (const [tool, input] of [[SOURCES, {}], [READ, { kind: "service", ref: "app_web" }], [SOURCES, { kind: "service", ref: "app_web" }]] as const) {
      const reply = await call(tool, input);
      refused(reply, "Docker access is off");
      expect(reply.content[0]!.text).not.toContain("upstream timeout");
    }
  });
});

describe("ligar a guarda pelo MCP", () => {
  // SPECSFY: SPEC-0115 AC-016 US-003 FR-007 NFR-004
  test("AC-016 sem dry_run false a tool devolve o plano com retenção e teto global, sem mudar nada", async () => {
    const plan = succeeded(await call(ENABLE, { kind: "container", ref: "web-1", retention_days: 14 }));
    expect(calls.at(-1)).toEqual(["server", "docker", "logs", "history", "enable", "container", "web-1", "--retention-days", "14", "--dry-run"]);
    expect(plan).toMatchObject({ dryRun: true, source_key: "web-1", retention_days: 14, max_mb: 500 });
    expect(plan.sensitive_data_warning).toMatch(/sensitive/);
    expect(withDb((db) => db.query("SELECT COUNT(*) AS n FROM docker_log_sources WHERE source_key = 'web-1'").get() as { n: number }).n).toBe(0);
  });

  // SPECSFY: SPEC-0115 AC-016 US-003 FR-007 NFR-004
  test("AC-016 dry_run false sem confirm é recusado sem rodar; com confirm: true a guarda é ligada", async () => {
    const before = calls.length;
    refused(await call(ENABLE, { kind: "container", ref: "web-1", dry_run: false }), "confirm: true");
    expect(calls.length).toBe(before);
    const done = succeeded(await call(ENABLE, { kind: "container", ref: "web-1", dry_run: false, confirm: true }));
    expect(calls.at(-1)).toEqual(["server", "docker", "logs", "history", "enable", "container", "web-1", "--yes"]);
    expect(done.source).toMatchObject({ kind: "container", source_key: "web-1", enabled: true, retention_days: 7, target_id: "ctr-web-1-mcp" });
  });

  // SPECSFY: SPEC-0115 AC-016 FR-007 NFR-004 NFR-001
  test("AC-016 retenção fora de 1 a 90 dias é recusada pelo command, sem ligar nada", async () => {
    for (const days of [0, 91]) refused(await call(ENABLE, { kind: "container", ref: "web-1", retention_days: days, dry_run: false, confirm: true }), "between 1 and 90");
    expect(withDb((db) => db.query("SELECT COUNT(*) AS n FROM docker_log_sources WHERE source_key = 'web-1'").get() as { n: number }).n).toBe(0);
  });
});

describe("limites do MCP e paridade", () => {
  // SPECSFY: SPEC-0115 AC-017 US-003 FR-007 NFR-004 NFR-001
  test("AC-017 não há tool para desligar nem apagar, e a tentativa é recusada indicando a CLI, a TUI e a web", async () => {
    const names = (await (await connect()).listTools()).tools.map((t) => t.name);
    expect(names.filter((n) => n.startsWith("docker_log_history")).sort()).toEqual([...TOOLS].sort());
    for (const attempt of [{ enabled: false }, { action: "disable" }, { action: "clear" }, { confirm_name: "app_web" }]) {
      const reply = await call(ENABLE, { kind: "service", ref: "app_web", dry_run: false, confirm: true, ...attempt });
      refused(reply, "CLI", "TUI", "web");
    }
    const unknown = (await (await connect()).callTool({ name: "docker_log_history_clear", arguments: { kind: "service", ref: "app_web" } })) as unknown as Reply;
    expect(unknown.isError).toBe(true);
    expect(withDb((db) => db.query("SELECT enabled FROM docker_log_sources WHERE source_key = 'app_web'").get() as { enabled: number }).enabled).toBe(1);
    expect(calls.some((argv) => argv.includes("disable") || argv.includes("clear"))).toBe(false);
  });

  // SPECSFY: SPEC-0115 AC-017 FR-007 NFR-005
  test("AC-017 nas edições macos, windows e wsl as três tools não aparecem", async () => {
    for (const edition of WITHOUT) {
      const names = (await (await connect(edition)).listTools()).tools.map((t) => t.name);
      for (const tool of TOOLS) expect(names, `${edition} ${tool}`).not.toContain(tool);
      expect(logHistorySurfaces(edition)).toEqual([]);
    }
  });

  // SPECSFY: SPEC-0115 AC-017 US-003 FR-007 NFR-005
  test("AC-017 a paridade cobre os sete commands do histórico nas quatro edições, com a rota ou a operação e a tool ou o motivo", () => {
    const registered = withEdition("server", () => {
      const history = root.subcommands?.find((s) => s.name === "docker")?.subcommands?.find((s) => s.name === "logs")?.subcommands?.find((s) => s.name === "history") as Command;
      return (history.subcommands ?? []).map((s) => s.name).sort();
    });
    expect(LOG_HISTORY_SURFACES.map((s) => s.command).sort()).toEqual(registered);
    for (const edition of WITH) {
      const surfaces = logHistorySurfaces(edition);
      expect(surfaces.map((s) => s.command).sort(), edition).toEqual(registered.map((c) => `logs history ${c}`).sort());
      for (const { command, surfaces: place } of surfaces) {
        expect(place.cli.at).toBe(`docker ${command}`);
        expect(place.web.at ?? place.web.reason, command).toBeString();
        expect(place.mcp.at ?? place.mcp.reason, command).toBeString();
      }
      const byCommand = Object.fromEntries(surfaces.map((s) => [s.command, s.surfaces]));
      expect(byCommand["logs history disable"]!.mcp.reason).toMatch(/CLI.*TUI.*web/);
      expect(byCommand["logs history clear"]!.mcp.reason).toMatch(/CLI.*TUI.*web/);
      expect(byCommand["logs history read"]!.mcp.at).toBe(READ);
      expect(byCommand["logs history enable"]!.mcp.at).toBe(ENABLE);
      for (const action of ["enable", "disable", "clear"]) {
        expect(webCommandAllowed(edition, ["docker", "logs", "history", action, "service", "app_web", ...(action === "clear" ? [] : ["--yes"])]), `${edition} ${action}`).toBe(true);
      }
      expect(webCommandAllowed(edition, ["docker", "logs", "history", "export", "service", "app_web"])).toBe(false);
      const docker = parityRows(edition).find((r) => r.tui === "docker")!;
      for (const route of ["GET /api/v1/docker/logs/history", "GET /api/v1/docker/logs/history/:kind/:ref", "GET /api/v1/docker/logs/history/:kind/:ref/entries", "GET /api/v1/docker/logs/history/:kind/:ref/download"]) {
        expect(docker.actions.some((a) => a.route === route), `${edition} ${route}`).toBe(true);
      }
    }
  });
});
