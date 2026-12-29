/** The tools of Ansible on the web (spec 0113, US-006): Galaxy, the modules, the check and the templates, each with its own address. */
import { afterEach, expect, test } from "bun:test";
import { showTemplate, listTemplates } from "../../../shared/ansible/templates.ts";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { ANSIBLE_INSTALL, ansibleInfra, ansibleLintClean, ansibleSample, ansibleTemplates, LINT_INSTALL, type AnsibleSample } from "./fixtures.ts";

const SLOW = { timeout: 6000 };
const LONG = 30_000;
const PLACE = "/ansible/infra/producao";
const KEY = `ssh-ed25519 ${"A".repeat(68)} ana@casa`;
/** What a person could type by mistake: the page never repeats it. */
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
const server = (sample: AnsibleSample = ansibleSample()) => world({ edition: "server", ansible: sample });
const here = () => location.pathname + location.search;
const operations = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const confirmed = (w: World) => operations(w).filter((body) => body.confirm).map(({ command, args, options }) => ({ command: command.join(" "), args, options }));
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const main = () => within(document.querySelector<HTMLElement>("main")!);
/** A field of a template, by the name of its variable. */
const field = (name: string) => document.querySelector<HTMLInputElement>(`main [name="${name}"]`)!;
const grid = async (ui: Scope, name: string) => within(await ui.findByRole("grid", { name }, SLOW));
const rows = (table: Scope) => table.getAllByRole("row").slice(1).map((line: HTMLElement) => [...(line as HTMLTableRowElement).cells].map((cell) => cell.textContent ?? ""));
const dialog = async (title: string) => {
  const open = () => [...document.querySelectorAll<HTMLElement>("dialog[open]")].find((entry) => entry.querySelector("h2")?.textContent === title);
  await waitFor(() => expect(open() !== undefined).toBe(true), SLOW);
  return within(open()!);
};
const click = async (where: Scope | (() => Scope), name: string | RegExp) => {
  // The outline of a page that is loading has a `main` of its own: the scope is read at each try.
  const scope = () => (typeof where === "function" ? where() : where);
  await waitFor(() => expect((scope().getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(false), SLOW);
  fireEvent.click(scope().getByRole("button", { name }));
};
/** Answers the plan of an operation as a refusal of the command, as the service writes it. */
const refusing = (w: World, message: string, details: Record<string, unknown>) => void (w.ops.refuse = { ok: false, error: { code: 2, message, details } } as never);

/* ------------------------------------------------------------------ AC-026 */

// SPECSFY: AC-026
// SPECSFY: SPEC-0113 AC-026 US-006
test("AC-026: the four tools share one tab of the project and each keeps its own address, with no query string", async () => {
  const ui = mount(`${PLACE}/galaxy`, server());
  await grid(ui, "Roles e coleções de infra");
  const [project, tools] = ui.getAllByRole("tablist").map((list) => within(list).getAllByRole("tab"));
  expect(project!.map((tab) => tab.textContent)).toEqual(["Máquinas", "Segredos", "Chaves", "Diagnóstico", "Playbooks", "Histórico", "Ferramentas"]);
  expect(project!.at(-1)!.getAttribute("aria-selected")).toBe("true");
  expect(tools!.map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([["Galaxy", `${PLACE}/galaxy`], ["Módulos", `${PLACE}/modules`], ["Conferência", `${PLACE}/lint`], ["Modelos", `${PLACE}/templates`]]);
  for (const [name, path] of [["Módulos", "modules"], ["Conferência", "lint"], ["Modelos", "templates"]] as const) {
    fireEvent.click(ui.getByRole("tab", { name }));
    await ui.findByRole("tab", { name, selected: true }, SLOW);
    expect(here()).toBe(`${PLACE}/${path}`);
    expect(ui.getByRole("tab", { name: "Ferramentas" }).getAttribute("aria-selected")).toBe("true");
  }
}, LONG);

// SPECSFY: AC-026
// SPECSFY: SPEC-0113 AC-026 US-006
test("AC-026: Galaxy shows first what is asked and missing, and installs it only after the plan", async () => {
  const w = server();
  const ui = mount(`${PLACE}/galaxy`, w);
  const table = await grid(ui, "Roles e coleções de infra");
  expect(table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent).slice(0, 6)).toEqual(["ID", "Tipo", "Versão", "Versão pedida", "Origem", "Pasta"]);
  expect(rows(table)[0]!.slice(0, 4)).toEqual(["ansible.posix", "Coleção", "Falta instalar", "2.1.0"]);
  // What came with the system waits behind a button that counts it.
  expect(rows(table).map((cells: string[]) => cells[0])).toEqual(["ansible.posix", "geerlingguy.nginx", "postgres", "community.docker"]);
  await click(main, "Mostrar as 1 que vieram com o sistema");
  expect(rows(table).length).toBe(5);
  await click(main, "Instalar o que o projeto pede");
  const plan = await dialog("Instalar o que o projeto pede em infra");
  const list = await plan.findByRole("list", { name: "O que vai mudar" }, SLOW);
  for (const text of ["ansible.posix", "2.1.0", "Ansible Galaxy", "/home/ana/.ansible/collections/ansible_collections"]) expect(list.textContent).toContain(text);
  expect(confirmed(w)).toEqual([]);
  await click(plan, "Instalar");
  await plan.findByText("Pronto: 1 item entrou", {}, SLOW);
  expect(confirmed(w)).toEqual([{ command: "ansible galaxy install", args: [], options: { project: "infra" } }]);
  await click(plan, "Fechar");
  await waitFor(() => expect(main().queryByRole("button", { name: "Instalar o que o projeto pede" }) === null).toBe(true), SLOW);
}, LONG);

// SPECSFY: AC-026
// SPECSFY: SPEC-0113 AC-026 US-006
test("AC-026: an upgrade and a removal show their plan, and what came with the system or belongs to the project has no removal", async () => {
  const w = server();
  const ui = mount(`${PLACE}/galaxy`, w);
  const table = await grid(ui, "Roles e coleções de infra");
  await click(main, "Mostrar as 1 que vieram com o sistema");
  table.getByText("community.general");
  expect(table.queryByRole("button", { name: "Ações de community.general" }) === null).toBe(true);
  expect(table.queryByRole("button", { name: "Ações de postgres" }) === null).toBe(true);
  await click(main, "Atualizar");
  const upgrade = await dialog("Atualizar o que infra pede");
  expect((await upgrade.findByRole("list", { name: "O que vai mudar" }, SLOW)).querySelectorAll("li").length).toBe(3);
  await click(upgrade, "Cancelar");
  fireEvent.click(table.getByRole("button", { name: "Ações de community.docker" }));
  fireEvent.click(table.getByRole("menuitem", { name: "Remover" }));
  const remove = await dialog("Remover community.docker");
  await remove.findByText("/home/ana/.ansible/collections/ansible_collections/community/docker", {}, SLOW);
  await click(remove, "Remover");
  await remove.findByText("community.docker removida", {}, SLOW);
  expect(confirmed(w)).toEqual([{ command: "ansible galaxy remove", args: ["community.docker"], options: { project: "infra", kind: "collection", folder: "/home/ana/.ansible/collections/ansible_collections" } }]);
}, LONG);

// SPECSFY: AC-026
// SPECSFY: SPEC-0113 AC-026 US-006
test("AC-026: the search of the modules answers while the list loads, in pages of 50, and the way back brings it as it was", async () => {
  const w = server(ansibleSample({ modulesLoading: 2 }));
  const ui = mount(`${PLACE}/modules`, w);
  const table = await grid(ui, "Módulos de infra");
  expect(rows(table).length).toBe(3);
  ui.getByText("Ainda lendo as outras coleções: 1 de 4.");
  await waitFor(() => expect(rows(within(ui.getByRole("grid", { name: "Módulos de infra" }))).length).toBe(50), SLOW);
  ui.getByText("120 módulos, página 1 de 3");
  await click(main, "Próxima página");
  await ui.findByText("120 módulos, página 2 de 3", {}, SLOW);
  type(ui.getByRole("searchbox", { name: "Procurar módulo" }), "docker");
  await ui.findByText("1 módulo", {}, SLOW);
  expect(here()).toBe(`${PLACE}/modules`);
  expect(callsTo(w, "GET", "/api/v1/ansible/projects/infra/modules").at(-1)!.query.get("search")).toBe("docker");
  // By the address: the test browser reads the breaks of a long name as spaces.
  await waitFor(() => expect(main().getAllByRole("link").some((link) => link.textContent === "community.docker.docker_container")).toBe(true), SLOW);
  fireEvent.click(main().getAllByRole("link").find((link) => link.textContent === "community.docker.docker_container")!);
  await ui.findByRole("heading", { level: 1, name: "community.docker.docker_container" }, SLOW);
  expect(here()).toBe(`${PLACE}/modules/community.docker.docker_container`);
  fireEvent.click(await main().findByRole("link", { name: "Voltar" }, SLOW));
  await ui.findByText("1 módulo", {}, SLOW);
  expect((ui.getByRole("searchbox", { name: "Procurar módulo" }) as HTMLInputElement).value).toBe("docker");
}, LONG);

// SPECSFY: AC-026
// SPECSFY: SPEC-0113 AC-026 US-006
test("AC-026: a module opens from its address with the options, the return and the examples, and one of a missing collection leads to Galaxy", async () => {
  const ui = mount(`${PLACE}/modules/ansible.builtin.copy`, server());
  const options = await grid(ui, "Opções de ansible.builtin.copy");
  const byName = Object.fromEntries(rows(options).map((cells: string[]) => [cells[0]!.replace(/Obrigatória|Também.*$/g, ""), cells]));
  expect(byName.dest![0]).toContain("Obrigatória");
  expect(byName.backup!.slice(1, 3)).toEqual(["bool", "false"]);
  expect(Object.keys(byName)).toContain("healthcheck.retries");
  expect(ui.getByRole("link", { name: /the guide/ }).getAttribute("rel")).toContain("noreferrer");
  main().getByText("Destination file or path.");
  expect(ui.getByRole("region", { name: "Exemplos" }).textContent).toContain("src: app.conf");
  main().getByRole("button", { name: "Copiar" });
  reset();
  const missing = mount(`${PLACE}/modules/ansible.posix.mount`, server());
  await missing.findByText("A coleção ansible.posix não está instalada", {}, SLOW);
  expect(main().getByRole("link", { name: "Abrir o Galaxy" }).getAttribute("href")).toBe(`${PLACE}/galaxy`);
}, LONG);

/* ------------------------------------------------------------------ AC-027 */

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: the check groups what it found by file, with line, rule, severity and the page of the rule", async () => {
  const w = server();
  const ui = mount(`${PLACE}/lint`, w);
  await ui.findByRole("tab", { name: "Conferência", selected: true }, SLOW);
  expect(operations(w)).toEqual([]);
  await click(main, "Conferir");
  const site = within(await ui.findByRole("region", { name: "site.yml" }, SLOW));
  const items = site.getAllByRole("listitem").map((item: HTMLElement) => item.textContent ?? "");
  expect(items.length).toBe(3);
  for (const text of ["Linha 7", "name[missing]", "Atenção", "All tasks should be named."]) expect(items[0]).toContain(text);
  expect(items[2]).toContain("Erro");
  expect(site.getByRole("link", { name: /name\[missing\]/ }).getAttribute("href")).toBe("https://docs.ansible.com/projects/lint/rules/name/");
  const backup = within(ui.getByRole("region", { name: "playbooks/backup.yml" }));
  expect(backup.getByRole("link", { name: "Instalar ansible.posix pelo Galaxy" }).getAttribute("href")).toBe(`${PLACE}/galaxy`);
  expect(confirmed(w)).toEqual([{ command: "ansible lint run", args: [], options: { project: "infra" } }]);
}, LONG);

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: the correction shows the difference, what is left out and what stays before the confirmation, and takes only the chosen rules", async () => {
  const w = server();
  const ui = mount(`${PLACE}/lint`, w);
  await click(main, "Conferir");
  await click(main, "Corrigir");
  const form = await dialog("Corrigir infra");
  fireEvent.click(form.getByRole("switch", { name: "name" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Corrigir infra");
  await plan.findByRole("region", { name: "Diferença em site.yml" }, SLOW);
  plan.getByText("inventory/producao/group_vars/web/vault.yml");
  plan.getByText("Está cifrado");
  plan.getByText("Depois da correção ainda fica 1 ponto para você resolver.");
  expect(confirmed(w).length).toBe(1);
  await click(plan, "Corrigir");
  await plan.findByText("Correção gravada", {}, SLOW);
  expect(confirmed(w)[1]).toEqual({ command: "ansible lint fix", args: [], options: { project: "infra", rule: "yaml" } });
  await click(plan, "Fechar");
  const site = within(await ui.findByRole("region", { name: "site.yml" }, SLOW));
  await waitFor(() => expect(site.getAllByRole("listitem").length).toBe(1), SLOW);
  expect(main().queryByRole("button", { name: "Corrigir" }) === null).toBe(true);
}, LONG);

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: the templates tell what they do and which ones change who can enter, and one opens in its own page with the warnings before the button", async () => {
  const ui = mount(`${PLACE}/templates`, server());
  const list = within(await ui.findByRole("list", { name: "Modelos de playbook" }, SLOW));
  const cards = list.getAllByRole("listitem").map((item: HTMLElement) => item.textContent ?? "");
  expect(cards.length).toBe(7);
  expect(cards.filter((text: string) => text.includes("Muda quem entra no servidor")).length).toBe(2);
  fireEvent.click(list.getByRole("link", { name: "Preparar uma VPS nova" }));
  await ui.findByRole("heading", { level: 1, name: "Preparar uma VPS nova" }, SLOW);
  expect(here()).toBe(`${PLACE}/templates/vps-setup`);
  const warning = await main().findByText("Este modelo muda quem entra no servidor", {}, SLOW);
  const button = main().getByRole("button", { name: "Ver o plano" }) as HTMLButtonElement;
  expect(Boolean(warning.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  // The key is required, and so is the group, because this environment has more than one.
  expect(button.disabled).toBe(true);
  expect(main().getByRole("link", { name: "Abrir Segredos" }).getAttribute("href")).toBe(`${PLACE}/secrets`);
}, LONG);

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: a template sends only what was changed, shows each file before writing and ends at the playbook it made", async () => {
  const w = server();
  const ui = mount(`${PLACE}/templates/server-check`, w);
  type(await ui.findByLabelText("Onde vai rodar", {}, SLOW), "web");
  type(field("disk_warn_percent"), "70");
  type(field("certificate_paths"), "/etc/ssl/a.pem, /etc/ssl/b.pem");
  await click(main, "Ver o plano");
  const plan = await dialog("Criar o playbook de Conferência geral");
  await plan.findByRole("region", { name: "Diferença em playbooks/server-check.yml" }, SLOW);
  plan.getByText("web-01");
  expect(confirmed(w)).toEqual([]);
  await click(plan, "Criar playbook");
  const open = await plan.findByRole("link", { name: "Abrir o playbook" }, SLOW);
  expect(open.getAttribute("href")).toBe(`${PLACE}/playbooks/${encodeURIComponent("playbooks/server-check.yml")}`);
  expect(confirmed(w)).toEqual([{ command: "ansible template apply", args: ["server-check"], options: { project: "infra", env: "producao", hosts: "web", var: 'disk_warn_percent=70\ncertificate_paths=["/etc/ssl/a.pem","/etc/ssl/b.pem"]' } }]);
}, LONG);

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: the people of the team have a form of their own, never JSON", async () => {
  const w = server();
  const ui = mount(`${PLACE}/templates/team-access`, w);
  type(await ui.findByLabelText("Onde vai rodar", {}, SLOW), "web");
  await click(main, "Adicionar pessoa");
  await click(main, "Adicionar pessoa");
  const people = ui.getAllByRole("group", { name: /^Pessoa \d/ });
  expect(people.length).toBe(2);
  const first = within(people[0]!);
  type(first.getByLabelText("Conta"), "ana");
  type(first.getByLabelText("Grupos"), "sudo, docker");
  type(first.getByLabelText("Chaves públicas"), `${KEY}\n`);
  await click(main, "Remover pessoa 2");
  await click(main, "Ver o plano");
  await dialog("Criar o playbook de Acesso da equipe");
  await waitFor(() => expect(operations(w).length).toBe(1), SLOW);
  expect(operations(w)[0].options.var).toBe(`team_users=${JSON.stringify([{ name: "ana", groups: ["sudo", "docker"], keys: [KEY] }])}`);
}, LONG);

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: a secret or a private key in a field is refused with the words of the service, without the value, and leads to the secrets", async () => {
  const w = server();
  const message = "admin_public_key has a private key. It never leaves your machine: give the public one, from the .pub file.";
  refusing(w, message, { field: "admin_public_key", reason: "secret" });
  const ui = mount(`${PLACE}/templates/vps-setup`, w);
  type(await ui.findByLabelText("Onde vai rodar", {}, SLOW), "web");
  type(field("admin_public_key"), `-----BEGIN OPENSSH PRIVATE KEY----- ${TYPED}`);
  await click(main, "Ver o plano");
  const refused = await dialog("Criar o playbook de Preparar uma VPS nova");
  await refused.findByText("Um campo tem um segredo ou uma chave privada", {}, SLOW);
  refused.getByText(message);
  expect(refused.getByRole("link", { name: "Abrir Segredos" }).getAttribute("href")).toBe(`${PLACE}/secrets`);
  expect(document.querySelector("dialog[open]")!.textContent).not.toContain(TYPED);
  await click(refused, "Voltar ao formulário");
  await waitFor(() => expect(field("admin_public_key").value).toBe(""), SLOW);
  expect([document.body.innerHTML, location.href, JSON.stringify(history.state), browserLeftovers()].some((text) => text?.includes(TYPED))).toBe(false);
}, LONG);

