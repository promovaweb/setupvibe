/**
 * Docker log history through the API (spec 0115, AC-012 to AC-014): the list
 * of sources, the detail with days and gaps, the paged read with filters, the
 * download in plain text by streaming, the operations that turn the history on
 * and off and clear it, the OpenAPI document and the errors.
 *
 * The history is seeded in the files and the tables the collector writes; the
 * executor runs the registered `docker logs history` command in this process,
 * against a fake Engine on a Unix socket. No test opens the real socket.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import type { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { dockerLogsDir, enableLogHistorySource, exportLogHistoryText, listLogHistorySources, readLogHistory, SENSITIVE_DATA_WARNING, showLogHistorySource, sourceDirName } from "../docker/log-history";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const BASE = "/api/v1/docker/logs/history";
/** A line with a value that must never reach a record, an audit or an error. */
const SECRET_LINE = "login ok token=sk-live-0115-never-in-a-record";

type Row = Record<string, any>;
interface Line { ts: string; stream: "stdout" | "stderr" | "tty"; line: string; task?: string; node?: string }

/** Writes the days of one source as the collector does: JSONL files (0700/0600) and the rows of the day. */
function seedHistory(db: Database, kind: "container" | "service", key: string, days: Record<string, Line[]>, gaps: Array<{ from: string; to: string; reason: string }> = []): void {
  enableLogHistorySource(db, { kind, sourceKey: key, targetId: `id-${key}` }, 7, () => Date.parse("2026-12-28T00:00:00Z"));
  const source = db.query("SELECT id FROM docker_log_sources WHERE kind = ? AND source_key = ?").get(kind, key) as { id: number };
  const base = dockerLogsDir();
  const folder = sourceDirName(kind, key);
  mkdirSync(join(base, folder), { recursive: true, mode: 0o700 });
  for (const [day, lines] of Object.entries(days)) {
    const text = lines.map((l) => JSON.stringify(l)).join("\n") + "\n";
    writeFileSync(join(base, folder, `${day}.jsonl`), text, { mode: 0o600 });
    db.query("INSERT INTO docker_log_days (source_id, day, file_rel, line_count, size_bytes, first_ts, last_ts, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(source.id, day, `${folder}/${day}.jsonl`, lines.length, Buffer.byteLength(text), lines[0]?.ts ?? null, lines.at(-1)?.ts ?? null, "2026-12-28T12:00:00.000Z");
  }
  for (const gap of gaps) db.query("INSERT INTO docker_log_gaps (source_id, from_ts, to_ts, reason, recorded_at) VALUES (?, ?, ?, ?, ?)").run(source.id, gap.from, gap.to, gap.reason, "2026-12-28T12:00:00.000Z");
}

const ts = (day: string, second: number) => `${day}T10:${String(Math.floor(second / 60)).padStart(2, "0")}:${String(second % 60).padStart(2, "0")}.000000000Z`;

/** 150 lines of app_web on 2026-12-28 (120 stderr with "timeout") and a few on 2026-12-27, with one gap. */
function seedAppWeb(db: Database): void {
  const day28: Line[] = [];
  for (let i = 0; i < 150; i++) {
    day28.push(i % 5 === 4
      ? { ts: ts("2026-12-28", i), stream: "stdout", line: `GET /health ${i}`, task: "app_web.1.t1", node: "node-1" }
      : { ts: ts("2026-12-28", i), stream: "stderr", line: `upstream timeout ${i}`, task: `app_web.${(i % 2) + 1}.t1`, node: "node-1" });
  }
  day28.push({ ts: ts("2026-12-28", 200), stream: "stdout", line: SECRET_LINE, task: "app_web.1.t1", node: "node-1" });
  seedHistory(db, "service", "app_web", {
    "2026-12-27": [{ ts: ts("2026-12-27", 1), stream: "stderr", line: "upstream timeout yesterday" }, { ts: ts("2026-12-27", 2), stream: "stdout", line: "started" }],
    "2026-12-28": day28,
  }, [{ from: "2026-12-28T08:00:00.000000000Z", to: "2026-12-28T09:15:00.000000000Z", reason: "engine_log_rotated" }]);
}

/** A Docker Engine with one container and one Swarm service, for the plan and the run of enable. */
function startEngine(socket: string): { stop(): void; calls: string[] } {
  const calls: string[] = [];
  const server: Server<undefined> = Bun.serve({
    unix: socket,
    fetch(req) {
      const path = decodeURIComponent(new URL(req.url).pathname.replace(/^\/v\d+\.\d+/, ""));
      calls.push(`${req.method} ${path}`);
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "27.4.1" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
      if (path === "/containers/web-1/json") return Response.json({ Id: "ctr-web-1-0115", Name: "/web-1", Config: { Tty: false } });
      if (path === "/services/app_web") return Response.json({ ID: "svc-app-web", Spec: { Name: "app_web", TaskTemplate: { ContainerSpec: {} } } });
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });
  return { calls, stop: () => server.stop(true) };
}

/** The executor of the service, running the registered command in this process as `--json` prints it. */
function inProcessExecutor(runs: string[][]) {
  return (argv: string[]) => {
    runs.push(argv);
    const done = (async () => {
      try {
        const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
          const { command, args, options, path } = parse(root, argv.slice(1));
          return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
        })) as Result;
        const envelope = code ? { ok: false, error: new AppError(code, String(text ?? "failed"), data as Record<string, unknown>).toJSON() } : { ok: true, data };
        return { exitCode: code, stdout: JSON.stringify(envelope) };
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        return { exitCode: e.code, stdout: JSON.stringify({ ok: false, error: e.toJSON() }) };
      }
    })();
    return { done, kill: () => {} };
  };
}

