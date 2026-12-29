/** The page of one node of Proxmox on the web (spec 0106, US-003): what it reads in each tab, its services, updates, DNS, time, certificates, log and tasks, and its restart and shutdown. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxNodeAnswer, proxmoxNodeCalm, proxmoxNodeSample, PVE_QUORUM_LOST, type ProxmoxNodeSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const PAGE = "/proxmox/casa/node/pve1";
const READS = "/api/v1/proxmox/casa/nodes/pve1";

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
/** A server with pve1 as the sample; each plan comes from what the page asked. */
const linux = (sample: ProxmoxNodeSample = proxmoxNodeSample(), overrides: Partial<World> = {}) => {
  const w = world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxNodes: { "casa/pve1": sample }, ...overrides });
  w.ops.steps = [{ id: "proxmox-node", description: "Step" }];
  w.ops.planPayload = (body) => proxmoxNodeAnswer(sample, body.command, body.args, body.options).plan ?? {};
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, followed: true } } };
  return w;
};
const at = (tab: string) => `${PAGE}/${tab}`;
const read = (w: World, resource: string) => callsTo(w, "GET", `${READS}/${resource}`);
const sent = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const plans = (w: World) => sent(w).filter((body) => body.dry_run);
const runs = (w: World) => sent(w).filter((body) => body.confirm).map(({ plan_id: _id, ...body }) => body);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const here = () => decodeURIComponent(location.pathname) + location.search;
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";
const absent = (scope: Scope, role: string, name: string | RegExp) => scope.queryByRole(role as "button", { name }) === null;

const grid = async (ui: Scope, name: string) => within(await ui.findByRole("grid", { name }, SLOW));
const headers = (table: Scope) => table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent);
const row = (table: Scope, id: string) => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === id)! as HTMLTableRowElement;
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
const services = (ui: Scope) => grid(ui, "Serviços de pve1");
const tasks = (ui: Scope) => grid(ui, "Tarefas de pve1");
const upid = (sample: ProxmoxNodeSample, index: number) => sample.tasks[index]!.upid;

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0106 AC-018 US-003 FR-008
test("AC-018: the name of an online node on the Proxmox page is a link to its own page", async () => {
  const ui = mount("/proxmox", linux());
  const link = await ui.findByRole("link", { name: "pve1" }, SLOW);
  expect(link.getAttribute("href")).toBe(PAGE);
  fireEvent.click(link);
  await ui.findByRole("heading", { level: 1, name: "pve1" }, SLOW);
  expect(location.pathname).toBe(PAGE);
}, LONG);

// SPECSFY: SPEC-0106 AC-018 US-003 FR-008
test("AC-018: the summary shows version, kernel, uptime, the meters and the subscription, and reads nothing of the closed tabs", async () => {
  const w = linux();
  const ui = mount(PAGE, w);
  await ui.findByRole("meter", { name: "Memória" }, SLOW);
  expect(["CPU", "Memória", "Swap", "Disco do sistema"].map((name) => ui.getByRole("meter", { name }).getAttribute("aria-valuenow"))).toEqual(["23", "63", "6", "30"]);
  expect([fact(ui, "Versão do Proxmox"), fact(ui, "Kernel em uso"), fact(ui, "Assinatura")]).toEqual(["9.1.2", "6.14.8-2-pve", "sem assinatura"]);
  expect(ui.getByRole("tab", { name: "Resumo" }).getAttribute("aria-selected")).toBe("true");
  expect(["dns", "time", "log", "tasks"].map((resource) => read(w, resource).length)).toEqual([0, 0, 0, 0]);
});

// SPECSFY: SPEC-0106 AC-018 US-003 FR-008
test("AC-018: each notice of the summary leads to the tab that solves it", async () => {
  const ui = mount(PAGE, linux());
  const notices = within(await ui.findByRole("list", { name: "Avisos de pve1" }, SLOW));
  await waitFor(() => expect(notices.getAllByRole("listitem").length).toBe(5), SLOW);
  notices.getByText("O kernel 6.14.11-4-pve espera o nó reiniciar");
  notices.getByText("6 atualizações pendentes");
  notices.getByText("O serviço postfix falhou");
  notices.getByText("O certificado pveproxy-ssl.pem vence em 21 dias");
  notices.getByText("Repositório enterprise ligado sem assinatura");
  fireEvent.click(notices.getByRole("link", { name: "Ver certificados" }));
  await ui.findByRole("tab", { name: "Certificados", selected: true }, SLOW);
  expect(here()).toBe(at("certificates"));
}, LONG);