// SPECSFY: AC-027
// SPECSFY: SPEC-0113 AC-027 US-006
test("AC-027: the sample has the templates of the product", () => {
  expect(ansibleTemplates()).toEqual(listTemplates().map(({ id }) => showTemplate(id)));
});

/* ------------------------------------------------------------------ AC-028 */

// SPECSFY: AC-028
// SPECSFY: SPEC-0113 AC-028 US-006
test("AC-028: without Ansible, with nothing to show or with a failed read each tool says so and has an action", async () => {
  for (const tool of ["galaxy", "modules"]) {
    const ui = mount(`${PLACE}/${tool}`, server(ansibleSample({ installed: false })));
    await ui.findByText("O Ansible não está instalado nesta máquina", {}, SLOW);
    ui.getByText(ANSIBLE_INSTALL);
    ui.getByRole("button", { name: "Tentar de novo" });
    reset();
  }
  const empty = [["galaxy", ansibleSample({ galaxy: [] }), "Nenhuma role ou coleção"], ["modules", ansibleSample({ modules: [] }), "Nenhum módulo encontrado"]] as const;
  for (const [tool, sample, text] of empty) {
    const ui = mount(`${PLACE}/${tool}`, server(sample));
    await ui.findByText(text, {}, SLOW);
    reset();
  }
  const failed = [["galaxy", "galaxy", "Não foi possível ler as roles e coleções."], ["modules", "modules", "Não foi possível ler os módulos."], ["modules/ansible.builtin.copy", "module", "Não foi possível ler este módulo."], ["templates", "templates", "Não foi possível ler os modelos."], ["templates/server-check", "template", "Não foi possível ler este modelo."]] as const;
  for (const [path, resource, text] of failed) {
    const sample = ansibleSample({ fails: { [resource]: { status: 500, code: "generic_error" } } });
    const ui = mount(`${PLACE}/${path}`, server(sample));
    await ui.findByText(text, {}, SLOW);
    sample.fails = undefined;
    fireEvent.click(ui.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(ui.queryByText(text) === null).toBe(true), SLOW);
    reset();
  }
  for (const [path, text, back] of [["modules/ansible.builtin.nada", "Módulo não encontrado", "modules"], ["templates/nada", "Modelo não encontrado", "templates"]] as const) {
    const ui = mount(`${PLACE}/${path}`, server());
    await ui.findByText(text, {}, SLOW);
    expect(main().getAllByRole("link").some((link) => link.getAttribute("href") === `${PLACE}/${back}`)).toBe(true);
    reset();
  }
}, LONG);

