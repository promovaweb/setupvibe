/** Firewall of Proxmox on the web (spec 0102, US-003): the levels and their tabs, the detail, the forms, the order of the rules, the removals and the protection of the management. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxFirewall, proxmoxFirewallAnswer, proxmoxFirewallEmpty, pveFirewallState, pveRule, pveRulesDigest, type ProxmoxFirewallSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const ROUTE = "/api/v1/proxmox/casa/firewall";
const ALLOW = "Sei que posso perder o acesso a este servidor";
const MANAGEMENT = "Criar a regra de gerência";
const STALE = /A lista de regras mudou depois da leitura/;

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
const linux = (overrides: Partial<World> = {}, sample: ProxmoxFirewallSample = proxmoxFirewall()) => {
  const w = world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxFirewall: { casa: sample }, ...overrides });
  w.ops.steps = [{ id: "proxmox-firewall", description: "Step" }];
  w.ops.planPayload = (body) => proxmoxFirewallAnswer(sample, body.command, body.args, body.options).plan ?? {};
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
  return w;
};
const at = (tab: string, id?: string, level?: string) => `/proxmox/casa/firewall${level ? `/${level}` : ""}/${tab}${id === undefined ? "" : `/${encodeURIComponent(id)}`}`;
const runs = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const reads = (w: World, resource: string) => callsTo(w, "GET", `${ROUTE}/${resource}`).length;
const run = (words: string, args: string[], options: Record<string, unknown> = {}) => ({ command: ["proxmox", "firewall", ...words.split(" ")], args, options: { connection: "casa", ...options }, confirm: true });

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";
const here = () => decodeURIComponent(location.pathname) + location.search;

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Firewall" }, SLOW));
const grid = async (ui: Scope, name: string) => within(await (await section(ui)).findByRole("grid", { name: `${name} do firewall de casa` }, SLOW));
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
const openEdit = async (ui: Scope, name: string, title: string) => {
  await click(await detail(ui, name), "Editar");
  const form = await dialog(title);
  await form.findByRole("button", { name: "Atualizar" }, SLOW);
  return form;
};
/** Confirms the plan of the open dialog and waits for the end. */
const confirm = async (title: string, button = "Confirmar") => {
  await click(await dialog(title), button);
  await (await dialog(title)).findByRole("button", { name: "Fechar" }, SLOW);
};
/** The sample with these fields of the datacenter changed. */
const datacenter = (extra: Partial<ProxmoxFirewallSample["cluster"]>) => {
  const sample = proxmoxFirewall();
  return { ...sample, cluster: { ...sample.cluster, ...extra } };
};
const DIGEST = pveRulesDigest(proxmoxFirewall().cluster.rules);

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0102 AC-018 US-003 FR-006
test("AC-018: the datacenter has its five tabs, each with its table and the ID column, and only the open one is read", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/firewall", w);
  const rules = await grid(ui, "Regras");
  expect(headers(rules)).toEqual(["ID", "Sentido", "Ação", "Casa com", "Origem", "Destino", "Ligada", "Comentário", "Ordem"]);
  expect(cells(rules, "0").slice(0, 6)).toEqual(["0", "entrada", "aceitar", "tcp porta 8006cobre a gerência", "+gerencia", "qualquer"]);
  expect(cells(rules, "2").slice(0, 4)).toEqual(["2", "grupo", "—", "grupo web"]);
  expect(cells(rules, "4").slice(1, 4)).toEqual(["entrada", "descartar", "udp porta 111"]);
  expect(cells(rules, "5").slice(1, 4)).toEqual(["saída", "aceitar", "DNS"]);
  // The order of the rules is what they mean: no column sorts them.
  expect(rules.queryAllByRole("button", { name: "Sentido" }).length).toBe(0);
  expect(["groups", "aliases", "ipsets"].map((resource) => reads(w, resource))).toEqual([0, 0, 0]);

  const tabs = within((await section(ui)).getByRole("tablist", { name: "Firewall" }));
  expect(tabs.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Regras", "Grupos", "Aliases", "Conjuntos de IP", "Opções"]);
  fireEvent.click(tabs.getByRole("tab", { name: "Grupos" }));
  const groups = await grid(ui, "Grupos");
  expect(here()).toBe("/proxmox/casa/firewall/groups");
  expect([headers(groups), cells(groups, "web")]).toEqual([["ID", "Comentário", "Regras", "Usado em"], ["web", "Sites públicos", "2", "2"]]);
  fireEvent.click(tabs.getByRole("tab", { name: "Aliases" }));
  const aliases = await grid(ui, "Aliases");
  expect([headers(aliases), cells(aliases, "filial")]).toEqual([["ID", "Endereço", "Comentário"], ["filial", "198.51.100.0/24", "—"]]);
  fireEvent.click(tabs.getByRole("tab", { name: "Conjuntos de IP" }));
  const sets = await grid(ui, "Conjuntos de IP");
  expect([headers(sets), cells(sets, "gerencia")]).toEqual([["ID", "Comentário", "Entradas"], ["gerencia", "Quem administra", "2"]]);
  fireEvent.click(tabs.getByRole("tab", { name: "Opções" }));
  const options = await section(ui);
  await options.findByText("Política de entrada", { selector: "dt" }, SLOW);
  expect([fact(options, "Firewall"), fact(options, "Política de entrada"), fact(options, "Política de saída")]).toEqual(["ligado", "descartar", "aceitar"]);
});