// SPECSFY: SPEC-0106 AC-018 US-003 FR-008
test("AC-018: a node with nothing to solve says so, and one that is offline or forbidden says why", async () => {
  const calm = mount(PAGE, linux(proxmoxNodeCalm()));
  await calm.findByText("Nada pede atenção neste nó", {}, SLOW);
  reset();

  const offline = mount(PAGE, linux(undefined, { proxmoxNodeError: { all: { status: 502, code: "proxmox_error", details: { kind: "unreachable", node: "pve1" } } } }));
  await offline.findByText("O nó pve1 não respondeu", {}, SLOW);
  expect(absent(offline, "button", "Reiniciar nó")).toBe(true);
  reset();

  const forbidden = mount(PAGE, linux(undefined, { proxmoxNodeError: { all: { status: 502, code: "proxmox_error", details: { kind: "forbidden" } } } }));
  await forbidden.findByText("O token não tem permissão para ler este nó", {}, SLOW);
  forbidden.getByText(/Sys\.Audit em \/nodes\/pve1/);
}, LONG);

// SPECSFY: SPEC-0106 AC-018 US-003 FR-008
test("AC-018: the services come in a table with the ID column, state, start on boot and the essential mark", async () => {
  screenOf(1600);
  const table = await services(mount(at("services"), linux()));
  expect(headers(table).slice(0, 4)).toEqual(["ID", "Descrição", "Estado", "Início com o nó"]);
  expect(cells(table, "pveproxy").slice(0, 4)).toEqual(["pveproxyessencial", "PVE API Proxy Server", "ativo", "sim"]);
  expect(cells(table, "postfix")[2]).toBe("falhou");
  expect(cells(table, "ksmtuned").slice(2, 4)).toEqual(["parado", "não"]);
  expect(cells(table, "systemd-journald")[3]).toBe("pelo systemd");
});

// SPECSFY: SPEC-0106 AC-018 US-003 FR-008
test("AC-018: on a phone the services become a list with the same actions", async () => {
  screenOf(390);
  const list = within(await mount(at("services"), linux()).findByRole("list", { name: "Serviços de pve1" }, SLOW));
  expect(list.getAllByRole("listitem").length).toBe(13);
  list.getByRole("button", { name: "Reiniciar chrony" });
  expect(disabled(list.getByRole("button", { name: "Parar pveproxy" }))).toBe(true);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0106 AC-019 US-003 FR-003
test("AC-019: the action of a service shows its plan and sends the operation of that service", async () => {
  const w = linux();
  const ui = mount(at("services"), w);
  await click(await services(ui), "Reiniciar chrony");
  const open = await dialog("Reiniciar chrony");
  await open.findByText("chrony, an NTP client/server", {}, SLOW);
  await click(open, "Confirmar");
  await (await dialog("Reiniciar chrony")).findByText("chrony reiniciado.", {}, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "node", "service", "restart"], args: ["chrony"], options: { connection: "casa", node: "pve1" }, confirm: true }]);
  const before = read(w, "services").length;
  await click(await dialog("Reiniciar chrony"), "Fechar");
  await waitFor(() => expect(read(w, "services").length).toBe(before + 1), SLOW);
}, LONG);

// SPECSFY: SPEC-0106 AC-019 US-003 FR-003 NFR-001
test("AC-019: an essential service never stops from here, and the page says why", async () => {
  const table = await services(mount(at("services"), linux()));
  const stop = table.getByRole("button", { name: "Parar pveproxy" });
  expect([disabled(stop), describedBy(stop)]).toEqual([true, "A conexão com o nó ou o cluster depende dos serviços essenciais: o SetupVibe nunca os para."]);
  expect(disabled(table.getByRole("button", { name: "Parar cron" }))).toBe(false);
});

