/** The history of use of Proxmox on the web (spec 0107, US-003): the charts of a node, of a guest and of each storage, the top consumers and the forecast. */
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type Call, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxForecast, proxmoxForecasts, proxmoxGuest, proxmoxMetricsEmpty, proxmoxMetricsSample, proxmoxNodeSample, proxmoxStorages, type ProxmoxMetricsSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const NODE = "/proxmox/casa/node/pve1";
const HISTORY = `${NODE}/history`;
const GUEST = "/proxmox/casa/guests/100";
const GUEST_HISTORY = `${GUEST}/history`;
const READS = "/api/v1/proxmox/casa/metrics";

const realMatchMedia = globalThis.matchMedia;
const realWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
/** Every element is this wide, which is what a chart measures. */
const wide = (width: number) => Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => width });
function phone() {
  const fake = (query: string) => (/max-width:\s*40rem/.test(query) ? { matches: true, media: query, addEventListener() {}, removeEventListener() {} } : realMatchMedia.call(window, query));
  (globalThis as any).matchMedia = fake;
  (window as any).matchMedia = fake;
}

afterEach(() => {
  reset();
  (globalThis as any).matchMedia = realMatchMedia;
  (window as any).matchMedia = realMatchMedia;
  if (realWidth) Object.defineProperty(HTMLElement.prototype, "clientWidth", realWidth);
  else delete (HTMLElement.prototype as any).clientWidth;
});

type Scope = ReturnType<typeof within>;
const server = (sample: ProxmoxMetricsSample = proxmoxMetricsSample(), overrides: Partial<World> = {}) =>
  world({
    edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxNodes: { "casa/pve1": proxmoxNodeSample() }, proxmoxGuests: { "casa/100": proxmoxGuest() },
    proxmoxStorages: { casa: proxmoxStorages() }, proxmoxMetrics: { casa: sample }, ...overrides,
  });
const reads = (w: World, resource: string) => callsTo(w, "GET", `${READS}/${resource}`);
const asked = (w: World, resource: string, name: string) => reads(w, resource).map((call) => call.query.get(name));
const checked = (ui: Scope, name: string) => (ui.getByRole("radio", { name }) as HTMLInputElement).checked;
/** The card of a chart, once it has what to draw. */
const chart = async (ui: Scope, name: string) => {
  const card = await ui.findByRole("region", { name }, SLOW);
  await within(card).findByRole("group", { name: `Pontos de ${name}` }, SLOW);
  return within(card);
};
const plot = (scope: Scope, name: string) => scope.getByRole("group", { name: `Pontos de ${name}` });
const lines = (root: HTMLElement, id: string) => [...root.querySelectorAll(`path[data-series="${id}"]`)];
const failing = (when: (call: Call) => boolean, kind: string) => (call: Call) => (when(call) ? { status: 502, code: "proxmox_error", details: { kind } } : undefined);
const storage = async (ui: Scope, name: string) => {
  const list = await ui.findByRole("list", { name: "Uso ao longo do tempo" }, SLOW);
  return within(list.querySelector(`[data-storage-history="${name}"]`) as HTMLElement);
};

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0107 AC-018 US-003 FR-007
test("AC-018: the History tab of a node shows its charts, each with the lowest, the average, the highest and the last value", async () => {
  const ui = mount(NODE, server());
  fireEvent.click(await ui.findByRole("tab", { name: "Histórico" }, SLOW));
  for (const name of ["Processador", "Memória", "Rede", "Carga", "Disco do sistema"]) {
    const card = await chart(ui, name);
    const told = ["mínimo", "média", "máximo"].map((word) => /\d/.test(card.getAllByText(word)[0]!.textContent ?? ""));
    expect([name, ...told]).toEqual([name, true, true, true]);
    expect(card.getAllByText(/^último valor/i).length > 0).toBe(true);
  }
  expect(location.pathname + location.search).toBe(HISTORY);
  const memory = await chart(ui, "Memória");
  memory.getByText(/Total de 64,0 GB/);
  memory.getByText("subindo");
}, LONG);

// SPECSFY: SPEC-0107 AC-018 US-003 FR-007
test("AC-018: the period and the kind of value read again, leave the address as it is and survive a reload", async () => {
  const w = server();
  const ui = mount(HISTORY, w);
  await chart(ui, "Processador");
  expect(new Set(asked(w, "node", "timeframe"))).toEqual(new Set(["day"]));
  const before = reads(w, "node").length;
  fireEvent.click(ui.getByRole("radio", { name: "Semana" }));
  await waitFor(() => expect(asked(w, "node", "timeframe").slice(before).filter((value) => value === "week").length).toBe(5), SLOW);
  await waitFor(() => expect(asked(w, "top", "timeframe").at(-1)).toBe("week"), SLOW);
  expect([location.pathname + location.search, checked(ui, "Semana")]).toEqual([HISTORY, true]);
  fireEvent.click(ui.getByRole("radio", { name: "Máximo" }));
  await waitFor(() => expect([asked(w, "node", "cf").at(-1), asked(w, "top", "by").at(-1), checked(ui, "Máximo")]).toEqual(["max", "max", true]), SLOW);
}, LONG);