// SPECSFY: SPEC-0102 AC-018 US-003 FR-006
test("AC-018: the level is chosen among the datacenter, the nodes and a machine, and is in the address", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/firewall", w);
  await grid(ui, "Regras");
  const level = (await section(ui)).getByLabelText("Nível");
  expect([...level.querySelectorAll("option")].map((option) => option.textContent)).toEqual(["Datacenter", "Nó pve1", "Nó pve2 (sem resposta)", "Nó pve3", "Máquina"]);
  type(level, "node/pve1");
  await waitFor(() => expect(cells(within((ui.getByRole("grid", { name: "Regras do firewall de casa" }))), "0").join(" ").includes("3128")).toBe(true), SLOW);
  expect(here()).toBe("/proxmox/casa/firewall/node/pve1/rules");
  const tabs = () => within(ui.getByRole("tablist", { name: "Firewall" })).getAllByRole("tab").map((tab) => tab.textContent);
  expect(tabs()).toEqual(["Regras", "Opções"]);

  type((await section(ui)).getByLabelText("Nível"), "guest");
  const machine = await (await section(ui)).findByLabelText("Máquina", {}, SLOW);
  expect(here()).toBe("/proxmox/casa/firewall/guest/100/rules");
  expect([...machine.querySelectorAll("option")].slice(0, 2).map((option) => option.textContent)).toEqual(["100 web", "101 banco"]);
  expect(tabs()).toEqual(["Regras", "Aliases", "Conjuntos de IP", "Opções"]);
  await waitFor(() => expect(cells(within(ui.getByRole("grid", { name: "Regras do firewall de casa" })), "2").includes("rejeitar") || ui.getByRole("grid", { name: "Regras do firewall de casa" }).textContent!.includes("rejeitar")).toBe(true), SLOW);
  expect(callsTo(w, "GET", `${ROUTE}/rules`).at(-1)!.query.get("guest")).toBe("100");
});

// SPECSFY: SPEC-0102 AC-018 US-003 FR-006
test("AC-018: the header says whether the firewall is on, the policies and whether the management is covered", async () => {
  const ui = mount("/proxmox/casa/firewall", linux());
  const scope = await section(ui);
  await scope.findByText("gerência coberta", {}, SLOW);
  scope.getByText("firewall ligado");
  scope.getByText("Entrada: descartar");
  scope.getByText("Saída: aceitar");
  expect(scope.queryByText("gerência sem regra") === null).toBe(true);
  reset();

  const bare = await section(mount("/proxmox/casa/firewall", linux({}, datacenter({ rules: [] }))));
  await bare.findByText("gerência sem regra", {}, SLOW);
  bare.getByText(/nenhuma regra do datacenter ou do nó aceita a porta 8006 vinda do SetupVibe/);
  bare.getByText(/rede local do nó/);
});

