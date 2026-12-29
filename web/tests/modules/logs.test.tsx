/** Logs of the web: full-width runs grid, dedicated run page and live updates (spec 0034, US-004; spec 0111). */
import { afterEach, expect, test } from "bun:test";
import { act, FakeSocket, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { logs } from "./fixtures.ts";

afterEach(reset);

// SPECSFY: SPEC-0034 AC-010 US-004 FR-006
test("AC-010: /logs lists every run in a full-width DataGrid and clicking a row opens /logs/:run with its events", async () => {
  const data = logs();
  const ui = mount("/logs", world({ logs: data }));
  const list = within(await ui.findByRole("grid", { name: "Execuções" }));
  expect(ui.queryAllByRole("navigation", { name: "Últimas execuções" }).length).toBe(0);
  expect(ui.queryByRole("grid", { name: "Eventos" })).toBeNull();
  const rows = list.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows.length).toBe(20);
  const links = list.getAllByRole("link");
  expect(links.length).toBe(20);
  // Newest first.
  expect(links[0]!.getAttribute("href")).toBe(`/logs/${encodeURIComponent(data.runs[0]!)}`);
  expect(rows[0]!.textContent).toContain("install");

  fireEvent.click(links[3]!);
  await waitFor(() => {
    expect(location.pathname).toBe(`/logs/${encodeURIComponent(data.runs[3]!)}`);
    expect(location.search).toBe("");
  });
  // Dedicated run page: no runs list beside it, events in full width.
  expect(ui.queryByRole("grid", { name: "Execuções" })).toBeNull();
  const grid = within(await ui.findByRole("grid", { name: "Eventos" }));
  for (const name of ["Hora", "Status", "Item", "Ação"]) grid.getByRole("columnheader", { name: new RegExp(name) });
  grid.getByText("10:00:01");
  grid.getByText("btop");
  // The error sits under the event that failed.
  const failed = grid.getByText("docker").closest("tr")!;
  within(failed).getByText("falhou");
  expect(failed.nextElementSibling?.textContent).toContain("apt-get exited with 100");
});

// SPECSFY: SPEC-0034 AC-010 US-004 FR-006
test("AC-010: the list names each run without repeating the file name and keeps the log of the service at the end", async () => {
  const data = logs();
  data.runs.unshift("service.log", "2026-12-29T11-32-29-613Z-proxmox-connection-add.log");
  const ui = mount("/logs", world({ logs: data }));
  const list = within(await ui.findByRole("grid", { name: "Execuções" }));
  expect(list.getAllByRole("columnheader").length).toBe(2);
  const rows = list.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows[0]!.textContent).toContain("proxmox connection add");
  expect(rows[0]!.textContent).not.toContain(".log");
  expect(rows.at(-1)!.textContent).toContain("Registro do serviço");
});

// SPECSFY: SPEC-0034 AC-011 US-004 FR-006
test("AC-011: without a run the module explains what a log is and points at the Inventory", async () => {
  const ui = mount("/logs", world({ logs: { runs: [], events: {} } }));
  await ui.findByText("Nenhuma execução ainda.");
  ui.getByText("Cada execução que muda a máquina grava um log, com um evento por passo.");
  expect(ui.getByRole("link", { name: "Abrir o Inventário" }).getAttribute("href")).toBe("/inventory");
  expect(ui.queryByRole("grid")).toBeNull();
});

// SPECSFY: SPEC-0034 AC-012 US-004 FR-006
test("AC-012: a run that ends while the module is open shows up at the top without a reload", async () => {
  const data = logs();
  const w = world({ logs: data });
  const ui = mount("/logs", w);
  const list = within(await ui.findByRole("grid", { name: "Execuções" }));
  expect(list.getAllByRole("link").length).toBe(20);
  const root = document.body.firstChild;

  const fresh = "2026-12-26T09-30-00-000Z-remove.log";
  data.runs.unshift(fresh);
  data.events[fresh] = [{ time: "09:30:01", item: "jq", action: "remove", status: "ok" }];
  act(() => FakeSocket.last().emit("operations", { id: "run-7", seq: 4, status: "succeeded", exit_code: 0, result: null }));
  await waitFor(() => expect(list.getAllByRole("link").length).toBe(21));
  expect(list.getAllByRole("row").filter((row) => row.hasAttribute("data-row"))[0]!.textContent).toContain("remove");
  expect(document.body.firstChild).toBe(root);
});