// SPECSFY: AC-028
// SPECSFY: SPEC-0113 AC-028 US-006
test("AC-028: without the network the installation says it is the network and tries again", async () => {
  const sample = ansibleSample({ galaxyOffline: true });
  mount(`${PLACE}/galaxy`, server(sample));
  await click(main, "Instalar o que o projeto pede");
  const plan = await dialog("Instalar o que o projeto pede em infra");
  await plan.findByRole("list", { name: "O que vai mudar" }, SLOW);
  await click(plan, "Instalar");
  await plan.findByText("A rede falhou", {}, SLOW);
  plan.getByText("Galaxy could not be reached: check the network of this machine.");
  sample.galaxyOffline = false;
  await click(plan, "Tentar de novo");
  await plan.findByRole("list", { name: "O que vai mudar" }, SLOW);
  await click(plan, "Instalar");
  await plan.findByText("Pronto: 1 item entrou", {}, SLOW);
}, LONG);

// SPECSFY: AC-028
// SPECSFY: SPEC-0113 AC-028 US-006
test("AC-028: without ansible-lint the check shows the command and the item of the inventory, and a clean project says so", async () => {
  const ui = mount(`${PLACE}/lint`, server(ansibleSample({ lintInstalled: false })));
  await click(main, "Conferir");
  await ui.findByText("O ansible-lint não está instalado nesta máquina", {}, SLOW);
  ui.getByText(LINT_INSTALL);
  expect(main().getByRole("link", { name: "Ver no inventário" }).getAttribute("href")).toBe("/inventory/ansible-lint");
  reset();
  const clean = mount(`${PLACE}/lint`, server(ansibleSample({ lint: ansibleLintClean() })));
  await click(main, "Conferir");
  await clean.findByText("Nada a corrigir em infra", {}, SLOW);
}, LONG);

