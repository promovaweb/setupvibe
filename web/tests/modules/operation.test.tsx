/** Plan, confirmation, progress and result of an operation (spec 0034, US-001 and FR-017). */
import { afterEach, expect, test } from "bun:test";
import { act, callsTo, FakeSocket, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { inventory } from "./fixtures.ts";

afterEach(reset);

// SPECSFY: SPEC-0034 AC-002 US-001 FR-001 FR-002 FR-017 NFR-002
test("AC-002: two marked items are installed through plan, confirmation, live progress and result", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [
    { id: "docker", description: "Install docker 27.1.0" },
    { id: "jq", description: "Install jq 1.7.1" },
  ];
  w.ops.hold = true;
  const ui = mount("/inventory", w);
  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  fireEvent.click(grid.getByRole("checkbox", { name: "Marcar docker" }));
  fireEvent.click(grid.getByRole("checkbox", { name: "Marcar jq" }));
  const bar = within(ui.getByRole("region", { name: "Seleção" }));
  bar.getByText("2 marcados");
  fireEvent.click(bar.getByRole("button", { name: "Instalar (2)" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Instalar docker, jq" }));
  await dialog.findByText("Install docker 27.1.0");
  dialog.getByText("Install jq 1.7.1");
  dialog.getByText("setupvibe server install docker jq");
  const posts = () => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
  expect(posts()).toEqual([{ command: ["install"], args: ["docker", "jq"], options: {}, dry_run: true }]);

  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts().at(-1)).toEqual({ command: ["install"], args: ["docker", "jq"], options: {}, confirm: true, plan_id: "plan-1" }));
  await dialog.findByRole("meter", { name: "Progresso" });
  dialog.getByText("0 s");

  // Each step shows up as the service reports it, with its symbol and word.
  const socket = FakeSocket.last();
  act(() => socket.emit("operations", { id: "run-1", seq: 1, status: "running", event: { item: "docker", action: "install", status: "ok" } }));
  const first = (await dialog.findByText("docker · install")).closest("li")!;
  within(first).getByText("concluído");
  act(() => socket.emit("operations", { id: "run-1", seq: 2, status: "running", event: { item: "jq", action: "install", status: "skip" } }));
  within((await dialog.findByText("jq · install")).closest("li")!).getByText("pulado");
  expect(dialog.getByRole("meter", { name: "Progresso" }).getAttribute("aria-valuenow")).toBe("100");

  const before = callsTo(w, "GET", "/api/v1/inventory").length;
  w.ops.hold = false;
  act(() => socket.emit("operations", { id: "run-1", seq: 3, status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [{ id: "docker", status: "ok" }, { id: "jq", status: "skip" }] } } }));
  const result = await dialog.findByRole("status");
  expect(result.getAttribute("data-result")).toBe("ok");
  expect(result.className).toContain("border-ok");

  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/inventory").length).toBeGreaterThan(before));
  expect(ui.queryByRole("dialog")).toBeNull();
});

// SPECSFY: SPEC-0034 AC-002 FR-017 NFR-002
test("AC-002: a run is read again each second, so a dropped connection still shows the result", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [{ id: "jq", status: "ok" }] } } };
  const ui = mount("/inventory?item=jq", w);
  fireEvent.click(within(await ui.findByRole("complementary", { name: "Jq" })).getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Instalar jq" }));
  fireEvent.click(await dialog.findByRole("button", { name: "Confirmar" }));
  // No live message arrives: the result comes from GET /operations/<id>.
  const result = await dialog.findByRole("status", {}, { timeout: 3000 });
  expect(result.getAttribute("data-result")).toBe("ok");
  expect(callsTo(w, "GET", "/api/v1/operations/run-1").length).toBeGreaterThan(0);
});