// SPECSFY: SPEC-0102 AC-018 US-003 FR-006
test("AC-018: a rule opens by the whole row, by the mouse and by the keyboard, with every field and its actions", async () => {
  const ui = mount("/proxmox/casa/firewall", linux());
  fireEvent.click(row(await grid(ui, "Regras"), "4").cells[1]!);
  const rule = await detail(ui, "Regra 4");
  expect(here()).toBe("/proxmox/casa/firewall/rules/4");
  expect(["Sentido", "Ação", "Protocolo", "Porta de destino", "Porta de origem", "Origem", "Destino", "Interface", "Registro no log", "Estado", "Comentário"].map((label) => fact(rule, label))).toEqual(["entrada", "descartar", "udp", "111", "—", "qualquer", "qualquer", "—", "info", "ligada", "—"]);
  expect(["Editar", "Desligar", "Mover para", "Remover"].map((name) => disabled(rule.getByRole("button", { name })))).toEqual([false, false, false, false]);
  fireEvent.click(rule.getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(here()).toBe("/proxmox/casa/firewall/rules"), SLOW);
  fireEvent.keyDown(row(await grid(ui, "Regras"), "0"), { key: "Enter" });
  const first = await detail(ui, "Regra 0");
  first.getByText("cobre a gerência");
});