let fx: ApiFixture | undefined;
let engine: ReturnType<typeof startEngine> | undefined;
let runs: string[][] = [];
const savedDockerHost = process.env.DOCKER_HOST;

afterEach(async () => {
  engine?.stop();
  engine = undefined;
  await fx?.stop();
  fx = undefined;
  runs = [];
  if (savedDockerHost === undefined) delete process.env.DOCKER_HOST;
  else process.env.DOCKER_HOST = savedDockerHost;
});

async function start(options: { docker?: boolean; seed?: boolean } = {}) {
  runs = [];
  fx = await startApiFixture({ edition: "server", docker: options.docker ?? true, executor: inProcessExecutor(runs) as never });
  process.env.DOCKER_HOST = `unix://${fx.dockerSocket}`;
  engine = startEngine(fx.dockerSocket);
  if (options.seed !== false) seedAppWeb(fx.db);
  return fx;
}

/** Every text the service keeps besides the history itself: the tables but the history ones, the service log and the files of its home. */
function everythingStored(f: ApiFixture): string {
  const tables = (f.db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((t) => t.name);
  const rows = tables.map((name) => JSON.stringify(f.db.query(`SELECT * FROM "${name}"`).all()));
  const files: string[] = [];
  const history = dockerLogsDir();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (full === history) continue;
      if (statSync(full).isDirectory()) walk(full);
      else if (!/\.(db|db-wal|db-shm|sock)$/.test(entry)) files.push(readFileSync(full, "utf8"));
    }
  };
  walk(f.home);
  return [...rows, f.log(), ...files].join("\n");
}

const plan = (f: ApiFixture, body: Record<string, unknown>) => f.call("POST", "/api/v1/operations", { body: { ...body, dry_run: true } });
const confirmRun = (f: ApiFixture, body: Record<string, unknown>, planId: string) => f.call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planId } });
/** Waits for the run to leave `running`, by reading the operation until it says so. */
async function finished(f: ApiFixture, id: string) {
  for (;;) {
    const read = await f.call("GET", `/api/v1/operations/${id}`);
    if (read.json?.data?.status !== "running") return read.json.data;
    await Bun.sleep(5);
  }
}
/** Plans and runs one operation; returns the plan reply and the finished run. */
async function operate(f: ApiFixture, body: Record<string, unknown>) {
  const planned = await plan(f, body);
  expect([200, 201], planned.text).toContain(planned.status);
  const started = await confirmRun(f, body, planned.json.data.id);
  expect([200, 202], started.text).toContain(started.status);
  return { planned, run: await finished(f, started.json.data.id) };
}

