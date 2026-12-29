/**
 * Docker local log history on the web (spec 0115, US-003, FR-008):
 * - AC-018: clean path-only routes `/docker/logs/history`,
 *   `/docker/logs/history/:kind/:ref` and `/docker/logs/history/:kind/:ref/:day`
 *   without `?`, full-width DataGrid with ID column, global usage vs cap,
 *   sensitive-data warning, link from live logs (`/docker/logs/:kind/:ref`)
 *   without route collision, and encoded names with `/`, space and `%`.
 * - AC-019: local filters (text and stream) in component state without altering
 *   the page URL, API-only query string, stale-response discard on filter
 *   change, cursor pagination ("Carregar mais") without duplicates, plain-text
 *   rendering of third-party log lines (never HTML, strips/handles ANSI and
 *   long lines), filtered download without changing URL and showing API errors
 *   on screen, enable/edit/disable dialogs with sensitive-data warning and
 *   preservation note, and independent clear dialog requiring typed source name.
 * - AC-020: loading, empty, Docker access off, source not found, day with no
 *   lines, error with retry, gaps, truncated, corrupt_lines, last_error, UTC
 *   day notice, mockup routes (default/empty/error) and Storybook stories.
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type Call, type World } from "../harness.tsx";
import { docker } from "./fixtures.ts";

const SLOW = { timeout: 6000 };

interface FakeLogSource {
  id: number;
  kind: "container" | "service";
  source_key: string;
  target_id: string | null;
  enabled: boolean;
  retention_days: number;
  cursor_ts: string | null;
  last_collected_at: string | null;
  last_error: string | null;
  total_lines: number;
  total_bytes: number;
  days_count: number;
  created_at: string;
  updated_at: string;
}

interface FakeLogDay {
  day: string;
  file_rel: string;
  line_count: number;
  size_bytes: number;
  first_ts: string | null;
  last_ts: string | null;
  updated_at: string;
}

interface FakeLogGap {
  id: number;
  from_ts: string;
  to_ts: string;
  reason: string;
  recorded_at: string;
}

interface FakeLogEntry {
  ts: string | null;
  stream: "stdout" | "stderr" | "tty";
  line: string;
  truncated?: boolean;
  task?: string | null;
  task_id?: string | null;
  node?: string | null;
}

interface HistoryFakeState {
  sources?: FakeLogSource[];
  total_bytes?: number;
  max_bytes?: number;
  max_mb?: number;
  sensitive_data_warning?: string;
  daysBySource?: Record<string, FakeLogDay[]>;
  gapsBySource?: Record<string, FakeLogGap[]>;
  entriesBySource?: Record<string, FakeLogEntry[]>;
  corruptLinesBySource?: Record<string, number>;
  failSources?: { status: number; code: string; message?: string } | null;
  failShow?: { status: number; code: string; message?: string } | null;
  failEntries?: { status: number; code: string; message?: string } | null;
  failDownload?: { status: number; code: string; message?: string } | null;
  onEntries?: (url: URL) => Promise<Response> | Response | undefined;
  downloadCalls?: string[];
  entriesCalls?: string[];
}

const DEFAULT_WARNING = "Logs may contain sensitive data (tokens, headers, query parameters).";

const SAMPLE_SOURCES: FakeLogSource[] = [
  {
    id: 1,
    kind: "service",
    source_key: "app_web",
    target_id: "svc1",
    enabled: true,
    retention_days: 14,
    cursor_ts: "2026-12-28T23:50:00.000000000Z",
    last_collected_at: "2026-12-28T23:55:00.000Z",
    last_error: null,
    total_lines: 420,
    total_bytes: 128 * 1024 * 1024,
    days_count: 2,
    created_at: "2026-12-20T10:00:00.000Z",
    updated_at: "2026-12-28T23:55:00.000Z",
  },
  {
    id: 2,
    kind: "container",
    source_key: "web-1",
    target_id: "c1",
    enabled: false,
    retention_days: 7,
    cursor_ts: "2026-12-27T12:00:00.000000000Z",
    last_collected_at: "2026-12-27T12:05:00.000Z",
    last_error: "container not found in Engine",
    total_lines: 80,
    total_bytes: 12 * 1024 * 1024,
    days_count: 1,
    created_at: "2026-12-21T10:00:00.000Z",
    updated_at: "2026-12-27T12:05:00.000Z",
  },
];

const SAMPLE_DAYS: FakeLogDay[] = [
  {
    day: "2026-12-28",
    file_rel: "service/app_web/2026-12-28.jsonl",
    line_count: 300,
    size_bytes: 90 * 1024 * 1024,
    first_ts: "2026-12-28T00:01:00.000Z",
    last_ts: "2026-12-28T23:50:00.000Z",
    updated_at: "2026-12-28T23:55:00.000Z",
  },
  {
    day: "2026-12-27",
    file_rel: "service/app_web/2026-12-27.jsonl",
    line_count: 120,
    size_bytes: 38 * 1024 * 1024,
    first_ts: "2026-12-27T01:00:00.000Z",
    last_ts: "2026-12-27T23:40:00.000Z",
    updated_at: "2026-12-27T23:45:00.000Z",
  },
];

const SAMPLE_GAPS: FakeLogGap[] = [
  {
    id: 10,
    from_ts: "2026-12-28T08:00:00.000Z",
    to_ts: "2026-12-28T09:15:00.000Z",
    reason: "engine_log_rotated",
    recorded_at: "2026-12-28T09:16:00.000Z",
  },
];

const SAMPLE_ENTRIES: FakeLogEntry[] = [
  {
    ts: "2026-12-28T07:55:00.000Z",
    stream: "stdout",
    task: "app_web.1.aaa111",
    node: "mgr-1",
    line: "Server listening on port 8080",
  },
  {
    ts: "2026-12-28T09:20:00.000Z",
    stream: "stderr",
    task: "app_web.1.bbb222",
    node: "wrk-1",
    line: "upstream timeout after 5000ms",
    truncated: true,
  },
  {
    ts: "2026-12-28T09:21:00.000Z",
    stream: "stdout",
    task: "app_web.1.bbb222",
    node: "wrk-1",
    line: "\x1b[31mANSI red\x1b[0m <img src=x onerror=alert(1)> <script>window.__xss=1</script>",
  },
];

const okJson = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ ok: true, data }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

const failJson = (status: number, code: string, message?: string) =>
  new Response(JSON.stringify({ ok: false, error: { code, message: message ?? code } }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

/** A copy of a response whose body sets `flag.read` once the client has read it whole. */
async function readWhole(flag: { read?: boolean }, response: Response): Promise<Response> {
  const body = await response.text();
  const stream = new ReadableStream({
    pull(controller) {
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
      flag.read = true;
    },
  });
  return new Response(stream, { status: response.status, headers: response.headers });
}

