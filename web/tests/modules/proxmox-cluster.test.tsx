/** Cluster and high availability of Proxmox on the web (spec 0103, US-003): the state, the tabs, the detail, the forms, the guide to join and the removals. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxClusterAlone, proxmoxClusterAnswer, proxmoxClusterSample, pveCluster, pveClusterNode, PVE_FINGERPRINT, type ProxmoxClusterSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const ROUTE = "/api/v1/proxmox/casa";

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
const linux = (sample: ProxmoxClusterSample = proxmoxClusterSample(), overrides: Partial<World> = {}) => {
  const w = world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxClusterState: { casa: sample }, ...overrides });
  w.ops.steps = [{ id: "proxmox-cluster", description: "Step" }];
  w.ops.planPayload = (body) => proxmoxClusterAnswer(sample, body.command, body.args, body.options).plan ?? {};
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
  return w;
};
const at = (tab: string, id?: string) => `/proxmox/casa/cluster/${tab}${id === undefined ? "" : `/${encodeURIComponent(id)}`}`;
const sent = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const plans = (w: World) => sent(w).filter((body) => body.dry_run);
const runs = (w: World) => sent(w).filter((body) => body.confirm).map(({ plan_id: _id, ...body }) => body);
const reads = (w: World, resource: string) => callsTo(w, "GET", `${ROUTE}/${resource}`).length;
const run = (words: string, args: string[], options: Record<string, unknown> = {}) => ({ command: ["proxmox", ...words.split(" ")], args, options: { connection: "casa", ...options }, confirm: true });

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";
const here = () => decodeURIComponent(location.pathname) + location.search;
const optionsOf = (select: HTMLElement) => [...select.querySelectorAll("option")].map((option) => option.textContent);

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Cluster" }, SLOW));
const grid = async (ui: Scope, name: string) => within(await (await section(ui)).findByRole("grid", { name: `${name} do cluster de casa` }, SLOW));
const headers = (table: Scope) => table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent);
const row = (table: Scope, id: string) => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === `casa/${id}`)! as HTMLTableRowElement;
const cells = (table: Scope, id: string) => [...row(table, id).cells].map((cell) => cell.textContent);
const openDialog = (title: string) => {
  const open = document.querySelector<HTMLElement>("dialog[open]");
  return open?.querySelector("h2")?.textContent === title ? open : undefined;
};
const dialog = async (title: string) => {
  await waitFor(() => expect(openDialog(title) !== undefined).toBe(true), SLOW);
  return within(openDialog(title)!);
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
/** Opens a form by the button of the section and waits for what it offers. */
const openForm = async (ui: Scope, button: string) => {
  await click(await section(ui), button);
  const form = await dialog(button);
  await form.findByRole("button", { name: "Ver o plano" }, SLOW);
  return form;
};
const openAct = async (ui: Scope, item: string, act: string, title: string) => {
  await click(await detail(ui, item), act);
  return dialog(title);
};
const confirm = async (title: string, button = "Confirmar") => {
  await click(await dialog(title), button);
  await (await dialog(title)).findByRole("button", { name: "Fechar" }, SLOW);
};
const noQuorum = () => proxmoxClusterSample({ cluster: pveCluster([pveClusterNode(1), pveClusterNode(2, { online: false }), pveClusterNode(3, { online: false })]) });

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0103 AC-018 US-003 FR-006
test("AC-018: the header has the name, the quorum and the votes, and the nodes come in a table with the ID column", async () => {
  screenOf(1600);
  const ui = mount("/proxmox/casa/cluster", linux());
  const nodes = await grid(ui, "Nós");
  const scope = await section(ui);
  scope.getByText("lab");
  scope.getByText("com quórum");
  scope.getByText("2 de 3");
  expect(scope.getByRole("meter", { name: "Votos presentes" }).getAttribute("aria-valuenow")).toBe("67");
  expect(headers(nodes)).toEqual(["ID", "Id no corosync", "Endereço", "Estado", "Votos", "Enlaces"]);
  expect(cells(nodes, "pve1")).toEqual(["pve1esta conexão", "1", "10.10.0.11", "online", "1", "link0 10.10.0.11"]);
  expect(cells(nodes, "pve2")[5]).toBe("link0 10.10.0.12link1 10.20.0.12");
  expect(cells(nodes, "pve3").slice(0, 4)).toEqual(["pve3", "3", "10.10.0.13", "offline"]);
});