describe("leituras do histórico pela API", () => {
  // SPECSFY: SPEC-0115 AC-012 US-003 FR-006 NFR-002
  test("AC-012 GET /docker/logs/history lista as fontes com retenção, tamanho, teto global e o aviso, pela sessão e pela chave", async () => {
    const f = await start();
    seedHistory(f.db, "container", "web-1", { "2026-12-28": [{ ts: ts("2026-12-28", 3), stream: "stdout", line: "ready" }] });
    const list = await f.call("GET", BASE);
    expect(list.status, list.text).toBe(200);
    expect(list.json.data).toEqual(JSON.parse(JSON.stringify(listLogHistorySources(f.db))));
    expect(list.json.data.sources.map((s: Row) => [s.kind, s.source_key, s.retention_days])).toEqual([["container", "web-1", 7], ["service", "app_web", 7]]);
    expect(list.json.data.sources.find((s: Row) => s.source_key === "app_web").total_lines).toBe(153);
    expect(list.json.data).toMatchObject({ max_mb: 500, sensitive_data_warning: SENSITIVE_DATA_WARNING });
    const byKey = await f.call("GET", BASE, { auth: "key" });
    expect(byKey.status, byKey.text).toBe(200);
    expect(byKey.json.data.sources).toHaveLength(2);
  });

  // SPECSFY: SPEC-0115 AC-012 US-003 FR-006 NFR-002
  test("AC-012 GET /docker/logs/history/:kind/:ref traz a fonte, os dias, as lacunas e o aviso", async () => {
    const f = await start();
    const detail = await f.call("GET", `${BASE}/service/app_web`);
    expect(detail.status, detail.text).toBe(200);
    expect(detail.json.data).toEqual(JSON.parse(JSON.stringify(showLogHistorySource(f.db, "service", "app_web"))));
    expect(detail.json.data.days.map((d: Row) => [d.day, d.line_count])).toEqual([["2026-12-27", 2], ["2026-12-28", 151]]);
    expect(detail.json.data.gaps).toEqual([expect.objectContaining({ from_ts: "2026-12-28T08:00:00.000000000Z", reason: "engine_log_rotated" })]);
    expect(detail.json.data.sensitive_data_warning).toBe(SENSITIVE_DATA_WARNING);
    expect(detail.text).not.toContain(SECRET_LINE);
  });

  // SPECSFY: SPEC-0115 AC-012 US-003 FR-006 NFR-002
  test("AC-012 GET .../entries filtra por período, texto e saída e pagina pelo cursor sem repetir nem pular", async () => {
    const f = await start();
    const filters = "from=2026-12-28T00:00:00Z&to=2026-12-28T23:59:59Z&stream=stderr&query=TIMEOUT";
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page = await f.call("GET", `${BASE}/service/app_web/entries?${filters}&limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      expect(page.status, page.text).toBe(200);
      for (const entry of page.json.data.entries) {
        expect(entry.stream).toBe("stderr");
        expect(entry.line).toContain("timeout");
        expect(entry.ts.startsWith("2026-12-28")).toBe(true);
        expect(entry.task).toMatch(/^app_web\.[12]\.t1$/);
        seen.push(entry.ts);
      }
      expect(page.json.data.sensitive_data_warning).toBe(SENSITIVE_DATA_WARNING);
      expect(page.json.data.gaps).toHaveLength(1);
      cursor = page.json.data.next_cursor;
      pages++;
    } while (cursor);
    expect(pages).toBe(3);
    expect(seen).toHaveLength(120);
    expect(new Set(seen).size).toBe(120);
    expect([...seen].sort()).toEqual(seen);
    const same = readLogHistory(f.db, "service", "app_web", { day: "2026-12-27", limit: 10 });
    const day = await f.call("GET", `${BASE}/service/app_web/entries?day=2026-12-27&limit=10`);
    expect(day.json.data).toEqual(JSON.parse(JSON.stringify(same)));
    const standard = await f.call("GET", `${BASE}/service/app_web/entries`);
    expect(standard.json.data.entries).toHaveLength(153 > 200 ? 200 : 153);
  });
});

describe("download, operações e OpenAPI", () => {
  // SPECSFY: SPEC-0115 AC-013 US-003 FR-006 NFR-004
  test("AC-013 GET .../download devolve o recorte filtrado em text/plain, como anexo de nome saneado e com o aviso", async () => {
    const f = await start();
    const filtered = await f.call("GET", `${BASE}/service/app_web/download?day=2026-12-28&stream=stderr&query=timeout`);
    expect(filtered.status, filtered.text).toBe(200);
    expect(filtered.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(filtered.headers.get("content-disposition")).toBe('attachment; filename="setupvibe-logs-service-app_web-2026-12-28.log"');
    expect(filtered.headers.get("x-setupvibe-warning")).toBe(SENSITIVE_DATA_WARNING);
    expect(filtered.headers.get("cache-control")).toBe("no-store");
    const expected = exportLogHistoryText(f.db, "service", "app_web", { day: "2026-12-28", stream: "stderr", query: "timeout" });
    expect(filtered.text).toBe(`${expected}\n`);
    expect(filtered.text.split("\n").filter(Boolean)).toHaveLength(120);
    expect(filtered.text.split("\n")[0]).toBe(`${ts("2026-12-28", 0)} [stderr] [app_web.1.t1@node-1] upstream timeout 0`);
    const empty = await f.call("GET", `${BASE}/service/app_web/download?query=nothing-matches-this`);
    expect(empty.status).toBe(200);
    expect(empty.text).toBe("");
    seedHistory(f.db, "container", 'odd"name/../x y', { "2026-12-28": [{ ts: ts("2026-12-28", 1), stream: "stdout", line: "x" }] });
    const odd = await f.call("GET", `${BASE}/container/${encodeURIComponent('odd"name/../x y')}/download`);
    expect(odd.status, odd.text).toBe(200);
    const disposition = odd.headers.get("content-disposition")!;
    expect(disposition).toMatch(/^attachment; filename="setupvibe-logs-container-[A-Za-z0-9._-]+\.log"$/);
    expect(disposition).not.toContain("/");
    expect(disposition).not.toContain("..");
  });

  // SPECSFY: SPEC-0115 AC-013 FR-006 NFR-004
  test("AC-013 o download sai por partes e, quando o cliente desiste, para e fecha o arquivo", async () => {
    const f = await start({ seed: false });
    const big: Record<string, Line[]> = {};
    for (const day of ["2026-12-26", "2026-12-27", "2026-12-28"]) {
      big[day] = Array.from({ length: 3000 }, (_v, i) => ({ ts: `${day}T${String(Math.floor(i / 3600)).padStart(2, "0")}:${String(Math.floor(i / 60) % 60).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000000000Z`, stream: "stdout" as const, line: `line ${i} ${"x".repeat(200)}` }));
    }
    seedHistory(f.db, "container", "big", big);
    const response = await fetch(`${f.url}${BASE}/container/big/download`, { headers: { Cookie: "setupvibe_session=sess-0031-token-abcdefghijklmnop" } });
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    const first = await reader.read();
    expect(first.done).toBe(false);
    // The answer is cut in pieces: the first one is far from the 2 MB of the whole cut.
    expect(first.value!.byteLength).toBeLessThan(1024 * 1024);
    await reader.cancel();
    if (existsSync("/proc/self/fd")) {
      const openHistory = () => readdirSync("/proc/self/fd").some((fd) => {
        try {
          return readlinkSync(`/proc/self/fd/${fd}`).endsWith(".jsonl");
        } catch {
          return false;
        }
      });
      await until(() => !openHistory());
      expect(openHistory()).toBe(false);
    }
    // The service still answers after the cancel, and a whole download has every line.
    const whole = await f.call("GET", `${BASE}/container/big/download?day=2026-12-27`);
    expect(whole.text.split("\n").filter(Boolean)).toHaveLength(3000);
  });

  // SPECSFY: SPEC-0115 AC-013 US-003 FR-006 NFR-001 NFR-004
  test("AC-013 ligar, desligar e apagar são operações; apagar sem confirm-name ou com outro nome termina recusado e nada sai das linhas", async () => {
    const f = await start();
    const enable = await operate(f, { command: ["docker", "logs", "history", "enable"], args: ["container", "web-1"], options: { "retention-days": 14 } });
    expect(enable.planned.json.data.plan.data).toMatchObject({ dryRun: true, source_key: "web-1", retention_days: 14, sensitive_data_warning: SENSITIVE_DATA_WARNING });
    expect(enable.run.status, JSON.stringify(enable.run)).toBe("succeeded");
    expect(showLogHistorySource(f.db, "container", "web-1").source).toMatchObject({ enabled: true, retention_days: 14, target_id: "ctr-web-1-0115" });
    expect(runs.at(-1)).toEqual(expect.arrayContaining(["docker", "logs", "history", "enable", "container", "web-1", "--yes"]));

    const disable = await operate(f, { command: ["docker", "logs", "history", "disable"], args: ["service", "app_web"] });
    expect(disable.run.status, JSON.stringify(disable.run)).toBe("succeeded");
    expect(showLogHistorySource(f.db, "service", "app_web").source.enabled).toBe(false);
    expect(showLogHistorySource(f.db, "service", "app_web").days).toHaveLength(2);

    const without = await operate(f, { command: ["docker", "logs", "history", "clear"], args: ["service", "app_web"] });
    expect(without.run.status).toBe("failed");
    expect(JSON.stringify(without.run)).toContain("--confirm-name app_web");
    const wrong = await operate(f, { command: ["docker", "logs", "history", "clear"], args: ["service", "app_web"], options: { "confirm-name": "other" } });
    expect(wrong.run.status).toBe("failed");
    expect(showLogHistorySource(f.db, "service", "app_web").source.total_lines).toBe(153);

    const cleared = await operate(f, { command: ["docker", "logs", "history", "clear"], args: ["service", "app_web"], options: { "confirm-name": "app_web" } });
    expect(cleared.run.status, JSON.stringify(cleared.run)).toBe("succeeded");
    expect(showLogHistorySource(f.db, "service", "app_web").source).toMatchObject({ total_lines: 0, total_bytes: 0 });

    // Reads and the download before, and the operations: no line of the history went to a record, the audit or the log.
    await f.call("GET", `${BASE}/container/web-1/entries`);
    expect(everythingStored(f)).not.toContain(SECRET_LINE);
  });

  // SPECSFY: SPEC-0115 AC-013 US-003 FR-006
  test("AC-013 o OpenAPI descreve as quatro rotas, o download em text/plain e as operações do histórico", async () => {
    const f = await start({ seed: false });
    const doc = await f.call("GET", "/api/v1/openapi.json");
    expect(doc.status).toBe(200);
    const paths = doc.json.paths as Record<string, Record<string, Row>>;
    for (const path of ["", "/{kind}/{ref}", "/{kind}/{ref}/entries", "/{kind}/{ref}/download"]) {
      expect(paths[`${BASE}${path}`]?.get, path).toBeDefined();
      expect(Object.keys(paths[`${BASE}${path}`]!.get!.responses)).toEqual(expect.arrayContaining(["200", "401", "403"]));
    }
    const download = paths[`${BASE}/{kind}/{ref}/download`]!.get!;
    expect(Object.keys(download.responses["200"].content)).toEqual(["text/plain"]);
    expect(Object.keys(download.responses)).toEqual(expect.arrayContaining(["400", "404"]));
    const entries = paths[`${BASE}/{kind}/{ref}/entries`]!.get!;
    expect(entries.parameters.map((p: Row) => p.name)).toEqual(expect.arrayContaining(["kind", "ref", "from", "to", "day", "query", "stream", "limit", "cursor"]));
    expect(JSON.stringify(doc.json.paths["/api/v1/operations"])).toContain('"history","clear"');
  });
});

describe("erros das rotas do histórico", () => {
  // SPECSFY: SPEC-0115 AC-014 US-003 FR-006 NFR-001
  test("AC-014 sem sessão é 401, com o acesso ao Docker desligado é 403 docker_disabled e fonte desconhecida é 404", async () => {
    const f = await start();
    const routes = [BASE, `${BASE}/service/app_web`, `${BASE}/service/app_web/entries`, `${BASE}/service/app_web/download`];
    for (const route of routes) {
      const anonymous = await f.call("GET", route, { auth: "none" });
      expect(anonymous.status, route).toBe(401);
      expect(anonymous.json.error.code).toBe("session_required");
    }
    f.dockerEnabled.value = false;
    for (const route of routes) {
      const off = await f.call("GET", route);
      expect(off.status, route).toBe(403);
      expect(off.json.error.code).toBe("docker_disabled");
      expect(off.text).not.toContain(SECRET_LINE);
    }
    f.dockerEnabled.value = true;
    for (const route of [`${BASE}/service/nothing`, `${BASE}/service/nothing/entries`, `${BASE}/service/nothing/download`, `${BASE}/container/app_web`]) {
      const missing = await f.call("GET", route);
      expect(missing.status, route).toBe(404);
      expect(missing.json.error.code).toBe("not_found");
    }
  });

  // SPECSFY: SPEC-0115 AC-014 US-003 FR-006 NFR-001
  test("AC-014 período, dia, saída, limite, cursor e tipo inválidos dão 400 invalid_argument com o campo, sem repetir o cursor", async () => {
    const f = await start();
    const tampered = Buffer.from(JSON.stringify({ d: "2026-12-28", o: -5 })).toString("base64url");
    const cases: Array<[string, string]> = [
      ["entries?from=yesterday-ish", "from"],
      ["entries?to=not-a-date", "to"],
      ["entries?from=2026-12-29T00:00:00Z&to=2026-12-28T00:00:00Z", "from"],
      ["entries?day=2026-13-40", "day"],
      ["entries?stream=stdlog", "stream"],
      ["entries?limit=0", "limit"],
      ["entries?limit=5001", "limit"],
      ["entries?limit=ten", "limit"],
      [`entries?cursor=${tampered}`, "cursor"],
      ["entries?cursor=%21%21not-base64%21%21", "cursor"],
      ["download?from=never", "from"],
      ["download?stream=both", "stream"],
    ];
    for (const [route, field] of cases) {
      const reply = await f.call("GET", `${BASE}/service/app_web/${route}`);
      expect(reply.status, route).toBe(400);
      expect(reply.json.error.code, route).toBe("invalid_argument");
      expect(reply.json.error.details.field, route).toBe(field);
      if (field === "cursor") expect(reply.text).not.toContain(tampered);
    }
    const kind = await f.call("GET", `${BASE}/pod/app_web`);
    expect(kind.status).toBe(400);
    expect(kind.json.error.details.field).toBe("kind");
  });

  // SPECSFY: SPEC-0115 AC-014 FR-006 NFR-001
  test("AC-014 nenhuma linha do histórico vai ao log do serviço, à auditoria nem às mensagens de erro", async () => {
    const f = await start();
    const read = await f.call("GET", `${BASE}/service/app_web/entries?query=token`);
    expect(read.json.data.entries.map((e: Row) => e.line)).toEqual([SECRET_LINE]);
    const file = await f.call("GET", `${BASE}/service/app_web/download?query=token`);
    expect(file.text).toContain(SECRET_LINE);
    const bad = await f.call("GET", `${BASE}/service/app_web/entries?query=token&limit=99999`);
    expect(bad.status).toBe(400);
    expect(bad.text).not.toContain(SECRET_LINE);
    expect(everythingStored(f)).not.toContain(SECRET_LINE);
  });
});
