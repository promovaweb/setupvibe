/** Access of Proxmox on the web (spec 0101, US-003): the five lists, the detail, the forms, the password and the token secret by their own routes, and the removals. */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxAccess, proxmoxAccessAnswer, proxmoxAccessEmpty, proxmoxCluster, PVE_TOKEN_SECRET, type ProxmoxAccessSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const PASSWORD = "Tr0c4-esta &+chave";
const ROUTE = "/api/v1/proxmox/casa/access";

const realMatchMedia = globalThis.matchMedia;
/** Answers every width question as a screen of this width would. */
function screenOf(width: number) {
  const fake = (query: string) => {
    const min = query.match(/min-width:\s*([\d.]+)rem/);
    const max = query.match(/max-width:\s*([\d.]+)rem/);
    if (!min && !max) return realMatchMedia.call(window, query);
    const matches = (!min || width >= Number(min[1]) * 16) && (!max || width <= Number(max[1]) * 16);
    return { matches, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} };
  };
  (globalThis as any).matchMedia = fake;
  (window as any).matchMedia = fake;
}

afterEach(() => {
  reset();
  (globalThis as any).matchMedia = realMatchMedia;
  (window as any).matchMedia = realMatchMedia;
});

type Scope = ReturnType<typeof within>;
/** A server with the sample; the plan of each command comes from what the page asked. */
const linux = (overrides: Partial<World> = {}, sample: ProxmoxAccessSample = proxmoxAccess()) => {
  const w = world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxAccess: { casa: sample }, ...overrides });
  w.ops.steps = [{ id: "proxmox-access", description: "Step" }];
  w.ops.planPayload = (body) => proxmoxAccessAnswer(sample, body.command, body.args, body.options).plan ?? {};
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
  return w;
};
const at = (tab: string, id?: string) => `/proxmox/casa/access/${tab}${id ? `/${encodeURIComponent(id)}` : ""}`;
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const created = (w: World, resource: "users" | "tokens") => callsTo(w, "POST", `${ROUTE}/${resource}`).map((call) => call.body);
const reads = (w: World, resource: string) => callsTo(w, "GET", `${ROUTE}/${resource}`).length;
const run = (words: string, args: string[], options: Record<string, unknown> = {}) => ({ command: ["proxmox", "access", ...words.split(" ")], args, options: { connection: "casa", ...options }, confirm: true });

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const gone = (found: HTMLElement | null) => found === null;
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";
const options = (field: HTMLElement) => [...field.querySelectorAll("option")].map((option) => option.textContent);

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Acesso" }, SLOW));
const grid = async (ui: Scope, name: string) => within(await (await section(ui)).findByRole("grid", { name: `${name} de casa` }, SLOW));
const headers = (table: Scope) => table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent);
const row = (table: Scope, id: string) => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === `casa/${id}`)! as HTMLTableRowElement;
const cells = (table: Scope, id: string) => [...row(table, id).cells].map((cell) => cell.textContent);
const dialog = async (title: string) => {
  const open = () => [...document.querySelectorAll<HTMLElement>("dialog[open]")].find((entry) => entry.querySelector("h2")?.textContent === title);
  await waitFor(() => expect(open() !== undefined).toBe(true), SLOW);
  return within(open()!);
};
const click = async (scope: Scope, name: string) => {
  await scope.findByRole("button", { name }, SLOW);
  await waitFor(() => expect(disabled(scope.getByRole("button", { name }))).toBe(false), SLOW);
  fireEvent.click(scope.getByRole("button", { name }));
};
/** The item in its own page: the heading of it is the title. */
const detail = async (ui: Scope, name: string) => {
  await ui.findByRole("heading", { level: 1, name }, SLOW);
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const openCreate = async (ui: Scope, button: string) => {
  await click(await section(ui), button);
  const form = await dialog(button);
  await form.findByRole("button", { name: "Ver o plano" }, SLOW);
  return form;
};
const openEdit = async (ui: Scope, id: string) => {
  await click(await detail(ui, id), "Editar");
  const form = await dialog(`Editar ${id}`);
  await form.findByRole("button", { name: "Atualizar" }, SLOW);
  return form;
};

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: the five tabs have their table with the ID column, and only the open one is read", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/access", w);
  const users = await grid(ui, "Usuários");
  expect(headers(users)).toEqual(["ID", "Nome", "E-mail", "Grupos", "Estado", "Validade", "Tokens"]);
  expect(cells(users, "ana@pve")).toEqual(["ana@pve", "Ana Souza", "ana@exemplo.com", "operadores", "ligado", "30/06/2099", "1"]);
  expect(["groups", "roles", "tokens", "acl"].map((resource) => reads(w, resource))).toEqual([0, 0, 0, 0]);
  const tabs = (await section(ui)).getByRole("tablist", { name: "Acesso" });
  expect(within(tabs).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Usuários", "Grupos", "Papéis", "Tokens", "Permissões"]);

  fireEvent.click(within(tabs).getByRole("tab", { name: "Grupos" }));
  const groups = await grid(ui, "Grupos");
  expect(location.pathname + location.search).toBe("/proxmox/casa/access/groups");
  expect([headers(groups), cells(groups, "operadores")]).toEqual([["ID", "Comentário", "Membros"], ["operadores", "—", "ana@pve, carla@pam"]]);

  // The keyboard of tabs: the arrow opens the next one.
  fireEvent.keyDown(within(tabs).getByRole("tab", { name: "Grupos" }), { key: "ArrowRight" });
  const roles = await grid(ui, "Papéis");
  expect([headers(roles), cells(roles, "PVEDatastoreUser")]).toEqual([["ID", "Privilégios"], ["PVEDatastoreUserdo Proxmox", "2"]]);
  expect(cells(roles, "SetupVibe")[0]).toBe("SetupVibe");

  fireEvent.keyDown(within(tabs).getByRole("tab", { name: "Papéis" }), { key: "ArrowRight" });
  const tokens = await grid(ui, "Tokens");
  expect([headers(tokens), cells(tokens, "ana@pve!deploy")]).toEqual([["ID", "Comentário", "Validade", "Privilégios"], ["ana@pve!deploy", "Publicação do site", "30/06/2099", "separados"]]);

  fireEvent.keyDown(within(tabs).getByRole("tab", { name: "Tokens" }), { key: "End" });
  const acl = await grid(ui, "Permissões");
  expect(headers(acl)).toEqual(["ID", "Caminho", "Quem recebe", "Papel", "Propaga"]);
  expect(cells(acl, "/vms/100 token ana@pve!deploy PVEVMUser").slice(1)).toEqual(["/vms/100", "Tokenana@pve!deploy", "PVEVMUser", "não"]);
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: the user opens by the whole row, with the data, the groups, the tokens and the permissions of both", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/access", w);
  fireEvent.click(row(await grid(ui, "Usuários"), "ana@pve").cells[2]!);
  const ana = await detail(ui, "ana@pve");
  expect(decodeURIComponent(location.pathname) + location.search).toBe("/proxmox/casa/access/users/ana@pve");
  expect([fact(ana, "Nome"), fact(ana, "E-mail"), fact(ana, "Validade"), fact(ana, "Grupos")]).toEqual(["Ana Souza", "ana@exemplo.com", "30/06/2099", "operadores"]);
  await ana.findByRole("link", { name: "ana@pve!deploy" }, SLOW);
  const given = within(ana.getByRole("list", { name: "Permissões" })).getAllByRole("listitem").map((item) => item.textContent);
  expect(given).toEqual(["/storage/localPVEDatastoreUserpelo grupo operadores", "/vmsPVEVMUserpelo grupo operadores", "/vms/100PVEVMAdmin"]);
  expect([disabled(ana.getByRole("button", { name: "Editar" })), disabled(ana.getByRole("button", { name: "Remover" }))]).toEqual([false, false]);
  fireEvent.click(ana.getByRole("link", { name: "Voltar" }));
  // And by the keyboard.
  fireEvent.keyDown(row(await grid(ui, "Usuários"), "bruno@pve"), { key: "Enter" });
  const bruno = await detail(ui, "bruno@pve");
  expect([fact(bruno, "Estado"), fact(bruno, "Comentário")]).toEqual(["desligado", "Saiu da equipe"]);
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: a role shows its privileges by area and where it is used", async () => {
  const ui = mount(at("roles", "SetupVibe"), linux());
  const role = await detail(ui, "SetupVibe");
  expect([fact(role, "Datastore"), fact(role, "Sys"), fact(role, "VM")]).toEqual(["Audit", "Audit", "AuditPowerMgmtSnapshot"]);
  await role.findByRole("list", { name: "Onde é usado" }, SLOW);
  expect(role.getByRole("list", { name: "Onde é usado" }).textContent).toBe("/root@pam!setupvibeesta conexão");
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: what the connection uses is marked, and no secret of a token is on the page", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/access", w);
  expect(cells(await grid(ui, "Usuários"), "root@pam")[0]).toBe("root@pamesta conexão");
  expect((await grid(ui, "Usuários")).queryAllByText("esta conexão").length).toBe(1);
  reset();
  const other = mount(at("tokens"), linux());
  expect(cells(await grid(other, "Tokens"), "root@pam!setupvibe")[0]).toBe("root@pam!setupvibeesta conexão");
  fireEvent.click(row(await grid(other, "Tokens"), "root@pam!setupvibe").cells[0]!);
  const token = await detail(other, "root@pam!setupvibe");
  expect(gone(token.queryByText(/segredo/i))).toBe(true);
  expect(browserLeftovers().includes(PVE_TOKEN_SECRET)).toBe(false);
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: on a phone the tabs are a select and the table is a list of cards", async () => {
  screenOf(390);
  const ui = mount("/proxmox/casa/access", linux());
  const access = await section(ui);
  const cards = await access.findByRole("list", { name: "Usuários de casa" }, SLOW);
  expect(within(cards).getAllByRole("link").map((link) => link.textContent)).toEqual(["ana@pve", "bruno@pve", "carla@pam", "root@pam"]);
  expect([gone(access.queryByRole("tablist")), gone(access.queryByRole("grid"))]).toEqual([true, true]);
  const select = access.getByLabelText("Ver");
  expect(options(select)).toEqual(["Usuários", "Grupos", "Papéis", "Tokens", "Permissões"]);
  type(select, "permissions");
  await access.findByRole("list", { name: "Permissões de casa" }, SLOW);
  access.getByRole("button", { name: "Dar permissão" });
});

