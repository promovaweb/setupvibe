/** Dashboard of the web: live gauges, next step and home sections (spec 0033, spec 0057 DEC-006). */
import { afterEach, expect, test } from "bun:test";
import { act, FakeSocket, fireEvent, mount, overviewWithFailures, reset, stats, waitFor, within, world } from "./harness.tsx";

afterEach(reset);

// SPECSFY: SPEC-0033 AC-010 US-004 FR-007 FR-008 FR-009 NFR-002
test("AC-010: the gauges follow the stats topic and the other regions load with a skeleton", async () => {
  const w = world({ overview: overviewWithFailures(0) });
  const ui = mount("/", w);
  const now = await ui.findByRole("region", { name: "Agora" });
  // Before the first reading every region announces that it is loading.
  expect(now.getAttribute("aria-busy")).toBe("true");
  // Single-view Painel without tabs (spec 0057, DEC-006); the region of the modules is there from the first frame.
  expect(document.querySelectorAll("[data-page-tabs]").length).toBe(0);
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

// SPECSFY: SPEC-0057 AC-006 US-001 FR-004
// SPECSFY: SPEC-0033 AC-011 US-004 FR-007 FR-008 FR-009 NFR-002
test("AC-006: legacy /?tab=history link opens the single-view Painel without tabs or error", async () => {
  const ui = mount("/?tab=history", world({ overview: overviewWithFailures(0), stats: stats() }));
  await ui.findByRole("heading", { level: 1, name: "Painel" });
  await ui.findByRole("region", { name: "Agora" });
  expect(document.querySelectorAll("[data-page-tabs]").length).toBe(0);
  expect(ui.queryAllByRole("tablist").length).toBe(0);
  expect(document.querySelectorAll("[data-chart-history]").length).toBe(0);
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