// SPECSFY: AC-028
// SPECSFY: SPEC-0113 AC-028 US-006
test("AC-028: when a file changed since the plan nothing is written, and the page offers to read it again", async () => {
  const w = server();
  const ui = mount(`${PLACE}/templates/server-check`, w);
  type(await ui.findByLabelText("Onde vai rodar", {}, SLOW), "web");
  refusing(w, "The files changed since the plan.", { reason: "changed" });
  await click(main, "Ver o plano");
  const stale = await dialog("Criar o playbook de Conferência geral");
  await stale.findByRole("button", { name: "Ler de novo" }, SLOW);
  w.ops.refuse = undefined;
  await click(stale, "Ler de novo");
  await stale.findByRole("region", { name: "Diferença em playbooks/server-check.yml" }, SLOW);
}, LONG);

// SPECSFY: AC-028
// SPECSFY: SPEC-0113 AC-028 US-006
test("AC-028: a project without an inventory still has its tools, and the templates say what is missing", async () => {
  const bare = ansibleInfra({ environments: [] });
  bare.detail = { ...bare.detail, environments: [] };
  const ui = mount("/ansible/infra/-/galaxy", server(ansibleSample({ projects: [bare] })));
  await grid(ui, "Roles e coleções de infra");
  fireEvent.click(ui.getByRole("tab", { name: "Modelos" }));
  await ui.findByText("Este projeto não tem inventário", {}, SLOW);
}, LONG);