function mountHistory(path: string, w: World, state: HistoryFakeState = {}) {
  const ui = mount(path, w);
  const baseFetch = globalThis.fetch;
  const sources = state.sources ?? SAMPLE_SOURCES;
  const warning = state.sensitive_data_warning ?? DEFAULT_WARNING;
  const maxMb = state.max_mb ?? 500;
  const maxBytes = state.max_bytes ?? maxMb * 1024 * 1024;
  const totalBytes = state.total_bytes ?? sources.reduce((sum, item) => sum + item.total_bytes, 0);

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(rawUrl, "http://127.0.0.1");
    const method = (init?.method ?? "GET").toUpperCase();

    if (method === "GET" && url.pathname === "/api/v1/docker/logs/history") {
      if (!w.dockerEnabled) return failJson(403, "docker_disabled");
      if (state.failSources) return failJson(state.failSources.status, state.failSources.code, state.failSources.message);
      return okJson({
        sources,
        total_bytes: totalBytes,
        max_bytes: maxBytes,
        max_mb: maxMb,
        sensitive_data_warning: warning,
      });
    }

    const match = /^\/api\/v1\/docker\/logs\/history\/(container|service)\/([^/]+)(?:\/(entries|download))?$/.exec(url.pathname);
    if (method === "GET" && match) {
      if (!w.dockerEnabled) return failJson(403, "docker_disabled");
      const kind = match[1] as "container" | "service";
      const ref = decodeURIComponent(match[2]!);
      const tail = match[3];
      const key = `${kind}:${ref}`;
      const source = sources.find((item) => item.kind === kind && (item.source_key === ref || item.target_id === ref));

      if (!tail) {
        if (state.failShow) return failJson(state.failShow.status, state.failShow.code, state.failShow.message);
        if (!source) return failJson(404, "not_found");
        return okJson({
          source,
          days: state.daysBySource?.[key] ?? state.daysBySource?.[source.source_key] ?? SAMPLE_DAYS,
          gaps: state.gapsBySource?.[key] ?? state.gapsBySource?.[source.source_key] ?? SAMPLE_GAPS,
          max_bytes: maxBytes,
          max_mb: maxMb,
          sensitive_data_warning: warning,
        });
      }

      if (tail === "entries") {
        state.entriesCalls?.push(`${url.pathname}${url.search}`);
        if (state.onEntries) {
          const custom = await state.onEntries(url);
          if (custom) return custom;
        }
        if (state.failEntries) return failJson(state.failEntries.status, state.failEntries.code, state.failEntries.message);
        if (!source) return failJson(404, "not_found");
        const allEntries = state.entriesBySource?.[key] ?? state.entriesBySource?.[source.source_key] ?? SAMPLE_ENTRIES;
        const q = (url.searchParams.get("query") ?? "").trim().toLowerCase();
        const stream = url.searchParams.get("stream") ?? "";
        const limit = Number(url.searchParams.get("limit") ?? "200");
        const cursorRaw = url.searchParams.get("cursor");
        const offset = cursorRaw ? Number(cursorRaw) || 0 : 0;
        const filtered = allEntries.filter((entry) => {
          if (stream && entry.stream !== stream) return false;
          if (q && !entry.line.toLowerCase().includes(q) && !(entry.task ?? "").toLowerCase().includes(q)) return false;
          return true;
        });
        const page = filtered.slice(offset, offset + limit);
        const nextCursor = offset + page.length < filtered.length ? String(offset + page.length) : null;
        return okJson({
          kind: source.kind,
          source_key: source.source_key,
          entries: page,
          next_cursor: nextCursor,
          gaps: state.gapsBySource?.[key] ?? state.gapsBySource?.[source.source_key] ?? SAMPLE_GAPS,
          corrupt_lines: state.corruptLinesBySource?.[key] ?? state.corruptLinesBySource?.[source.source_key] ?? 0,
          sensitive_data_warning: warning,
        });
      }

      if (tail === "download") {
        state.downloadCalls?.push(`${url.pathname}${url.search}`);
        if (state.failDownload) return failJson(state.failDownload.status, state.failDownload.code, state.failDownload.message);
        if (!source) return failJson(404, "not_found");
        const allEntries = state.entriesBySource?.[key] ?? state.entriesBySource?.[source.source_key] ?? SAMPLE_ENTRIES;
        const q = (url.searchParams.get("query") ?? "").trim().toLowerCase();
        const stream = url.searchParams.get("stream") ?? "";
        const filtered = allEntries.filter((entry) => {
          if (stream && entry.stream !== stream) return false;
          if (q && !entry.line.toLowerCase().includes(q) && !(entry.task ?? "").toLowerCase().includes(q)) return false;
          return true;
        });
        const text = filtered.map((e) => `${e.ts ?? "-"} [${e.stream}] ${e.line}\n`).join("");
        return new Response(text, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": `attachment; filename="setupvibe-logs-${source.kind}-${source.source_key}.log"`,
            "X-SetupVibe-Warning": warning,
          },
        });
      }
    }

    return baseFetch(input, init);
  }) as typeof globalThis.fetch;

  return ui;
}

