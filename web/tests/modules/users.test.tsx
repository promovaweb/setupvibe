/** Users of the web: dashboard, card grid, dedicated detail page with all actions and 2-column new user page with FAQ (spec 0060). */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, PASSWORD, reset, waitFor, within, world } from "../harness.tsx";
import { accountDetails, SSH_KEY, users } from "./fixtures.ts";

afterEach(reset);

const posts = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

// SPECSFY: SPEC-0060 AC-001 US-001 FR-001 FR-002 NFR-001
test("AC-001: /users shows the Users Dashboard strip and uniform card grid with Details links", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  const ui = mount("/users", w);

  const strip = within(await ui.findByRole("region", { name: "Dashboard dos Usuários" }));
  strip.getByText("Contas");
  strip.getByText("Administradores");
  strip.getByText("Pendências");
  expect(strip.getAllByText("2").length).toBeGreaterThanOrEqual(1);
  expect(strip.getAllByText("1").length).toBeGreaterThanOrEqual(1);

  const grid = document.querySelector("[data-users-grid]") as HTMLElement;
  expect(grid).not.toBeNull();
  expect(grid.className).toContain("grid-cols-1");
  expect(grid.className).toContain("lg:grid-cols-2");
  expect(grid.className).toContain("xl:grid-cols-3");

  const cards = [...grid.querySelectorAll("[data-user-card]")] as HTMLElement[];
  expect(cards.map((card) => card.getAttribute("data-user-card"))).toEqual(["luiz", "ana"]);

  const luizCard = within(cards[0]!);
  luizCard.getByText("LU");
  luizCard.getByText("Luiz");
  luizCard.getByText("@luiz");
  luizCard.getByText("Sudo sem senha");
  const detailsLink = luizCard.getByRole("link", { name: /Detalhes/ });
  expect(detailsLink.getAttribute("href")).toBe("/users/luiz");

  const anaCard = within(cards[1]!);
  anaCard.getByText("AN");
  anaCard.getByText("Ana");
  anaCard.getByText("@ana");
  anaCard.getByText("Sem sudo");
  fireEvent.click(anaCard.getByRole("link", { name: /Detalhes/ }));
  await waitFor(() => expect(location.pathname).toBe("/users/ana"));
});

// SPECSFY: SPEC-0060 AC-002 US-001 FR-001 FR-002 NFR-001
// SPECSFY: SPEC-0034 AC-004 US-002 FR-003 FR-004 NFR-003 NFR-004
test("AC-002: /users filters cards in screen state and switches to the working user checklist tab", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  const ui = mount("/users", w);

  await ui.findByRole("region", { name: "Dashboard dos Usuários" });
  type(ui.getByLabelText("Filtrar contas"), "ana");
  await waitFor(() => {
    const cards = [...document.querySelectorAll("[data-user-card]")] as HTMLElement[];
    expect(cards.map((card) => card.getAttribute("data-user-card"))).toEqual(["ana"]);
  });
  expect(location.search).toBe("");

  fireEvent.click(ui.getByRole("tab", { name: /^Conferência/ }));
  const checklist = within(await ui.findByRole("region", { name: "Usuário de trabalho" }));
  checklist.getByText("grupo sudo ou wheel");
  checklist.getByText("sudo sem senha");
  checklist.getByText("indisponível sem senha");
  checklist.getByText("rode setupvibe init");
});

// SPECSFY: SPEC-0060 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: empty filter result shows EmptyState with Clear filter recovery", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  const ui = mount("/users", w);

  type(await ui.findByLabelText("Filtrar contas"), "ninguem");
  await ui.findByText("Nenhuma conta com este filtro.");
  fireEvent.click(ui.getByRole("button", { name: "Limpar filtro" }));
  await waitFor(() => expect(document.querySelectorAll("[data-user-card]").length).toBe(2));
});

