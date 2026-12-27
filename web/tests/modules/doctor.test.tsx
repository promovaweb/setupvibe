/** Doctor of the web: grouped findings and the safe fixes (spec 0034, US-003). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { doctor } from "./fixtures.ts";

afterEach(reset);

// SPECSFY: SPEC-0034 AC-007 US-003 FR-005
test("AC-007: problems, warnings and passed checks come in three groups with their counts", async () => {
  const ui = mount("/doctor", world({ doctor: doctor() }));
  // Since spec 0046: one strip with the count of each level, then the tabs To fix (problems before warnings, one list) and In order.
  const strip = within(await ui.findByRole("region", { name: "Resultado da checagem" }));
  for (const label of ["Problemas", "Avisos", "Em ordem"]) strip.getAllByText(label);
  const fix = ui.getByRole("tab", { name: /^A corrigir/ });
  expect(fix.getAttribute("aria-selected")).toBe("true");
  expect(fix.querySelector("[data-tab-count]")?.textContent).toBe("3");
  const levels = [...document.querySelectorAll("main [data-finding]")].map((item) => item.getAttribute("data-level"));
  expect(levels).toEqual(["fail", "warn", "warn"]);
  const problem = within(document.querySelector("main [data-finding][data-level=fail]") as HTMLElement);
  problem.getByText("prerequisites pending: curl, git");
  problem.getByText("setupvibe init");
  const safe = ui.getByText("the shell block is missing").closest("li")!;
  within(safe).getByText("seguro");
  within(safe).getByText("setupvibe shell apply");
  expect(within(ui.getByText("two copies of node in the PATH").closest("li")!).queryByText("seguro")).toBeNull();
  fireEvent.click(ui.getByRole("tab", { name: /^Em ordem/ }));
  await waitFor(() => expect(document.querySelectorAll("main [data-ok-list] li").length).toBe(10));
});

// SPECSFY: SPEC-0034 AC-008 US-003 FR-005 FR-017
test("AC-008: the safe fixes run doctor --fix and the findings are read again", async () => {
  const w = world({ doctor: doctor() });
  w.ops.steps = [{ id: "shell", description: "Write the SetupVibe block to ~/.zshrc" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [{ id: "shell", status: "ok" }] } } };
  w.ops.onRun = () => {
    w.doctor = { ok: false, findings: doctor().findings.filter((finding) => finding.id !== "web-safe") };
  };
  const ui = mount("/doctor", w);
  // The button is on the page, disabled, before the findings arrive: a click then does nothing.
  const apply = await ui.findByRole<HTMLButtonElement>("button", { name: "Aplicar correções seguras" });
  await waitFor(() => expect(apply.disabled).toBe(false), { timeout: 15000 });
  fireEvent.click(apply);
  // The open dialog is read straight from the document: a search by role and name walks the whole
  // accessibility tree on every try and runs out of time when the machine is loaded.
  await waitFor(() => expect(document.querySelector("dialog[open]") !== null).toBe(true), { timeout: 15000 });
  const dialog = within(document.querySelector<HTMLElement>("dialog[open]")!);
  await dialog.findByText("Write the SetupVibe block to ~/.zshrc", {}, { timeout: 15000 });
  ui.getByRole("dialog", { name: "Aplicar correções seguras" });
  dialog.getByText("setupvibe server doctor --fix");
  expect(callsTo(w, "POST", "/api/v1/operations")[0]!.body).toEqual({ command: ["doctor"], args: [], options: { fix: true }, dry_run: true });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await dialog.findByRole("status", {}, { timeout: 10000 });
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(document.querySelectorAll("main [data-finding][data-level=warn]").length).toBe(1));

  // "Refazer checagem" only reads.
  const reads = callsTo(w, "GET", "/api/v1/doctor").length;
  const writes = callsTo(w, "POST", "/api/v1/operations").length;
  fireEvent.click(ui.getByRole("button", { name: "Refazer checagem" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/doctor").length).toBe(reads + 1));
  expect(callsTo(w, "POST", "/api/v1/operations").length).toBe(writes);
}, 60_000);

// SPECSFY: SPEC-0034 AC-009 US-003 FR-005
test("AC-009: a fix that needs a choice is shown to copy and never run", async () => {
  const w = world({ doctor: doctor() });
  const ui = mount("/doctor", w);
  const finding = within((await ui.findByText("two copies of node in the PATH")).closest("li")!);
  finding.getByText("setupvibe remove node --external");
  fireEvent.click(finding.getByRole("button", { name: "Copiar" }));
  expect(callsTo(w, "POST", "/api/v1/operations")).toEqual([]);
  ui.getByText("As correções seguras cobrem as pastas do SetupVibe e o bloco do shell. As demais pedem uma escolha sua: copie o comando e rode no terminal.");
});

// SPECSFY: SPEC-0034 AC-007 US-003 FR-005
test("AC-007: a fix with a translation reads as text in the chosen language, as in the TUI", async () => {
  const data = doctor();
  data.findings.push({ id: "docker-exposed", level: "warn", text: "containers publish ports on every interface: web 0.0.0.0:80->80/tcp", fix: "publish on 127.0.0.1 (-p 127.0.0.1:PORT:PORT) and reach them through SSH or Tailscale", params: { list: "web 0.0.0.0:80->80/tcp" } });
  const ui = mount("/doctor", world({ doctor: data }));
  const finding = within((await ui.findByText(/contêineres publicam portas em todas as interfaces/)).closest("li")!);
  finding.getByText("publique em 127.0.0.1 (-p 127.0.0.1:PORTA:PORTA) e acesse por SSH ou Tailscale");
  expect(finding.queryByText(/reach them through SSH/)).toBeNull();
  expect(finding.queryByRole("button", { name: "Copiar" })).toBeNull();
});