class FakeEventSource {
  addEventListener() {}
  removeEventListener() {}
  close() {}
}
const origEventSource = globalThis.EventSource;

afterEach(() => {
  (globalThis as unknown as { EventSource: unknown }).EventSource = origEventSource;
  delete (window as unknown as Record<string, unknown>).__xss;
  reset();
});

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0115 AC-018 US-003 FR-008 NFR-003
test("AC-018: /docker/logs/history shows full-width DataGrid with ID column, global usage vs cap, sensitive warning and navigates cleanly without ?", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountHistory("/docker/logs/history", w);

  await ui.findByRole("heading", { level: 1, name: /Histórico de logs/i }, SLOW);
  const grid = await ui.findByRole("grid", {}, SLOW);

  // Column ID is visible in the DataGrid header.
  const headers = within(grid).getAllByRole("columnheader").map((cell) => cell.textContent?.trim());
  expect(headers).toContain("ID");

  // Sensitive-data warning and global usage meter are visible.
  expect(document.body.textContent).toMatch(/dados sensíveis/i);
  expect(document.querySelector('[role="meter"]')).not.toBeNull();
  expect(document.body.textContent).toContain("500");

  // Clicking a source row opens /docker/logs/history/service/app_web with no query string.
  fireEvent.click(within(grid).getByRole("link", { name: "app_web" }));
  await ui.findByRole("heading", { level: 1, name: /app_web/ }, SLOW);
  expect(location.pathname).toBe("/docker/logs/history/service/app_web");
  expect(location.search).toBe("");

  // Clicking a day opens /docker/logs/history/service/app_web/2026-12-28 with no query string.
  const dayLink = await ui.findByRole("link", { name: /2026-12-28/ }, SLOW);
  fireEvent.click(dayLink);
  await ui.findByRole("heading", { level: 1, name: /2026-12-28/ }, SLOW);
  expect(location.pathname).toBe("/docker/logs/history/service/app_web/2026-12-28");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0115 AC-018 US-003 FR-008 NFR-005
test("AC-018: live logs page links to log history and both routes coexist without collision", async () => {
  (globalThis as unknown as { EventSource: unknown }).EventSource = FakeEventSource;
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountHistory("/docker/logs/service/svc1", w);

  await ui.findByRole("heading", { level: 1, name: "Logs de api" }, SLOW);
  const historyLink = ui.getByRole("link", { name: /Ver histórico/i });
  expect(historyLink.getAttribute("href")).toBe("/docker/logs/history/service/api");

  // Sidebar has Histórico de logs pointing to /docker/logs/history.
  const dockerNav = within(document.querySelector("aside [data-sub='docker']") as HTMLElement);
  expect(dockerNav.getByRole("link", { name: /Histórico de logs/i }).getAttribute("href")).toBe("/docker/logs/history");
});

// SPECSFY: SPEC-0115 AC-018 US-003 FR-008 NFR-001
test("AC-018: source names with /, space and % round-trip encoded in URLs without query string", async () => {
  const tricky = "team/api 100% prod";
  const trickySource: FakeLogSource = {
    ...SAMPLE_SOURCES[0]!,
    id: 9,
    source_key: tricky,
    target_id: "svc-tricky",
  };
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountHistory("/docker/logs/history", w, {
    sources: [trickySource],
    daysBySource: { [`service:${tricky}`]: SAMPLE_DAYS },
    entriesBySource: { [`service:${tricky}`]: SAMPLE_ENTRIES },
  });

  const grid = await ui.findByRole("grid", {}, SLOW);
  const link = within(grid).getByRole("link", { name: tricky });
  expect(link.getAttribute("href")).toBe(`/docker/logs/history/service/${encodeURIComponent(tricky)}`);

  fireEvent.click(link);
  await ui.findByRole("heading", { level: 1, name: tricky }, SLOW);
  expect(location.pathname).toBe(`/docker/logs/history/service/${encodeURIComponent(tricky)}`);
  expect(location.search).toBe("");

  const dayLink = await ui.findByRole("link", { name: /2026-12-28/ }, SLOW);
  expect(dayLink.getAttribute("href")).toBe(`/docker/logs/history/service/${encodeURIComponent(tricky)}/2026-12-28`);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0115 AC-019 US-003 FR-008 NFR-003 NFR-004
test("AC-019: day page filters in state without changing URL, paginates with cursor, renders plain text safely and discards stale responses", async () => {
  const entriesCalls: string[] = [];
  const longLine = "X".repeat(16 * 1024);
  const manyEntries: FakeLogEntry[] = [
    ...Array.from({ length: 5 }, (_, i) => ({
      ts: `2026-12-28T10:0${i}:00.000Z`,
      stream: "stdout" as const,
      task: "app_web.1.aaa",
      node: "mgr-1",
      line: i === 0 ? "\x1b[31mANSI red\x1b[0m <img src=x onerror=alert(1)>" : i === 4 ? longLine : `stdout line ${i}`,
    })),
    {
      ts: "2026-12-28T10:10:00.000Z",
      stream: "stderr" as const,
      task: "app_web.2.bbb",
      node: "wrk-1",
      line: "timeout error on db",
      truncated: true,
    },
  ];

  const release: { slow?: () => Promise<void>; read?: boolean } = {};
  let slowFilterCall = 0;

  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", w, {
    entriesCalls,
    entriesBySource: { "service:app_web": manyEntries },
    onEntries: (url) => {
      const q = url.searchParams.get("query") ?? "";
      const cursor = url.searchParams.get("cursor");
      // First load: paginate 3 items at a time to test "Carregar mais".
      if (!q && !url.searchParams.get("stream")) {
        const offset = cursor ? Number(cursor) : 0;
        const page = manyEntries.slice(offset, offset + 3);
        const next = offset + page.length < manyEntries.length ? String(offset + page.length) : null;
        return okJson({
          kind: "service",
          source_key: "app_web",
          entries: page,
          next_cursor: next,
          gaps: SAMPLE_GAPS,
          corrupt_lines: 2,
          sensitive_data_warning: DEFAULT_WARNING,
        });
      }
      if (q === "slow") {
        slowFilterCall += 1;
        return new Promise<Response>((resolve) => {
          release.slow = async () =>
            resolve(
              await readWhole(release, okJson({
                kind: "service",
                source_key: "app_web",
                entries: [{ ts: "2026-12-28T11:00:00.000Z", stream: "stdout", line: "STALE RESULT SHOULD NOT APPEAR" }],
                next_cursor: null,
                gaps: [],
                corrupt_lines: 0,
                sensitive_data_warning: DEFAULT_WARNING,
              })),
            );
        });
      }
      return undefined;
    },
  });

  await ui.findByText(/ANSI red/, {}, SLOW);
  // HTML payload is rendered as text, never as an <img> element.
  expect(document.querySelector("img[src='x']")).toBeNull();
  expect(document.body.textContent).toContain("<img src=x onerror=alert(1)>");
  // ANSI escape codes are stripped from rendered text.
  expect(document.body.textContent).not.toContain("\x1b[31m");
  // Corrupt lines warning and UTC day notice are shown.
  expect(document.body.textContent).toMatch(/2/);
  expect(document.body.textContent).toMatch(/UTC/);

  // Load more via cursor without duplicates.
  const loadMore = await ui.findByRole("button", { name: /Carregar mais/i }, SLOW);
  fireEvent.click(loadMore);
  await ui.findByText(/timeout error on db/, {}, SLOW);
  expect(ui.queryByRole("button", { name: /Carregar mais/i })).toBeNull();

  // Filter by text: slow query followed by fast query discards stale response.
  const searchInput = ui.getByLabelText(/Filtrar/i);
  fireEvent.change(searchInput, { target: { value: "slow" } });
  await waitFor(() => expect(slowFilterCall).toBe(1), SLOW);
  fireEvent.change(searchInput, { target: { value: "timeout" } });
  await ui.findByText(/timeout error on db/, {}, SLOW);
  expect(location.search).toBe("");

  // Release the stale slow response: once its body is read, the screen still shows the newer filter only.
  await waitFor(() => expect(entriesCalls.some((c) => c.includes("query=timeout"))).toBe(true), SLOW);
  await release.slow!();
  await waitFor(() => expect(release.read).toBe(true), SLOW);
  await new Promise((r) => setTimeout(r, 0));
  expect(document.body.textContent).not.toContain("STALE RESULT SHOULD NOT APPEAR");
  fireEvent.click(ui.getByRole("radio", { name: "stderr" }));
  await waitFor(() => expect(entriesCalls.some((c) => c.includes("stream=stderr") && c.includes("query=timeout"))).toBe(true), SLOW);
  await ui.findByText(/timeout error on db/, {}, SLOW);
  expect(document.body.textContent).not.toContain("STALE RESULT SHOULD NOT APPEAR");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0115 AC-019 US-003 FR-008 NFR-001 NFR-004
test("AC-019: download exports the exact filtered slice without changing URL and shows API errors on screen", async () => {
  const downloadCalls: string[] = [];
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  let createdBlob: Blob | null = null;
  URL.createObjectURL = ((blob: Blob) => {
    createdBlob = blob;
    return "blob:fake-download";
  }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = () => {};
  // A real browser saves an <a download> click; the DOM of the tests would navigate instead.
  const origClick = HTMLAnchorElement.prototype.click;
  const saved: string[] = [];
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    saved.push(this.download);
  };

  try {
    const w = world({ dockerEnabled: true, docker: docker() });
    const state: HistoryFakeState = { downloadCalls };
    const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", w, state);

    await ui.findByText(/Server listening on port 8080/, {}, SLOW);
    fireEvent.change(ui.getByLabelText(/Filtrar/i), { target: { value: "timeout" } });
    fireEvent.click(ui.getByRole("radio", { name: "stderr" }));
    await waitFor(() => expect(document.body.textContent).toContain("upstream timeout"), SLOW);

    fireEvent.click(ui.getByRole("button", { name: /Baixar texto/i }));
    await waitFor(() => expect(downloadCalls.length).toBe(1), SLOW);
    expect(downloadCalls[0]).toContain("/api/v1/docker/logs/history/service/app_web/download?");
    expect(downloadCalls[0]).toContain("day=2026-12-28");
    expect(downloadCalls[0]).toContain("query=timeout");
    expect(downloadCalls[0]).toContain("stream=stderr");
    expect(location.pathname).toBe("/docker/logs/history/service/app_web/2026-12-28");
    expect(location.search).toBe("");
    expect(createdBlob).not.toBeNull();
    expect(await createdBlob!.text()).toBe("2026-12-28T09:20:00.000Z [stderr] upstream timeout after 5000ms\n");
    expect(saved).toEqual(["setupvibe-logs-service-app_web.log"]);

    // When download API fails, show the error on screen instead of downloading a file.
    createdBlob = null;
    state.failDownload = { status: 500, code: "history_unreadable", message: "corrupt symlink refused" };
    fireEvent.click(ui.getByRole("button", { name: /Baixar texto/i }));
    await ui.findByRole("alert", {}, SLOW);
    expect(document.body.textContent).toContain("corrupt symlink refused");
    expect(createdBlob).toBeNull();
    expect(saved).toHaveLength(1);
    expect(location.pathname).toBe("/docker/logs/history/service/app_web/2026-12-28");
  } finally {
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
    HTMLAnchorElement.prototype.click = origClick;
  }
});

// SPECSFY: SPEC-0115 AC-019 US-003 FR-008 NFR-003 NFR-004
test("AC-019: enable, disable (preserving files) and clear (requiring typed source name) dialogs run via POST /api/v1/operations", async () => {
  const ran: Array<{ command: string[]; args: string[]; options: Record<string, unknown> }> = [];
  const w = world({
    dockerEnabled: true,
    docker: docker(),
    ops: {
      steps: [{ id: "apply", description: "Apply log history change" }],
      hold: false,
      events: [],
      outcome: { status: "succeeded", exit_code: 0, result: { ok: true, data: {} } },
      count: 0,
      onRun: (body: any) => ran.push({ command: body.command, args: body.args, options: body.options }),
    },
  });

  // 1. Enable from /docker/logs/history
  const ui = mountHistory("/docker/logs/history", w);
  await ui.findByRole("grid", {}, SLOW);
  fireEvent.click(ui.getByRole("button", { name: /Ligar guarda/i }));
  const enableDialog = await ui.findByRole("dialog", {}, SLOW);
  expect(enableDialog.textContent).toMatch(/dados sensíveis/i);
  const daysInput = within(enableDialog).getByLabelText(/Retenção/i);
  fireEvent.change(daysInput, { target: { value: "0" } });
  fireEvent.click(within(enableDialog).getByRole("button", { name: /Planejar/i }));
  // Invalid retention (0) shows field validation error and does not call POST /operations.
  expect(within(enableDialog).getByText(/1 a 90/i)).toBeTruthy();
  expect(callsTo(w, "POST", "/api/v1/operations")).toHaveLength(0);

  fireEvent.change(daysInput, { target: { value: "14" } });
  fireEvent.click(within(enableDialog).getByRole("button", { name: /Planejar/i }));
  const confirmEnable = await ui.findByRole("button", { name: /^Confirmar$/i }, SLOW);
  expect(ui.getByRole("dialog").textContent).toMatch(/dados sensíveis/i);
  fireEvent.click(confirmEnable);
  await waitFor(() => expect(ran.length).toBe(1), SLOW);
  expect(ran[0]!.command).toEqual(["docker", "logs", "history", "enable"]);
  expect(ran[0]!.options["retention-days"]).toBe("14");

  // 2. Disable and Clear on /docker/logs/history/service/app_web
  reset();
  const uiSource = mountHistory("/docker/logs/history/service/app_web", w);
  await uiSource.findByRole("heading", { level: 1, name: /app_web/ }, SLOW);

  fireEvent.click(uiSource.getByRole("button", { name: /Desligar guarda/i }));
  const disableDialog = await uiSource.findByRole("dialog", {}, SLOW);
  expect(disableDialog.textContent).toMatch(/permanecem|preservados|mantidos/i);
  const confirmDisable = await within(disableDialog).findByRole("button", { name: /^Confirmar$/i }, SLOW);
  fireEvent.click(confirmDisable);
  await waitFor(() => expect(ran.length).toBe(2), SLOW);
  expect(ran[1]!.command).toEqual(["docker", "logs", "history", "disable"]);
  fireEvent.click(await within(disableDialog).findByRole("button", { name: /Fechar/i }, SLOW));

  // Clear is an independent button requiring the exact source name typed.
  fireEvent.click(uiSource.getByRole("button", { name: /Apagar histórico/i }));
  const clearDialog = await uiSource.findByRole("alertdialog", {}, SLOW);
  expect(clearDialog.textContent).toMatch(/removidos/i);
  const planClear = within(clearDialog).getByRole("button", { name: /Planejar/i }) as HTMLButtonElement;
  expect(planClear.disabled).toBe(true);
  const nameInput = within(clearDialog).getByLabelText(/Digite app_web/i);
  fireEvent.change(nameInput, { target: { value: "wrong" } });
  expect(planClear.disabled).toBe(true);
  fireEvent.change(nameInput, { target: { value: "app_web " } });
  expect(planClear.disabled).toBe(true);
  fireEvent.change(nameInput, { target: { value: "app_web" } });
  expect(planClear.disabled).toBe(false);
  fireEvent.click(planClear);
  const confirmClear = await uiSource.findByRole("button", { name: /Confirmar remoção/i }, SLOW);
  fireEvent.click(confirmClear);
  await waitFor(() => expect(ran.length).toBe(3), SLOW);
  expect(ran[2]!.command).toEqual(["docker", "logs", "history", "clear"]);
  expect(ran[2]!.options["confirm-name"]).toBe("app_web");
});

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0115 AC-020 US-003 FR-008 NFR-001
test("AC-020: handles empty list, Docker access off, source not found, day with no lines, error with retry, gaps and last_error", async () => {
  // Empty list explains what log history is and offers to enable.
  const uiEmpty = mountHistory("/docker/logs/history", world({ dockerEnabled: true, docker: docker() }), { sources: [] });
  await uiEmpty.findByText(/Nenhuma fonte com histórico/i, {}, SLOW);
  expect(uiEmpty.getAllByRole("button", { name: /Ligar guarda/i }).length).toBeGreaterThan(0);

  // Docker access off shows Settings link.
  reset();
  const uiOff = mountHistory("/docker/logs/history", world({ dockerEnabled: false, docker: docker() }));
  await uiOff.findByText(/O acesso ao Docker está desligado/i, {}, SLOW);
  expect(uiOff.getByRole("link", { name: /Abrir Configurações/i }).getAttribute("href")).toBe("/settings#acessos");

  // Source not found (404).
  reset();
  const uiNotFound = mountHistory("/docker/logs/history/service/missing_svc", world({ dockerEnabled: true, docker: docker() }));
  await uiNotFound.findByText(/Fonte não encontrada/i, {}, SLOW);

  // Source with gap and last_error shows both clearly.
  reset();
  const uiSource = mountHistory("/docker/logs/history/container/web-1", world({ dockerEnabled: true, docker: docker() }), {
    gapsBySource: { "container:web-1": SAMPLE_GAPS },
  });
  await uiSource.findByText(/container not found in Engine/, {}, SLOW);
  expect(document.body.textContent).toMatch(/lacuna|intervalo perdido/i);

  // Day with no lines.
  reset();
  const uiEmptyDay = mountHistory("/docker/logs/history/service/app_web/2026-12-27", world({ dockerEnabled: true, docker: docker() }), {
    entriesBySource: { "service:app_web": [] },
    gapsBySource: { "service:app_web": [] },
  });
  await uiEmptyDay.findByText(/Sem linhas neste dia/i, {}, SLOW);

  // Read error with retry button that reloads successfully.
  reset();
  const errState: HistoryFakeState = { failSources: { status: 500, code: "generic_error", message: "boom" } };
  const uiErr = mountHistory("/docker/logs/history", world({ dockerEnabled: true, docker: docker() }), errState);
  const retryBtn = await uiErr.findByRole("button", { name: /Tentar de novo/i }, SLOW);
  errState.failSources = null;
  fireEvent.click(retryBtn);
  await uiErr.findByRole("grid", {}, SLOW);
});

// SPECSFY: SPEC-0115 AC-020 US-003 FR-008 NFR-005
test("AC-020: mockup/routes.json registers the three log history routes with default, empty and error variants and Storybook stories exist", () => {
  const root = join(import.meta.dir, "../../..");
  const routesFile = JSON.parse(readFileSync(join(root, "mockup/routes.json"), "utf8")) as {
    routes: Array<{ path: string; variants: string[]; page: string }>;
  };
  const expectedPaths = [
    "/docker/logs/history",
    "/docker/logs/history/:kind/:ref",
    "/docker/logs/history/:kind/:ref/:day",
  ];
  for (const routePath of expectedPaths) {
    const found = routesFile.routes.find((r) => r.path === routePath);
    expect(found, `route ${routePath} in mockup/routes.json`).toBeTruthy();
    expect(found!.variants).toEqual(expect.arrayContaining(["default", "empty", "error"]));
  }

  const storyPath = join(root, "web/src/components/docker/LogHistory.stories.tsx");
  expect(existsSync(storyPath), "web/src/components/docker/LogHistory.stories.tsx").toBe(true);
  expect(readFileSync(storyPath, "utf8")).toMatch(/export const Default\b/);
});

/* -------------------------------------------- AC-018 to AC-020, edge cases */

const pageOf = (url: URL, all: FakeLogEntry[], size: number) => {
  const offset = Number(url.searchParams.get("cursor") ?? "0");
  const page = all.slice(offset, offset + size);
  return okJson({
    kind: "service",
    source_key: "app_web",
    entries: page,
    next_cursor: offset + page.length < all.length ? String(offset + page.length) : null,
    gaps: [],
    corrupt_lines: 0,
    sensitive_data_warning: DEFAULT_WARNING,
  });
};

// SPECSFY: SPEC-0115 AC-019 US-003 FR-008 NFR-004
test("AC-019: Carregar mais follows next_cursor with the same filter, without repeating or losing a line", async () => {
  const all: FakeLogEntry[] = Array.from({ length: 7 }, (_, i) => ({ ts: `2026-12-28T12:0${i}:00.000Z`, stream: "stdout" as const, line: `line-${i}` }));
  const entriesCalls: string[] = [];
  const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", world({ dockerEnabled: true, docker: docker() }), {
    entriesCalls,
    onEntries: (url) => pageOf(url, all, 3),
  });
  await ui.findByText("line-2", {}, SLOW);
  fireEvent.click(ui.getByRole("button", { name: /Carregar mais/i }));
  await ui.findByText("line-5", {}, SLOW);
  fireEvent.click(ui.getByRole("button", { name: /Carregar mais/i }));
  await ui.findByText("line-6", {}, SLOW);
  expect(ui.queryByRole("button", { name: /Carregar mais/i })).toBeNull();
  const shown = [...document.querySelectorAll("[role=log] [data-stream]")].map((row) => row.lastElementChild?.textContent);
  expect(shown).toEqual(all.map((entry) => entry.line));
  expect(entriesCalls.map((call) => new URL(call, "http://x").searchParams.get("cursor"))).toEqual([null, "3", "6"]);
  expect(entriesCalls.every((call) => call.includes("day=2026-12-28"))).toBe(true);
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0115 AC-019 US-003 FR-008 NFR-003
test("AC-019: a filter change while Carregar mais is pending starts again from the first page and drops the late page", async () => {
  const all: FakeLogEntry[] = Array.from({ length: 4 }, (_, i) => ({ ts: `2026-12-28T13:0${i}:00.000Z`, stream: "stdout" as const, line: `row-${i}` }));
  const hold: { next?: () => Promise<void>; read?: boolean } = {};
  const calls: string[] = [];
  const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", world({ dockerEnabled: true, docker: docker() }), {
    entriesCalls: calls,
    onEntries: (url) => {
      if (url.searchParams.get("cursor"))
        return new Promise<Response>((resolve) => {
          hold.next = async () => resolve(await readWhole(hold, pageOf(url, all, 2)));
        });
      if (url.searchParams.get("query") === "row-3") return pageOf(url, [all[3]!], 2);
      return pageOf(url, all, 2);
    },
  });
  await ui.findByText("row-1", {}, SLOW);
  fireEvent.click(ui.getByRole("button", { name: /Carregar mais/i }));
  await waitFor(() => expect(hold.next).toBeDefined(), SLOW);
  fireEvent.change(ui.getByLabelText(/Filtrar/i), { target: { value: "row-3" } });
  await waitFor(() => expect([...document.querySelectorAll("[role=log] [data-stream]")].length).toBe(1), SLOW);
  await hold.next!();
  await waitFor(() => expect(hold.read).toBe(true), SLOW);
  await new Promise((r) => setTimeout(r, 0));
  expect(ui.queryByText("row-2")).toBeNull();
  expect(ui.queryByRole("button", { name: /Carregando mais/i })).toBeNull();
  const shown = [...document.querySelectorAll("[role=log] [data-stream]")].map((row) => row.lastElementChild?.textContent);
  expect(shown).toEqual(["row-3"]);
});

// SPECSFY: SPEC-0115 AC-020 US-003 FR-008 NFR-001
test("AC-020: ANSI sequences are dropped and a 16 KiB line renders whole as wrapping plain text", async () => {
  const long = "Z".repeat(16 * 1024);
  const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", world({ dockerEnabled: true, docker: docker() }), {
    onEntries: (url) =>
      pageOf(url, [
        { ts: "2026-12-28T14:00:00.000Z", stream: "stdout", line: "\x1b[1;32mgreen\x1b[0m \x1b]0;title\x07done" },
        { ts: "2026-12-28T14:01:00.000Z", stream: "stderr", line: long },
      ], 10),
  });
  await ui.findByText("green done", {}, SLOW);
  const rows = [...document.querySelectorAll("[role=log] [data-stream]")];
  expect(document.querySelector("[role=log]")!.textContent).not.toContain("\x1b");
  const text = rows[1]!.lastElementChild as HTMLElement;
  expect(text.textContent).toHaveLength(16 * 1024);
  expect(text.className).toContain("break-all");
  expect(text.className).toContain("min-w-0");
  expect(text.children).toHaveLength(0);
  expect(rows[1]!.getAttribute("data-stream")).toBe("stderr");
});