// SPECSFY: SPEC-0106 AC-019 US-003 FR-003 NFR-001
test("AC-019: the restart of an essential service only goes with the confirmation, which sends allow-essential", async () => {
  const w = linux();
  await click(await services(mount(at("services"), w)), "Reiniciar pveproxy");
  const open = await dialog("Reiniciar pveproxy");
  await open.findByText(/A conexão pode cair por alguns segundos/, {}, SLOW);
  expect(disabled(open.getByRole("button", { name: "Confirmar" }))).toBe(true);
  fireEvent.click(open.getByRole("switch", { name: /Reiniciar mesmo assim/ }));
  await click(open, "Confirmar");
  await (await dialog("Reiniciar pveproxy")).findByRole("button", { name: "Fechar" }, SLOW);
  expect(runs(w).map((body) => body.options)).toEqual([{ connection: "casa", node: "pve1", "allow-essential": true }]);
}, LONG);

// SPECSFY: SPEC-0106 AC-019 US-003 FR-007 NFR-001
test("AC-019: the restart of the node shows the machines and only goes after its name is typed", async () => {
  const w = linux();
  const ui = mount(PAGE, w);
  await click(ui, "Reiniciar nó");
  const open = await dialog("Reiniciar pve1");
  const machines = within(await open.findByRole("list", { name: "Máquinas ligadas" }, SLOW));
  expect(machines.getAllByRole("listitem").length).toBe(3);
  open.getByText("O cluster continua com quórum: 2 de 3 votos, e precisa de 2.");
  const go = () => open.getByRole("button", { name: "Reiniciar o nó" });
  expect(disabled(go())).toBe(true);
  type(open.getByLabelText("Digite pve1 para confirmar"), "pve2");
  expect(disabled(go())).toBe(true);
  expect(runs(w)).toEqual([]);
  type(open.getByLabelText("Digite pve1 para confirmar"), "pve1");
  await click(open, "Reiniciar o nó");
  await (await dialog("Reiniciar pve1")).findByText("O pedido foi enviado a pve1.", {}, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "node", "power", "reboot"], args: ["pve1"], options: { connection: "casa", "confirm-name": "pve1" }, confirm: true }]);
}, LONG);

// SPECSFY: SPEC-0106 AC-019 US-003 FR-007 NFR-001
test("AC-019: without quorum the plan is refused, and the confirmation sends allow-quorum-loss", async () => {
  const w = linux(proxmoxNodeSample({ quorum: PVE_QUORUM_LOST }));
  await click(mount(PAGE, w), "Desligar nó");
  const open = await dialog("Desligar pve1");
  await open.findByText("Sem pve1, o cluster fica sem quórum: 1 de 3 votos, e precisa de 2.", {}, SLOW);
  type(open.getByLabelText("Digite pve1 para confirmar"), "pve1");
  expect(disabled(open.getByRole("button", { name: "Desligar o nó" }))).toBe(true);
  fireEvent.click(open.getByRole("switch", { name: /Continuar sem quórum/ }));
  await click(open, "Desligar o nó");
  await (await dialog("Desligar pve1")).findByRole("button", { name: "Fechar" }, SLOW);
  expect(plans(w).length).toBe(2);
  expect(runs(w)).toEqual([{ command: ["proxmox", "node", "power", "shutdown"], args: ["pve1"], options: { connection: "casa", "confirm-name": "pve1", "allow-quorum-loss": true }, confirm: true }]);
}, LONG);

