/**
 * Log history screen of the Docker module of the TUI (spec 0115, AC-021 to
 * AC-023): the sources with retention, size and the use against the cap,
 * the days and the gaps of a source, the lines of a day with the text and
 * output filters and the pages of the cursor, turning the history on and
 * off with a plan, clearing it with the typed name, the states, the keys and
 * the reference frames.
 *
 * The CLI is replaced through `dockerTuiDeps.run`: no test opens the Docker
 * socket, reads the disk of the history or starts a command.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { LOG_HISTORY_SURFACES, logHistorySurfaces } from "../parity";
import { resetTuiLanguage, TUI_ONLY_KEYS, tr } from "../tui/i18n";
import { readFrame } from "./tui-frame";

// Loaded at run time so a missing module fails an assertion, not the import.
const docker = (await import("../tui/docker.ts").catch(() => ({}))) as {
  dockerTuiDeps?: {
    access: () => boolean;
    read: (collection: string) => Promise<unknown[]>;
    run: (args: string[], input?: string) => Promise<{ code: number; out: string }>;
    readSwarm: (collection: string) => Promise<unknown>;
  };
};
const history = (await import("../tui/docker-log-history.ts").catch(() => ({}))) as { HISTORY_STREAMS?: readonly string[] };

const LIMIT = 30_000;
const WARNING = "Saved container and service logs may contain sensitive data (tokens, passwords, personal data). Files are stored locally with 0600 permissions.";
const MAX = 500 * 1024 * 1024;

const BASE: Record<string, unknown[]> = {
  containers: [{ id: "a1b2c3d4e5f6a7b8c9d0", short_id: "a1b2c3d4e5f6", name: "api-1", image: "nginx:1.27", state: "running", status: "Up 2 hours", ports: [], cpu_percent: 1.5, mem_bytes: 52_428_800, created: "2026-12-01T10:00:00.000Z" }],
  services: [{ id: "svcweb", name: "app_web", mode: "replicated", replicas: 2, image: "nginx:1.27" }],
  stacks: [],
  networks: [],
  volumes: [],
  images: [],
};

const source = (over: Record<string, unknown>) => ({
  id: 1, kind: "service", source_key: "app_web", target_id: "svcweb", enabled: true, retention_days: 7,
  cursor_ts: "2026-12-28T10:00:04.000000000Z", last_collected_at: "2026-12-28T10:00:10.000Z", last_error: null,
  total_lines: 5, total_bytes: 2048, days_count: 2, created_at: "2026-12-27T08:00:00.000Z", updated_at: "2026-12-28T10:00:10.000Z", ...over,
});
const SOURCES = [
  source({}),
  source({ id: 2, kind: "container", source_key: "web-1", target_id: "a1b2c3d4e5f6", enabled: false, retention_days: 14, last_error: "Container web-1 no longer exists.", total_lines: 1, total_bytes: 300, days_count: 1 }),
];
const DAYS: Record<string, unknown[]> = {
  app_web: [
    { day: "2026-12-27", file_rel: "service/app_web/2026-12-27.jsonl", line_count: 2, size_bytes: 900, first_ts: "2026-12-27T08:00:00.000Z", last_ts: "2026-12-27T08:30:00.000Z", updated_at: "2026-12-27T08:30:00.000Z" },
    { day: "2026-12-28", file_rel: "service/app_web/2026-12-28.jsonl", line_count: 6, size_bytes: 1148, first_ts: "2026-12-28T10:00:00.000Z", last_ts: "2026-12-28T10:00:05.000Z", updated_at: "2026-12-28T10:00:05.000Z" },
  ],
  "web-1": [{ day: "2026-12-26", file_rel: "container/web-1/2026-12-26.jsonl", line_count: 1, size_bytes: 300, first_ts: "2026-12-26T12:00:00.000Z", last_ts: "2026-12-26T12:00:00.000Z", updated_at: "2026-12-26T12:00:00.000Z" }],
};
const GAPS: Record<string, unknown[]> = {
  app_web: [{ id: 1, from_ts: "2026-12-28T09:00:00.000Z", to_ts: "2026-12-28T09:30:00.000Z", reason: "engine_log_rotated", recorded_at: "2026-12-28T10:00:00.000Z" }],
  "web-1": [],
};
const LONG = "x".repeat(16 * 1024);
const LINES = [
  { ts: "2026-12-28T10:00:00.000000000Z", stream: "stdout", line: "GET /health 200", task: "app_web.1", task_id: "t1", node: "vps-1" },
  { ts: "2026-12-28T10:00:01.000000000Z", stream: "stderr", line: "ERROR database timeout", task: "app_web.2", task_id: "t2", node: "vps-2" },
  { ts: "2026-12-28T10:00:02.000000000Z", stream: "stdout", line: "\u001b[31mred\u001b[0m text \u001b]0;title\u0007end", task: "app_web.1", task_id: "t1", node: "vps-1" },
  { ts: "2026-12-28T10:00:03.000000000Z", stream: "stderr", line: LONG, truncated: true, task: "app_web.1", task_id: "t1", node: "vps-1" },
  { ts: "2026-12-28T10:00:04.000000000Z", stream: "stdout", line: "GET /api/orders 201", task: "app_web.2", task_id: "t2", node: "vps-2" },
  { ts: "2026-12-28T10:00:05.000000000Z", stream: "stderr", line: "ERROR payment refused", task: "app_web.2", task_id: "t2", node: "vps-2" },
];
const PAGE = 2;

type Mode = "ok" | "empty" | "failed" | "off";
const ok = (data: unknown) => ({ code: 0, out: JSON.stringify({ ok: true, data }) });
const fail = (code: number, message: string, details: Record<string, unknown> = {}) => ({ code, out: JSON.stringify({ ok: false, error: { code, message, details } }) });

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function fixture({ mode = "ok" as Mode, width = 160, height = 48, lang = "en" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-history-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = lang;
  resetTuiLanguage();
  const calls: string[][] = [];
  /** Commands that wait until the test lets them answer, by a piece of their arguments. */
  const holds: Array<{ match: string; release: () => void; wait: Promise<void> }> = [];
  let sources = mode === "empty" ? [] : SOURCES.map((s) => ({ ...s }));
  let access = mode !== "off";
  const deps = docker.dockerTuiDeps!;
  const saved = { ...deps };
  deps.access = () => access;
  deps.read = async (collection) => BASE[collection] ?? [];
  deps.readSwarm = async () => ({ available: false, state: "inactive", managers: [], rows: [] });
  const option = (args: string[], name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  deps.run = async (args) => {
    calls.push(args);
    const a = args.join(" ");
    const hold = holds.find((h) => a.includes(h.match));
    if (hold) {
      holds.splice(holds.indexOf(hold), 1);
      await hold.wait;
    }
    if (args[1] !== "logs" || args[2] !== "history") return ok({});
    if (!access) return fail(4, "Docker access is off. Turn it on in the settings of the service.", { code: "docker_disabled" });
    const sub = args[3];
    const dry = args.includes("--dry-run");
    const find = () => sources.find((s) => s.kind === args[4] && s.source_key === args[5]);
    if (sub === "sources") {
      if (mode === "failed") return fail(5, "The service database is locked.");
      return ok({ sources, total_bytes: sources.reduce((n, s) => n + s.total_bytes, 0), max_bytes: MAX, max_mb: 500, sensitive_data_warning: WARNING });
    }
    if (sub === "show") {
      const s = find();
      if (!s) return fail(3, `No log history for ${args[4]} ${args[5]}.`, { code: "not_found" });
      return ok({ source: s, days: DAYS[s.source_key] ?? [], gaps: GAPS[s.source_key] ?? [], max_bytes: MAX, max_mb: 500, sensitive_data_warning: WARNING });
    }
    if (sub === "read") {
      const query = args.find((arg) => arg.startsWith("--query="))?.slice("--query=".length).toLowerCase();
      const stream = option(args, "--stream");
      const day = option(args, "--day");
      const cursor = option(args, "--cursor");
      const all = LINES.filter((l) => (!day || l.ts.startsWith(day)) && (!stream || l.stream === stream) && (!query || l.line.toLowerCase().includes(query) || l.task.toLowerCase().includes(query)));
      const start = cursor ? Number(cursor.slice(1)) : 0;
      const entries = all.slice(start, start + PAGE);
      return ok({ kind: args[4], source_key: args[5], entries, next_cursor: start + PAGE < all.length ? `c${start + PAGE}` : null, gaps: GAPS[args[5]!] ?? [], corrupt_lines: 1, sensitive_data_warning: WARNING });
    }
    if (sub === "enable") {
      const days = Number(option(args, "--retention-days") ?? 7);
      const plan = { dryRun: true, kind: args[4], ref: args[5], source_key: args[5], target_id: "id", retention_days: days, max_mb: 500, max_bytes: MAX, sensitive_data_warning: WARNING, steps: [{ id: "docker-log-history-enable", description: `Enable local log history for ${args[4]} ${args[5]} (retention: ${days} days, global cap: 500 MB)` }] };
      if (dry) return ok(plan);
      const existing = find();
      if (existing) Object.assign(existing, { enabled: true, retention_days: days });
      else sources = [...sources, source({ id: 9, kind: args[4], source_key: args[5], retention_days: days, total_lines: 0, total_bytes: 0, days_count: 0 })];
      return ok({ source: find(), max_mb: 500, max_bytes: MAX, sensitive_data_warning: WARNING });
    }
    if (sub === "disable") {
      const s = find()!;
      if (dry) return ok({ dryRun: true, kind: s.kind, source_key: s.source_key, files_kept: true, steps: [{ id: "docker-log-history-disable", description: `Disable log collection for ${s.kind} ${s.source_key} (existing files kept until expired or cleared)` }] });
      s.enabled = false;
      return ok({ source: s, files_kept: true });
    }
    if (sub === "clear") {
      const s = find()!;
      if (dry) return ok({ dryRun: true, kind: s.kind, source_key: s.source_key, days_count: s.days_count, line_count: s.total_lines, size_bytes: s.total_bytes, steps: [{ id: "docker-log-history-clear", description: "clear" }] });
      const name = option(args, "--confirm-name");
      if (name !== s.source_key) return fail(2, `Confirmation name "${name}" does not match source "${s.source_key}".`);
      const removed = { kind: s.kind, source_key: s.source_key, removed_days: s.days_count, removed_bytes: s.total_bytes };
      // The files go; the source stays registered, as in `docker logs history clear`.
      Object.assign(s, { total_lines: 0, total_bytes: 0, days_count: 0 });
      return ok(removed);
    }
    return ok({});
  };
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "docker" });
  cleanup.push(async () => {
    for (const h of holds.splice(0)) h.release();
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    Object.assign(deps, saved);
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(dir, { recursive: true, force: true });
  });
  const frame = () => readFrame(ui);
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  /** Draws until the screen has the text, for at most five seconds. */
  const see = async (text: string | RegExp, what = String(text)) => {
    for (let i = 0; i < 250; i++) {
      await draw();
      const now = frame();
      if (typeof text === "string" ? now.includes(text) : text.test(now)) return now;
    }
    throw new Error(`The screen never showed ${what}:\n${frame()}`);
  };
  const key = async (name: string) => {
    ui.mockInput.pressKey(name);
    await draw();
  };
  const type = async (text: string) => {
    for (const ch of text) ui.mockInput.pressKey(ch);
    await draw();
  };
  const panels = () => frame().split("\n").slice(5, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
  await see(mode === "off" ? "Docker access is off" : "api-1", "the containers");
  return {
    frame, draw, see, key, type, panels, calls,
    bar: () => frame().split("\n").filter((line) => line.trim()).at(-1)!,
    /** The next command with this piece in its arguments waits for the release. */
    hold: (match: string) => {
      let release = () => {};
      const wait = new Promise<void>((resolve) => (release = resolve));
      holds.push({ match, release, wait });
      return release;
    },
    setAccess: (on: boolean) => { access = on; },
    history: () => calls.filter((c) => c[1] === "logs" && c[2] === "history"),
    runs: () => calls.filter((c) => c[1] === "logs" && ["enable", "disable", "clear"].includes(c[3]!) && !c.includes("--dry-run")),
    reads: () => calls.filter((c) => c[3] === "read"),
  };
}