const EFFECTIVE = "Permissões efetivas";
const SEE = "Ver permissões efetivas";
const asked = (w: World) => callsTo(w, "GET", `${ROUTE}/permissions`).map((call) => Object.fromEntries(call.query));
/** The paths of the answer, each with its lines. */
const held = async (scope: Scope) => within(await scope.findByRole("list", { name: EFFECTIVE }, SLOW)).getAllByRole("listitem").map((item) => [item.querySelector("h4")!.textContent, ...[...item.querySelectorAll("dl > div")].map((line) => line.textContent)]);

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: what is in effect of a user is read on demand, by path and by area, with what comes from its groups", async () => {
  const w = linux();
  const ui = mount(at("users", "ana@pve"), w);
  const ana = await detail(ui, "ana@pve");
  await ana.findByRole("list", { name: "Permissões" }, SLOW);
  expect(asked(w)).toEqual([]);
  await click(ana, SEE);
  const vmUser = "VMAuditBackupConfig.CDROMConfig.CloudinitConsolePowerMgmt";
  const found = await held(ana);
  expect(found.slice(0, 2)).toEqual([["/storage/local", "DatastoreAllocateSpaceAudit"], ["/vms", vmUser]]);
  expect([found.length, found[2]![0], found[2]![1]!.includes("Snapshot.Rollback")]).toEqual([3, "/vms/100", true]);
  expect(asked(w)).toEqual([{ subject: "ana@pve" }]);
  // Another user starts without an answer.
  fireEvent.click(ana.getByRole("link", { name: "Voltar" }));
  fireEvent.click(row(await grid(ui, "Usuários"), "bruno@pve").cells[0]!);
  const bruno = await detail(ui, "bruno@pve");
  bruno.getByRole("button", { name: SEE });
  expect([gone(bruno.queryByRole("list", { name: EFFECTIVE })), asked(w).length]).toEqual([true, 1]);
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: what is in effect of a token is asked for one path, and says what does not go below it", async () => {
  const w = linux();
  const token = await detail(mount(at("tokens", "ana@pve!deploy"), w), "ana@pve!deploy");
  const field = token.getByLabelText("Caminho (opcional)");
  expect(options(document.getElementById(field.getAttribute("list")!)!).length > 0).toBe(true);
  type(field, " /vms/100 ");
  await click(token, SEE);
  expect(await held(token)).toEqual([["/vms/100", "VMAuditBackupConfig.CDROMConfig.CloudinitConsolePowerMgmt", "Alcancesó neste caminho"]]);
  expect(asked(w)).toEqual([{ subject: "ana@pve!deploy", path: "/vms/100" }]);
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: nothing in effect says so, on every path and on one, and a wrong path is not asked", async () => {
  const w = linux();
  const bruno = await detail(mount(at("users", "bruno@pve"), w), "bruno@pve");
  await click(bruno, SEE);
  await bruno.findByText("Nada vale para bruno@pve.", undefined, SLOW);
  const field = bruno.getByLabelText("Caminho (opcional)");
  type(field, "vms 100");
  await click(bruno, SEE);
  expect([field.getAttribute("aria-invalid"), describedBy(field).startsWith("Comece com /")]).toEqual(["true", true]);
  expect(asked(w).length).toBe(1);
  type(field, "/nodes/pve1");
  await click(bruno, SEE);
  await bruno.findByText("Nada vale para bruno@pve em /nodes/pve1.", undefined, SLOW);
  expect(asked(w).at(-1)).toEqual({ subject: "bruno@pve", path: "/nodes/pve1" });
});