// SPECSFY: SPEC-0106 AC-019 US-003 FR-007
test("AC-019: when the connection goes through the node, the page waits for it instead of showing an error", async () => {
  const w = linux(proxmoxNodeSample({ throughNode: true }));
  const ui = mount(PAGE, w);
  await click(ui, "Reiniciar nó");
  const open = await dialog("Reiniciar pve1");
  await open.findByText(/A conexão casa passa por pve1/, {}, SLOW);
  type(open.getByLabelText("Digite pve1 para confirmar"), "pve1");
  await click(open, "Reiniciar o nó");
  await click(await dialog("Reiniciar pve1"), "Fechar");
  await ui.findByText("Conexão perdida com pve1", {}, SLOW);
  const before = read(w, "status").length;
  await click(ui, "Tentar de novo");
  await ui.findByRole("meter", { name: "Memória" }, SLOW);
  expect(read(w, "status").length).toBe(before + 1);
}, LONG);

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0106 AC-020 US-003 FR-004
test("AC-020: the updates show both versions, the notes of a package and the command for the node, without a button that installs", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount(at("updates"), w);
  const table = await grid(ui, "Atualizações de pve1");
  expect(cells(table, "pve-manager").slice(0, 3)).toEqual(["pve-managerProxmox Virtual Environment Management Tools", "9.1.2", "9.1.4"]);
  expect(cells(table, "proxmox-kernel-6.17.2-1-pve-signed")[1]).toBe("pacote novo");
  ui.getByText("apt update && apt dist-upgrade");
  ui.getByText("setupvibe proxmox node console pve1");
  expect(absent(ui, "button", /^Instalar/)).toBe(true);
  expect(read(w, "updates/changelog").length).toBe(0);
  await click(table, "Novidades de pve-manager");
  await (await dialog("Novidades de pve-manager")).findByText(/fix a problem of the previous version/, {}, SLOW);
  expect(read(w, "updates/changelog").map((call) => call.query.get("package"))).toEqual(["pve-manager"]);
}, LONG);

// SPECSFY: SPEC-0106 AC-020 US-003 FR-004
test("AC-020: the list of packages is read again by its own operation, and a node up to date says so", async () => {
  const w = linux(proxmoxNodeCalm());
  const ui = mount(at("updates"), w);
  await ui.findByText("pve1 está em dia", {}, SLOW);
  await click(ui, "Atualizar lista");
  await click(await dialog("Atualizar a lista de pacotes de pve1"), "Confirmar");
  await (await dialog("Atualizar a lista de pacotes de pve1")).findByText("A lista de pacotes foi atualizada.", {}, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "node", "update", "refresh"], args: ["pve1"], options: { connection: "casa" }, confirm: true }]);
}, LONG);

// SPECSFY: SPEC-0106 AC-020 US-003 FR-005
test("AC-020: the button of the DNS only turns on with a change, and sends the whole list of servers", async () => {
  const w = linux();
  const ui = mount(at("network"), w);
  await click(ui, "Editar DNS");
  const form = await dialog("DNS de pve1");
  const save = () => form.getByRole("button", { name: "Atualizar" });
  expect([(form.getByLabelText("Servidor DNS 1") as HTMLInputElement).value, (form.getByLabelText("Domínio de busca") as HTMLInputElement).value, disabled(save())]).toEqual(["192.168.1.1", "casa.lan", true]);
  const second = form.getByLabelText("Servidor DNS 2");
  type(second, "1.1.1");
  fireEvent.blur(second);
  expect([disabled(save()), describedBy(second)]).toEqual([true, "Use um endereço IPv4 ou IPv6, como 1.1.1.1."]);
  type(second, "9.9.9.9");
  await click(form, "Atualizar");
  const plan = await dialog("DNS de pve1");
  await plan.findByText("192.168.1.1, 9.9.9.9", {}, SLOW);
  await click(plan, "Confirmar");
  await (await dialog("DNS de pve1")).findByText("O DNS de pve1 foi atualizado.", {}, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "node", "dns", "set"], args: ["pve1"], options: { connection: "casa", server: "192.168.1.1\n9.9.9.9" }, confirm: true }]);
}, LONG);

// SPECSFY: SPEC-0106 AC-020 US-003 FR-005
test("AC-020: the time zone comes from a list that is searched", async () => {
  const w = linux();
  const ui = mount(at("network"), w);
  await click(ui, "Editar fuso");
  const form = await dialog("Fuso horário de pve1");
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(form.getByLabelText("Buscar fuso"), "lisb");
  const list = form.getByLabelText("Fuso horário") as HTMLSelectElement;
  expect([...list.options].filter((option) => !option.hidden).map((option) => option.value)).toEqual(["Europe/Lisbon"]);
  // The only result is not marked as chosen before the person picks it: a click on it has to count.
  expect(list.value).toBe("");
  type(list, "Europe/Lisbon");
  await click(form, "Atualizar");
  await click(await dialog("Fuso horário de pve1"), "Confirmar");
  await (await dialog("Fuso horário de pve1")).findByText("O fuso horário de pve1 foi atualizado.", {}, SLOW);
  expect(runs(w).map((body) => [body.command.join(" "), body.options])).toEqual([["proxmox node time set", { connection: "casa", timezone: "Europe/Lisbon" }]]);
}, LONG);