// SPECSFY: SPEC-0102 AC-018 US-003 FR-006
test("AC-018: a group shows its rules and where it is used, and an IP set its entries", async () => {
  const ui = mount(at("groups", "web"), linux());
  const web = await detail(ui, "web");
  const rules = within(await web.findByRole("list", { name: "Regras do grupo" }, SLOW)).getAllByRole("listitem");
  expect(rules.map((item) => /HTTPS|HTTP/.exec(item.textContent!)![0])).toEqual(["HTTP", "HTTPS"]);
  expect(within(web.getByRole("list", { name: "Usado em" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["regra 2 do datacenter", "regra 0 da máquina 100"]);
  within(rules[1]!).getByRole("button", { name: "Subir a regra 1" });
  within(rules[1]!).getByRole("switch", { name: "Regra 1 ligada" });
  within(rules[1]!).getByRole("button", { name: "Remover a regra 1" });
  reset();

  const set = await detail(mount(at("ipsets", "gerencia"), linux()), "gerencia");
  const entries = within(await set.findByRole("list", { name: "Entradas" }, SLOW)).getAllByRole("listitem");
  expect(entries.map((item) => item.textContent)).toEqual(["10.0.0.0/24Rede da equipe", "100.64.0.0/10Tailscale"]);
  within(entries[0]!).getByRole("button", { name: "Remover 10.0.0.0/24" });
});

// SPECSFY: SPEC-0102 AC-018 US-003 FR-006
test("AC-018: the log of a node is read only when asked", async () => {
  const w = linux();
  const ui = mount(at("options", undefined, "node/pve1"), w);
  const scope = await section(ui);
  await scope.findByRole("button", { name: "Ver log" }, SLOW);
  expect(reads(w, "log")).toBe(0);
  fireEvent.click(scope.getByRole("button", { name: "Ver log" }));
  const log = await scope.findByRole("region", { name: "Log do firewall" }, SLOW);
  await waitFor(() => expect(log.textContent!.includes("DPT=5900")).toBe(true), SLOW);
  expect(callsTo(w, "GET", `${ROUTE}/log`)[0]!.query.get("node")).toBe("pve1");
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: a new rule goes from the form to the plan and is sent to the end of the list", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/firewall", w);
  const form = await openCreate(ui, "Nova regra");
  fireEvent.click(form.getByRole("radio", { name: /^Protocolo e portas/ }));
  type(form.getByLabelText("Protocolo"), "tcp");
  type(form.getByLabelText("Porta de destino"), "5432");
  form.getByText(/Sem origem, esta regra aceita de qualquer lugar/);
  type(form.getByLabelText("Origem"), "+gerencia");
  expect(form.queryByText(/Sem origem, esta regra aceita/) === null).toBe(true);
  const suggested = [...document.getElementById(form.getByLabelText("Origem").getAttribute("list")!)!.querySelectorAll("option")].map((option) => option.value);
  expect(suggested).toEqual(["escritorio", "filial", "+gerencia"]);
  type(form.getByLabelText("Comentário"), "Banco");
  await click(form, "Ver o plano");
  const plan = await dialog("Nova regra");
  await plan.findByText("Porta de destino", { selector: "dt" }, SLOW);
  expect([fact(plan, "Porta de destino"), fact(plan, "Origem"), fact(plan, "Posição")]).toEqual(["5432", "+gerencia", "6"]);
  expect(runs(w)).toEqual([]);
  const before = reads(w, "rules");
  await confirm("Nova regra");
  expect(runs(w)).toEqual([run("rule add", [], { direction: "in", action: "ACCEPT", proto: "tcp", dport: "5432", source: "+gerencia", comment: "Banco", pos: "6" })]);
  await click(await dialog("Nova regra"), "Fechar");
  await waitFor(() => expect(reads(w, "rules") > before).toBe(true), SLOW);
});

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: a rule that uses a group swaps the form, and a wrong port is said in its field", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/firewall", w);
  const form = await openCreate(ui, "Nova regra");
  fireEvent.click(form.getByRole("radio", { name: /^Protocolo e portas/ }));
  type(form.getByLabelText("Protocolo"), "tcp");
  const port = form.getByLabelText("Porta de destino");
  type(port, "8000-8100");
  fireEvent.blur(port);
  await waitFor(() => expect(describedBy(port).includes("8000:8100")).toBe(true), SLOW);
  expect([port.getAttribute("aria-invalid"), disabled(form.getByRole("button", { name: "Ver o plano" }))]).toEqual(["true", true]);

  fireEvent.click(form.getByRole("radio", { name: /^Usar um grupo/ }));
  expect([form.queryByLabelText("Ação"), form.queryByLabelText("Origem")].every((field) => field === null)).toBe(true);
  type(form.getByLabelText("Grupo"), "web");
  type(form.getByLabelText("Interface"), "vmbr0");
  type(form.getByLabelText("Entra em"), "start");
  await click(form, "Ver o plano");
  await confirm("Nova regra");
  expect(runs(w)).toEqual([run("rule add", [], { "use-group": "web", iface: "vmbr0" })]);
});

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: editing opens with the present values and sends only what changed, with the emptied field empty", async () => {
  const w = linux();
  const ui = mount(at("rules", "3"), w);
  const form = await openEdit(ui, "Regra 3", "Editar a regra 3");
  expect(["Protocolo", "Porta de destino", "Origem", "Comentário"].map((label) => valueOf(form.getByLabelText(label)))).toEqual(["tcp", "8000:8100", "escritorio", "Ambiente de teste"]);
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(form.getByLabelText("Porta de destino"), "8000:8050");
  type(form.getByLabelText("Comentário"), "");
  await click(form, "Atualizar");
  const plan = await dialog("Editar a regra 3");
  const table = within(await plan.findByRole("table", {}, SLOW));
  expect(table.getAllByRole("row").slice(1).map((line) => line.textContent)).toEqual(["Porta de destino8000:81008000:8050", "ComentárioAmbiente de testevazio"]);
  await confirm("Editar a regra 3");
  expect(runs(w)).toEqual([run("rule set", ["3"], { dport: "8000:8050", comment: "", expect: DIGEST })]);
});

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: moving a rule up and down carries the digest that was read, and the ends of the list say why they stop", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/firewall", w);
  const rules = await grid(ui, "Regras");
  const up = rules.getByRole("button", { name: "Subir a regra 0" });
  expect([disabled(up), describedBy(up)]).toEqual([true, "Já é a primeira"]);
  expect(disabled(rules.getByRole("button", { name: "Descer a regra 5" }))).toBe(true);
  fireEvent.click(rules.getByRole("button", { name: "Descer a regra 1" }));
  const plan = await dialog("Mover a regra 1");
  const order = await plan.findByRole("list", { name: "Ordem nova" }, SLOW);
  expect(within(order).getAllByRole("listitem")[2]!.textContent!.includes("SSH")).toBe(true);
  await confirm("Mover a regra 1");
  expect(runs(w)).toEqual([run("rule move", ["1"], { to: "2", expect: DIGEST })]);
  await click(await dialog("Mover a regra 1"), "Fechar");

  fireEvent.click(row(await grid(ui, "Regras"), "5").cells[1]!);
  await click(await detail(ui, "Regra 5"), "Mover para");
  const form = await dialog("Mover a regra 5");
  type(form.getByLabelText("Posição nova"), "0");
  await click(form, "Ver o plano");
  await confirm("Mover a regra 5");
  expect(runs(w).at(-1)).toEqual(run("rule move", ["5"], { to: "0", expect: DIGEST }));
});

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: the switch of a rule goes through a plan, in the list and in a group", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/firewall", w);
  const off = (await grid(ui, "Regras")).getByRole("switch", { name: "Regra 3 ligada" });
  expect(off.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(off);
  await dialog("Ligar a regra 3");
  expect(runs(w)).toEqual([]);
  await confirm("Ligar a regra 3");
  expect(runs(w)).toEqual([run("rule set", ["3"], { enable: true, expect: DIGEST })]);
  reset();

  const other = linux();
  const web = await detail(mount(at("groups", "web"), other), "web");
  fireEvent.click(await web.findByRole("switch", { name: "Regra 0 ligada" }, SLOW));
  await confirm("Desligar a regra 0 do grupo web");
  expect(runs(other)).toEqual([run("rule set", ["0"], { group: "web", disable: true, expect: pveRulesDigest(proxmoxFirewall().groups[0]!.rules) })]);
});

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: a group, an alias, an IP set and an entry are created and changed by their commands", async () => {
  const w = linux();
  const ui = mount(at("groups"), w);
  const group = await openCreate(ui, "Novo grupo");
  type(group.getByLabelText("Nome"), "banco");
  await click(group, "Ver o plano");
  await confirm("Novo grupo");
  await click(await dialog("Novo grupo"), "Fechar");
  fireEvent.click(within((await section(ui)).getByRole("tablist")).getByRole("tab", { name: "Aliases" }));
  await grid(ui, "Aliases");
  const alias = await openCreate(ui, "Novo alias");
  type(alias.getByLabelText("Nome"), "vpn");
  type(alias.getByLabelText("Endereço"), "192.0.2.0/24");
  await click(alias, "Ver o plano");
  await confirm("Novo alias");
  await click(await dialog("Novo alias"), "Fechar");
  fireEvent.click(row(await grid(ui, "Aliases"), "filial").cells[1]!);
  const edit = await openEdit(ui, "filial", "Editar filial");
  type(edit.getByLabelText("Comentário"), "Rede da filial");
  await click(edit, "Atualizar");
  await confirm("Editar filial");
  expect(runs(w)).toEqual([run("group create", ["banco"]), run("alias create", ["vpn"], { cidr: "192.0.2.0/24" }), run("alias set", ["filial"], { comment: "Rede da filial" })]);
  reset();

  const other = linux();
  const page = mount(at("ipsets", "gerencia"), other);
  await click(await detail(page, "gerencia"), "Nova entrada");
  const entry = await dialog("Nova entrada em gerencia");
  type(entry.getByLabelText("Endereço"), "10.0.0.9");
  fireEvent.click(entry.getByRole("switch", { name: "Deixar de fora" }));
  await click(entry, "Ver o plano");
  await confirm("Nova entrada em gerencia");
  expect(runs(other)).toEqual([run("ipset add", ["gerencia", "10.0.0.9"], { nomatch: true })]);
}, 30000);

