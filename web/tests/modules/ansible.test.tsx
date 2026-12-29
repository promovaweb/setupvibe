/** The Ansible module on the web (spec 0109, US-002 and US-003): the projects, and the machines, secrets, keys and checks of one, with the states and the protections of each action. */
import { afterEach, expect, test } from "bun:test";
import type { OperationStatus } from "../../src/lib/types.ts";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { ANSIBLE_INSTALL, ansibleInfra, ansibleSample, ansibleWithKey, type AnsibleSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const PAGE = "/ansible/infra/producao/machines";
const API = "/api/v1/ansible/projects/infra";
/** What is typed in the hidden fields: it can only be in the body of its own route. */
const TYPED = "Um-valor-que-ninguem-ve-93";

const realMatchMedia = globalThis.matchMedia;
function phone() {
  const fake = (query: string) => ({ matches: /max-width/.test(query), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).matchMedia = fake;
  (window as any).matchMedia = fake;
}
afterEach(() => {
  reset();
  (globalThis as any).matchMedia = realMatchMedia;
  (window as any).matchMedia = realMatchMedia;
});

type Scope = ReturnType<typeof within>;
const server = (sample: AnsibleSample = ansibleSample(), overrides: Partial<World> = {}) => world({ edition: "server", ansible: sample, ...overrides });
const at = (tab: string, env = "producao") => `/ansible/infra/${env}/${tab}`;
const operations = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const plans = (w: World) => operations(w).filter((body) => body.dry_run);
const runs = (w: World) => operations(w).filter((body) => body.confirm).map(({ command, args, options }) => ({ command: command.join(" "), args, options }));
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const here = () => location.pathname + location.search;
const absent = (scope: Scope, role: string, name: string | RegExp) => scope.queryByRole(role as "button", { name }) === null;
const grid = async (ui: Scope, name: string) => within(await ui.findByRole("grid", { name }, SLOW));
const headers = (table: Scope) => table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent);
const cells = (table: Scope, id: string) => [...(table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === id) as HTMLTableRowElement).cells].map((cell) => cell.textContent);
const openDialog = (title: string) => {
  const open = [...document.querySelectorAll<HTMLElement>("dialog[open]")].at(-1);
  return open?.querySelector("h2")?.textContent === title ? open : undefined;
};
const dialog = async (title: string) => {
  await waitFor(() => expect(openDialog(title) !== undefined).toBe(true), SLOW);
  return within(openDialog(title)!);
};
const click = async (scope: Scope, name: string | RegExp) => {
  await scope.findByRole("button", { name }, SLOW);
  await waitFor(() => expect(disabled(scope.getByRole("button", { name }))).toBe(false), SLOW);
  fireEvent.click(scope.getByRole("button", { name }));
};
const pick = async (scope: Scope, name: string, item: string) => {
  await click(scope, name);
  fireEvent.click(await scope.findByRole("menuitem", { name: item }, SLOW));
};
/** The typed value is in no operation, in no address, in nothing the page shows or keeps, and in no field. */
const nowhere = (w: World, value = TYPED) => {
  expect(JSON.stringify(operations(w)).includes(value)).toBe(false);
  expect(browserLeftovers().includes(value)).toBe(false);
  expect(w.calls.some((call) => `${call.path}?${call.query}`.includes(value))).toBe(false);
  expect([...document.querySelectorAll("input")].some((input) => input.value.includes(value))).toBe(false);
};

/* ------------------------------------------------------------------ AC-024 */