// SPECSFY: SPEC-0107 AC-018 US-003 FR-007
test("AC-018: the entry of the history opens the period it carries, and an unknown one is the day", async () => {
  const w = server();
  const ui = mount(HISTORY, w, { __sv_screen: { period: "month" } });
  await chart(ui, "Processador");
  expect(checked(ui, "Mês")).toBe(true);
  expect(new Set(asked(w, "node", "timeframe"))).toEqual(new Set(["month"]));
  reset();
  const other = server();
  const again = mount(HISTORY, other, { __sv_screen: { period: "century" } });
  await chart(again, "Processador");
  expect(new Set(asked(other, "node", "timeframe"))).toEqual(new Set(["day"]));
}, LONG);

// SPECSFY: SPEC-0107 AC-018 US-003 FR-007
test("AC-018: the top consumers come in a table with the ID column, and the row leads to the guest", async () => {
  const w = server();
  const ui = mount(HISTORY, w);
  const table = within(await ui.findByRole("grid", { name: "Maiores consumidores de pve1" }, SLOW));
  expect(table.getAllByRole("columnheader")[0]!.textContent).toBe("ID");
  expect(asked(w, "top", "node")).toEqual(["pve1"]);
  const row = table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === "100")!;
  expect(row.textContent).toContain("21%");
  expect(table.getByRole("link", { name: "web" }).getAttribute("href")).toBe(GUEST);
  fireEvent.click(ui.getByRole("radio", { name: "Memória" }));
  await waitFor(() => expect(asked(w, "top", "metric").at(-1)).toBe("memory"), SLOW);
  await waitFor(() => expect(ui.getAllByRole("row").find((line: HTMLElement) => line.hasAttribute("data-row"))?.getAttribute("data-row")).toBe("103"), SLOW);
  fireEvent.click(ui.getByRole("link", { name: "web" }));
  await waitFor(() => expect(location.pathname).toBe(GUEST), SLOW);
}, LONG);

// SPECSFY: SPEC-0107 AC-018 US-003 FR-007
test("AC-018: each chart has a table with the same values, closed until a button asks for it", async () => {
  const ui = mount(HISTORY, server());
  const card = await chart(ui, "Rede");
  const button = card.getByRole("button", { name: "Valores em tabela: Rede" });
  expect([button.getAttribute("aria-expanded"), card.queryByRole("table") === null]).toEqual(["false", true]);
  fireEvent.click(button);
  const table = within(card.getByRole("table", { name: "Valores de Rede" }));
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent)).toEqual(["Horário", "Entrada", "Saída"]);
  expect(table.getAllByRole("row").length).toBe(31);
  expect(table.getAllByText("sem dado").length).toBe(2);
}, LONG);

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0107 AC-019 US-003 FR-007
test("AC-019: the detail of a guest shows processor, memory, network and disk with the period", async () => {
  const w = server();
  const ui = mount(GUEST_HISTORY, w);
  for (const name of ["Processador", "Memória", "Rede", "Disco"]) await chart(ui, name);
  expect([...new Set(asked(w, "guest", "vmid"))]).toEqual(["100"]);
  expect(asked(w, "guest", "metric").sort()).toEqual(["cpu", "disk-read,disk-write", "memory", "net-in,net-out"]);
  const before = reads(w, "guest").length;
  fireEvent.click(ui.getByRole("radio", { name: "Mês" }));
  await waitFor(() => expect(asked(w, "guest", "timeframe").slice(before)).toEqual(["month", "month", "month", "month"]), SLOW);
  expect([location.pathname + location.search, checked(ui, "Mês")]).toEqual([GUEST_HISTORY, true]);
}, LONG);

// SPECSFY: SPEC-0107 AC-019 US-003 FR-004 FR-007
test("AC-019: a storage that fills shows its use, the days that are left and that it is an estimate", async () => {
  const w = server();
  const ui = mount("/proxmox/casa/storage", w);
  const filling = await storage(ui, "local-lvm");
  filling.getByText("enche em cerca de 23 dias");
  filling.getByText(/estimativa/i);
  await filling.findByRole("group", { name: "Pontos de local-lvm" }, SLOW);
  filling.getByText(/Total de 500 GB/);
  const call = reads(w, "storage").find((entry) => entry.query.get("storage") === "local-lvm")!;
  expect([call.query.get("node"), call.query.get("timeframe")]).toEqual(["pve1", "month"]);
  ui.getByText(/linha reta sobre o último mês/);
}, LONG);