// SPECSFY: SPEC-0102 AC-019 US-003 FR-006 NFR-003
test("AC-019: each removal lists what goes along, and what is in use is refused with the places", async () => {
  const w = linux();
  const ui = mount(at("rules", "4"), w);
  await click(await detail(ui, "Regra 4"), "Remover");
  await confirm("Remover a regra 4", "Confirmar remoção");
  expect(runs(w)).toEqual([run("rule remove", ["4"], { expect: DIGEST })]);
  reset();

  const used = linux();
  await click(await detail(mount(at("groups", "web"), used), "web"), "Remover");
  const refused = await dialog("Remover web");
  await refused.findByText(/web está em uso/, {}, SLOW);
  expect(refused.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["regra 2 do datacenter", "regra 0 da máquina 100"]);
  expect(refused.queryByRole("button", { name: "Confirmar remoção" }) === null).toBe(true);
  reset();

  const free = linux({}, { ...datacenter({ ipsets: [{ name: "antigos", comment: null, entries: [{ cidr: "192.0.2.7", nomatch: false, comment: null }] }] }) });
  await click(await detail(mount(at("ipsets", "antigos"), free), "antigos"), "Remover");
  const plan = await dialog("Remover antigos");
  await plan.findByRole("list", { name: "Sai junto" }, SLOW);
  expect(disabled(plan.getByRole("button", { name: "Confirmar remoção" }))).toBe(true);
  fireEvent.click(plan.getByRole("switch", { name: "Remover também as entradas" }));
  await confirm("Remover antigos", "Confirmar remoção");
  expect(runs(free)).toEqual([run("ipset remove", ["antigos"], { force: true })]);
});

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: turning the datacenter on without a rule for the management is refused, and only goes on with the switch", async () => {
  const w = linux({}, datacenter({ enabled: false, rules: [] }));
  const ui = mount(at("options"), w);
  await click(await section(ui), "Editar opções");
  const form = await dialog("Editar opções");
  fireEvent.click(form.getByRole("switch", { name: "Firewall ligado" }));
  await click(form, "Atualizar");
  const plan = await dialog("Editar opções");
  const alert = await plan.findByRole("alert", {}, SLOW);
  expect(/O plano foi recusado/.test(alert.textContent!) && /nenhuma regra do datacenter ou do nó aceita a porta 8006/.test(alert.textContent!)).toBe(true);
  plan.getByRole("button", { name: MANAGEMENT });
  expect(disabled(plan.getByRole("button", { name: "Confirmar" }))).toBe(true);
  expect(runs(w)).toEqual([]);
  fireEvent.click(plan.getByRole("switch", { name: ALLOW }));
  await confirm("Editar opções");
  expect(runs(w)).toEqual([run("options set", [], { enable: true, "allow-lockout": true })]);
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: the refusal offers the rule of the management, which opens filled in", async () => {
  const w = linux({}, datacenter({ enabled: false, rules: [] }));
  const ui = mount(at("options"), w);
  await click(await section(ui), "Editar opções");
  const form = await dialog("Editar opções");
  fireEvent.click(form.getByRole("switch", { name: "Firewall ligado" }));
  await click(form, "Atualizar");
  await click(await dialog("Editar opções"), MANAGEMENT);
  const rule = await dialog("Nova regra");
  await rule.findByRole("button", { name: "Ver o plano" }, SLOW);
  expect(["Sentido", "Ação", "Protocolo", "Porta de destino"].map((label) => valueOf(rule.getByLabelText(label)))).toEqual(["in", "ACCEPT", "tcp", "8006"]);
  await click(rule, "Ver o plano");
  await confirm("Nova regra");
  expect(runs(w)).toEqual([run("rule add", [], { direction: "in", action: "ACCEPT", proto: "tcp", dport: "8006", comment: "Gerência do Proxmox" })]);
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: the rule that covers the management has a mark, and removing it or turning it off waits for the switch", async () => {
  const w = linux();
  const ui = mount(at("rules", "0"), w);
  const rule = await detail(ui, "Regra 0");
  rule.getByText("cobre a gerência");
  await click(rule, "Remover");
  const plan = await dialog("Remover a regra 0");
  await plan.findByRole("switch", { name: ALLOW }, SLOW);
  expect(disabled(plan.getByRole("button", { name: "Confirmar remoção" }))).toBe(true);
  fireEvent.click(plan.getByRole("switch", { name: ALLOW }));
  await confirm("Remover a regra 0", "Confirmar remoção");
  expect(runs(w)).toEqual([run("rule remove", ["0"], { expect: DIGEST, "allow-lockout": true })]);
  reset();

  const other = linux();
  await click(await detail(mount(at("rules", "0"), other), "Regra 0"), "Desligar");
  const off = await dialog("Desligar a regra 0");
  await off.findByRole("switch", { name: ALLOW }, SLOW);
  expect([disabled(off.getByRole("button", { name: "Confirmar" })), runs(other).length]).toEqual([true, 0]);
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: a list that changed after it was read is not written over, and is read again", async () => {
  const w = linux();
  const ui = mount(at("rules", "4"), w);
  const rule = await detail(ui, "Regra 4");
  // Someone puts a rule first: the plan is of another list.
  const now = datacenter({ rules: [pveRule({ macro: "Ping" }), ...proxmoxFirewall().cluster.rules].map((entry, pos) => ({ ...entry, pos })) });
  w.ops.planPayload = (body) => proxmoxFirewallAnswer(now, body.command, body.args, body.options).plan ?? {};
  await click(rule, "Remover");
  const plan = await dialog("Remover a regra 4");
  await plan.findByText(STALE, {}, SLOW);
  expect(plan.queryByRole("button", { name: "Confirmar remoção" }) === null).toBe(true);
  const before = reads(w, "rules");
  await click(plan, "Fechar");
  await waitFor(() => expect(reads(w, "rules") > before).toBe(true), SLOW);
  expect(runs(w)).toEqual([]);
  reset();

  // It changed between the plan and the run: the service refuses, and nothing was sent.
  const late = linux();
  late.ops.outcome = { status: "failed", exit_code: 2, result: { ok: false, error: { code: 2, message: "The rules of the datacenter changed since they were read, so nothing was sent. Read them again with: setupvibe linux proxmox firewall rule list" } } };
  await click(await detail(mount(at("rules", "4"), late), "Regra 4"), "Remover");
  await confirm("Remover a regra 4", "Confirmar remoção");
  const failed = await dialog("Remover a regra 4");
  failed.getByText(STALE);
  const read = reads(late, "rules");
  await click(failed, "Fechar");
  await waitFor(() => expect(reads(late, "rules") > read).toBe(true), SLOW);
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001
test("AC-020: with the firewall of the datacenter off, every level says that its rules are not in effect", async () => {
  const notice = /O firewall do datacenter está desligado: as regras existem, mas não valem/;
  for (const level of [undefined, "node/pve1", "guest/100", "guest/101"]) {
    const scope = await section(mount(at("rules", undefined, level), linux({}, datacenter({ enabled: false }))));
    await scope.findByText(notice, {}, SLOW);
    reset();
  }
  const own = await section(mount(at("rules", undefined, "guest/101"), linux()));
  await own.findByText(/O firewall desta máquina está desligado/, {}, SLOW);
  expect(own.queryByText(notice) === null).toBe(true);
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001
test("AC-020: empty, a read that failed, a token without the privilege and a node that does not answer have their own state", async () => {
  const empty = await section(mount("/proxmox/casa/firewall", linux({}, proxmoxFirewallEmpty())));
  await empty.findByText("Nenhuma regra neste nível", {}, SLOW);
  reset();

  const w = linux({ proxmoxFirewallError: { all: { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const failed = await section(mount("/proxmox/casa/firewall", w));
  await failed.findByText("O servidor demorou demais para responder.", {}, SLOW);
  w.proxmoxFirewallError = undefined;
  await click(failed, "Tentar de novo");
  await failed.findByRole("grid", { name: "Regras do firewall de casa" }, SLOW);
  reset();

  const forbidden = await section(mount(at("rules", undefined, "guest/100"), linux({ proxmoxFirewallError: { all: { status: 403, code: "forbidden", details: { kind: "forbidden" } } } })));
  await forbidden.findByText(/VM\.Audit em \/vms\/100/, {}, SLOW);
  reset();

  const down = linux();
  const offline = await section(mount(at("rules", undefined, "node/pve2"), down));
  await offline.findByText("O nó pve2 não responde", {}, SLOW);
  expect(callsTo(down, "GET", `${ROUTE}/rules`).length).toBe(0);
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001
test("AC-020: a refused plan, an answer of Proxmox with an error and a run in progress are said in the dialog", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 2, message: "The group banco already exists." } } as any;
  const ui = mount(at("groups"), w);
  const form = await openCreate(ui, "Novo grupo");
  type(form.getByLabelText("Nome"), "banco");
  await click(form, "Ver o plano");
  await (await dialog("Novo grupo")).findByText("The group banco already exists.", {}, SLOW);
  expect(runs(w)).toEqual([]);
  reset();

  const broken = linux();
  broken.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "Proxmox answered 500: unable to write" } } };
  await click(await detail(mount(at("rules", "4"), broken), "Regra 4"), "Remover");
  await confirm("Remover a regra 4", "Confirmar remoção");
  (await dialog("Remover a regra 4")).getByText("Proxmox answered 500: unable to write");
});

// SPECSFY: SPEC-0102 AC-020 US-003 FR-006 NFR-001
test("AC-020: on a phone the tabs are a list of choice and the rules are cards", async () => {
  screenOf(390);
  const ui = mount("/proxmox/casa/firewall", linux({}, { ...proxmoxFirewall(), nodes: { pve1: pveFirewallState({ policyIn: null, policyOut: null }) } }));
  const scope = await section(ui);
  const list = within(await scope.findByRole("list", { name: "Regras do firewall de casa" }, SLOW));
  expect([list.getAllByRole("link").length, scope.queryByRole("grid") === null, scope.queryByRole("tablist") === null]).toEqual([6, true, true]);
  list.getByRole("switch", { name: "Regra 3 ligada" });
  type(scope.getByLabelText("O que ver"), "aliases");
  await scope.findByRole("list", { name: "Aliases do firewall de casa" }, SLOW);
  expect(here()).toBe("/proxmox/casa/firewall/aliases");
});