// SPECSFY: AC-028
// SPECSFY: SPEC-0113 AC-028 US-006
test("AC-028: on a phone the lists are cards", async () => {
  phone();
  for (const [path, name] of [["galaxy", "Roles e coleções de infra"], ["modules", "Módulos de infra"], ["modules/ansible.builtin.copy", "Opções de ansible.builtin.copy"]] as const) {
    const ui = mount(`${PLACE}/${path}`, server());
    await ui.findByRole("list", { name }, SLOW);
    expect(ui.queryByRole("grid") === null).toBe(true);
    reset();
  }
}, LONG);

// The files of texts are joined in one: a repeated key would change the words of another screen.
test("SPEC-0113: no text of Ansible is written in two files", async () => {
  const folder = new URL("../../src/modules/ansible/", import.meta.url).pathname;
  const files = [...new Bun.Glob("*messages.ts").scanSync(folder)].sort();
  const seen = new Map<string, string>();
  const repeated: string[] = [];
  for (const file of files) {
    for (const key of new Set([...(await Bun.file(folder + file).text()).matchAll(/^ {2}"([^"]+)":/gm)].map((match) => match[1]!))) {
      if (seen.has(key)) repeated.push(`${key}: ${seen.get(key)} and ${file}`);
      seen.set(key, file);
    }
  }
  expect(files.length).toBeGreaterThan(2);
  expect(repeated).toEqual([]);
});