// SPECSFY: SPEC-0101 AC-018 US-003 FR-007
test("AC-018: a failure of what is in effect is tried again, the lack of permission says which one, and a group has none", async () => {
  const w = linux({ proxmoxAccessError: { permissions: { status: 502, code: "proxmox_error", details: { kind: "timeout" } } } });
  const ui = mount(at("users", "ana@pve"), w);
  const ana = await detail(ui, "ana@pve");
  await click(ana, SEE);
  await ana.findByText("O servidor demorou demais para responder.", undefined, SLOW);
  w.proxmoxAccessError = { permissions: { status: 502, code: "proxmox_error", details: { kind: "forbidden" } } };
  await click(ana, "Tentar de novo");
  await ana.findByText(/precisa de Sys\.Audit em \/access/, undefined, SLOW);
  w.proxmoxAccessError = {};
  await click(ana, "Tentar de novo");
  expect((await held(ana)).length).toBe(3);
  reset();
  const group = await detail(mount(at("groups", "operadores"), linux()), "operadores");
  expect(gone(group.queryByText(EFFECTIVE))).toBe(true);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007 NFR-002
test("AC-019: a new user with a password uses its own route, no operation has the password and the field is empty after the send", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/access", w);
  const form = await openCreate(ui, "Novo usuário");
  // The realm of the system keeps no password in Proxmox.
  type(form.getByLabelText("Realm"), "pam");
  expect(gone(form.queryByLabelText("Senha"))).toBe(true);
  type(form.getByLabelText("Realm"), "pve");
  const field = form.getByLabelText("Senha");
  expect([field.getAttribute("type"), field.getAttribute("autocomplete"), valueOf(field)]).toEqual(["password", "new-password", ""]);
  type(form.getByLabelText("Usuário"), "davi");
  type(form.getByLabelText("E-mail"), "davi@exemplo.com");
  type(field, PASSWORD);
  fireEvent.click(form.getByRole("switch", { name: "operadores" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Criar davi@pve");
  await plan.findByText("senha definida", undefined, SLOW);
  expect([fact(plan, "Grupos"), fact(plan, "Validade")]).toEqual(["operadores", "sem validade"]);
  expect(plan.getByText(/proxmox access user create davi@pve/).textContent).toContain("--password-stdin");
  const sent = { userid: "davi@pve", email: "davi@exemplo.com", groups: ["operadores"], password: PASSWORD };
  expect(created(w, "users")).toEqual([{ ...sent, dry_run: true }]);
  // Back to the form: the password is asked again.
  fireEvent.click(plan.getByRole("button", { name: "Cancelar" }));
  const again = await dialog("Novo usuário");
  expect([valueOf(again.getByLabelText("Usuário")), valueOf(again.getByLabelText("Senha"))]).toEqual(["davi", ""]);
  type(again.getByLabelText("Senha"), PASSWORD);
  await click(again, "Ver o plano");
  const before = reads(w, "users");
  await click(await dialog("Criar davi@pve"), "Confirmar");
  const done = await dialog("Criar davi@pve");
  await done.findByText("O usuário davi@pve foi criado.", undefined, SLOW);
  expect(created(w, "users").at(-1)).toEqual(sent);
  expect(posts(w)).toEqual([]);
  expect([browserLeftovers(), location.href].some((text) => text.includes(PASSWORD))).toBe(false);
  await click(done, "Fechar");
  await waitFor(() => expect(reads(w, "users") > before).toBe(true), SLOW);
});

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007 NFR-002
test("AC-019: the secret of a token shows once, goes away with the dialog and is in no other call", async () => {
  const w = linux();
  const ui = mount(at("tokens"), w);
  const form = await openCreate(ui, "Novo token");
  type(form.getByLabelText("Usuário"), "ana@pve");
  type(form.getByLabelText("Nome"), "ci");
  await click(form, "Ver o plano");
  await click(await dialog("Criar ana@pve!ci"), "Confirmar");
  const done = await dialog("Criar ana@pve!ci");
  const secret = await done.findByText(PVE_TOKEN_SECRET, undefined, SLOW);
  expect([secret.closest("[role=status]") !== null, secret.className.includes("font-mono")]).toEqual([true, true]);
  done.getByRole("button", { name: "Copiar" });
  done.getByText(/não será mostrado de novo/);
  done.getByText(/ainda não pode nada/);
  expect(created(w, "tokens")).toEqual([{ userid: "ana@pve", name: "ci", dry_run: true }, { userid: "ana@pve", name: "ci" }]);
  // The next step comes with the token filled in.
  await click(done, "Dar permissão");
  const grant = await dialog("Dar permissão");
  await waitFor(() => expect(gone(grant.queryByLabelText("Token"))).toBe(false), SLOW);
  expect(valueOf(grant.getByLabelText("Token"))).toBe("ana@pve!ci");
  expect([browserLeftovers(), location.href, JSON.stringify(w.calls)].some((text) => text.includes(PVE_TOKEN_SECRET))).toBe(false);
});

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007 NFR-002
test("AC-019: a token saved as a connection has no secret to show", async () => {
  const w = linux();
  const ui = mount(at("tokens"), w);
  const form = await openCreate(ui, "Novo token");
  type(form.getByLabelText("Usuário"), "root@pam");
  type(form.getByLabelText("Nome"), "backup");
  fireEvent.click(form.getByRole("switch", { name: "Privilégios separados" }));
  fireEvent.click(form.getByRole("switch", { name: "Guardar como conexão" }));
  type(form.getByLabelText("Nome da conexão"), "casa-backup");
  await click(form, "Ver o plano");
  const plan = await dialog("Criar root@pam!backup");
  await plan.findByText(/tem todos os privilégios de root@pam/, undefined, SLOW);
  await click(plan, "Confirmar");
  await plan.findByText("A conexão casa-backup foi criada com este token.", undefined, SLOW);
  expect(created(w, "tokens").at(-1)).toEqual({ userid: "root@pam", name: "backup", privsep: false, save_connection: "casa-backup" });
  expect([gone(plan.queryByText(PVE_TOKEN_SECRET)), gone(plan.queryByRole("button", { name: "Dar permissão" }))]).toEqual([true, true]);
});

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007 NFR-002
test("AC-019: a permission is given with the path, the role with its privileges and who gets it", async () => {
  const w = linux();
  const ui = mount(at("permissions"), w);
  const form = await openCreate(ui, "Dar permissão");
  const path = form.getByLabelText("Caminho") as HTMLInputElement;
  expect([...document.getElementById(path.getAttribute("list")!)!.querySelectorAll("option")].map((option) => option.value)).toEqual(expect.arrayContaining(["/", "/vms", "/vms/100", "/storage/local", "/nodes/pve1"]));
  type(path, "/vms/101");
  type(form.getByLabelText("Papel"), "PVEDatastoreUser");
  expect(fact(form, "Datastore")).toBe("AllocateSpaceAudit");
  fireEvent.click(form.getByRole("radio", { name: /^Grupo/ }));
  type(form.getByLabelText("Grupo"), "auditores");
  fireEvent.click(form.getByRole("switch", { name: "Propagar" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Dar permissão a auditores");
  await plan.findByText("O que este papel permite", undefined, SLOW);
  expect([fact(plan, "Caminho"), fact(plan, "Grupo"), fact(plan, "Propaga"), fact(plan, "Datastore")]).toEqual(["/vms/101", "auditores", "não", "AllocateSpaceAudit"]);
  await click(plan, "Confirmar");
  await plan.findByText("auditores tem o papel PVEDatastoreUser em /vms/101.", undefined, SLOW);
  expect(runs(w)).toEqual([run("acl grant", [], { path: "/vms/101", role: "PVEDatastoreUser", group: "auditores", "no-propagate": true })]);
});

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007 NFR-002
test("AC-019: an edit sends only what changed, has no password and shows the present and the new", async () => {
  const w = linux();
  const ui = mount(at("users", "ana@pve"), w);
  const form = await openEdit(ui, "ana@pve");
  expect([disabled(form.getByRole("button", { name: "Atualizar" })), gone(form.queryByLabelText("Senha"))]).toEqual([true, true]);
  form.getByText("pveum passwd ana@pve");
  type(form.getByLabelText("E-mail"), "");
  fireEvent.click(form.getByRole("switch", { name: "auditores" }));
  fireEvent.click(form.getByRole("switch", { name: "Sem validade" }));
  await click(form, "Atualizar");
  const plan = await dialog("Alterar ana@pve");
  const table = within(await plan.findByRole("table", undefined, SLOW));
  expect(table.getAllByRole("row").slice(1).map((line) => [...(line as HTMLTableRowElement).cells].map((cell) => cell.textContent))).toEqual([
    ["E-mail", "ana@exemplo.com", "vazio"],
    ["Grupos", "operadores", "auditores, operadores"],
    ["Validade", "30/06/2099", "sem validade"],
  ]);
  await click(plan, "Confirmar");
  await plan.findByText("O usuário ana@pve foi alterado.", undefined, SLOW);
  expect(runs(w)).toEqual([run("user set", ["ana@pve"], { email: "", groups: "auditores,operadores", expire: "never" })]);
});

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007
test("AC-019: groups, roles, tokens and permissions are created and changed by their commands", async () => {
  const w = linux();
  let ui = mount(at("groups"), w);
  const group = await openCreate(ui, "Novo grupo");
  type(group.getByLabelText("Nome"), "suporte");
  await click(group, "Ver o plano");
  await click(await dialog("Criar suporte"), "Confirmar");
  await (await dialog("Criar suporte")).findByText("O grupo suporte foi criado.", undefined, SLOW);
  reset();

  ui = mount(at("roles"), w);
  const role = await openCreate(ui, "Novo papel");
  type(role.getByLabelText("Nome"), "Ligar");
  const vm = within(role.getByRole("group", { name: "VM" }));
  fireEvent.click(vm.getByRole("switch", { name: "VM.Audit" }));
  fireEvent.click(vm.getByRole("switch", { name: "VM.PowerMgmt" }));
  vm.getByText("2 de 17");
  await click(role, "Ver o plano");
  await click(await dialog("Criar Ligar"), "Confirmar");
  await (await dialog("Criar Ligar")).findByText("O papel Ligar foi criado.", undefined, SLOW);
  reset();

  ui = mount(at("tokens", "carla@pam!relatorio"), w);
  const token = await openEdit(ui, "carla@pam!relatorio");
  fireEvent.click(token.getByRole("switch", { name: "Privilégios separados" }));
  await click(token, "Atualizar");
  await click(await dialog("Alterar carla@pam!relatorio"), "Confirmar");
  await (await dialog("Alterar carla@pam!relatorio")).findByText("O token carla@pam!relatorio foi alterado.", undefined, SLOW);
  reset();

  ui = mount(at("permissions", "/vms/100 user ana@pve PVEVMAdmin"), w);
  const permission = await openEdit(ui, "/vms/100");
  fireEvent.click(permission.getByRole("switch", { name: "Propagar" }));
  await click(permission, "Atualizar");
  await click(await dialog("Alterar /vms/100"), "Confirmar");
  await (await dialog("Alterar /vms/100")).findByText("ana@pve tem o papel PVEVMAdmin em /vms/100.", undefined, SLOW);
  expect(runs(w)).toEqual([
    run("group create", ["suporte"]),
    run("role create", ["Ligar"], { privs: "VM.Audit,VM.PowerMgmt" }),
    run("token set", ["carla@pam", "relatorio"], { privsep: true }),
    run("acl grant", [], { path: "/vms/100", role: "PVEVMAdmin", user: "ana@pve", "no-propagate": true }),
  ]);
}, 30000);

// SPECSFY: SPEC-0101 AC-019 US-003 FR-007
test("AC-019: a removal says what goes along before it is sent", async () => {
  const w = linux();
  const ui = mount(at("users", "ana@pve"), w);
  await click(await detail(ui, "ana@pve"), "Remover");
  const plan = await dialog("Remover ana@pve");
  await plan.findByText("O que usa os tokens de API dele para de funcionar: ana@pve!deploy.", undefined, SLOW);
  expect(plan.getByRole("list", { name: "Permissões que saem junto" }).textContent).toContain("/vms/100");
  expect(runs(w)).toEqual([]);
  await click(plan, "Confirmar remoção");
  await plan.findByText("O usuário ana@pve foi removido.", undefined, SLOW);
  expect(runs(w)).toEqual([run("user remove", ["ana@pve"])]);
});

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: the user and the token of the connection, and root@pam, are not removed, and say why", async () => {
  let ui = mount(at("users", "root@pam"), linux());
  const remove = async (id: string) => (await detail(ui, id)).getByRole("button", { name: "Remover" });
  let button = await remove("root@pam");
  expect([disabled(button), describedBy(button)]).toEqual([true, "Esta conexão usa este usuário, que por isso não pode ser removido."]);
  reset();
  ui = mount(at("tokens", "root@pam!setupvibe"), linux());
  button = await remove("root@pam!setupvibe");
  expect([disabled(button), describedBy(button)]).toEqual([true, "Esta conexão usa este token, que por isso não pode ser removido."]);
  reset();
  const base = proxmoxAccess();
  ui = mount(at("users", "root@pam"), linux({}, { ...base, users: base.users.map((user) => ({ ...user, self: false })) }));
  button = await remove("root@pam");
  expect([disabled(button), describedBy(button)]).toEqual([true, "root@pam administra o Proxmox e não pode ser removido."]);
});

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007 NFR-003
test("AC-020: the roles of Proxmox have no edit or removal, and one in use says where", async () => {
  let ui = mount(at("roles", "PVEVMUser"), linux());
  const builtin = await detail(ui, "PVEVMUser");
  builtin.getByText("Este papel vem com o Proxmox e não muda.");
  expect([gone(builtin.queryByRole("button", { name: "Editar" })), gone(builtin.queryByRole("button", { name: "Remover" }))]).toEqual([true, true]);
  reset();
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 2, message: "SetupVibe is not removed: it is in use on / (root@pam!setupvibe), /vms/100 (ana@pve). Take these permissions first, with `proxmox access acl revoke`." } };
  ui = mount(at("roles", "SetupVibe"), w);
  await click(await detail(ui, "SetupVibe"), "Remover");
  const refused = await dialog("Remover SetupVibe");
  await refused.findByText("O papel SetupVibe está em uso. Tire antes estas permissões:", undefined, SLOW);
  expect(refused.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["/ (root@pam!setupvibe)", "/vms/100 (ana@pve)"]);
  expect(gone(refused.queryByRole("button", { name: "Confirmar remoção" }))).toBe(true);
});

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: taking a permission of the connection waits for one more confirmation, which goes in the command", async () => {
  const w = linux();
  const ui = mount(at("permissions", "/vms token root@pam!setupvibe PVEVMAdmin"), w);
  await click(await detail(ui, "/vms"), "Tirar permissão");
  const plan = await dialog("Tirar permissão de root@pam!setupvibe");
  const toggle = await plan.findByRole("switch", { name: "Sei que o SetupVibe pode perder o acesso a este servidor" }, SLOW);
  plan.getByText(/Sem a confirmação abaixo, esta mudança é recusada/);
  expect(disabled(plan.getByRole("button", { name: "Confirmar remoção" }))).toBe(true);
  fireEvent.click(toggle);
  await click(plan, "Confirmar remoção");
  await plan.findByText("root@pam!setupvibe não tem mais o papel PVEVMAdmin em /vms.", undefined, SLOW);
  expect(runs(w)).toEqual([run("acl revoke", [], { path: "/vms", role: "PVEVMAdmin", token: "root@pam!setupvibe", "allow-self": true })]);
});

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a role that reaches the connection asks the same confirmation when it loses a privilege", async () => {
  const w = linux();
  const ui = mount(at("roles", "SetupVibe"), w);
  const form = await openEdit(ui, "SetupVibe");
  fireEvent.click(form.getByRole("switch", { name: "VM.Snapshot" }));
  fireEvent.click(form.getByRole("switch", { name: "VM.Console" }));
  await click(form, "Atualizar");
  const plan = await dialog("Alterar SetupVibe");
  fireEvent.click(await plan.findByRole("switch", { name: /^Sei que o SetupVibe/ }, SLOW));
  await click(plan, "Confirmar");
  await plan.findByText("O papel SetupVibe foi alterado.", undefined, SLOW);
  expect(runs(w)).toEqual([run("role set", ["SetupVibe"], { "add-privs": "VM.Console", "remove-privs": "VM.Snapshot", "allow-self": true })]);
});

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007
test("AC-020: empty, failed with another try, without permission and partial each say so", async () => {
  let ui = mount("/proxmox/casa/access", linux({}, proxmoxAccessEmpty()));
  await (await section(ui)).findByText("Nenhum usuário", undefined, SLOW);
  reset();

  const w = linux({ proxmoxAccessError: { users: { status: 502, code: "proxmox_error", details: { kind: "timeout" } } } });
  ui = mount("/proxmox/casa/access", w);
  const failed = await section(ui);
  await failed.findByText("O servidor demorou demais para responder.", undefined, SLOW);
  w.proxmoxAccessError = {};
  fireEvent.click(failed.getByRole("button", { name: "Tentar de novo" }));
  await grid(ui, "Usuários");
  reset();

  ui = mount(at("permissions"), linux({ proxmoxAccessError: { acl: { status: 502, code: "proxmox_error", details: { kind: "forbidden" } } } }));
  await (await section(ui)).findByText(/Sys\.Audit em \/access/, undefined, SLOW);
  reset();

  ui = mount("/proxmox/casa/access", linux({}, proxmoxAccess({ complete: false })));
  await (await section(ui)).findByText(/A lista pode estar incompleta/, undefined, SLOW);
  expect(cells(await grid(ui, "Usuários"), "bruno@pve")[4]).toBe("desligado");
  expect(cells(await grid(ui, "Usuários"), "carla@pam")[5]).toBe("venceu em 30/11/2025");
});

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007 NFR-002
test("AC-020: a wrong value says so on its field, and so does what the service refuses, without the password", async () => {
  const w = linux({ onAccessCreate: () => ({ status: 409, code: "conflict", message: "ana@pve already exists: change it instead.", details: { field: "userid" } }) });
  const form = await openCreate(mount("/proxmox/casa/access", w), "Novo usuário");
  type(form.getByLabelText("Realm"), "pve");
  const name = form.getByLabelText("Usuário");
  type(name, "com espaço");
  fireEvent.blur(name);
  expect([name.getAttribute("aria-invalid"), describedBy(name).includes("sem espaço")]).toEqual(["true", true]);
  const password = form.getByLabelText("Senha");
  type(password, "curta");
  fireEvent.blur(password);
  expect(describedBy(password)).toContain("de 8 a 64 caracteres");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(name, "ana");
  type(password, PASSWORD);
  await click(form, "Ver o plano");
  await waitFor(() => expect(document.querySelector("dialog[open] h2")?.textContent === "Novo usuário" && document.querySelector("dialog[open] [aria-invalid=true]") !== null).toBe(true), SLOW);
  const again = await dialog("Novo usuário");
  expect(describedBy(again.getByLabelText("Usuário"))).toBe("ana@pve already exists: change it instead.");
  expect(valueOf(again.getByLabelText("Senha"))).toBe("");
});

// SPECSFY: SPEC-0101 AC-020 US-003 FR-007
test("AC-020: nothing to change and a failure of Proxmox have their own answer", async () => {
  const w = linux();
  w.ops.planPayload = { groupid: "auditores", changes: [], warning: null };
  const ui = mount(at("groups", "auditores"), w);
  let form = await openEdit(ui, "auditores");
  type(form.getByLabelText("Comentário"), "Outro");
  await click(form, "Atualizar");
  const nothing = await dialog("Alterar auditores");
  await nothing.findByText("Nada a mudar: já está assim no Proxmox.", undefined, SLOW);
  await click(nothing, "Fechar");
  form = await dialog("Editar auditores");
  w.ops.planPayload = { groupid: "auditores", changes: [{ field: "comment", current: "Só leitura", next: "Outro" }], warning: null };
  w.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "Proxmox refused: 500 lock timeout." } } };
  await click(form, "Atualizar");
  const plan = await dialog("Alterar auditores");
  await click(plan, "Confirmar");
  await plan.findByText("Proxmox refused: 500 lock timeout.", undefined, SLOW);
  await click(plan, "Fechar");
  expect(valueOf((await dialog("Editar auditores")).getByLabelText("Comentário"))).toBe("Outro");
});
