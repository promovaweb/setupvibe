/** The runs of Ansible on the web (spec 0110, US-003): the playbooks and their plan, a run followed live, and the history with every end. */
import { afterEach, expect, test } from "bun:test";
import type { AnsibleRun } from "../../src/lib/types.ts";
import { browserLeftovers, callsTo, FakeSocket, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { ANSIBLE_INSTALL, ansibleCut, ansibleLoja, ansiblePartialRun, ansibleRun, ansibleRunId, ansibleSample, type AnsibleSample } from "./fixtures.ts";

const SLOW = { timeout: 6000 };
const LONG = 30_000;
const PLACE = "/ansible/infra/producao";
const SITE = `${PLACE}/playbooks/site.yml`;
const runPath = (id: string, env = "producao") => `/ansible/infra/${env}/history/${id}`;
const PARTIAL = ansibleRunId(7);
/** What a person could type by mistake: the page never repeats it. */
const TYPED = "Um-valor-que-ninguem-ve-58";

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
const here = () => location.pathname + location.search;
const operations = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const confirmed = (w: World) => operations(w).filter((body) => body.confirm).map(({ command, args, options }) => ({ command: command.join(" "), args, options }));
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const main = () => within(document.querySelector<HTMLElement>("main")!);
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
  await waitFor(() => expect((scope.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(false), SLOW);
  fireEvent.click(scope.getByRole("button", { name }));
};
const items = (list: HTMLElement) => within(list).getAllByRole("listitem").map((item) => item.textContent ?? "");
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
/** The routes of the operations this file needs, in front of the ones of the harness. */
function serving(answer: (method: string, path: string, body: any) => Response | undefined): void {
  const before = globalThis.fetch;
  (globalThis as any).fetch = async (input: string | URL | Request, init: RequestInit = {}) =>
    answer((init.method ?? "GET").toUpperCase(), new URL(String(input), location.origin).pathname, init.body ? JSON.parse(String(init.body)) : undefined) ?? before(input as RequestInfo, init);
}
/** A sample with one run going on, and how to change it as the service would. */
function going(count: number, whole = ansiblePartialRun({ id: ansibleRunId(50) })) {
  const sample = ansibleSample();
  sample.runs!.unshift(ansibleCut(whole, count));
  return { sample, id: whole.id, whole, put: (run: AnsibleRun) => void (sample.runs![sample.runs!.findIndex((entry) => entry.id === whole.id)] = run) };
}

/* ------------------------------------------------------------------ AC-022 */

// SPECSFY: AC-022
// SPECSFY: SPEC-0110 AC-022 US-003 FR-009
test("AC-022: the tab lists the playbooks with the target and the last run, and the row opens the playbook at its own address", async () => {
  const ui = mount(`${PLACE}/playbooks`, server());
  const table = await grid(ui, "Playbooks de infra");
  expect(headers(table).slice(0, 3)).toEqual(["ID", "Alvo", "Última execução"]);
  await waitFor(() => expect(cells(table, "site.yml")[2]).toContain("Falhou em parte"), SLOW);
  expect(cells(table, "site.yml")[1]).toBe("webdb");
  expect(cells(table, "playbooks/backup.yml")[2]).toContain("Cancelada");
  expect(cells(table, "antigo.yml")[1]).toContain("Não foi possível ler");
  expect(table.getByRole("link", { name: "playbooks/backup.yml" }).getAttribute("href")).toBe(`${PLACE}/playbooks/playbooks%2Fbackup.yml`);
  fireEvent.click(table.getByRole("link", { name: "site.yml" }));
  await ui.findByRole("heading", { level: 1, name: "site.yml" }, SLOW);
  expect(here()).toBe(SITE);
}, LONG);

// SPECSFY: AC-022
// SPECSFY: SPEC-0110 AC-022 US-003 FR-009
test("AC-022: a playbook shows its tasks in order, the tags, the machines and the warnings, with the actions in the order of care", async () => {
  const w = server();
  const ui = mount(SITE, w);
  const tasks = await ui.findByRole("list", { name: "Tarefas em ordem" }, SLOW);
  expect(items(tasks).map((text) => text.replace(/^\d+/, "")).map((text) => text.slice(0, 16))).toEqual(["Instalar o nginx", "Gravar a configu", "Reiniciar o ngin", "Conferir o Postg"]);
  expect(items(ui.getByRole("list", { name: "Máquinas alcançadas" }))).toEqual(["db-01", "web-01", "web-02"]);
  const actions = main().getAllByRole("button").map((button) => button.textContent);
  const order = ["Conferir sintaxe", "Simular", "Executar"].map((name) => actions.indexOf(name));
  expect(order.every((index) => index >= 0) && order[0]! < order[1]! && order[1]! < order[2]!).toBe(true);
  await click(main(), "Conferir sintaxe");
  await (await dialog("Conferir a sintaxe de site.yml")).findByText("A sintaxe está certa", {}, SLOW);
  expect(confirmed(w)).toEqual([{ command: "ansible playbook syntax", args: ["site.yml"], options: { project: "infra", env: "producao" } }]);
  reset();

  const encoded = mount(`${PLACE}/playbooks/${encodeURIComponent("playbooks/backup.yml")}`, server());
  await encoded.findByRole("heading", { level: 1, name: "playbooks/backup.yml" }, SLOW);
  await encoded.findByText("host_key_checking is off in ansible.cfg:3", {}, SLOW);
}, LONG);

// SPECSFY: AC-022
// SPECSFY: SPEC-0110 AC-022 US-003 FR-009
test("AC-022: the form asks only the environment, the rest is under more options, and the plan says which machines before anything runs", async () => {
  const w = server();
  const ui = mount(SITE, w);
  await ui.findByRole("list", { name: "Tarefas em ordem" }, SLOW);
  await click(main(), "Executar");
  const form = await dialog("Executar site.yml");
  expect((form.getByLabelText("Ambiente") as HTMLSelectElement).value).toBe("producao");
  const more = form.getByText("Mais opções").closest("details")!;
  expect([more.open, more.contains(form.getByLabelText("Só nestas máquinas ou grupos")), more.contains(form.getByLabelText("Ambiente"))]).toEqual([false, true, false]);
  type(form.getByLabelText("Só nestas máquinas ou grupos"), "web");
  type(form.getByLabelText("Só tarefas com estas tags"), "nginx, config");
  type(form.getByLabelText("Pular tarefas com estas tags"), "db");
  type(form.getByLabelText("Variáveis"), "versao=1.27\nporta=8080");
  await click(form, "Ver o plano");
  const plan = await dialog("Executar site.yml");
  await plan.findByText("2 máquinas serão alcançadas", {}, SLOW);
  expect(items(plan.getByRole("list", { name: "Máquinas alcançadas" }))).toEqual(["web-01", "web-02"]);
  expect(confirmed(w)).toEqual([]);
  await click(plan, "Executar");
  await waitFor(() => expect(here()).toMatch(/^\/ansible\/infra\/producao\/history\/[0-9a-f-]{36}$/), SLOW);
  expect(confirmed(w)).toEqual([{ command: "ansible playbook run", args: ["site.yml"], options: { project: "infra", env: "producao", limit: "web", tag: "nginx\nconfig", "skip-tag": "db", var: "versao=1.27\nporta=8080" } }]);
}, LONG);

// SPECSFY: AC-022
// SPECSFY: SPEC-0110 AC-022 US-003 FR-009
test("AC-022: a single command takes the target, the module and the arguments, and goes through the same plan", async () => {
  const w = server();
  const ui = mount(`${PLACE}/playbooks`, w);
  await grid(ui, "Playbooks de infra");
  await click(ui, "Comando avulso");
  const form = await dialog("Comando avulso em producao");
  await waitFor(() => expect(within(form.getByLabelText("Onde rodar")).getAllByRole("option").map((option) => option.textContent)).toContain("web"), SLOW);
  type(form.getByLabelText("Onde rodar"), "group:web");
  expect((form.getByLabelText("Módulo") as HTMLInputElement).value).toBe("command");
  type(form.getByLabelText("Argumentos"), "uptime");
  await click(form, "Ver o plano");
  const plan = await dialog("Comando avulso em producao");
  await plan.findByText("2 máquinas serão alcançadas", {}, SLOW);
  await click(plan, "Executar");
  await waitFor(() => expect(here()).toContain("/history/"), SLOW);
  expect(confirmed(w)).toEqual([{ command: "ansible adhoc", args: ["web"], options: { project: "infra", env: "producao", module: "command", args: "uptime" } }]);
}, LONG);

// SPECSFY: AC-022
// SPECSFY: SPEC-0110 AC-022 US-003 FR-009 NFR-002
test("AC-022: a secret in a variable is refused with the words of the service, is not repeated, and leads to the secrets", async () => {
  const ui = mount(SITE, server());
  await ui.findByRole("list", { name: "Tarefas em ordem" }, SLOW);
  serving((method, path) => (method === "POST" && path === "/api/v1/operations" ? json(400, { ok: false, error: { code: "invalid_argument", message: "An extra variable has a secret name or value.", details: { field: "options", option: "--var" } } }) : undefined));
  await click(main(), "Simular");
  const form = await dialog("Simular site.yml");
  type(form.getByLabelText("Variáveis"), `db_password=${TYPED}`);
  await click(form, "Ver o plano");
  const refused = await dialog("Simular site.yml");
  await refused.findByText("An extra variable has a secret name or value.", {}, SLOW);
  expect(refused.getByRole("link", { name: "Abrir os segredos" }).getAttribute("href")).toBe(`${PLACE}/secrets`);
  expect(browserLeftovers().includes(TYPED) || JSON.stringify(history.state).includes(TYPED)).toBe(false);
  await click(refused, "Voltar ao formulário");
  expect(((await dialog("Simular site.yml")).getByLabelText("Variáveis") as HTMLTextAreaElement).value).toBe("");
}, LONG);

/* ------------------------------------------------------------------ AC-023 */

// SPECSFY: AC-023
// SPECSFY: SPEC-0110 AC-023 US-003 FR-009 NFR-003
test("AC-023: a run that goes on shows the task of now, the totals and the machines, the ones that failed first, and follows to the end", async () => {
  const { sample, id, whole, put } = going(6);
  const ui = mount(runPath(id), server(sample));
  const now = within(await ui.findByRole("region", { name: "Andamento" }, SLOW));
  now.getByText("Gravar a configuração");
  const announced = now.getByRole("status");
  expect(announced.textContent).toBe("Tarefa 2: Gravar a configuração");
  const machines = await ui.findByRole("list", { name: "Resultado por máquina" }, SLOW);
  expect(items(machines)[0]).toContain("db-01");
  expect(items(machines)[0]).toContain("Sem conexão");
  put(ansibleCut(whole, 9));
  await waitFor(() => expect(now.getByRole("status").textContent).toBe("Tarefa 3: Reiniciar o nginx"), SLOW);
  // The announcement is of the task: no machine is in it.
  expect(/web-|db-/.test(now.getByRole("status").textContent!)).toBe(false);
  put(whole);
  await ui.findByText("1 de 3 máquinas terminou sem falha", {}, SLOW);
  expect(ui.queryByRole("region", { name: "Andamento" }) === null).toBe(true);
}, LONG);

// SPECSFY: AC-023
// SPECSFY: SPEC-0110 AC-023 US-003 FR-009 NFR-003
test("AC-023: opening the address again, or in another tab, continues from where the run is, with the task the service just reported", async () => {
  const { sample, id } = going(1);
  const running = { id: "op-live", mode: "run", status: "running", command: ["ansible", "playbook", "run"], args: ["site.yml"], options: { "--project": "infra", "--env": "producao" }, started_at: "2026-12-28T11:20:00.000Z" };
  for (const _turn of [1, 2]) {
    const ui = mount(runPath(id), server(sample));
    serving((method, path) => {
      if (method !== "GET") return undefined;
      if (path === "/api/v1/operations") return json(200, { ok: true, data: [running] });
      if (path === "/api/v1/operations/op-live") return json(200, { ok: true, data: { ...running, events: [{ seq: 1, at: "", event: { status: "info", play: "Servidores web", item: "Servidores web" } }, { seq: 2, at: "", event: { status: "start", task: "Instalar o nginx", item: "Instalar o nginx" } }, { seq: 3, at: "", event: { status: "ok", task: "Instalar o nginx", host: "web-01", hostStatus: "ok", item: "web-01" } }] } });
      return undefined;
    });
    await waitFor(() => expect(within(ui.getByRole("region", { name: "Andamento" })).getByRole("status").textContent).toBe("Tarefa 1: Instalar o nginx"), SLOW);
    expect(items(await ui.findByRole("list", { name: "Resultado por máquina" }, SLOW))[0]).toContain("web-01");
    FakeSocket.last().emit("operations", { id: "op-live", seq: 4, status: "running", event: { status: "start", task: "Gravar a configuração", item: "Gravar a configuração" } });
    await waitFor(() => expect(within(ui.getByRole("region", { name: "Andamento" })).getByRole("status").textContent).toBe("Tarefa 2: Gravar a configuração"), SLOW);
    reset();
  }
}, LONG);

// SPECSFY: AC-023
// SPECSFY: SPEC-0110 AC-023 US-003 FR-009 NFR-003
test("AC-023: cancelling asks first, says that what changed stays, and says cancelling until the run really ends", async () => {
  const { sample, id, whole, put } = going(6);
  const ui = mount(runPath(id), server(sample));
  const asked: string[] = [];
  const running = { id: "op-live", mode: "run", status: "running", command: ["ansible", "playbook", "run"], args: ["site.yml"], options: { "--project": "infra", "--env": "producao" } };
  serving((method, path) => {
    if (path === "/api/v1/operations" && method === "GET") return json(200, { ok: true, data: [running] });
    if (path !== "/api/v1/operations/op-live") return undefined;
    if (method === "DELETE") asked.push(path);
    return json(method === "DELETE" ? 202 : 200, { ok: true, data: { ...running, events: [] } });
  });
  await click(ui, "Cancelar execução");
  const sure = await dialog("Cancelar esta execução?");
  sure.getByText(/O que já mudou nas máquinas não volta atrás/);
  expect(asked).toEqual([]);
  await click(sure, "Continuar executando");
  expect(asked).toEqual([]);
  await click(ui, "Cancelar execução");
  await click(await dialog("Cancelar esta execução?"), "Cancelar execução");
  await ui.findByText("Cancelando", {}, SLOW);
  expect(asked).toEqual(["/api/v1/operations/op-live"]);
  expect(ui.queryByText("Execução cancelada") === null).toBe(true);
  // It is still so after the page is loaded again.
  const state = structuredClone(history.state);
  reset();
  const again = mount(runPath(id), server(sample), state);
  await again.findByText("Cancelando", {}, SLOW);
  put(ansibleCut({ ...whole, finishedAt: "2026-12-28T11:20:30.000Z" }, 6, "cancelled"));
  await again.findByText("Execução cancelada", {}, SLOW);
  expect(again.queryByText("Cancelando") === null).toBe(true);
}, LONG);

// SPECSFY: AC-023
// SPECSFY: SPEC-0110 AC-023 US-003 FR-009 NFR-003
test("AC-023: a run started in the terminal is cancelled by its own command", async () => {
  const { sample, id } = going(6);
  const w = server(sample);
  const ui = mount(runPath(id), w);
  await click(ui, "Cancelar execução");
  await click(await dialog("Cancelar esta execução?"), "Cancelar execução");
  await waitFor(() => expect(confirmed(w)).toEqual([{ command: "ansible playbook cancel", args: [id], options: {} }]), SLOW);
  await ui.findByText("Cancelando", {}, SLOW);
}, LONG);

// SPECSFY: AC-023
// SPECSFY: SPEC-0110 AC-023 US-003 FR-009
test("AC-023: repeating on the ones that failed opens the plan already filled, and leads to the new run", async () => {
  const w = server();
  const ui = mount(runPath(PARTIAL), w);
  await click(ui, "Repetir nas que falharam");
  const plan = await dialog("Repetir site.yml nas que falharam");
  await plan.findByText("2 máquinas serão alcançadas", {}, SLOW);
  expect(items(plan.getByRole("list", { name: "Máquinas alcançadas" }))).toEqual(["db-01", "web-02"]);
  await click(plan, "Executar");
  await waitFor(() => expect(here().startsWith(`${PLACE}/history/`) && here() !== runPath(PARTIAL)).toBe(true), SLOW);
  expect(confirmed(w)).toEqual([{ command: "ansible playbook retry", args: [PARTIAL], options: {} }]);
  expect((await ui.findByRole("link", { name: "Ver a execução anterior" }, SLOW)).getAttribute("href")).toBe(runPath(PARTIAL));
}, LONG);

/* ------------------------------------------------------------------ AC-024 */

// SPECSFY: AC-024
// SPECSFY: SPEC-0110 AC-024 US-003 FR-009
test("AC-024: the history lists what ran in the environment, and the filter stays out of the address and comes back", async () => {
  const ui = mount(`${PLACE}/history`, server());
  const table = await grid(ui, "Execuções em producao");
  expect(headers(table)).toEqual(["ID", "Tipo", "Alvo", "Estado", "Autor", "Início", "Duração"]);
  const row = cells(table, PARTIAL);
  expect([row[1], row[2], row[3], row[4], row[6]]).toEqual(["Execução", "site.yml", "Falhou em parte", "luiz", "1 min 35 s"]);
  expect(cells(table, ansibleRunId(4)).slice(1, 4)).toEqual(["Comando avulso", "command", "Concluída"]);
  expect(table.getAllByRole("row").some((line) => line.getAttribute("data-row") === ansibleRunId(3))).toBe(false);
  type(ui.getByLabelText("Estado"), "cancelled");
  await waitFor(() => expect(within(ui.getByRole("grid", { name: "Execuções em producao" })).getAllByRole("link").length).toBe(1), SLOW);
  expect(here()).toBe(`${PLACE}/history`);
  fireEvent.click(within(ui.getByRole("grid", { name: "Execuções em producao" })).getByRole("link"));
  await ui.findByText("Execução cancelada", {}, SLOW);
  expect(here()).toBe(runPath(ansibleRunId(6)));
  fireEvent.click(main().getByRole("link", { name: "Voltar" }));
  await grid(ui, "Execuções em producao");
  expect((ui.getByLabelText("Estado") as HTMLSelectElement).value).toBe("cancelled");
}, LONG);

// SPECSFY: AC-024
// SPECSFY: SPEC-0110 AC-024 US-003 FR-009 NFR-001
test("AC-024: a finished run shows each machine with its reason, the events by task and the differences", async () => {
  const ui = mount(runPath(PARTIAL), server());
  await ui.findByText("1 de 3 máquinas terminou sem falha", {}, SLOW);
  const machines = items(ui.getByRole("list", { name: "Resultado por máquina" }));
  expect(machines.map((text) => /(db|web)-\d\d/.exec(text)![0])).toEqual(["db-01", "web-02", "web-01"]);
  expect(machines[1]).toContain("Destination directory /etc/nginx does not exist");
  const events = within(ui.getByRole("region", { name: "O que aconteceu" }));
  events.getByText("Reiniciar o nginx");
  const difference = events.getByRole("region", { name: "Diferença em /etc/nginx/nginx.conf" });
  expect(difference.textContent).toContain("-worker_processes 2;");
  expect(difference.textContent).toContain("+worker_processes 4;");
  expect(difference.textContent).not.toContain("+server_tokens on;");
}, LONG);

// SPECSFY: AC-024
// SPECSFY: SPEC-0110 AC-024 US-003 FR-009 NFR-001
test("AC-024: each end has its own words and what to do next", async () => {
  const ends: Array<[string, string, string | undefined]> = [
    [ansibleRunId(5), "Simulação concluída", "Executar de verdade"],
    [ansibleRunId(6), "Execução cancelada", undefined],
    [ansibleRunId(2), "O tempo acabou antes do fim", undefined],
    [ansibleRunId(1), "Execução interrompida", undefined],
  ];
  for (const [id, words, action] of ends) {
    const ui = mount(runPath(id), server());
    await ui.findByText(words, {}, SLOW);
    if (action) main().getByRole("button", { name: action });
    else main().getByRole("link", { name: "Abrir o playbook" });
    expect(main().queryByRole("button", { name: "Cancelar execução" }) === null).toBe(true);
    reset();
  }
}, LONG);

// SPECSFY: AC-024
// SPECSFY: SPEC-0110 AC-024 US-003 FR-009 NFR-001
test("AC-024: empty, failed, without Ansible, a refused plan and an address that leads nowhere say so with a way out", async () => {
  const empty = ansibleSample({ projects: [ansibleLoja()], runs: [] });
  const none = mount("/ansible/loja/producao/history", server(empty));
  await none.findByText("Nada foi executado neste ambiente", {}, SLOW);
  expect(main().getByRole("link", { name: "Ver os playbooks" }).getAttribute("href")).toBe("/ansible/loja/producao/playbooks");
  reset();

  const bare = mount("/ansible/loja/producao/playbooks", server(empty));
  await bare.findByText("Nenhum playbook neste projeto", {}, SLOW);
  reset();

  for (const [tab, resource, words] of [["playbooks", "playbooks", "Não foi possível ler os playbooks."], ["history", "runs", "Não foi possível ler o histórico."]] as const) {
    const sample = ansibleSample({ fails: { [resource]: { status: 500, code: "generic_error" } } });
    const ui = mount(`${PLACE}/${tab}`, server(sample));
    await ui.findByText(words, {}, SLOW);
    sample.fails = undefined;
    await click(main(), "Tentar de novo");
    await ui.findByRole("grid", {}, SLOW);
    reset();
  }

  const without = mount(SITE, server(ansibleSample({ installed: false })));
  await without.findByText("O Ansible não está instalado nesta máquina", {}, SLOW);
  without.getByText(ANSIBLE_INSTALL);
  reset();

  const w = server();
  w.ops.refuse = { ok: false, error: { code: 4, message: "No machine of producao matches \"nada\".", details: { reason: "no-hosts" } } as any };
  const refused = mount(SITE, w);
  await refused.findByRole("list", { name: "Tarefas em ordem" }, SLOW);
  await click(main(), "Executar");
  await click(await dialog("Executar site.yml"), "Ver o plano");
  await (await dialog("Executar site.yml")).findByText("Nenhuma máquina corresponde a esta escolha.", {}, SLOW);
  reset();

  for (const [path, words, back] of [[runPath("nada"), "Execução não encontrada", `${PLACE}/history`], [`${PLACE}/playbooks/nada.yml`, "Playbook não encontrado", `${PLACE}/playbooks`]] as const) {
    const ui = mount(path, server());
    await ui.findByText(words, {}, SLOW);
    expect(main().getAllByRole("link").some((link) => link.getAttribute("href") === back)).toBe(true);
    reset();
  }
}, LONG);

// SPECSFY: AC-024
// SPECSFY: SPEC-0110 AC-024 US-003 FR-009 NFR-001
test("AC-024: on a phone the playbooks and the history are cards whose whole area is the link", async () => {
  phone();
  const ui = mount(`${PLACE}/history`, server());
  const runs = await ui.findByRole("list", { name: "Execuções em producao" }, SLOW);
  expect(ui.queryByRole("grid") === null).toBe(true);
  expect(within(runs).getAllByRole("link")[0]!.className).toContain("after:inset-0");
  expect(items(runs)[0]).toContain("Falhou em parte");
  fireEvent.click(ui.getByRole("tab", { name: "Playbooks" }));
  const books = await ui.findByRole("list", { name: "Playbooks de infra" }, SLOW);
  expect(within(books).getAllByRole("listitem").length).toBe(3);
}, LONG);

// SPECSFY: AC-024
// SPECSFY: SPEC-0110 AC-024 US-003 FR-009
test("AC-024: what a machine answered to a single command is on the page, and a cut history says so", async () => {
  const sample = ansibleSample();
  sample.runs!.unshift({ ...ansibleRun({ id: ansibleRunId(60), kind: "adhoc", target: "command", tasks: ["command"], changes: "" }), eventsTruncated: true });
  const ui = mount(runPath(ansibleRunId(60)), server(sample));
  await ui.findByText("Execução concluída", {}, SLOW);
  expect(ui.getAllByText(/up 42 days/).length).toBe(3);
  ui.getByText(/A saída era grande demais/);
}, LONG);