// SPECSFY: SPEC-0107 AC-019 US-003 FR-004 FR-007
test("AC-019: a storage that is stable, shrinks or has little history says so, without a number", async () => {
  const sample = proxmoxMetricsSample({ storages: [...proxmoxForecasts(), proxmoxForecast("cofre", { state: "shrinking", perDayBytes: -(1024 ** 3) }), proxmoxForecast("usb", { state: "insufficient", perDayBytes: null, historyDays: 2.4 })] });
  const ui = mount("/proxmox/casa/storage", server(sample));
  for (const [name, words] of [["nas", "estável"], ["cofre", "encolhendo"], ["usb", "histórico insuficiente"]] as const) {
    const card = await storage(ui, name);
    await card.findByRole("group", { name: `Pontos de ${name}` }, SLOW);
    const forecast = card.getByText(words).closest("[data-forecast]")!;
    expect([name, /\d/.test(forecast.textContent ?? "")]).toEqual([name, false]);
  }
}, LONG);

// SPECSFY: SPEC-0107 AC-019 US-003 FR-004
test("AC-019: under 30 days the forecast stands out, and a full or a slow one has its own words", async () => {
  const sample = proxmoxMetricsSample({
    storages: [proxmoxForecast("cheio", { state: "filling", usedBytes: 500 * 1024 ** 3, daysLeft: 0, reached: true }), proxmoxForecast("amanha", { state: "filling", daysLeft: 1 }), proxmoxForecast("breve", { state: "filling", daysLeft: 29.4 }), proxmoxForecast("longe", { state: "filling", daysLeft: 64 }), proxmoxForecast("lento", { state: "filling", overTenYears: true })],
  });
  const ui = mount("/proxmox/casa/storage", server(sample));
  const shown = [];
  for (const name of ["cheio", "amanha", "breve", "longe", "lento"]) {
    const mark = (await storage(ui, name)).getByText(/che/, { selector: "[data-tone] span, [data-tone]" }).closest("[data-tone]")!;
    shown.push([mark.getAttribute("data-tone"), mark.textContent, mark.querySelector("svg") !== null]);
  }
  expect(shown).toEqual([["error", "já está cheio", true], ["error", "enche em cerca de 1 dia", true], ["warn", "enche em cerca de 29 dias", true], ["calm", "enche em cerca de 64 dias", true], ["calm", "enche em mais de dez anos", true]]);
}, LONG);

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007
test("AC-020: a stretch without data is a gap: the line comes in two pieces", async () => {
  const ui = mount(HISTORY, server());
  const card = await chart(ui, "Processador");
  const root = plot(card, "Processador");
  expect([lines(root, "cpu").length, lines(root, "iowait").length]).toEqual([2, 2]);
  expect(lines(root, "cpu").every((path) => !/NaN|null/.test(path.getAttribute("d")!))).toBe(true);
  // The two lines of a chart differ by their stroke, not only by their colour.
  expect(lines(root, "cpu")[0]!.getAttribute("stroke-dasharray")).not.toBe(lines(root, "iowait")[0]!.getAttribute("stroke-dasharray"));
  card.getByText(/trecho sem dado/);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007
test("AC-020: the arrows of the keyboard tell the value of each point, gap included", async () => {
  const ui = mount(HISTORY, server());
  const card = await chart(ui, "Processador");
  const root = plot(card, "Processador");
  expect(root.tabIndex).toBe(0);
  const told = () => card.queryByRole("tooltip")?.textContent ?? "";
  fireEvent.focus(root);
  await waitFor(() => expect(told()).toMatch(/Uso\d+(,\d)?%/), SLOW);
  const last = told();
  fireEvent.keyDown(root, { key: "Home" });
  await waitFor(() => expect(told() !== last && /Uso\d/.test(told())).toBe(true), SLOW);
  // The tenth of the 30 points of a day is the gap.
  for (let step = 0; step < 9; step++) fireEvent.keyDown(root, { key: "ArrowRight" });
  await waitFor(() => expect(told()).toMatch(/Usosem dado/), SLOW);
  fireEvent.keyDown(root, { key: "Escape" });
  await waitFor(() => expect(told()).toBe(""), SLOW);
  expect(location.pathname).toBe(HISTORY);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007 NFR-001
test("AC-020: a chart that fails shows its own error and tries again, and the others go on", async () => {
  const w = server();
  let broken = true;
  w.proxmoxMetricsError = failing((call) => broken && call.query.get("metric") === "load", "timeout");
  const ui = mount(HISTORY, w);
  await chart(ui, "Processador");
  await chart(ui, "Disco do sistema");
  const card = within(ui.getByRole("region", { name: "Carga" }));
  await card.findByRole("alert", {}, SLOW);
  expect(ui.getAllByRole("alert").length).toBe(1);
  broken = false;
  const before = reads(w, "node").length;
  fireEvent.click(card.getByRole("button", { name: "Tentar de novo" }));
  await chart(ui, "Carga");
  expect(reads(w, "node").length).toBe(before + 1);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007 NFR-001
test("AC-020: a token without the privilege and a node that does not answer say what to do", async () => {
  const forbidden = mount(HISTORY, server(undefined, { proxmoxMetricsError: failing((call) => call.path.endsWith("/node"), "forbidden") }));
  await waitFor(() => expect(forbidden.queryAllByText(/Sys\.Audit em \/nodes\/pve1/).length).toBe(5), SLOW);
  reset();
  const guest = mount(GUEST_HISTORY, server(undefined, { proxmoxMetricsError: failing((call) => call.path.endsWith("/guest"), "forbidden") }));
  await waitFor(() => expect(guest.queryAllByText(/VM\.Audit em \/vms\/100/).length).toBe(4), SLOW);
  reset();
  const offline = mount(HISTORY, server(undefined, { proxmoxMetricsError: failing((call) => call.path.endsWith("/node"), "unreachable") }));
  await waitFor(() => expect(offline.queryAllByText("O nó pve1 não respondeu").length).toBe(5), SLOW);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007 NFR-001
test("AC-020: the texts of the charts do not depend on the page of a node, which has its own", async () => {
  for (const name of ["metrics.ts", "MetricChart.tsx", "GuestHistory.tsx", "StorageHistory.tsx", "TopConsumers.tsx", "NodeHistory.tsx"]) {
    const source = readFileSync(new URL(`../../src/modules/proxmox/${name}`, import.meta.url), "utf8");
    expect([name, source.includes('"pve.nd.')]).toEqual([name, false]);
  }
  const guest = mount(GUEST_HISTORY, server(undefined, { proxmoxMetricsError: failing((call) => call.path.endsWith("/guest"), "timeout") }));
  await waitFor(() => expect(guest.queryAllByText("O nó pve1 não respondeu").length).toBe(4), SLOW);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007 NFR-001
test("AC-020: without data the chart says why, and a guest that is off has its own state", async () => {
  const ui = mount(HISTORY, server(proxmoxMetricsEmpty()));
  await waitFor(() => expect(ui.queryAllByText("Sem dado neste período").length).toBe(5), SLOW);
  expect(document.querySelectorAll("path[data-series]").length).toBe(0);
  await ui.findByText("Nenhuma máquina com dado neste período", {}, SLOW);
  reset();
  const off = mount(GUEST_HISTORY, server(proxmoxMetricsEmpty(), { proxmoxGuests: { "casa/100": proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null }) } }));
  await off.findByText("Desligada durante todo o período", {}, SLOW);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007 NFR-002
test("AC-020: each read asks only for the points that fit the width of the chart", async () => {
  const pointsAt = async (width: number) => {
    wide(width);
    const w = server();
    await chart(mount(HISTORY, w), "Processador");
    const points = new Set(asked(w, "node", "points").map(Number));
    expect(points.size).toBe(1);
    reset();
    return [...points][0]!;
  };
  const [narrow, middle, huge] = [await pointsAt(120), await pointsAt(620), await pointsAt(4000)];
  expect([narrow, huge]).toEqual([30, 240]);
  expect(middle > 30 && middle <= 620 / 6).toBe(true);
}, LONG);

// SPECSFY: SPEC-0107 AC-020 US-003 FR-007
test("AC-020: on a phone the consumers are cards, and the entrance of a chart stops with reduced motion", async () => {
  phone();
  const ui = mount(HISTORY, server());
  const list = within(await ui.findByRole("list", { name: "Maiores consumidores de pve1" }, SLOW));
  expect(list.getAllByRole("listitem").length).toBe(3);
  expect(list.getByRole("link", { name: /web/ }).getAttribute("href")).toBe(GUEST);
  const root = plot(await chart(ui, "Processador"), "Processador");
  expect(root.querySelector(".draw-in") !== null).toBe(true);
  const css = readFileSync(new URL("../../src/styles/app.css", import.meta.url), "utf8");
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  expect(/\.draw-in,[\s\S]*?animation: none/.test(reduced)).toBe(true);
}, LONG);