// SPECSFY: SPEC-0115 AC-018 US-003 FR-008 NFR-003
test("AC-018: a source name with /, space and % opens its day page and reaches the API encoded once", async () => {
  const tricky = "team/api 100% prod";
  const entriesCalls: string[] = [];
  const ui = mountHistory(`/docker/logs/history/service/${encodeURIComponent(tricky)}/2026-12-28`, world({ dockerEnabled: true, docker: docker() }), {
    sources: [{ ...SAMPLE_SOURCES[0]!, id: 9, source_key: tricky, target_id: "svc-tricky" }],
    entriesBySource: { [`service:${tricky}`]: SAMPLE_ENTRIES },
    entriesCalls,
  });
  await ui.findByRole("heading", { level: 1, name: `${tricky} · 2026-12-28` }, SLOW);
  expect(entriesCalls[0]).toStartWith(`/api/v1/docker/logs/history/service/${encodeURIComponent(tricky)}/entries?`);
  const back = ui.getByRole("link", { name: /Voltar à fonte/i });
  expect(back.getAttribute("href")).toBe(`/docker/logs/history/service/${encodeURIComponent(tricky)}`);
});

// SPECSFY: SPEC-0115 AC-020 US-003 FR-008 NFR-005
test("AC-020: a gap shows between the lines it splits, with start, end and the reason in plain words", async () => {
  const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", world({ dockerEnabled: true, docker: docker() }), {
    gapsBySource: { "service:app_web": [{ ...SAMPLE_GAPS[0]!, reason: "something_new" }] },
  });
  await ui.findByText(/Server listening on port 8080/, {}, SLOW);
  const log = document.querySelector("[role=log]")!;
  const order = [...log.children].map((child) => (child.hasAttribute("data-gap") ? "gap" : child.getAttribute("data-stream")));
  expect(order).toEqual(["stdout", "gap", "stderr", "stdout"]);
  const marker = log.querySelector("[data-gap]")!.textContent!;
  expect(marker).toMatch(/Lacuna de .+ até .+: Linhas desse intervalo/);
  expect(document.body.textContent).toMatch(/Intervalos perdidos/);
});