// SPECSFY: SPEC-0103 AC-018 US-003 FR-006
test("AC-018: the four tabs show their reads, with the ID column, and only the open one is read", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/cluster", w);
  await grid(ui, "Nós");
  expect(["ha/resources", "ha/status", "ha/groups", "cluster/options"].map((resource) => reads(w, resource))).toEqual([0, 0, 0, 0]);
  const tabs = within((await section(ui)).getByRole("tablist", { name: "Cluster" }));
  expect(tabs.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Nós", "Alta disponibilidade", "Grupos", "Opções"]);

  fireEvent.click(tabs.getByRole("tab", { name: "Alta disponibilidade" }));
  const resources = await grid(ui, "Alta disponibilidade");
  expect(here()).toBe("/proxmox/casa/cluster/ha");
  expect(headers(resources)).toEqual(["ID", "Nome", "Tipo", "Estado pedido", "Estado atual", "Nó", "Grupo", "Reinícios", "Realocações"]);
  expect(cells(resources, "100")).toEqual(["100", "web", "VM", "ligada", "ligada", "pve1", "principal", "2", "1"]);
  expect(cells(resources, "101").slice(1, 5)).toEqual(["banco", "Container", "ligada", "com erro"]);
  expect([fact(await section(ui), "Nó mestre"), fact(await section(ui), "Gerente")]).toEqual(["pve1", "ativo"]);

  fireEvent.click(tabs.getByRole("tab", { name: "Grupos" }));
  const groups = await grid(ui, "Grupos");
  expect(headers(groups)).toEqual(["ID", "Nós", "Restrito", "Não volta", "Recursos", "Comentário"]);
  expect(cells(groups, "principal")).toEqual(["principal", "pve1 prioridade 2pve2 prioridade 1", "sim", "não", "1", "Nós com disco rápido"]);

  fireEvent.click(tabs.getByRole("tab", { name: "Opções" }));
  const options = await section(ui);
  await options.findByText("Rede da migração", { selector: "dt" }, SLOW);
  expect([fact(options, "Rede da migração"), fact(options, "Prefixo de MAC"), fact(options, "Console")]).toEqual(["10.20.0.0/24", "BC:24:11padrão", "o Proxmox escolhepadrão"]);
  expect(fact(options, "crs")).toBe("ha=static");
}, LONG);

// SPECSFY: SPEC-0103 AC-018 US-003 FR-006
test("AC-018: a resource opens by the whole row, by the mouse and by the keyboard, with its states, limits and actions", async () => {
  const ui = mount(at("ha"), linux());
  fireEvent.click(row(await grid(ui, "Alta disponibilidade"), "100").cells[1]!);
  const web = await detail(ui, "100 web");
  expect(here()).toBe("/proxmox/casa/cluster/ha/100");
  expect(["Estado pedido", "Estado atual", "Nó", "Grupo", "Limite de reinícios", "Limite de realocações", "Comentário"].map((label) => fact(web, label))).toEqual(["ligada", "ligada", "pve1", "principal", "2", "1", "Site da empresa"]);
  expect(["Editar", "Migrar", "Realocar", "Tirar"].map((name) => disabled(web.getByRole("button", { name })))).toEqual([false, false, false, false]);
  fireEvent.click(web.getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(here()).toBe("/proxmox/casa/cluster/ha"), SLOW);
  fireEvent.keyDown(row(await grid(ui, "Alta disponibilidade"), "101"), { key: "Enter" });
  expect(fact(await detail(ui, "101 banco"), "Estado atual")).toBe("com erro");
}, LONG);