// SPECSFY: SPEC-0109 AC-024 US-003 FR-002 FR-010
test("AC-024: the projects come in a table with ID, path, environments and the state of the keys, and the row is a link", async () => {
  const ui = mount("/ansible", server());
  const table = await grid(ui, "Projetos do Ansible");
  expect(headers(table).slice(0, 4)).toEqual(["ID", "Caminho", "Ambientes", "Chaves"]);
  await waitFor(() => expect(cells(table, "infra")[3]).toBe("Abrem os segredos"), SLOW);
  expect(cells(table, "infra").slice(0, 3)).toEqual(["infra", "/home/ana/projetos/infra", "producaohomologacao"]);
  expect([cells(table, "loja")[3], cells(table, "antigo")[3]]).toEqual(["Sem chave", "Pasta não encontrada"]);
  const link = table.getByRole("link", { name: "infra" });
  expect(link.getAttribute("href")).toBe("/ansible/infra");
  fireEvent.click(link);
  await ui.findByRole("heading", { level: 1, name: "infra" }, SLOW);
  await waitFor(() => expect(here()).toBe(PAGE), SLOW);
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-010
test("AC-024: the tab and the environment stay in the address", async () => {
  const ui = mount(PAGE, server());
  await grid(ui, "Máquinas de producao");
  expect(ui.getAllByRole("tab").map((tab: HTMLElement) => tab.textContent)).toEqual(["Máquinas", "Segredos", "Chaves", "Diagnóstico", "Playbooks", "Histórico", "Ferramentas"]);
  type(ui.getByRole("combobox", { name: "Ambiente" }), "homologacao");
  await grid(ui, "Máquinas de homologacao");
  fireEvent.click(ui.getByRole("tab", { name: "Segredos" }));
  await grid(ui, "Segredos de homologacao");
  expect(here()).toBe("/ansible/infra/homologacao/secrets");
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-002 FR-010
test("AC-024: the groups come as a tree that filters the machines, and a machine opens with where each variable comes from", async () => {
  const ui = mount(PAGE, server());
  const table = await grid(ui, "Máquinas de producao");
  expect(headers(table).slice(0, 5)).toEqual(["ID", "Endereço", "Usuário", "Porta", "Grupos"]);
  expect(cells(table, "web-02").slice(0, 5)).toEqual(["web-02", "10.0.0.12", "deploy", "2222", "appweb"]);
  const tree = within(ui.getByRole("navigation", { name: "Grupos de producao" }));
  fireEvent.click(tree.getByRole("button", { name: /^app/ }));
  await waitFor(() => expect(table.queryByRole("link", { name: "vps-01" }) === null).toBe(true), SLOW);
  expect([here(), tree.getByRole("button", { name: /^app/ }).getAttribute("aria-pressed")]).toEqual([PAGE, "true"]);
  fireEvent.click(table.getByRole("link", { name: "web-01" }));
  await ui.findByRole("heading", { level: 1, name: "web-01" }, SLOW);
  await ui.findByText("inventory/producao/group_vars/web/vars.yml:3", {}, SLOW);
  expect(here()).toBe(`${PAGE}/web-01`);
  expect(ui.getAllByText("segredo").length).toBe(1);
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-003 NFR-003
test("AC-024: a new machine shows the difference of the file, tied to that plan, before it is confirmed", async () => {
  const w = server();
  const ui = mount(PAGE, w);
  await click(ui, "Nova máquina");
  const form = await dialog("Nova máquina");
  type(form.getByLabelText("Nome"), "web-03");
  type(form.getByLabelText("Endereço"), "10.0.0.13");
  fireEvent.click(form.getByRole("switch", { name: "web" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Nova máquina");
  const change = await plan.findByRole("region", { name: "Diferença em inventory/producao/hosts.yml" }, SLOW);
  expect(change.textContent!.includes("+        web-03:")).toBe(true);
  expect(runs(w)).toEqual([]);
  await click(plan, "Confirmar");
  await plan.findByText("A máquina web-03 está no inventário.", {}, SLOW);
  expect(runs(w)).toEqual([{ command: "ansible host add", args: ["web-03"], options: { project: "infra", env: "producao", address: "10.0.0.13", group: "web", expect: "digest-1" } }]);
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-003 NFR-003
test("AC-024: changing a machine opens with the present values and sends only what changed", async () => {
  const w = server();
  const ui = mount(PAGE, w);
  await grid(ui, "Máquinas de producao");
  await pick(ui, "Ações de web-01", "Editar");
  const form = await dialog("Editar web-01");
  expect((form.getByLabelText("Endereço") as HTMLInputElement).value).toBe("10.0.0.11");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(form.getByLabelText("Porta"), "2200");
  await click(form, "Ver o plano");
  await click(await dialog("Editar web-01"), "Confirmar");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]).toEqual({ command: "ansible host set", args: ["web-01"], options: { project: "infra", env: "producao", port: "2200", expect: "digest-1" } });
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-010
test("AC-024: testing the connection shows the result of each machine, and a partial failure says what to do", async () => {
  const w = server();
  w.ops.hold = true;
  const ui = mount(PAGE, w);
  await click(ui, "Testar conexão");
  const box = await dialog("Testar conexão em producao");
  await click(box, "Testar");
  await box.findByText("Em execução", {}, SLOW);
  w.ops.hold = false;
  await box.findByText("2 de 4 máquinas responderam", {}, SLOW);
  const result = within(box.getByRole("list", { name: "Resultado por máquina" }));
  const line = (name: string) => within(result.getByText(name).closest("li")!);
  line("web-01").getByText("Respondeu");
  line("db-01").getByText("Não respondeu");
  line("db-01").getByText(/Confira se ela está ligada/);
  line("web-02").getByText("Acesso recusado");
  expect(runs(w)).toEqual([{ command: "ansible ping", args: [], options: { project: "infra", env: "producao" } }]);
  // The list keeps the result, also after a machine is opened and left.
  await click(box, "Fechar");
  const row = () => cells(within(ui.getByRole("grid", { name: "Máquinas de producao" })), "db-01");
  await waitFor(() => expect(row()[5]).toBe("Não respondeu"), SLOW);
  fireEvent.click(ui.getByRole("link", { name: "db-01" }));
  await ui.findByRole("heading", { level: 1, name: "db-01" }, SLOW);
  fireEvent.click(ui.getByRole("link", { name: "Voltar" }));
  await grid(ui, "Máquinas de producao");
  expect(row()[5]).toBe("Não respondeu");
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-003 FR-010
test("AC-024: a variable whose name looks like a secret goes to the form of the secret with the name filled in", async () => {
  const w = server();
  const ui = mount(`${PAGE}/web-01`, w);
  await click(ui, "Nova variável");
  const form = await dialog("Nova variável");
  type(form.getByLabelText("Nome"), "redis_password");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  await click(form, "Guardar como segredo");
  const secret = await dialog("Novo segredo");
  expect((secret.getByLabelText("Nome") as HTMLInputElement).value).toBe("redis_password");
  expect((secret.getByLabelText("Vale para") as HTMLSelectElement).value).toBe("host:web-01");
  expect(operations(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-010
test("AC-024: a folder is registered with the plan first, and removing a project says that the folder stays", async () => {
  const w = server();
  const ui = mount("/ansible", w);
  await grid(ui, "Projetos do Ansible");
  await click(ui, "Adicionar projeto");
  const form = await dialog("Adicionar projeto");
  type(form.getByLabelText("Pasta"), "projetos/site");
  fireEvent.blur(form.getByLabelText("Pasta"));
  form.getByText(/comece com \/ ou ~\//);
  type(form.getByLabelText("Pasta"), "~/projetos/site");
  await click(form, "Ver o plano");
  await click(await dialog("Adicionar projeto"), "Confirmar");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]).toEqual({ command: "ansible project add", args: ["~/projetos/site"], options: {} });
  await click(await dialog("Adicionar projeto"), "Fechar");
  await pick(ui, "Ações de loja", "Tirar da lista");
  await (await dialog("Tirar loja da lista")).findByText(/A pasta e os arquivos continuam/, {}, SLOW);
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-010
test("AC-024: an edition without Ansible does not have the module, and one with it does", async () => {
  const none = mount("/ansible", server(ansibleSample(), { edition: "windows" }));
  await none.findByRole("heading", { level: 1 }, SLOW);
  expect(none.queryByRole("link", { name: /^Ansible/ }) === null).toBe(true);
  expect(none.queryByRole("grid") === null).toBe(true);
  reset();
  const ui = mount("/", server());
  const link = await ui.findByRole("link", { name: /^Ansible/ }, SLOW);
  expect(link.getAttribute("href")).toBe("/ansible");
}, LONG);

// SPECSFY: SPEC-0109 AC-024 US-003 FR-010
test("AC-024: on a phone the tree of groups is a select and the tables are cards", async () => {
  phone();
  const ui = mount(PAGE, server());
  await ui.findByRole("list", { name: "Máquinas de producao" }, SLOW);
  expect(ui.queryByRole("grid") === null).toBe(true);
  type(ui.getByLabelText("Grupo"), "staycloud");
  await waitFor(() => expect(within(ui.getByRole("list", { name: "Máquinas de producao" })).getAllByRole("listitem").length).toBe(1), SLOW);
}, LONG);

/* ------------------------------------------------------------------ AC-025 */

// SPECSFY: SPEC-0109 AC-025 US-002 FR-006 FR-010
test("AC-025: each secret shows its scope, where it is used and where it is missing, without the value", async () => {
  const ui = mount(at("secrets"), server());
  const table = await grid(ui, "Segredos de producao");
  expect(headers(table).slice(0, 4)).toEqual(["ID", "Vale para", "Usado em", "Falta em"]);
  expect(cells(table, "all/api_token").slice(1, 4)).toEqual(["Todas as máquinas", "Nenhum lugar", "homologacao"]);
  expect(cells(table, "web/db_password").slice(1, 3)).toEqual(["Grupo web", "2 lugares"]);
  const summary = within(ui.getByRole("region", { name: "Resumo dos segredos" }));
  await waitFor(() => expect(summary.getAllByRole("definition").map((cell: HTMLElement) => cell.textContent)).toEqual(["3", "1", "2"]), SLOW);
}, LONG);

// SPECSFY: SPEC-0109 AC-025 US-002 FR-006 NFR-002
test("AC-025: a typed value goes by its own route after the plan, and is nowhere else", async () => {
  const w = server();
  const ui = mount(at("secrets"), w);
  await click(ui, "Novo segredo");
  const form = await dialog("Novo segredo");
  type(form.getByLabelText("Nome"), "smtp_key");
  fireEvent.click(form.getByRole("radio", { name: /^Digitar o valor/ }));
  const field = form.getByLabelText("Valor do segredo") as HTMLInputElement;
  expect([field.type, field.autocomplete]).toEqual(["password", "new-password"]);
  type(field, TYPED);
  await click(form, "Ver o plano");
  const plan = await dialog("Novo segredo");
  await plan.findByRole("region", { name: "Diferença em inventory/producao/group_vars/all/vault.yml" }, SLOW);
  nowhere(w);
  const route = `${API}/secrets/smtp_key`;
  expect(callsTo(w, "PUT", route).map((call) => call.body)).toEqual([{ env: "producao", dry_run: true }]);
  await click(plan, "Confirmar");
  await plan.findByText("O segredo smtp_key está guardado.", {}, SLOW);
  expect(callsTo(w, "PUT", route)[1]!.body).toEqual({ env: "producao", expect: "digest-1", value: TYPED });
  plan.getByText(/setupvibe server ansible secret show smtp_key --project infra --env producao --reveal/);
  nowhere(w);
  expect(operations(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0109 AC-025 US-002 FR-006 NFR-002
test("AC-025: a refused value empties the field and says why without repeating it", async () => {
  const w = server(ansibleSample({ refuse: (_method, _path, body) => (body.value ? { status: 409, code: "credentials", message: "The key does not open the files.", details: { reason: "wrong-key" } } : undefined) }));
  const ui = mount(at("secrets"), w);
  await click(ui, "Novo segredo");
  const form = await dialog("Novo segredo");
  type(form.getByLabelText("Nome"), "smtp_key");
  fireEvent.click(form.getByRole("radio", { name: /^Digitar o valor/ }));
  type(form.getByLabelText("Valor do segredo"), TYPED);
  await click(form, "Ver o plano");
  await click(await dialog("Novo segredo"), "Confirmar");
  const refused = await dialog("Novo segredo");
  await refused.findByText("A chave guardada não abre os arquivos deste ambiente.", {}, SLOW);
  nowhere(w);
  await click(refused, "Voltar ao formulário");
  const again = await dialog("Novo segredo");
  expect((again.getByLabelText("Nome") as HTMLInputElement).value).toBe("smtp_key");
  expect((again.getByLabelText("Valor do segredo") as HTMLInputElement).value).toBe("");
}, LONG);

// SPECSFY: SPEC-0109 AC-025 US-002 FR-006 NFR-002
test("AC-025: generating a secret for sudo sends no value and shows none", async () => {
  const w = server();
  const ui = mount(at("secrets"), w);
  await click(ui, "Novo segredo");
  const form = await dialog("Novo segredo");
  fireEvent.click(form.getByRole("radio", { name: /^Sudo/ }));
  expect(form.queryByLabelText("Nome") === null).toBe(true);
  expect(form.queryByLabelText("Valor do segredo") === null).toBe(true);
  type(form.getByLabelText("Vale para"), "group:web");
  await click(form, "Ver o plano");
  const plan = await dialog("Novo segredo");
  await click(plan, "Confirmar");
  await plan.findByText("O segredo ansible_become_password está guardado.", {}, SLOW);
  expect(runs(w)).toEqual([{ command: "ansible secret generate", args: [], options: { as: "become", project: "infra", env: "producao", group: "web", length: "32", expect: "digest-1" } }]);
  expect(w.calls.some((call) => call.method === "PUT")).toBe(false);
}, LONG);

// SPECSFY: SPEC-0109 AC-025 US-002 FR-006
test("AC-025: the open values come with file and line, and Protect opens the plan", async () => {
  const w = server();
  const ui = mount(at("secrets"), w);
  const found = within(await ui.findByRole("list", { name: "Valores abertos nos arquivos" }, SLOW));
  found.getByText("inventory/producao/group_vars/all.yml:6");
  found.getByText("files/deploy.pem:1");
  expect(found.getAllByRole("button").length).toBe(1);
  await click(found, "Proteger smtp_password");
  const plan = await dialog("Proteger smtp_password");
  await plan.findByRole("region", { name: "Diferença em inventory/producao/group_vars/all.yml" }, SLOW);
  plan.getByText(/continua no histórico do Git/);
  await click(plan, "Confirmar");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]).toEqual({ command: "ansible secret protect", args: ["smtp_password"], options: { project: "infra", env: "producao", file: "inventory/producao/group_vars/all.yml", line: "6", expect: "digest-1" } });
}, LONG);

// SPECSFY: SPEC-0109 AC-025 US-002 US-003 FR-010
test("AC-025: an environment without a key offers to generate or to register one", async () => {
  const w = server();
  const ui = mount("/ansible/loja/producao/secrets", w);
  const note = within((await ui.findByText("Este ambiente ainda não tem chave", {}, SLOW)).closest("[data-empty]") as HTMLElement);
  expect(absent(ui, "button", "Novo segredo")).toBe(true);
  note.getByRole("button", { name: "Cadastrar chave" });
  await click(note, "Gerar chave");
  const box = await dialog("Gerar a chave de producao");
  await click(box, "Confirmar");
  await box.findByText("Guarde uma cópia desta chave agora", {}, SLOW);
  box.getByRole("button", { name: "Exportar cópia" });
  expect(runs(w)).toEqual([{ command: "ansible key generate", args: [], options: { project: "loja", env: "producao" } }]);
}, LONG);

// SPECSFY: SPEC-0109 AC-025 US-002 FR-006
test("AC-025: removing a secret in use lists the places and waits for one more confirmation", async () => {
  const w = server();
  const ui = mount(at("secrets"), w);
  await grid(ui, "Segredos de producao");
  await pick(ui, "Ações de db_password", "Remover");
  const plan = await dialog("Remover db_password");
  await plan.findByText("roles/postgres/templates/app.env.j2:7", {}, SLOW);
  const confirm = await plan.findByRole("button", { name: "Remover" }, SLOW);
  expect(disabled(confirm)).toBe(true);
  fireEvent.click(plan.getByRole("switch", { name: "Remover mesmo em uso" }));
  await click(plan, "Remover");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]!.options).toEqual({ project: "infra", env: "producao", group: "web", "allow-in-use": true, expect: "digest-1" });
}, LONG);

/* ------------------------------------------------------------------ AC-026 */

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010 NFR-001
test("AC-026: rotating the key asks for the name of the environment and says when no copy was ever made", async () => {
  const w = server();
  const ui = mount(at("keys", "homologacao"), w);
  const card = within(await ui.findByRole("region", { name: "homologacao" }, SLOW));
  await click(card, "Trocar chave");
  const box = await dialog("Trocar a chave de homologacao");
  await box.findByText(/nunca teve uma cópia/, {}, SLOW);
  box.getByRole("button", { name: "Exportar antes" });
  const confirm = await box.findByRole("button", { name: "Trocar chave" }, SLOW);
  expect(disabled(confirm)).toBe(true);
  type(box.getByLabelText("Digite homologacao para confirmar"), "producao");
  expect(disabled(confirm)).toBe(true);
  type(box.getByLabelText("Digite homologacao para confirmar"), "homologacao");
  await click(box, "Trocar chave");
  await box.findByText("Guarde uma cópia desta chave agora", {}, SLOW);
  expect(runs(w)).toEqual([{ command: "ansible key rotate", args: [], options: { project: "infra", env: "homologacao", "confirm-name": "homologacao" } }]);
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010 NFR-001
test("AC-026: removing the key asks for the name of the environment and says how many files stop opening", async () => {
  const w = server();
  const ui = mount(at("keys"), w);
  const card = within(await ui.findByRole("region", { name: "producao" }, SLOW));
  await click(card, "Remover chave");
  const box = await dialog("Remover a chave de producao");
  await box.findByText(/3 arquivos deixam de abrir/, {}, SLOW);
  expect(box.queryByText(/nunca teve uma cópia/) === null).toBe(true);
  type(box.getByLabelText("Digite producao para confirmar"), "producao");
  await click(box, "Remover chave");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]).toEqual({ command: "ansible key remove", args: [], options: { project: "infra", env: "producao", "confirm-name": "producao" } });
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010 NFR-002
test("AC-026: a key that does not open the files is refused, and neither it nor the phrase of a copy stays anywhere", async () => {
  const w = server({ ...ansibleWithKey("producao", { state: "wrong", locked: ["inventory/producao/group_vars/web/vault.yml"] }), refuse: (_method, _path, body) => (body.key ? { status: 409, code: "credentials", details: { reason: "wrong-key" } } : undefined) });
  const ui = mount(at("keys"), w);
  const card = within(await ui.findByRole("region", { name: "producao" }, SLOW));
  card.getByText("Não abre os arquivos");
  card.getByText("inventory/producao/group_vars/web/vault.yml");
  await click(card, "Cadastrar chave");
  const form = await dialog("Cadastrar a chave de producao");
  type(form.getByLabelText("Chave do ambiente"), TYPED);
  await click(form, "Guardar chave");
  await form.findByText("Esta chave não abre os arquivos do ambiente. Nada mudou.", {}, SLOW);
  nowhere(w);
  await click(form, "Cancelar");
  await click(card, "Exportar cópia");
  const copy = await dialog("Exportar a chave de producao");
  type(copy.getByLabelText("Arquivo a criar"), "~/copias/infra.key");
  type(copy.getByLabelText("Frase da cópia"), TYPED);
  expect(disabled(copy.getByRole("button", { name: "Exportar cópia" }))).toBe(true);
  type(copy.getByLabelText("Repita a frase"), TYPED);
  await click(copy, "Exportar cópia");
  await copy.findByText("~/copias/infra.key", {}, SLOW);
  expect(callsTo(w, "POST", `${API}/keys/producao/export`).at(-1)!.body).toEqual({ path: "~/copias/infra.key", passphrase: TYPED });
  nowhere(w);
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010
test("AC-026: an environment whose key is missing offers to register it, not to generate another", async () => {
  const ui = mount(at("secrets"), server(ansibleWithKey("producao", { state: "missing", stored: false })));
  const note = within((await ui.findByText("Falta a chave deste ambiente", {}, SLOW)).closest("[data-empty]") as HTMLElement);
  note.getByRole("button", { name: "Cadastrar chave" });
  note.getByRole("button", { name: "Importar cópia" });
  expect(absent(note, "button", "Gerar chave")).toBe(true);
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010 NFR-003
test("AC-026: a file that changed outside refuses the change and offers to read again", async () => {
  const w = server();
  let digest = "digest-1";
  w.ops.planPayload = () => ({ digest });
  w.ops.onRun = () => {
    if (digest === "digest-1") w.ops.outcome = { status: "failed" as OperationStatus, exit_code: 3, result: { ok: false, error: { code: 3, message: "The files changed since the plan.", details: { reason: "changed" } } as any } };
  };
  const ui = mount(PAGE, w);
  await click(ui, "Novo grupo");
  const form = await dialog("Novo grupo");
  type(form.getByLabelText("Nome"), "cache");
  await click(form, "Ver o plano");
  const box = await dialog("Novo grupo");
  await click(box, "Confirmar");
  await box.findByText("O arquivo mudou por fora desde o plano. Nada foi gravado.", {}, SLOW);
  digest = "digest-2";
  await click(box, "Ler de novo");
  await click(box, "Confirmar");
  await box.findByText("O grupo cache está no inventário.", {}, SLOW);
  expect(runs(w).map((run) => run.options.expect)).toEqual(["digest-1", "digest-2"]);
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010
test("AC-026: without Ansible the page gives the command that installs it, and the secrets still open", async () => {
  const ui = mount(PAGE, server(ansibleSample({ installed: false })));
  await ui.findByText("O Ansible não está instalado nesta máquina", {}, SLOW);
  ui.getByText(ANSIBLE_INSTALL);
  ui.getByRole("button", { name: "Tentar de novo" });
  fireEvent.click(ui.getByRole("tab", { name: "Segredos" }));
  await grid(ui, "Segredos de producao");
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010
test("AC-026: a project whose folder is gone can be pointed to the new place or taken out of the list", async () => {
  const w = server();
  const ui = mount("/ansible/antigo", w);
  await ui.findByText("A pasta deste projeto não está mais lá", {}, SLOW);
  ui.getByRole("button", { name: "Tirar da lista" });
  await click(ui, "Apontar a nova pasta");
  const form = await dialog("Apontar a nova pasta de antigo");
  type(form.getByLabelText("Pasta"), "/srv/antigo");
  await click(form, "Ver o plano");
  await click(await dialog("Apontar a nova pasta de antigo"), "Confirmar");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]).toEqual({ command: "ansible project add", args: ["/srv/antigo"], options: { name: "antigo" } });
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010
test("AC-026: loading, empty, failure with retry and a refused plan each say so", async () => {
  const empty = mount("/ansible", server(ansibleSample({ projects: [] })));
  await empty.findByText("Nenhum projeto do Ansible ainda", {}, SLOW);
  reset();

  const failing = ansibleSample({ fails: { projects: { status: 500, code: "generic_error" } } });
  const failed = mount("/ansible", server(failing));
  await failed.findByText("Não foi possível ler os projetos.", {}, SLOW);
  failing.fails = undefined;
  await click(failed, "Tentar de novo");
  await grid(failed, "Projetos do Ansible");
  reset();

  const none = mount("/ansible/loja", server());
  await none.findByText("Nenhuma máquina neste ambiente", {}, SLOW);
  reset();

  const w = server();
  w.ops.refuse = { ok: false, error: { code: 2, message: "The group web already exists in producao." } };
  const ui = mount(PAGE, w);
  await click(ui, "Novo grupo");
  const form = await dialog("Novo grupo");
  type(form.getByLabelText("Nome"), "web2");
  await click(form, "Ver o plano");
  const refused = await dialog("Novo grupo");
  await refused.findByText("The group web already exists in producao.", {}, SLOW);
  expect(absent(refused, "button", "Confirmar")).toBe(true);
}, LONG);

// SPECSFY: SPEC-0109 AC-026 US-003 FR-010
test("AC-026: the diagnosis gives each problem with its solution, and the key without a copy leads to the keys", async () => {
  const w = server({ ...ansibleSample(), projects: [ansibleInfra()] });
  const ui = mount(at("doctor"), w);
  const checks = within(await ui.findByRole("list", { name: "Conferências de infra" }, SLOW));
  checks.getByText("Falta a coleção ansible.posix");
  checks.getByText("ansible-galaxy collection install ansible.posix");
  checks.getByText("A chave de homologacao não tem cópia");
  fireEvent.click(checks.getByRole("link", { name: "Abrir as chaves de homologacao" }));
  await ui.findByRole("tab", { name: "Chaves", selected: true }, SLOW);
  expect(here()).toBe("/ansible/infra/homologacao/keys");
  expect(plans(w)).toEqual([]);
}, LONG);