// SPECSFY: SPEC-0115 AC-020 US-003 FR-008 NFR-005
test("AC-020: the three log history screens load on demand and their mockup pages exist", () => {
  const root = join(import.meta.dir, "../../..");
  const app = readFileSync(join(root, "web/src/app/App.tsx"), "utf8");
  for (const name of ["LogHistorySourcesPage", "LogHistorySourcePage", "LogHistoryDayPage"]) {
    expect(app).toContain(`import("../modules/docker/${name}.tsx")`);
    expect(app).not.toMatch(new RegExp(`^import .*${name}`, "m"));
  }
  for (const page of ["docker-log-history", "docker-log-history-source", "docker-log-history-day"]) {
    expect(existsSync(join(root, `resources/js/pages/${page}.tsx`)), page).toBe(true);
  }
});

// SPECSFY: SPEC-0115 AC-019 US-003 FR-008 NFR-004
test("AC-019: typing a search asks the service once, after a pause, and not at each letter", async () => {
  const entriesCalls: string[] = [];
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountHistory("/docker/logs/history/service/app_web/2026-12-28", w, { entriesCalls });
  const field = await ui.findByRole("searchbox", {}, SLOW);
  await waitFor(() => expect(entriesCalls.length).toBe(1), SLOW);
  for (const text of ["t", "ti", "tim", "time", "timeout"]) fireEvent.change(field, { target: { value: text } });
  await waitFor(() => expect(entriesCalls.length).toBe(2), SLOW);
  expect(entriesCalls[1]).toContain("query=timeout");
});