// SPECSFY: SPEC-0106 AC-020 US-003 FR-006
test("AC-020: a certificate that is about to end is marked with the days it has left", async () => {
  const ui = mount(at("certificates"), linux());
  const expiring = within(await ui.findByRole("region", { name: "pveproxy-ssl.pem" }, SLOW));
  expiring.getByText("vence em 21 dias");
  expect(expiring.getByText("vence em 21 dias").closest("[data-state]")!.getAttribute("data-state")).toBe("warn");
  const good = within(ui.getByRole("region", { name: "pve-ssl.pem" }));
  expect(good.getByText("válido").closest("[data-state]")!.getAttribute("data-state")).toBe("ok");
  expect(fact(good, "Dias restantes")).toBe("309");
});

// SPECSFY: SPEC-0106 AC-020 US-003 FR-006
test("AC-020: the log reads what the filters ask, in a named area, and keeps nothing in the browser", async () => {
  const w = linux();
  const ui = mount(at("log"), w);
  const box = await ui.findByRole("log", { name: "Registros de pve1" }, SLOW);
  expect(box.textContent!.includes("status update time")).toBe(true);
  expect(read(w, "log").map((call) => Object.fromEntries(call.query))).toEqual([{ lines: "100" }]);
  type(ui.getByRole("textbox", { name: "Serviço" }), "corosync");
  await waitFor(() => expect(read(w, "log").length).toBe(2), SLOW);
  type(ui.getByLabelText("Período"), "1d");
  await waitFor(() => expect(read(w, "log").length).toBe(3), SLOW);
  expect(Object.fromEntries(read(w, "log")[2]!.query)).toEqual({ lines: "100", since: "1d", service: "corosync" });
  await click(ui, "Atualizar registros");
  await waitFor(() => expect(read(w, "log").length).toBe(4), SLOW);
  const kept = [localStorage, sessionStorage].flatMap((storage) => Array.from({ length: storage.length }, (_, index) => storage.getItem(storage.key(index)!) ?? "")).join("\n");
  expect(kept.includes("corosync[")).toBe(false);
}, LONG);

// SPECSFY: SPEC-0106 AC-020 US-003 FR-006
test("AC-020: the whole row of a task opens its detail with the log, by mouse and by keyboard", async () => {
  screenOf(1600);
  const sample = proxmoxNodeSample();
  const w = linux(sample);
  const ui = mount(at("tasks"), w);
  const table = await tasks(ui);
  expect(headers(table)[0]).toBe("ID");
  fireEvent.click(row(table, upid(sample, 2)).cells[3]!);
  await ui.findByRole("heading", { level: 1, name: "Backup 100" }, SLOW);
  const detail = within(document.querySelector<HTMLElement>("main")!);
  await detail.findByText(/storage 'nas' is not online/, {}, SLOW);
  expect([fact(detail, "ID completo"), here()]).toEqual([upid(sample, 2), `${at("tasks")}/${upid(sample, 2)}`]);
  fireEvent.click(detail.getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(here()).toBe(at("tasks")), SLOW);
  fireEvent.keyDown(row(await tasks(ui), upid(sample, 1)), { key: "Enter" });
  await waitFor(() => expect(here()).toBe(`${at("tasks")}/${upid(sample, 1)}`), SLOW);
}, LONG);

// SPECSFY: SPEC-0106 AC-020 US-003 FR-006
test("AC-020: the filter of the tasks keeps only the ones that failed, without changing the address", async () => {
  const sample = proxmoxNodeSample();
  const w = linux(sample);
  const ui = mount(at("tasks"), w);
  await tasks(ui);
  fireEvent.click(ui.getByRole("switch", { name: "Só com erro" }));
  await waitFor(() => expect(read(w, "tasks").at(-1)!.query.get("errors")).toBe("true"), SLOW);
  await waitFor(() => expect(ui.getByRole("grid", { name: "Tarefas de pve1" }).querySelectorAll("tr[data-row]").length).toBe(2), SLOW);
  expect(here()).toBe(at("tasks"));
}, LONG);