// SPECSFY: SPEC-0060 AC-004 US-002 FR-003 FR-004 NFR-002
// SPECSFY: SPEC-0034 AC-006 US-002 FR-003 FR-004 NFR-001
test("AC-004: /users/:login shows all account details and runs user sudo through OperationDialog", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  w.ops.steps = [{ id: "sudo-nopasswd", description: "Allow ana to use sudo without a password" }];
  const ui = mount("/users/ana", w);

  await ui.findByRole("heading", { level: 1, name: "Ana" });
  expect(callsTo(w, "GET", "/api/v1/users/ana").length).toBe(1);
  for (const text of ["ana, docker", "/home/ana", "/bin/bash", "(ALL : ALL) ALL", "Mar 01, 2027"]) {
    await ui.findByText(text);
  }
  const back = ui.getByRole("link", { name: /Voltar/ });
  expect(back.getAttribute("href")).toBe("/users");

  fireEvent.click(ui.getByRole("button", { name: "Conceder sudo" }));
  const choice = within(await ui.findByRole("alertdialog", { name: "Conceder sudo a ana" }));
  fireEvent.click(choice.getByRole("radio", { name: "Sudo sem senha" }));
  fireEvent.click(choice.getByRole("button", { name: "Revisar plano" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Conceder sudo a ana" }));
  await dialog.findByText("setupvibe server user sudo ana --nopasswd");
  expect(posts(w)).toEqual([{ command: ["user", "sudo"], args: ["ana"], options: { nopasswd: true }, dry_run: true }]);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toMatchObject({ confirm: true, plan_id: "plan-1" }));
});

// SPECSFY: SPEC-0060 AC-005 US-002 FR-003 FR-004 NFR-002
test("AC-005: removing passwordless sudo confirms the consequence before calling user nopasswd --remove", async () => {
  const details = {
    ...accountDetails(),
    luiz: { name: "luiz", uid: 1000, gid: 1000, gecos: "Luiz", home: "/home/luiz", shell: "/bin/zsh", primary: "luiz", groups: ["luiz", "sudo"], rules: ["(ALL) NOPASSWD: ALL"], passwordStatus: "P" },
  };
  const w = world({ users: users(), accountDetails: details });
  w.ops.steps = [{ id: "sudo-nopasswd-remove", description: "Remove the sudo rule without password for luiz" }];
  const ui = mount("/users/luiz", w);

  await ui.findByRole("heading", { level: 1, name: "Luiz" });
  fireEvent.click(ui.getByRole("button", { name: "Remover sudo sem senha" }));

  const confirm = within(await ui.findByRole("alertdialog", { name: "Remover sudo sem senha de luiz" }));
  confirm.getByText(/\/etc\/sudoers\.d\/90-setupvibe-luiz/);
  fireEvent.click(confirm.getByRole("button", { name: "Revisar plano" }));

  const op = within(await ui.findByRole("alertdialog", { name: "Remover sudo sem senha de luiz" }));
  await op.findByText("Remove the sudo rule without password for luiz");
  expect(posts(w)).toEqual([{ command: ["user", "nopasswd"], args: ["luiz"], options: { remove: true }, dry_run: true }]);
  fireEvent.click(op.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toMatchObject({ command: ["user", "nopasswd"], args: ["luiz"], options: { remove: true }, confirm: true, plan_id: "plan-1" }));
});

// SPECSFY: SPEC-0060 AC-006 US-002 FR-003 FR-004 NFR-002
test("AC-006: unknown login shows 404 empty state with back link and root blocks sudo mutations", async () => {
  const details = {
    ...accountDetails(),
    root: { name: "root", uid: 0, gid: 0, gecos: "root", home: "/root", shell: "/bin/bash", primary: "root", groups: ["root"], passwordStatus: "L" },
  };
  const w = world({ users: users(), accountDetails: details });
  let ui = mount("/users/desconhecido", w);
  await ui.findByText("Conta não encontrada.");
  expect(ui.getByRole("link", { name: /Voltar para Usuários/ }).getAttribute("href")).toBe("/users");

  reset();
  ui = mount("/users/root", world({ users: users(), accountDetails: details }));
  await ui.findByRole("heading", { level: 1, name: "root" });
  await ui.findByText(/não altera regras sudo da conta root/i);
  expect((ui.getByRole("button", { name: "Conceder sudo" }) as HTMLButtonElement).disabled).toBe(true);
});

// SPECSFY: SPEC-0060 AC-007 US-003 FR-005 FR-006 NFR-001 NFR-002
// SPECSFY: SPEC-0034 AC-005 US-002 FR-003 FR-004 FR-017 NFR-001
test("AC-007: /users/new renders full-page 2 columns (form + FAQ), sends stdin_secret and navigates to /users/<login>", async () => {
  const w = world({ users: users(), accountDetails: accountDetails() });
  w.ops.steps = [{ id: "user", description: "Create the account deploy" }, { id: "ssh-key", description: "Install the SSH key" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { user: "deploy", results: [{ id: "user", status: "ok" }] } } };
  const ui = mount("/users/new", w);

  await ui.findByRole("heading", { level: 1, name: "Criar usuário" });
  const faq = within(await ui.findByRole("region", { name: "Perguntas frequentes" }));
  faq.getByText(/O que o SetupVibe configura na nova conta/i);
  faq.getByText(/A conta já entra no grupo docker/i);
  faq.getByText(/Como desfazer/i);

  type(ui.getByLabelText("Nome"), "deploy");
  fireEvent.click(ui.getByRole("radio", { name: /Sudo com senha/ }));
  type(ui.getByLabelText("Senha"), PASSWORD);
  type(ui.getByLabelText("Confirmação"), PASSWORD);
  type(ui.getByLabelText("Chave pública SSH"), SSH_KEY);
  expect((ui.getByLabelText("Senha") as HTMLInputElement).type).toBe("password");
  fireEvent.click(ui.getByRole("button", { name: "Revisar plano" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Criar usuário deploy" }));
  await dialog.findByText("Create the account deploy");
  expect(posts(w)).toEqual([{ command: ["user", "create"], args: ["deploy"], options: { sudo: true, "ssh-key": SSH_KEY }, dry_run: true }]);
  expect(dialog.getByLabelText("Comando equivalente").textContent).toBe(`setupvibe server user create deploy --sudo --ssh-key '${SSH_KEY}' --password-stdin`);

  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(posts(w).at(-1)).toEqual({ command: ["user", "create"], args: ["deploy"], options: { sudo: true, "ssh-key": SSH_KEY }, confirm: true, plan_id: "plan-1", stdin_secret: PASSWORD }));
  await dialog.findByRole("status", {}, { timeout: 3000 });
  expect(browserLeftovers()).not.toContain(PASSWORD);
  expect(JSON.stringify(w.calls.filter((call) => !call.body?.confirm))).not.toContain(PASSWORD);

  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(location.pathname).toBe("/users/deploy"));
});

const INVALID = [
  { name: "Ana!", password: PASSWORD, repeat: PASSWORD, key: "", message: "nome de conta Linux inválido" },
  { name: "deploy", password: PASSWORD, repeat: "outra", key: "", message: "a confirmação não confere" },
  { name: "deploy", password: PASSWORD, repeat: PASSWORD, key: "ssh-xyz AAA", message: "chave pública SSH em formato desconhecido" },
];

for (const row of INVALID) {
  // SPECSFY: SPEC-0060 AC-008 US-003 FR-005 FR-006 NFR-002
  test(`AC-008: invalid data stays in the browser on /users/new (${row.message})`, async () => {
    const w = world({ users: users() });
    const ui = mount("/users/new", w);
    await ui.findByRole("heading", { level: 1, name: "Criar usuário" });
    type(ui.getByLabelText("Nome"), row.name);
    type(ui.getByLabelText("Senha"), row.password);
    type(ui.getByLabelText("Confirmação"), row.repeat);
    type(ui.getByLabelText("Chave pública SSH"), row.key);
    fireEvent.click(ui.getByRole("button", { name: "Revisar plano" }));
    await ui.findByText(row.message);
    expect(posts(w)).toEqual([]);
  });
}

// SPECSFY: SPEC-0060 AC-009 US-003 FR-005 FR-006 NFR-001
test("AC-009: legacy query params on /users strip the query string (spec 0111 DEC-003)", async () => {
  mount("/users?new=1", world({ users: users() }));
  await waitFor(() => {
    expect(location.pathname).toBe("/users");
    expect(location.search).toBe("");
  });

  reset();
  mount("/users?item=ana", world({ users: users(), accountDetails: accountDetails() }));
  await waitFor(() => {
    expect(location.pathname).toBe("/users");
    expect(location.search).toBe("");
  });
});
