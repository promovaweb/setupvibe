/** Dashboard of the web: live gauges, history and module cards (spec 0033, US-004). */
import { afterEach, expect, test } from "bun:test";
import { act, callsTo, FakeSocket, fireEvent, mount, overviewWithFailures, reset, stats, waitFor, within, world } from "./harness.tsx";

afterEach(reset);

// SPECSFY: SPEC-0033 AC-010 US-004 FR-007 FR-008 FR-009 NFR-002
test("AC-010: the gauges follow the stats topic and the other regions load with a skeleton", async () => {
  const w = world({ overview: overviewWithFailures(0) });
  const ui = mount("/", w);
  const now = await ui.findByRole("region", { name: "Agora" });
  // Before the first reading every region announces that it is loading.
  expect(now.getAttribute("aria-busy")).toBe("true");
  // The chart lives in the History tab since spec 0046; the region of the modules is there from the first frame.
  expect(ui.getByRole("region", { name: "Módulos" }).hasAttribute("aria-busy")).toBe(true);

  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  const socket = FakeSocket.last();
  await waitFor(() => expect(new Set(socket.sent.filter((message) => message.type === "subscribe").flatMap((message) => message.topics))).toEqual(new Set(["stats", "overview", "operations"])));
  expect(new URL(socket.url).pathname).toBe("/api/v1/live");

  act(() => socket.emit("stats", stats(37)));
  const gauges = within(now);
  await gauges.findByText("37%");
  gauges.getByText("38%"); // memory: 6 of 16 GB
  gauges.getByText("41%"); // root disk
  gauges.getByText("2,0 KB/s");
  gauges.getByText("1,0 KB/s");
  expect(now.getAttribute("aria-busy")).toBe("false");

  const root = document.getElementById("root")?.firstChild ?? document.body.firstChild;
  act(() => socket.emit("stats", stats(64)));
  await gauges.findByText("64%");
  expect(gauges.queryByText("37%")).toBeNull();
  // Same DOM: the page was updated in place.
  expect(document.getElementById("root")?.firstChild ?? document.body.firstChild).toBe(root);
});

