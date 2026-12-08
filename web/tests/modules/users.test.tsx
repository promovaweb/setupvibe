/** Users of the web: accounts, details, checklist, new account and sudo (spec 0034, US-002). */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, PASSWORD, reset, waitFor, within, world } from "../harness.tsx";
import { accountDetails, SSH_KEY, users } from "./fixtures.ts";

afterEach(reset);

const posts = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

// SPECSFY: SPEC-0034 AC-004 US-002 FR-003 FR-004 NFR-003 NFR-004
test("AC-004: the list filters by the address, the checklist is translated and a row opens the details", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  const ui = mount("/users?q=ana", w);
  // Since spec 0046 the check of the working user is the first tab and the accounts the second.
  const checklist = within(await ui.findByRole("region", { name: "Usuário de trabalho" }));
  checklist.getByText("grupo sudo ou wheel");
  checklist.getByText("sudo sem senha");
  checklist.getByText("indisponível sem senha");
  checklist.getByText("rode setupvibe init");
  fireEvent.click(ui.getByRole("tab", { name: /^Contas/ }));
  const grid = within(await ui.findByRole("grid", { name: "Contas" }));
  for (const name of ["UID", "Nome", "Shell", "Grupos", "Sudo"]) grid.getByRole("columnheader", { name: new RegExp(name) });
  const rows = grid.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows.map((row) => row.getAttribute("data-row"))).toEqual(["ana"]);
  within(rows[0]!).getByText("1001");
  within(rows[0]!).getByText("/bin/bash");
  within(rows[0]!).getByText("ana, docker");
  within(rows[0]!).getByText("Sem sudo");


  fireEvent.click(within(rows[0]!).getByRole("link", { name: "ana" }));
  const detail = within(await ui.findByRole("complementary", { name: "ana" }));
  for (const text of ["ana, docker", "/home/ana", "/bin/bash", "(ALL : ALL) ALL", "Mar 01, 2027"]) await detail.findByText(text);
  expect(new URLSearchParams(location.search).get("q")).toBe("ana");
  expect(callsTo(w, "GET", "/api/v1/users/ana").length).toBe(1);
});

// SPECSFY: SPEC-0034 AC-005 US-002 FR-003 FR-004 FR-017 NFR-001
test("AC-005: a new account is created with the password sent only as the secret of the confirmed run", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  w.ops.steps = [{ id: "user", description: "Create the account ana" }, { id: "ssh-key", description: "Install the SSH key" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { user: "ana", results: [{ id: "user", status: "ok" }] } } };
  const ui = mount("/users", w);
  fireEvent.click(await ui.findByRole("button", { name: "Criar usuário" }));
  expect(location.search).toContain("new=1");
  const form = within(await ui.findByRole("dialog", { name: "Criar usuário" }));
  type(form.getByLabelText("Nome"), "ana");
  fireEvent.click(form.getByRole("radio", { name: "Sudo com senha" }));
  type(form.getByLabelText("Senha"), PASSWORD);
  type(form.getByLabelText("Confirmação"), PASSWORD);
  type(form.getByLabelText("Chave pública SSH"), SSH_KEY);
  expect((form.getByLabelText("Senha") as HTMLInputElement).type).toBe("password");
  fireEvent.click(form.getByRole("button", { name: "Revisar plano" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Criar usuário ana" }));
  await dialog.findByText("Create the account ana");
  // The plan carries no secret and shows the option that reads it from the standard input.
  expect(posts(w)).toEqual([{ command: ["user", "create"], args: ["ana"], options: { sudo: true, "ssh-key": SSH_KEY }, dry_run: true }]);
  expect(dialog.getByLabelText("Comando equivalente").textContent).toBe(`setupvibe server user create ana --sudo --ssh-key '${SSH_KEY}' --password-stdin`);

  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toEqual({ command: ["user", "create"], args: ["ana"], options: { sudo: true, "ssh-key": SSH_KEY }, confirm: true, plan_id: "plan-1", stdin_secret: PASSWORD }));
  await dialog.findByRole("status", {}, { timeout: 3000 });
  // The password is in no text of the page, no storage and no other request.
  expect(browserLeftovers()).not.toContain(PASSWORD);
  expect(JSON.stringify(w.calls.filter((call) => !call.body?.confirm))).not.toContain(PASSWORD);
});

// SPECSFY: SPEC-0034 AC-006 US-002 FR-003 FR-004 NFR-001
test("AC-006: granting passwordless sudo runs user sudo with plan and confirmation", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  w.ops.steps = [{ id: "sudo-nopasswd", description: "Allow ana to use sudo without a password" }];
  const ui = mount("/users?item=ana", w);
  const detail = within(await ui.findByRole("complementary", { name: "ana" }));
  fireEvent.click(detail.getByRole("button", { name: "Conceder sudo" }));
  const choice = within(await ui.findByRole("alertdialog", { name: "Conceder sudo a ana" }));
  fireEvent.click(choice.getByRole("radio", { name: "Sudo sem senha" }));
  fireEvent.click(choice.getByRole("button", { name: "Revisar plano" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Conceder sudo a ana" }));
  await dialog.findByText("setupvibe server user sudo ana --nopasswd");
  expect(posts(w)).toEqual([{ command: ["user", "sudo"], args: ["ana"], options: { nopasswd: true }, dry_run: true }]);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toMatchObject({ confirm: true, plan_id: "plan-1" }));
});

const INVALID = [
  { name: "Ana!", password: PASSWORD, repeat: PASSWORD, key: "", message: "nome de conta Linux inválido" },
  { name: "ana", password: PASSWORD, repeat: "outra", key: "", message: "a confirmação não confere" },
  { name: "ana", password: PASSWORD, repeat: PASSWORD, key: "ssh-xyz AAA", message: "chave pública SSH em formato desconhecido" },
];

for (const row of INVALID) {
  // SPECSFY: SPEC-0034 AC-006 US-002 FR-004 NFR-001
  test(`AC-006: invalid data stays in the browser (${row.message})`, async () => {
    const w = world({ users: users() });
    const ui = mount("/users?new=1", w);
    const form = within(await ui.findByRole("dialog", { name: "Criar usuário" }));
    type(form.getByLabelText("Nome"), row.name);
    type(form.getByLabelText("Senha"), row.password);
    type(form.getByLabelText("Confirmação"), row.repeat);
    type(form.getByLabelText("Chave pública SSH"), row.key);
    fireEvent.click(form.getByRole("button", { name: "Revisar plano" }));
    await form.findByText(row.message);
    expect(posts(w)).toEqual([]);
  });
}