const hasModule = () => {
  expect(docker.dockerTuiDeps).toBeDefined();
  expect(history.HISTORY_STREAMS).toEqual(["all", "stdout", "stderr", "tty"]);
};

/** Opens the history and the day 2026-12-28 of app_web. */
async function openDay(h: Awaited<ReturnType<typeof fixture>>) {
  await h.key("H");
  await h.see("app_web");
  await h.key("RETURN");
  await h.see("2026-12-27");
  await h.key("j");
  await h.key("RETURN");
  return h.see("GET /health 200");
}

describe("Log history in the Docker module of the TUI", () => {
  // SPECSFY: SPEC-0115 AC-021 US-003 FR-009 NFR-003
  test("AC-021 H abre o histórico com o aviso de dados sensíveis, as fontes com retenção e tamanho, o uso contra o teto e os dias da fonte selecionada", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    const shown = await h.see("app_web");
    expect(shown).toContain("may contain sensitive data");
    expect(shown).toContain("web-1");
    expect(shown).toMatch(/7 days/);
    expect(shown).toMatch(/14 days/);
    expect(shown).toContain("2.0 KB");
    // The use of every source against the global cap, with a meter and the numbers.
    expect(shown).toMatch(/Disk use .*[█░]+.*2\.3 KB \/ 500 MB/);
    expect(shown).toMatch(/● on/);
    expect(shown).toMatch(/○ off/);
    // The days of the selected source come from `show`.
    const days = await h.see("2026-12-28");
    expect(days).toContain("2026-12-27");
    expect(h.history()).toContainEqual(["docker", "logs", "history", "sources", "--json"]);
    expect(h.history()).toContainEqual(["docker", "logs", "history", "show", "service", "app_web", "--json"]);
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-021 US-003 FR-009 NFR-003
  test("AC-021 Enter abre a fonte com os dias, as lacunas com início, fim e motivo em palavras simples, e o último erro da outra fonte", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("app_web");
    await h.key("RETURN");
    const opened = await h.see("2026-12-27");
    expect(opened).toMatch(/2026-12-28 09:00:00 → 2026-12-28 09:30:00/);
    expect(opened).toContain("Docker had already discarded these lines");
    expect(opened).toContain("may contain sensitive data");
    await h.key("ESCAPE");
    await h.see("○ off");
    await h.key("j");
    const other = await h.see("no longer exists");
    expect(other).toContain("Last error");
    // Esc again leaves the history for the collections of the Docker screen.
    await h.key("ESCAPE");
    await h.see(/\[ \S* ?Containers/);
    expect(h.frame()).not.toContain("may contain sensitive data");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-021 US-003 FR-009 NFR-001 NFR-003
  test("AC-021 vazio explica o histórico e oferece ligar, o acesso desligado avisa sem chamar o command, e o erro de leitura oferece ler de novo", async () => {
    hasModule();
    const empty = await fixture({ mode: "empty" });
    await empty.key("H");
    const shown = await empty.see("No source keeps its logs yet");
    expect(shown).toContain("Press e to turn it on");
    expect(shown).toContain("may contain sensitive data");

    const off = await fixture({ mode: "off" });
    await off.key("H");
    const warned = await off.see("Log history");
    expect(warned).toContain("Docker access is off");
    expect(warned).not.toContain("✗");
    expect(off.history()).toEqual([]);

    const failed = await fixture({ mode: "failed" });
    await failed.key("H");
    const error = await failed.see("The service database is locked.");
    expect(error).toContain("Press u to read again");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-021 US-003 FR-009 NFR-003
  test("AC-021 enquanto lê, a tela diz que está lendo", async () => {
    hasModule();
    const h = await fixture();
    const release = h.hold("history sources");
    await h.key("H");
    await h.see("Reading the log history");
    release();
    await h.see("app_web");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009 NFR-003 NFR-004
  test("AC-022 o dia mostra hora, saída e tarefa, limpa as sequências de terminal, corta a linha longa e pagina pelo cursor sem repetir nem perder linha", async () => {
    hasModule();
    const h = await fixture({ width: 120, height: 40 });
    const day = await openDay(h);
    expect(day).toMatch(/10:00:00 +stdout +app_web\.1@vps-1 +GET \/health 200/);
    expect(day).toMatch(/10:00:01 +stderr +app_web\.2@vps-2 +ERROR database timeout/);
    expect(day).toMatch(/Page 1/);
    expect(h.reads().at(-1)).toEqual(["docker", "logs", "history", "read", "service", "app_web", "--day", "2026-12-28", "--limit", "200", "--json"]);
    // The next page asks with the cursor of the last answer.
    await h.key("n");
    const second = await h.see("red text end");
    expect(second).not.toMatch(/\[31m|\[0m|title/);
    expect(second).not.toContain("GET /health 200");
    expect(second).toMatch(/Page 2/);
    expect(h.reads().at(-1)).toContain("--cursor");
    expect(h.reads().at(-1)).toContain("c2");
    // A 16 KiB line is cut at the width, and the cut lines and the damaged ones are counted.
    for (const line of second.split("\n")) expect(Bun.stringWidth(line)).toBeLessThanOrEqual(120);
    expect(second).toContain("xxxx…");
    expect(second).toMatch(/1 line on this page was cut/);
    expect(second).toMatch(/1 damaged line/);
    await h.key("n");
    const third = await h.see("ERROR payment refused");
    expect(third).toContain("GET /api/orders 201");
    expect(third).not.toContain("n next page");
    // Back one page shows the same lines again, from the same cursor.
    await h.key("p");
    await h.see("red text end");
    expect(h.reads().at(-1)).toContain("c2");
    const seen = h.reads().map((r) => (r.includes("--cursor") ? r[r.indexOf("--cursor") + 1] : "-"));
    expect(seen).toEqual(["-", "c2", "c4", "c2"]);
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009 NFR-004
  test("AC-022 / filtra o texto e s troca a saída, a leitura recomeça da primeira página e a resposta atrasada do filtro anterior é descartada", async () => {
    hasModule();
    const h = await fixture();
    await openDay(h);
    await h.key("n");
    await h.see("Page 2");
    await h.key("/");
    await h.see("Text to look for");
    await h.type("error");
    await h.key("RETURN");
    const filtered = await h.see("ERROR payment refused");
    expect(filtered).toContain("ERROR database timeout");
    expect(filtered).not.toContain("GET /health 200");
    expect(filtered).toMatch(/Page 1/);
    expect(h.reads().at(-1)).toEqual(["docker", "logs", "history", "read", "service", "app_web", "--day", "2026-12-28", "--query=error", "--limit", "200", "--json"]);
    // s walks all, stdout, stderr, tty: stdout first.
    const release = h.hold("--stream stdout");
    await h.key("s");
    await h.see("Output: stdout");
    await h.key("s");
    const stderr = await h.see("Output: stderr");
    expect(h.reads().at(-1)).toContain("stderr");
    // The answer of the stdout read arrives late and is dropped.
    release();
    await h.draw();
    await h.draw();
    expect(h.frame()).toContain("Output: stderr");
    expect(h.frame()).toContain("ERROR database timeout");
    expect(stderr).not.toContain("GET /health 200");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009 NFR-001 NFR-004
  test("AC-022 e mostra o aviso e a retenção, recusa dias fora de 1 a 90, mostra o plano e liga só com a mesma tecla", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("app_web");
    await h.key("j");
    await h.see("no longer exists");
    await h.key("e");
    const form = await h.see("Log history of a container or service");
    expect(form).toContain("may contain sensitive data");
    expect(form).toContain("web-1");
    // The retention field starts on the current value; 91 is refused.
    await h.key("TAB");
    await h.key("TAB");
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("91");
    await h.key("RETURN");
    await h.see("from 1 to 90");
    expect(h.calls.filter((c) => c[3] === "enable")).toEqual([]);
    for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
    await h.type("30");
    await h.key("RETURN");
    const plan = await h.see("Press e again");
    expect(h.calls).toContainEqual(["docker", "logs", "history", "enable", "container", "web-1", "--retention-days", "30", "--dry-run", "--json"]);
    expect(plan).toContain("may contain sensitive data");
    expect(plan).toMatch(/30 days/);
    expect(plan).toContain("500 MB");
    expect(h.runs()).toEqual([]);
    await h.key("e");
    await h.see("✓");
    expect(h.runs()).toEqual([["docker", "logs", "history", "enable", "container", "web-1", "--retention-days", "30", "--yes", "--json"]]);
    await h.see("30 days");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009 NFR-004
  test("AC-022 d desliga com plano e a mesma tecla, e a tela diz que as linhas guardadas ficam; outra tecla cancela o plano", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("app_web");
    await h.key("d");
    const plan = await h.see("Press d again");
    expect(plan).toContain("The lines already saved stay");
    await h.key("k");
    await h.draw();
    expect(h.frame()).not.toContain("Press d again");
    expect(h.runs()).toEqual([]);
    await h.key("d");
    await h.see("Press d again");
    await h.key("d");
    const done = await h.see("✓");
    expect(done).toContain("The lines already saved stay");
    expect(h.runs()).toEqual([["docker", "logs", "history", "disable", "service", "app_web", "--yes", "--json"]]);
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009
  test("AC-022 um filtro que começa com hífen vai inteiro para o command, sem virar opção", async () => {
    hasModule();
    const h = await fixture();
    await openDay(h);
    await h.key("/");
    await h.see("Text to look for");
    await h.type("--day");
    await h.key("RETURN");
    await h.see("Text: --day");
    expect(h.reads().at(-1)).toContain("--query=--day");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009 NFR-004
  test("AC-022 desligar com a fonte aberta muda o estado mostrado na hora", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("app_web");
    await h.key("RETURN");
    await h.see("2026-12-27");
    expect(h.frame()).toContain("● on");
    await h.key("d");
    await h.see("Press d again");
    await h.key("d");
    await h.see("○ off");
    expect(h.frame()).not.toContain("● on");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009
  test("AC-022 vindo de um container sem fonte, a tela avisa e e começa por ele; escolher outra linha volta à fonte da lista", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("api-1 does not keep its logs yet");
    await h.key("e");
    await h.see("Log history of a container or service");
    await h.key("RETURN");
    await h.see("Press e again");
    expect(h.calls).toContainEqual(["docker", "logs", "history", "enable", "container", "api-1", "--retention-days", "7", "--dry-run", "--json"]);
    await h.key("ESCAPE");
    await h.key("j");
    await h.key("e");
    await h.see("Log history of a container or service");
    await h.key("RETURN");
    await h.see("Press e again");
    expect(h.calls).toContainEqual(["docker", "logs", "history", "enable", "container", "web-1", "--retention-days", "14", "--dry-run", "--json"]);
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-022 US-003 FR-009 NFR-001 NFR-004
  test("AC-022 x apaga só com o nome da fonte digitado: o plano mostra o que sai, e o nome errado não roda nada", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("app_web");
    await h.key("x");
    const plan = await h.see("Type app_web");
    expect(plan).toMatch(/2 days, 5 lines, 2\.0 KB/);
    expect(h.calls).toContainEqual(["docker", "logs", "history", "clear", "service", "app_web", "--dry-run", "--json"]);
    await h.type("app_wex");
    await h.key("RETURN");
    await h.see("does not match");
    expect(h.runs()).toEqual([]);
    await h.key("BACKSPACE");
    await h.type("b");
    await h.key("RETURN");
    await h.see("✓");
    expect(h.runs()).toEqual([["docker", "logs", "history", "clear", "service", "app_web", "--confirm-name", "app_web", "--json"]]);
    // The source stays in the list, now empty.
    expect(await h.see("0 B")).toContain("app_web");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-023 US-003 FR-009 NFR-001 NFR-005
  test("AC-023 H está na barra e na ajuda da tela Docker, as teclas antigas seguem, e dentro do histórico a barra e a ajuda têm as teclas novas", async () => {
    hasModule();
    const h = await fixture();
    expect(h.bar()).toContain("H");
    await h.key("?");
    await h.see("log history");
    await h.key("?");
    // The old keys of the containers are where they were.
    await h.key("s");
    await h.see("Press s again to stop");
    await h.key("k");
    await h.key("H");
    await h.see("app_web");
    const bar = h.bar();
    for (const key of ["Enter", "e", "d", "x", "Esc"]) expect(bar.split(/\s+/)).toContain(key);
    await h.key("?");
    const help = await h.see("turn off");
    for (const action of ["open", "turn on", "turn off", "clear"]) expect(help).toContain(action);
    await h.key("?");
    // L is still the language of the TUI inside the history.
    await h.key("L");
    await h.key("H");
    await h.see("podem conter dados sensíveis");
    // Plain words: no text of the history says what is missing.
    for (const k of TUI_ONLY_KEYS.filter((k) => k.startsWith("dkh."))) {
      for (const lang of ["pt-BR", "en"] as const) expect(tr(k, {}, lang)).not.toMatch(/o que falta|what is missing/i);
    }
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-023 US-003 FR-009 NFR-005
  test("AC-023 a paridade tem a tela da TUI para cada command com tecla, nas quatro edições, e as teclas estão na barra do histórico", async () => {
    hasModule();
    for (const edition of ["remote", "server", "linux", "omarchy"] as const) {
      for (const place of logHistorySurfaces(edition)) {
        if (place.surfaces.tui.at) expect(place.surfaces.tui.owner, place.command).toBeUndefined();
        else expect(place.surfaces.tui.reason, place.command).toBeString();
      }
    }
    const h = await fixture();
    expect(h.bar().split(/\s+/)).toContain("H");
    await h.key("H");
    await h.see("app_web");
    const bar = new Set(h.bar().split(/\s+/));
    for (const surface of LOG_HISTORY_SURFACES) {
      if (!surface.key || surface.key === "H") continue;
      expect(bar.has(surface.key === "enter" ? "Enter" : surface.key), `${surface.command} → ${surface.key}`).toBe(true);
    }
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-023 US-003 FR-009 NFR-001 NFR-005
  test("AC-023 a resposta de uma ação ou de uma leitura que chega depois de a tela fechar não toma o lugar do que está aberto", async () => {
    hasModule();
    const h = await fixture();
    await h.key("H");
    await h.see("app_web");
    await h.key("d");
    await h.see("Press d again");
    const release = h.hold("disable service app_web --yes");
    await h.key("d");
    await h.see("Turning off");
    // The screen closes while the command runs; a new visit opens the list, not the old result.
    await h.key("ESCAPE");
    await h.see(/\[ \S* ?Containers/);
    await h.key("H");
    await h.see("app_web");
    release();
    await h.draw();
    await h.draw();
    expect(h.frame()).not.toContain("Turned off the history");
    expect(h.frame()).not.toContain("Turning off");
    // A read left running when the day closes does not paint over the list.
    await h.key("RETURN");
    await h.see("2026-12-27");
    await h.key("j");
    const late = h.hold("history read");
    await h.key("RETURN");
    await h.see("Reading the lines");
    await h.key("ESCAPE");
    await h.see("2026-12-27");
    late();
    await h.draw();
    await h.draw();
    expect(h.frame()).not.toContain("GET /health 200");
    expect(h.frame()).toContain("2026-12-27");
  }, LIMIT);

  // SPECSFY: SPEC-0115 AC-023 US-003 FR-009 NFR-001
  test("AC-023 um dia sem linhas e um filtro sem resultado têm texto próprio, e o erro da leitura oferece ler de novo", async () => {
    hasModule();
    const h = await fixture();
    await openDay(h);
    await h.key("/");
    await h.type("nothing-here");
    await h.key("RETURN");
    await h.see("No line on this day matches the filter");
    await h.key("ESCAPE");
    await h.key("k");
    await h.key("RETURN");
    await h.see("No saved lines on this day");
    h.setAccess(false);
    await h.key("u");
    await h.see("Docker access is off");
  }, LIMIT);

  // Reference frames at the four sizes; SETUPVIBE_UPDATE_HISTORY_FRAMES=1 writes them again.
  for (const [width, height] of [[80, 24], [100, 30], [120, 40], [200, 60]] as const) {
    // SPECSFY: SPEC-0115 AC-023 US-003 FR-009 NFR-005
    test(`AC-023 quadros de referência das fontes, do dia com filtro e do apagar em ${width}x${height}`, async () => {
      hasModule();
      const h = await fixture({ width, height });
      const check = async (name: string) => {
        const text = h.panels();
        for (const line of text.split("\n")) expect(Bun.stringWidth(line), `${name}: ${line}`).toBeLessThanOrEqual(width);
        const file = Bun.file(new URL(`./tui-frames/docker-log-history-${name}-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_HISTORY_FRAMES === "1") await Bun.write(file, text);
        expect(text, name).toBe(await file.text());
      };
      await h.key("H");
      await h.see("2026-12-28");
      await check("sources");
      await h.key("RETURN");
      await h.see("2026-12-27");
      await h.key("j");
      await h.key("RETURN");
      await h.see("GET /health 200");
      await h.key("/");
      await h.type("error");
      await h.key("RETURN");
      await h.see("ERROR payment refused");
      await h.key("s");
      await h.key("s");
      await h.see("Output: stderr");
      await check("day");
      await h.key("ESCAPE");
      await h.key("ESCAPE");
      await h.see("○ off");
      await h.key("x");
      await h.see("Type app_web");
      await check("clear");
    }, LIMIT);
  }
});
