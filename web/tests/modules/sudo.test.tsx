/** The sudo password asked on the screen by the operation dialog (spec 0036, T026 and T027). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { inventory } from "./fixtures.ts";

afterEach(reset);

const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

/** Opens the install dialog of jq and waits for the plan. */
async function openInstall(w: World) {
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  const ui = mount("/inventory?item=jq", w);
  fireEvent.click(within(await ui.findByRole("complementary", { name: "Jq" })).getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Instalar jq" }));
  await dialog.findByText("Install jq 1.7.1");
  return { ui, dialog };
}

// SPECSFY: SPEC-0036 AC-001 AC-004 US-001 FR-001 FR-002
test("AC-001: a plan whose sudo asks a password shows the field, and the confirmation sends it once", async () => {
  const w = world({ inventory: inventory() });
  w.ops.sudo = { required: true, passwordless: false };
  w.ops.sudoPassword = "certa";
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [{ id: "jq", status: "ok" }] } } };
  const { dialog } = await openInstall(w);
  const field = (await dialog.findByLabelText("Senha do sudo")) as HTMLInputElement;
  expect(field.type).toBe("password");
  expect(field.getAttribute("autocomplete")).toBe("off");
  await waitFor(() => expect(document.activeElement).toBe(field));

  // Without the password nothing is sent: the field says it is needed.
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  expect((await dialog.findByRole("alert")).textContent).toBe("Digite a senha do sudo.");
  expect(posts(w)).toHaveLength(1);

  fireEvent.change(field, { target: { value: "certa" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toEqual({ command: ["install"], args: ["jq"], options: {}, confirm: true, plan_id: "plan-1", sudo_secret: "certa" }));
  expect((await dialog.findByRole("status", {}, { timeout: 3000 })).getAttribute("data-result")).toBe("ok");
  // The password stays nowhere the browser keeps.
  expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + location.href).not.toContain("certa");
});

// SPECSFY: SPEC-0036 AC-001 US-001 FR-001
test("AC-001: sudo without a password, no root needed or an older service show no field", async () => {
  for (const sudo of [{ required: true, passwordless: true }, { required: false, passwordless: false }, undefined]) {
    const w = world({ inventory: inventory() });
    w.ops.sudo = sudo;
    const { dialog } = await openInstall(w);
    expect(dialog.queryByLabelText("Senha do sudo")).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(posts(w).at(-1)).toEqual({ command: ["install"], args: ["jq"], options: {}, confirm: true, plan_id: "plan-1" }));
    reset();
  }
});

// SPECSFY: SPEC-0036 AC-005 US-001 FR-002 FR-004
test("AC-005: a refused password comes back to the empty field with the error, on the same plan", async () => {
  const w = world({ inventory: inventory() });
  w.ops.sudo = { required: true, passwordless: false };
  w.ops.sudoPassword = "certa";
  const { dialog } = await openInstall(w);
  const field = (await dialog.findByLabelText("Senha do sudo")) as HTMLInputElement;
  fireEvent.change(field, { target: { value: "errada" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  const alert = await dialog.findByRole("alert");
  expect(alert.textContent).toContain("O sudo recusou a senha.");
  const again = dialog.getByLabelText("Senha do sudo") as HTMLInputElement;
  expect(again.value).toBe("");
  expect(again.getAttribute("aria-invalid")).toBe("true");
  await waitFor(() => expect(document.activeElement).toBe(again));
  dialog.getByText("Install jq 1.7.1");

  fireEvent.change(again, { target: { value: "certa" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toMatchObject({ confirm: true, plan_id: "plan-1", sudo_secret: "certa" }));
  // One plan and two confirmations: the refusal did not spend the plan.
  expect(posts(w).filter((body) => body.dry_run)).toHaveLength(1);
});

// SPECSFY: SPEC-0036 AC-008 US-002 FR-006
test("AC-008: after too many wrong passwords the dialog shows the wait and holds the confirmation", async () => {
  const w = world({ inventory: inventory() });
  w.ops.sudo = { required: true, passwordless: false };
  w.ops.sudoWait = 120;
  const { dialog } = await openInstall(w);
  fireEvent.change(await dialog.findByLabelText("Senha do sudo"), { target: { value: "errada" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  const alert = await dialog.findByRole("alert");
  expect(alert.textContent).toContain("Muitas senhas erradas. Tente de novo em 2 min.");
  expect((dialog.getByRole("button", { name: "Confirmar" }) as HTMLButtonElement).disabled).toBe(true);
  expect((dialog.getByLabelText("Senha do sudo") as HTMLInputElement).value).toBe("");
});

// SPECSFY: SPEC-0036 AC-006 US-001 FR-002
test("AC-006: a run that ends with code 13 without a password asks the plan again, now with the field", async () => {
  const w = world({ inventory: inventory() });
  w.ops.outcome = { status: "failed", exit_code: 13, result: { ok: false, error: { name: "SUDO_PASSWORD", code: 13, message: "sudo needs a password" } } };
  const { dialog } = await openInstall(w);
  expect(dialog.queryByLabelText("Senha do sudo")).toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  const field = await dialog.findByLabelText("Senha do sudo", {}, { timeout: 3000 });
  dialog.getByText("O sudo pediu a senha. Digite-a para executar de novo.");
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [{ id: "jq", status: "ok" }] } } };
  fireEvent.change(field, { target: { value: "certa" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toMatchObject({ confirm: true, plan_id: "plan-2", sudo_secret: "certa" }));
});

// SPECSFY: SPEC-0036 AC-012 AC-013 AC-015 US-003 FR-008
test("AC-015: a plain HTTP connection shows the warning above the field; a safe one does not", async () => {
  const plain = world({ inventory: inventory() });
  plain.ops.sudo = { required: true, passwordless: false };
  plain.connection = { secure: false, reason: "plain" };
  const first = await openInstall(plain);
  const note = await first.dialog.findByRole("note");
  expect(note.textContent).toContain("Esta conexão não é cifrada");
  const field = first.dialog.getByLabelText("Senha do sudo");
  expect(note.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  reset();

  for (const reason of ["https", "loopback", "tailnet"] as const) {
    const safe = world({ inventory: inventory() });
    safe.ops.sudo = { required: true, passwordless: false };
    safe.connection = { secure: true, reason };
    const { dialog } = await openInstall(safe);
    await dialog.findByLabelText("Senha do sudo");
    await waitFor(() => expect(callsTo(safe, "GET", "/api/v1/settings").length).toBeGreaterThan(0));
    expect(dialog.queryByRole("note")).toBeNull();
    reset();
  }
});