// SPECSFY: SPEC-0103 AC-018 US-003 FR-006
test("AC-018: a server alone says there is no cluster, shows its node and offers to create one or to join one", async () => {
  const ui = mount("/proxmox/casa/cluster", linux(proxmoxClusterAlone()));
  const nodes = await grid(ui, "Nós");
  const scope = await section(ui);
  scope.getByText("Este servidor não está num cluster");
  expect(cells(nodes, "pve1")[0]).toBe("pve1esta conexão");
  expect([disabled(scope.getByRole("button", { name: "Criar cluster" })), disabled(scope.getByRole("button", { name: "Entrar num cluster" }))]).toEqual([false, false]);
  expect(within(scope.getByRole("tablist", { name: "Cluster" })).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Nós", "Opções"]);
  expect(scope.queryByRole("meter") === null).toBe(true);
});

// SPECSFY: SPEC-0103 AC-018 US-003 FR-006
test("AC-018: on a phone the tabs are a select and the rows are cards with the same link", async () => {
  screenOf(390);
  const ui = mount("/proxmox/casa/cluster", linux());
  const scope = await section(ui);
  const cards = await scope.findByRole("list", { name: "Nós do cluster de casa" }, SLOW);
  expect(within(cards).getAllByRole("link").map((link) => link.textContent)).toEqual(["pve1", "pve2", "pve3"]);
  const pick = scope.getByLabelText("O que ver");
  expect(optionsOf(pick)).toEqual(["Nós", "Alta disponibilidade", "Grupos", "Opções"]);
  type(pick, "groups");
  await scope.findByRole("list", { name: "Grupos do cluster de casa" }, SLOW);
  expect([here(), scope.queryByRole("grid") === null]).toEqual(["/proxmox/casa/cluster/groups", true]);
});

// SPECSFY: SPEC-0103 AC-018 US-003 FR-006
test("AC-018: the data to join shows the address and the fingerprint of the cluster, to copy", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/cluster", w);
  await grid(ui, "Nós");
  expect(reads(w, "cluster/join-info")).toBe(0);
  await click(await section(ui), "Dados de entrada");
  const data = await dialog("Dados de entrada");
  await data.findByText(PVE_FINGERPRINT, {}, SLOW);
  expect(data.getAllByText("10.10.0.11").length > 0).toBe(true);
  expect(data.getAllByRole("button", { name: "Copiar" }).length).toBe(2);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0103 AC-019 US-003 FR-006 NFR-002
test("AC-019: a machine goes into the high availability with the group and the limits, by a plan", async () => {
  const w = linux();
  const ui = mount(at("ha"), w);
  const form = await openForm(ui, "Pôr na alta disponibilidade");
  // Without the ones already in it and without the templates.
  expect(optionsOf(form.getByLabelText("Máquina"))).toEqual(["Escolha uma máquina", "103 janela", "200 filial"]);
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(form.getByLabelText("Máquina"), "103");
  type(form.getByLabelText("Grupo"), "principal");
  type(form.getByLabelText("Limite de reinícios"), "x");
  fireEvent.blur(form.getByLabelText("Limite de reinícios"));
  await waitFor(() => expect(describedBy(form.getByLabelText("Limite de reinícios"))).toContain("Use um número inteiro"), SLOW);
  type(form.getByLabelText("Limite de reinícios"), "3");
  await click(form, "Ver o plano");
  const plan = await dialog("Pôr na alta disponibilidade");
  await plan.findByRole("button", { name: "Confirmar" }, SLOW);
  expect([fact(plan, "Máquina"), fact(plan, "Grupo"), fact(plan, "Limite de reinícios")]).toEqual(["103 janela", "principal", "3"]);
  expect(runs(w)).toEqual([]);
  await confirm("Pôr na alta disponibilidade");
  expect(runs(w)).toEqual([run("ha resource add", ["103"], { state: "started", group: "principal", "max-restart": "3", "max-relocate": "1" })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-019 US-003 FR-006 NFR-002
test("AC-019: the options open with the present values and only what changed is sent", async () => {
  const w = linux();
  const ui = mount(at("options"), w);
  await click(await section(ui), "Editar opções");
  const form = await dialog("Editar opções");
  await form.findByRole("button", { name: "Atualizar" }, SLOW);
  expect([valueOf(form.getByLabelText("Rede da migração")), valueOf(form.getByLabelText("Teclado")), valueOf(form.getByLabelText("Descrição"))]).toEqual(["10.20.0.0/24", "pt-br", ""]);
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(form.getByLabelText("Rede da migração"), "10.20.0.0");
  fireEvent.blur(form.getByLabelText("Rede da migração"));
  await waitFor(() => expect(describedBy(form.getByLabelText("Rede da migração"))).toContain("10.20.0.0/24"), SLOW);
  type(form.getByLabelText("Rede da migração"), "");
  type(form.getByLabelText("Tipo da migração"), "insecure");
  await click(form, "Atualizar");
  const plan = await dialog("Editar opções");
  await plan.findByText(/a memória das máquinas vai sem criptografia/, {}, SLOW);
  plan.getByRole("rowheader", { name: "Rede da migração" });
  await confirm("Editar opções");
  expect(runs(w)).toEqual([run("cluster options set", [], { "migration-type": "insecure", "migration-network": "" })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-019 US-003 FR-006 NFR-002
test("AC-019: a resource is edited with only what changed, and turning it off is warned before", async () => {
  const w = linux();
  const ui = mount(at("ha", "100"), w);
  const form = await openAct(ui, "100 web", "Editar", "Editar 100 web");
  await form.findByRole("button", { name: "Atualizar" }, SLOW);
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(form.getByLabelText("Estado pedido"), "stopped");
  type(form.getByLabelText("Grupo"), "");
  type(form.getByLabelText("Comentário"), "");
  await click(form, "Atualizar");
  await (await dialog("Editar 100 web")).findByText(/A alta disponibilidade desliga a máquina/, {}, SLOW);
  await confirm("Editar 100 web");
  expect(runs(w)).toEqual([run("ha resource set", ["100"], { state: "stopped", group: "", comment: "" })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-019 US-003 FR-006 NFR-002
test("AC-019: migrate and relocate ask where to, only among the nodes that serve, and go by a plan", async () => {
  const w = linux();
  const ui = mount(at("ha", "100"), w);
  const migrate = await openAct(ui, "100 web", "Migrar", "Migrar 100 web");
  // pve1 has it and pve3 is offline.
  await waitFor(() => expect(optionsOf(migrate.getByLabelText("Nó de destino"))).toEqual(["pve2"]), SLOW);
  await click(migrate, "Ver o plano");
  await confirm("Migrar 100 web");
  await click(await dialog("Migrar 100 web"), "Fechar");
  const relocate = await openAct(ui, "100 web", "Realocar", "Realocar 100 web");
  await relocate.findByLabelText("Nó de destino", {}, SLOW);
  await click(relocate, "Ver o plano");
  await (await dialog("Realocar 100 web")).findByText("A máquina é desligada e ligada de novo em pve2.", {}, SLOW);
  await confirm("Realocar 100 web");
  expect(runs(w)).toEqual([run("ha resource migrate", ["100"], { target: "pve2" }), run("ha resource relocate", ["100"], { target: "pve2" })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-019 US-003 FR-006 NFR-002
test("AC-019: a group is created with its nodes and priorities, and turning a mark off is sent as no-", async () => {
  const w = linux();
  const ui = mount(at("groups"), w);
  const form = await openForm(ui, "Novo grupo");
  type(form.getByLabelText("Nome"), "reserva");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "pve2" }));
  type(await form.findByLabelText("Prioridade de pve2", {}, SLOW), "5");
  fireEvent.click(form.getByRole("switch", { name: "pve3" }));
  fireEvent.click(form.getByRole("switch", { name: "Não volta ao nó preferido" }));
  await click(form, "Ver o plano");
  await confirm("Novo grupo");
  await click(await dialog("Novo grupo"), "Fechar");

  fireEvent.click(row(await grid(ui, "Grupos"), "principal").cells[0]!);
  const edit = await openAct(ui, "principal", "Editar", "Editar o grupo principal");
  fireEvent.click(await edit.findByRole("switch", { name: "Restrito aos nós do grupo" }, SLOW));
  await click(edit, "Atualizar");
  await (await dialog("Editar o grupo principal")).findByText(/pode mover o que está no grupo: vm:100/, {}, SLOW);
  await confirm("Editar o grupo principal");
  expect(runs(w)).toEqual([run("ha group create", ["reserva"], { nodes: "pve2:5,pve3", nofailback: true }), run("ha group set", ["principal"], { "no-restricted": true })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-019 US-003 FR-006 NFR-002
test("AC-019: to join a cluster is a guide: a plan with the warnings and pvecm add to copy, without a password field or a button that sends", async () => {
  const w = linux(proxmoxClusterAlone());
  const ui = mount("/proxmox/casa/cluster", w);
  const form = await openForm(ui, "Entrar num cluster");
  form.getByText(/Dados de entrada/);
  type(form.getByLabelText("Impressão digital"), "AA:BB");
  fireEvent.blur(form.getByLabelText("Impressão digital"));
  await waitFor(() => expect(describedBy(form.getByLabelText("Impressão digital"))).toContain("32 pares"), SLOW);
  type(form.getByLabelText("Endereço do cluster"), "10.10.0.21");
  type(form.getByLabelText("Impressão digital"), PVE_FINGERPRINT);
  const secrets = () => document.querySelectorAll('input[type="password"]').length;
  expect(secrets()).toBe(0);
  await click(form, "Ver o plano");
  const guide = await dialog("Entrar num cluster");
  await guide.findByText(`pvecm add 10.10.0.21 --fingerprint ${PVE_FINGERPRINT}`, {}, SLOW);
  guide.getByText(/não pode ter nenhuma máquina/);
  guide.getByText(/100 web/);
  guide.getByText(/pede a credencial do outro nó/);
  guide.getByRole("button", { name: "Copiar" });
  expect([secrets(), guide.queryAllByRole("button", { name: /Confirmar|Enviar|Entrar/ }).length]).toEqual([0, 0]);
  expect(plans(w).map(({ command, options, dry_run }) => ({ command, options, dry_run }))).toEqual([{ command: ["proxmox", "cluster", "join"], options: { connection: "casa", hostname: "10.10.0.21", fingerprint: PVE_FINGERPRINT }, dry_run: true }]);
  await click(guide, "Fechar");
  expect(runs(w)).toEqual([]);
}, LONG);

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: Remove is off, with the reason, on the node of the connection and on the ones online", async () => {
  const ui = mount(at("nodes", "pve1"), linux());
  const own = (await detail(ui, "pve1")).getByRole("button", { name: "Remover" });
  expect([disabled(own), describedBy(own)]).toEqual([true, "É o nó desta conexão: um nó não remove a si mesmo."]);
  fireEvent.click(within(document.querySelector<HTMLElement>("main")!).getByRole("link", { name: "Voltar" }));
  fireEvent.click(row(await grid(ui, "Nós"), "pve2").cells[0]!);
  const online = (await detail(ui, "pve2")).getByRole("button", { name: "Remover" });
  expect([disabled(online), describedBy(online).includes("está online")]).toEqual([true, true]);
  fireEvent.click(within(document.querySelector<HTMLElement>("main")!).getByRole("link", { name: "Voltar" }));
  fireEvent.click(row(await grid(ui, "Nós"), "pve3").cells[0]!);
  expect(disabled((await detail(ui, "pve3")).getByRole("button", { name: "Remover" }))).toBe(false);
}, LONG);

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: removing a node waits for its typed name and sends confirm-node", async () => {
  const w = linux(proxmoxClusterSample({ local: true }));
  const ui = mount(at("nodes", "pve3"), w);
  const plan = await openAct(ui, "pve3", "Remover", "Remover o nó pve3");
  const name = await plan.findByLabelText("Digite pve3 para confirmar", {}, SLOW);
  plan.getByText(/nunca mais pode ser ligado na mesma rede/);
  const button = () => plan.getByRole("button", { name: "Confirmar remoção" });
  expect(disabled(button())).toBe(true);
  type(name, "pve2");
  expect(disabled(button())).toBe(true);
  type(name, "pve3");
  await confirm("Remover o nó pve3", "Confirmar remoção");
  expect(runs(w)).toEqual([run("cluster node remove", ["pve3"], { "confirm-node": "pve3" })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: with an API token, creating a cluster and removing a node show the pvecm command in place of the button", async () => {
  const w = linux(proxmoxClusterAlone());
  const ui = mount("/proxmox/casa/cluster", w);
  const form = await openForm(ui, "Criar cluster");
  type(form.getByLabelText("Nome do cluster"), "loja");
  type(form.getByLabelText("Endereço do enlace"), "10.10.0.11");
  await click(form, "Ver o plano");
  const refused = await dialog("Criar cluster");
  await refused.findByText("pvecm create loja --link0 10.10.0.11", {}, SLOW);
  refused.getByText(/recusa todo token de API/);
  expect([refused.queryByRole("button", { name: "Confirmar" }) === null, refused.queryByRole("textbox") === null]).toEqual([true, true]);
  reset();

  const other = linux();
  const plan = await openAct(mount(at("nodes", "pve3"), other), "pve3", "Remover", "Remover o nó pve3");
  await plan.findByText("pvecm delnode pve3", {}, SLOW);
  plan.getByText(/nunca mais pode ser ligado na mesma rede/);
  expect(plan.queryByRole("button", { name: "Confirmar remoção" }) === null).toBe(true);
  expect([...runs(w), ...runs(other)]).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: creating a cluster on a local connection waits for the typed name and sends confirm-name", async () => {
  const w = linux(proxmoxClusterAlone({ local: true }));
  const ui = mount("/proxmox/casa/cluster", w);
  const form = await openForm(ui, "Criar cluster");
  type(form.getByLabelText("Nome do cluster"), "loja central");
  fireEvent.blur(form.getByLabelText("Nome do cluster"));
  await waitFor(() => expect(describedBy(form.getByLabelText("Nome do cluster"))).toContain("até 15"), SLOW);
  type(form.getByLabelText("Nome do cluster"), "loja");
  await click(form, "Ver o plano");
  const plan = await dialog("Criar cluster");
  const typed = await plan.findByLabelText("Digite loja para confirmar", {}, SLOW);
  plan.getByText(/O nome não pode ser trocado depois/);
  expect(disabled(plan.getByRole("button", { name: "Confirmar" }))).toBe(true);
  type(typed, "loja");
  await confirm("Criar cluster");
  expect(runs(w)).toEqual([run("cluster create", ["loja"], { "confirm-name": "loja" })]);
}, LONG);

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: without quorum the section warns that Proxmox refuses the changes", async () => {
  const scope = await section(mount("/proxmox/casa/cluster", linux(noQuorum())));
  await scope.findByText("sem quórum", {}, SLOW);
  scope.getByText("1 de 3");
  scope.getByText(/O Proxmox recusa as mudanças no cluster até que nós suficientes voltem/);
});

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: a machine leaves the high availability by a plan, and a group in use is refused with its resources", async () => {
  const w = linux();
  const ui = mount(at("ha", "102"), w);
  const plan = await openAct(ui, "102 laboratorio", "Tirar", "Tirar 102 laboratorio da alta disponibilidade");
  await plan.findByText(/A máquina fica como está e deixa de ser vigiada/, {}, SLOW);
  await confirm("Tirar 102 laboratorio da alta disponibilidade", "Confirmar remoção");
  expect(runs(w)).toEqual([run("ha resource remove", ["102"])]);
  reset();

  const other = linux();
  other.ops.refuse = { ok: false, error: { code: 2, message: "The group principal is used by vm:100. Take them out of it first, with ha resource set <vmid> --group=." } };
  const refused = await openAct(mount(at("groups", "principal"), other), "principal", "Remover", "Remover o grupo principal");
  await refused.findByText("O grupo principal está em uso. Tire dele primeiro:", {}, SLOW);
  refused.getByText("vm:100");
  expect(refused.queryByRole("button", { name: "Confirmar remoção" }) === null).toBe(true);
}, LONG);

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: loading, empty, an error with a way to try again, forbidden and groups the server does not have", async () => {
  const w = linux(proxmoxClusterSample({ resources: [] }), { proxmoxClusterError: { "ha/resources": { status: 504, code: "proxmox_error", details: { kind: "timeout" } } } });
  const ui = mount(at("ha"), w);
  const scope = await section(ui);
  await scope.findByText("O servidor demorou demais para responder.", {}, SLOW);
  w.proxmoxClusterError = {};
  await click(scope, "Tentar de novo");
  await scope.findByText("Nenhuma máquina na alta disponibilidade", {}, SLOW);
  reset();

  const forbidden = await section(mount(at("options"), linux(proxmoxClusterSample(), { proxmoxClusterError: { all: { status: 403, code: "proxmox_error", details: { kind: "forbidden" } } } })));
  await forbidden.findByText(/Sys\.Audit em \//, {}, SLOW);
  reset();

  const gone = await section(mount(at("groups"), linux(proxmoxClusterSample({ groups: null }))));
  await gone.findByText("Este servidor não tem mais grupos", {}, SLOW);
  expect(gone.queryByRole("button", { name: "Novo grupo" }) === null).toBe(true);
}, LONG);

// SPECSFY: SPEC-0103 AC-020 US-003 FR-006 NFR-001 NFR-003
test("AC-020: what Proxmox answers to a run that failed is shown, and nothing changed is said", async () => {
  const w = linux();
  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, message: "crm command failed" } } };
  const ui = mount(at("ha", "100"), w);
  const form = await openAct(ui, "100 web", "Migrar", "Migrar 100 web");
  await form.findByLabelText("Nó de destino", {}, SLOW);
  await click(form, "Ver o plano");
  await confirm("Migrar 100 web");
  (await dialog("Migrar 100 web")).getByText("crm command failed");
  reset();

  const same = linux();
  same.ops.planPayload = () => ({ changes: [], warning: null });
  const edit = await openAct(mount(at("ha", "100"), same), "100 web", "Editar", "Editar 100 web");
  type(await edit.findByLabelText("Comentário", {}, SLOW), "Outro");
  await click(edit, "Atualizar");
  await (await dialog("Editar 100 web")).findByText("Nada a mudar: já está assim.", {}, SLOW);
  expect(runs(same)).toEqual([]);
}, LONG);