// SPECSFY: SPEC-0033 AC-011 US-004 FR-007 FR-008 FR-009 NFR-002
test("AC-011: the period selector asks the history with the right window and step", async () => {
  const start = Date.parse("2026-12-06T06:00:00.000Z");
  const history = Array.from({ length: 24 }, (_, i) => ({ at: new Date(start + i * 900_000).toISOString(), avg: 20 + i, min: 10 + i, max: 30 + i }));
  const w = world({ history, stats: stats() });
  const ui = mount("/?tab=history", w);
  const region = within(await ui.findByRole("region", { name: "Histórico" }));

  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/stats/history").length).toBeGreaterThan(0));
  const first = callsTo(w, "GET", "/api/v1/stats/history")[0]!.query;
  expect(first.get("step")).toBe("60");
  expect(first.get("metric")).toBe("cpu");
  expect(Date.parse(first.get("to")!) - Date.parse(first.get("from")!)).toBe(6 * 3600_000);
  const chart = await region.findByRole("img");
  expect(chart.querySelectorAll("path[data-series]").length).toBe(1);
  // Times are shown in the time zone of the browser.
  expect(chart.textContent).toContain(new Date(history[0]!.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));

  fireEvent.click(region.getByRole("radio", { name: "7 dias" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/stats/history").at(-1)!.query.get("step")).toBe("3600"));
  const last = callsTo(w, "GET", "/api/v1/stats/history").at(-1)!.query;
  expect(Date.parse(last.get("to")!) - Date.parse(last.get("from")!)).toBe(7 * 86_400_000);
  expect(location.search).toContain("period=7d");
});

// SPECSFY: SPEC-0033 AC-011 US-004 FR-008
test("AC-011: without readings the chart says when the first one arrives", async () => {
  const ui = mount("/?tab=history", world({ history: [] }));
  const region = within(await ui.findByRole("region", { name: "Histórico" }));
  await region.findByText("A primeira leitura chega em até 1 minuto.");
  expect(region.queryByRole("img")).toBeNull();
});

// SPECSFY: SPEC-0033 AC-012 US-004 FR-007 FR-008 FR-009 NFR-002
test("AC-012: the cards and the next step come from the overview and follow its topic", async () => {
  const w = world({ overview: overviewWithFailures(2) });
  const ui = mount("/", w);
  const next = await ui.findByRole("link", { name: /Abra o Doctor \(3\) e resolva os problemas\./ });
  expect(next.getAttribute("href")).toBe("/doctor");
  const tools = within(await ui.findByRole("region", { name: "Ferramentas e itens instalados" }));
  const inventory = within(tools.getByRole("link", { name: /Inventário/ }));
  inventory.getByText("12");
  inventory.getByText("2");

  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  act(() => FakeSocket.last().emit("overview", overviewWithFailures(0)));
  await ui.findByRole("link", { name: /Nada pendente/ });
  expect(within(tools.getByRole("link", { name: /Inventário/ })).getByText("0")).toBeDefined();

  fireEvent.click(ui.getByRole("link", { name: /Nada pendente/ }));
  await ui.findByRole("heading", { name: "Inventário" });
  expect(location.pathname).toBe("/inventory");
});

// SPECSFY: SPEC-0033 AC-011 US-004 FR-008
test("AC-011: memory, disk and network ask the history by the names the service keeps", async () => {
  const { historySource } = await import("../src/features/dashboard/HistoryChart.tsx");
  const live = stats();
  const disks = { measured_at: null, disks: [{ mount: "/", device: "/dev/sda1", size: 1000, used: 410, available: 590, percent: 41 }] };
  expect(historySource("cpu", undefined, undefined)).toEqual({ name: "cpu" });
  expect(historySource("mem", live, disks)).toEqual({ name: "mem_used", total: live.mem.total });
  expect(historySource("disk", live, disks)).toEqual({ name: "disk_used:/", total: 1000 });
  expect(historySource("net", live, disks)).toEqual({ name: "net_rx:eth0" });
  // Without the totals there is nothing to ask.
  expect(historySource("mem", undefined, undefined)).toBeUndefined();

  const w = world({ history: [{ at: "2026-12-06T11:00:00.000Z", avg: 4 * 1024 ** 3 }, { at: "2026-12-06T11:01:00.000Z", avg: 8 * 1024 ** 3 }], stats: live });
  const ui = mount("/?tab=history&metric=mem", w);
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/stats/history").at(-1)?.query.get("metric")).toBe("mem_used"));
  // 8 GB of 16 GB is drawn as a share.
  // The chart is named: the mark of the brand in the shell is an image with a name too (spec 0044).
  await waitFor(() => expect(ui.getByRole("img", { name: /^Memória nas últimas/ }).getAttribute("aria-label")).toContain("50%"));
});

// SPECSFY: SPEC-0059 AC-013 AC-014 US-003 FR-011 FR-012 NFR-004
test("AC-013/AC-014: Home HistoryChart marks data points and shows guide line and tooltip on keyboard focus", async () => {
  const start = Date.parse("2026-12-06T06:00:00.000Z");
  const history = Array.from({ length: 12 }, (_, i) => ({
    at: new Date(start + i * 300_000).toISOString(),
    avg: 20 + i * 2,
    min: 15 + i * 2,
    max: 25 + i * 2,
  }));
  const w = world({ history, stats: stats() });
  mount("/?tab=history", w);
  const plot = await waitFor(() => {
    const el = document.querySelector("[data-chart-history] [data-chart-interactive]") as HTMLElement | null;
    expect(el).not.toBeNull();
    return el!;
  });
  expect(document.querySelectorAll("[data-chart-history] [data-point-kind='history']").length).toBe(12);
  fireEvent.focus(plot);
  await waitFor(() => expect(document.querySelector("[data-chart-history] [role='tooltip'][data-chart-tooltip]")).not.toBeNull());
  expect(document.querySelector("[data-chart-history] [data-chart-guide]")).not.toBeNull();
});
