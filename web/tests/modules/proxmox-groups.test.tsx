/** Resource pools, tags and actions on a group of Proxmox on the web (spec 0108, US-003): the section, the pages of a pool and of a tag, the forms, the selection with its bar, the actions of a whole node and the states. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type Call, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxNodeSample } from "./fixtures.ts";
import { isGroupsCommand, proxmoxBulkPlan, proxmoxBulkResults, proxmoxGroupsAnswer, proxmoxGroupsEmpty, proxmoxGroupsRead, proxmoxGroupsSample, type ProxmoxGroupsSample } from "./proxmox-groups-fixtures.ts";

const SLOW = { timeout: 6000 };
const LONG = 30_000;

const realMatchMedia = globalThis.matchMedia;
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

/** What the fake service of the groups does besides the harness. */
interface Groups {
  sample: ProxmoxGroupsSample;
  /** A read that fails: the status, the code and the details. */
  failing?: { status: number; code: string; details?: Record<string, unknown> };
  /** The confirmation answers 409 plan_mismatch with these lists, once. */
  mismatch?: { planned: number[]; now: number[] };
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * The harness answers what it knows; the reads and the plans of the groups are
 * answered here, around the fetch that `mount` installs, so the harness stays
 * as it is. The calls go to `w.calls` like the others.
 */
function withGroups(w: World, groups: Groups) {
  let inner: typeof fetch | undefined;
  const wrapper = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input), location.origin);
    const method = (init.method ?? "GET").toUpperCase();
    const read = method === "GET" ? url.pathname.match(/^\/api\/v1\/proxmox\/([^/]+)\/(pools|pools\/detail|tags|tags\/detail|bulk\/selection)$/) : null;
    if (read) {
      const call: Call = { method, path: url.pathname, query: url.searchParams, body: undefined };
      w.calls.push(call);
      if (groups.failing) return json(groups.failing.status, { ok: false, error: { code: groups.failing.code, message: groups.failing.code, details: groups.failing.details } });
      const found = proxmoxGroupsRead(groups.sample, read[2]!, url.searchParams, decodeURIComponent(read[1]!));
      if (typeof found === "string") return json(400, { ok: false, error: { code: "invalid_argument", message: found, details: { field: "tag" } } });
      return found === undefined ? json(404, { ok: false, error: { code: "not_found", message: "not_found" } }) : json(200, { ok: true, data: found });
    }
    if (method === "POST" && url.pathname === "/api/v1/operations") {
      const body = JSON.parse(String(init.body));
      if (isGroupsCommand(body.command) && !body.confirm) {
        w.calls.push({ method, path: url.pathname, query: url.searchParams, body });
        w.ops.count += 1;
        const { plan, refused } = proxmoxGroupsAnswer(groups.sample, body.command, body.args, body.options);
        if (refused) return json(201, { ok: true, data: { id: `plan-${w.ops.count}`, status: "failed", plan: null, result: { ok: false, error: { code: "usage", message: refused } }, expires_at: null } });
        return json(201, { ok: true, data: { id: `plan-${w.ops.count}`, status: "planned", plan: { preview: true, data: { dryRun: true, plan } }, expires_at: "2026-12-29T12:10:00.000Z" } });
      }
      if (isGroupsCommand(body.command) && body.confirm && groups.mismatch) {
        w.calls.push({ method, path: url.pathname, query: url.searchParams, body });
        const { planned, now } = groups.mismatch;
        groups.mismatch = undefined;
        return json(409, { ok: false, error: { code: "plan_mismatch", message: "The selection changed since the plan. Plan the operation again.", details: { field: "plan_id", planned, now } } });
      }
    }
    return inner!(input, init);
  };
  Object.defineProperty(globalThis, "fetch", { configurable: true, get: () => wrapper, set: (value) => (inner = value) });
}

afterEach(() => {
  reset();
  delete (globalThis as any).fetch;
  (globalThis as any).matchMedia = realMatchMedia;
  (window as any).matchMedia = realMatchMedia;
});

type Scope = ReturnType<typeof within>;
const linux = (groups: Partial<Groups> = {}, overrides: Partial<World> = {}) => {
  const w = world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxNodes: { "casa/pve1": proxmoxNodeSample() }, ...overrides });
  w.ops.steps = [{ id: "proxmox-groups", description: "Step" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
  withGroups(w, { sample: proxmoxGroupsSample(), ...groups });
  return w;
};
const sent = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const plans = (w: World) => sent(w).filter((body) => body.dry_run);
const runs = (w: World) => sent(w).filter((body) => body.confirm).map(({ plan_id: _id, ...body }) => body);
const here = () => decodeURIComponent(location.pathname) + location.search;
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const headers = (table: Scope) => table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent);
const row = (table: Scope, id: string) => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === id)! as HTMLTableRowElement;
const cells = (table: Scope, id: string) => [...row(table, id).cells].map((cell) => cell.textContent);

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Pools de recursos" }, SLOW));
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
const page = async (ui: Scope, title: string) => {
  await ui.findByRole("heading", { level: 1, name: title }, SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const mark = async (ui: Scope, ...labels: string[]) => {
  for (const label of labels) fireEvent.click(await ui.findByRole("switch", { name: `Marcar ${label}` }, SLOW));
};
const bar = async (ui: Scope) => within(await ui.findByRole("region", { name: "Ações em grupo" }, SLOW));

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0108 AC-018 US-003 FR-003 FR-008
test("AC-018: the section Groups lists the pools in a grid with the ID column and the tags in use with their count and color", async () => {
  screenOf(1600);
  const ui = mount("/proxmox/casa/groups", linux());
  const pools = await section(ui);
  const grid = within(await pools.findByRole("grid", { name: "Pools de casa" }, SLOW));
  expect(headers(grid)).toEqual(["ID", "Comentário", "VMs", "Containers", "Armazenamentos"]);
  expect(cells(grid, "casa/producao")).toEqual(["producao", "Clientes", "1", "1", "1"]);
  expect(cells(grid, "casa/vazio")).toEqual(["vazio", "Sem nada", "0", "0", "0"]);
  const tags = within(await ui.findByRole("region", { name: "Etiquetas em uso" }, SLOW));
  const web = tags.getByRole("link", { name: /^web/ });
  expect(web.textContent).toContain("4 máquinas");
  expect(web.textContent).toContain("cor #1e90ff");
  expect(web.textContent).toContain("registrada");
  expect(tags.getByRole("link", { name: /^producao/ }).textContent).toContain("2 máquinas");
  tags.getByText("Qualquer pessoa pode criar etiquetas");
}, LONG);

// SPECSFY: SPEC-0108 AC-018 US-003 FR-008
test("AC-018: the row of a pool opens its own page with the members and the summed use", async () => {
  screenOf(1600);
  const ui = mount("/proxmox/casa/groups", linux());
  const grid = within(await (await section(ui)).findByRole("grid", { name: "Pools de casa" }, SLOW));
  fireEvent.click(grid.getByRole("link", { name: "producao" }));
  const pool = await page(ui, "producao");
  expect(here()).toBe("/proxmox/casa/groups/pools/producao");
  const members = within(await pool.findByRole("grid", { name: "Máquinas do pool producao" }, SLOW));
  expect(members.getAllByRole("row").filter((line) => line.getAttribute("data-row")).map((line) => line.getAttribute("data-row"))).toEqual(["casa/100", "casa/101"]);
  expect(pool.getByRole("meter", { name: "Memória somada" }).getAttribute("aria-valuenow")).toBe("40");
  pool.getByText("local-lvm");
  expect(location.search).toBe("");
}, LONG);

// SPECSFY: SPEC-0108 AC-018 US-003 FR-008
test("AC-018: New pool and Edit open the form, and the button only turns on when something changed", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/groups", w);
  await click(await section(ui), "Novo pool");
  const form = await dialog("Novo pool");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(form.getByLabelText("Nome"), "clientes");
  type(form.getByLabelText("Comentário"), "Quem paga");
  await click(form, "Ver o plano");
  await waitFor(() => expect(plans(w).at(-1)).toMatchObject({ command: ["proxmox", "pool", "create"], args: ["clientes"], options: { connection: "casa", comment: "Quem paga" } }), SLOW);
  await click(await dialog("Novo pool"), "Confirmar");
  await (await dialog("Novo pool")).findByRole("button", { name: "Fechar" }, SLOW);
  expect(runs(w).at(-1)).toMatchObject({ command: ["proxmox", "pool", "create"], args: ["clientes"] });
  fireEvent.click((await dialog("Novo pool")).getByRole("button", { name: "Fechar" }));

  fireEvent.click(within(await (await section(ui)).findByRole("grid", { name: "Pools de casa" }, SLOW)).getByRole("link", { name: "producao" }));
  await click(await page(ui, "producao"), "Editar");
  const edit = await dialog("Editar o pool producao");
  const comment = edit.getByLabelText("Comentário") as HTMLInputElement;
  expect(comment.value).toBe("Clientes");
  expect(edit.queryByLabelText("Nome") === null).toBe(true);
  expect(disabled(edit.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(comment, "Clientes pagantes");
  expect(disabled(edit.getByRole("button", { name: "Atualizar" }))).toBe(false);
  await click(edit, "Atualizar");
  await waitFor(() => expect(plans(w).at(-1)).toMatchObject({ command: ["proxmox", "pool", "set"], args: ["producao"], options: { comment: "Clientes pagantes" } }), SLOW);
}, LONG);

// SPECSFY: SPEC-0108 AC-018 US-003 FR-003 FR-008
test("AC-018: a tag opens the page of its machines, and a tag is put and taken on the marked ones with the before and the after", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/groups", w);
  const tags = within(await ui.findByRole("region", { name: "Etiquetas em uso" }, SLOW));
  fireEvent.click(tags.getByRole("link", { name: /^web/ }));
  const tag = await page(ui, "web");
  expect(here()).toBe("/proxmox/casa/groups/tags/web");
  const machines = within(await tag.findByRole("grid", { name: "Máquinas com a etiqueta web" }, SLOW));
  expect(machines.getAllByRole("row").filter((line) => line.getAttribute("data-row")).length).toBe(4);

  await mark(tag, "100 web", "102 laboratorio");
  await click(await bar(tag), "Pôr etiqueta");
  const put = await dialog("Pôr etiqueta em 2 máquinas");
  type(put.getByLabelText("Etiqueta"), "backup");
  await click(put, "Ver o plano");
  const planned = await dialog("Pôr etiqueta em 2 máquinas");
  await planned.findByText("producao, web", {}, SLOW);
  planned.getByText("backup, producao, web");
  expect(plans(w).at(-1)).toMatchObject({ command: ["proxmox", "tag", "add"], args: ["backup"], options: { connection: "casa", vmid: "100\n102" } });
}, LONG);

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0108 AC-019 US-003 FR-004 FR-008
test("AC-019: marking guests shows the bar with the count and the actions, and Start sends bulk start with the vmids", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa", w);
  await ui.findByText("Marque as máquinas na lista para agir sobre várias de uma vez.", {}, SLOW);
  expect(ui.queryByRole("region", { name: "Ações em grupo" }) === null).toBe(true);
  await mark(ui, "100 web", "102 laboratorio");
  const actions = await bar(ui);
  actions.getByText("2 máquinas marcadas");
  for (const name of ["Ligar", "Desligar", "Parar", "Reiniciar", "Suspender", "Pôr etiqueta", "Tirar etiqueta", "Limpar seleção"]) actions.getByRole("button", { name });
  await click(actions, "Ligar");
  const plan = await dialog("Ligar 1 máquina");
  const get = within(await plan.findByRole("list", { name: "Recebem o pedido" }, SLOW));
  expect(get.getAllByRole("listitem").map((item) => item.textContent)).toEqual([expect.stringContaining("102 laboratorio")]);
  const out = within(plan.getByRole("list", { name: "Ficam de fora" }));
  expect(out.getAllByRole("listitem")[0]!.textContent).toContain("já está no estado pedido");
  const preview = callsTo(w, "GET", "/api/v1/proxmox/casa/bulk/selection").at(-1)!;
  expect([preview.query.get("action"), preview.query.get("vmid")]).toEqual(["start", "100,102"]);
  expect(plans(w).length).toBe(0);
  await click(plan, "Ligar");
  await waitFor(() => expect(runs(w).at(-1)).toMatchObject({ command: ["proxmox", "bulk", "start"], options: { vmid: "100\n102" } }), SLOW);
  expect(plans(w).at(-1)).toMatchObject({ command: ["proxmox", "bulk", "start"], args: [], options: { connection: "casa", vmid: "100\n102" } });
  expect(runs(w).at(-1)!.options["confirm-count"]).toBeUndefined();
}, LONG);

// SPECSFY: SPEC-0108 AC-019 US-003 FR-004 NFR-003
test("AC-019: Shut down shows the plan and asks the count typed before sending confirm-count", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa", w);
  await mark(ui, "100 web", "101 banco");
  await click(await bar(ui), "Desligar");
  const plan = await dialog("Desligar 2 máquinas");
  await plan.findByRole("list", { name: "Recebem o pedido" }, SLOW);
  const go = plan.getByRole("button", { name: "Desligar" });
  expect(disabled(go)).toBe(true);
  type(plan.getByLabelText("Digite 2 para confirmar"), "3");
  expect(disabled(go)).toBe(true);
  type(plan.getByLabelText("Digite 2 para confirmar"), "2");
  expect(disabled(go)).toBe(false);
  fireEvent.click(go);
  await waitFor(() => expect(runs(w).at(-1)).toMatchObject({ command: ["proxmox", "bulk", "shutdown"], options: { connection: "casa", vmid: "100\n101", "confirm-count": "2" } }), SLOW);
}, LONG);

// SPECSFY: SPEC-0108 AC-019 US-003 FR-005 NFR-003
test("AC-019: the node page has Start all, Shut down all and Migrate all, the last two with the name of the node typed", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/node/pve1", w);
  const node = await page(ui, "pve1");
  fireEvent.click(await node.findByRole("button", { name: "Máquinas do nó" }, SLOW));
  for (const name of ["Ligar todas", "Desligar todas", "Migrar todas"]) await ui.findByRole("menuitem", { name }, SLOW);
  fireEvent.click(ui.getByRole("menuitem", { name: "Desligar todas" }));
  const stop = await dialog("Desligar todas as máquinas de pve1");
  await stop.findByText("100 web", { exact: false }, SLOW);
  const go = stop.getByRole("button", { name: "Desligar todas" });
  expect(disabled(go)).toBe(true);
  type(stop.getByLabelText("Digite pve1 para confirmar"), "pve1");
  fireEvent.click(go);
  await waitFor(() => expect(runs(w).at(-1)).toMatchObject({ command: ["proxmox", "node", "guests", "stop"], args: ["pve1"], options: { connection: "casa", "confirm-name": "pve1" } }), SLOW);
  fireEvent.click((await (await dialog("Desligar todas as máquinas de pve1")).findByRole("button", { name: "Fechar" }, SLOW)));

  fireEvent.click(await node.findByRole("button", { name: "Máquinas do nó" }, SLOW));
  fireEvent.click(await ui.findByRole("menuitem", { name: "Migrar todas" }, SLOW));
  const pick = await dialog("Migrar todas as máquinas de pve1");
  type(pick.getByLabelText("Nó de destino"), "pve3");
  await click(pick, "Ver o plano");
  const migrate = await dialog("Migrar todas as máquinas de pve1");
  await migrate.findByText("disco local", { exact: false }, SLOW);
  expect(plans(w).at(-1)).toMatchObject({ command: ["proxmox", "node", "guests", "migrate"], args: ["pve1"], options: { connection: "casa", target: "pve3" } });
  expect(disabled(migrate.getByRole("button", { name: "Migrar todas" }))).toBe(true);
}, LONG);

// SPECSFY: SPEC-0108 AC-019 US-003 FR-004 FR-008
test("AC-019: the progress shows each guest with a symbol, a color and a word, and a partial failure lists the failed and the ones that did not start", async () => {
  screenOf(1600);
  const w = linux();
  const plan = proxmoxBulkPlan(proxmoxGroupsSample(), "shutdown", { vmids: [100, 101, 103] }, { stopOnError: true });
  w.ops.hold = true;
  w.ops.events = [{ status: "info", message: "guest 100 (pve1): ok" }, { status: "info", message: "guest 101 (pve1): running" }];
  const ui = mount("/proxmox/casa", w);
  await mark(ui, "100 web", "101 banco", "103 janela");
  await click(await bar(ui), "Desligar");
  const ask = await dialog("Desligar 3 máquinas");
  await ask.findByRole("list", { name: "Recebem o pedido" }, SLOW);
  type(ask.getByLabelText("Digite 3 para confirmar"), "3");
  fireEvent.click(ask.getByRole("button", { name: "Desligar" }));
  const progress = within(await (await dialog("Desligar 3 máquinas")).findByRole("list", { name: "Andamento por máquina" }, SLOW));
  await waitFor(() => expect(progress.getAllByRole("listitem").map((item) => item.textContent)).toEqual([expect.stringContaining("feito"), expect.stringContaining("em curso"), expect.stringContaining("na fila")]), SLOW);

  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, error: { code: "network_or_api", message: "1 failed" }, data: { plan, changed: true, results: proxmoxBulkResults(plan, [101]), succeeded: 1, failed: 1, skipped: 1 } } as never };
  w.ops.hold = false;
  const end = await dialog("Desligar 3 máquinas");
  await end.findByText("Falhou em 1 de 3 máquinas", {}, SLOW);
  expect(within(end.getByRole("list", { name: "Falharam" })).getByRole("listitem").textContent).toContain("VM is locked (backup)");
  expect(within(end.getByRole("list", { name: "Não começaram" })).getByRole("listitem").textContent).toContain("103 janela");
}, LONG);

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0108 AC-020 US-003 FR-008 NFR-003
test("AC-020: removing a pool with members is refused with the members, and an empty one asks its name", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/groups/pools/producao", w);
  await click(await page(ui, "producao"), "Remover");
  const refused = await dialog("Remover o pool producao");
  await refused.findByText("O pool producao tem membros. Tire as máquinas e os armazenamentos antes de remover.", {}, SLOW);
  expect(within(refused.getByRole("list", { name: "Membros do pool" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["vm:100", "lxc:101", "storage:local-lvm"]);
  expect(refused.queryByRole("button", { name: "Confirmar remoção" }) === null).toBe(true);
  fireEvent.click(refused.getByRole("button", { name: "Fechar" }));
  reset();

  const w2 = linux();
  const ui2 = mount("/proxmox/casa/groups/pools/vazio", w2);
  await click(await page(ui2, "vazio"), "Remover");
  const empty = await dialog("Remover o pool vazio");
  const go = await empty.findByRole("button", { name: "Confirmar remoção" }, SLOW);
  expect(disabled(go)).toBe(true);
  type(empty.getByLabelText("Digite vazio para confirmar"), "vazio");
  fireEvent.click(go);
  await waitFor(() => expect(runs(w2).at(-1)).toMatchObject({ command: ["proxmox", "pool", "remove"], args: ["vazio"], options: { connection: "casa", "confirm-name": "vazio" } }), SLOW);
}, LONG);

// SPECSFY: SPEC-0108 AC-020 US-003 FR-008 NFR-001
test("AC-020: putting in a pool a guest of another pool shows where it comes from and waits for the toggle that sends move", async () => {
  screenOf(1600);
  const w = linux();
  const ui = mount("/proxmox/casa/groups/pools/producao", w);
  await click(await page(ui, "producao"), "Pôr máquinas");
  const form = await dialog("Pôr máquinas no pool producao");
  const guests = within(await form.findByRole("group", { name: "Máquinas" }, SLOW));
  expect(guests.getByRole("switch", { name: /^102 laboratorio/ }).closest("label")!.textContent).toContain("pool laboratorio");
  fireEvent.click(guests.getByRole("switch", { name: /^102 laboratorio/ }));
  await click(form, "Ver o plano");
  const plan = await dialog("Pôr máquinas no pool producao");
  await plan.findByText("102 laboratorio sai do pool laboratorio", { exact: false }, SLOW);
  const go = plan.getByRole("button", { name: "Confirmar" });
  expect(disabled(go)).toBe(true);
  fireEvent.click(plan.getByRole("switch", { name: "Mover de pool" }));
  await waitFor(() => expect(plans(w).at(-1)).toMatchObject({ command: ["proxmox", "pool", "add"], args: ["producao"], options: { vmid: "102", move: true } }), SLOW);
  await click(await dialog("Pôr máquinas no pool producao"), "Confirmar");
  await waitFor(() => expect(runs(w).at(-1)).toMatchObject({ command: ["proxmox", "pool", "add"], options: { vmid: "102", move: true } }), SLOW);
}, LONG);

// SPECSFY: SPEC-0108 AC-020 US-003 FR-008 NFR-002 NFR-003
test("AC-020: when the machines changed since the plan the page says which ones and plans again", async () => {
  screenOf(1600);
  const w = linux({ mismatch: { planned: [100, 101], now: [100, 101, 103] } });
  const ui = mount("/proxmox/casa", w);
  await mark(ui, "100 web", "101 banco");
  await click(await bar(ui), "Parar");
  const plan = await dialog("Parar 2 máquinas");
  await plan.findByRole("list", { name: "Recebem o pedido" }, SLOW);
  type(plan.getByLabelText("Digite 2 para confirmar"), "2");
  fireEvent.click(plan.getByRole("button", { name: "Parar" }));
  const changed = await dialog("Parar 2 máquinas");
  await changed.findByText("As máquinas mudaram desde o plano", {}, SLOW);
  changed.getByText("No plano: 100, 101. Agora: 100, 101, 103.");
  const reads = () => callsTo(w, "GET", "/api/v1/proxmox/casa/bulk/selection").length;
  const before = reads();
  await click(changed, "Planejar de novo");
  await waitFor(() => expect(reads()).toBe(before + 1), SLOW);
  await (await dialog("Parar 2 máquinas")).findByRole("list", { name: "Recebem o pedido" }, SLOW);
}, LONG);

// SPECSFY: SPEC-0108 AC-020 US-003 FR-008 NFR-001
test("AC-020: the section says empty, no permission and a server that does not answer, with try again", async () => {
  screenOf(1600);
  const empty = mount("/proxmox/casa/groups", linux({ sample: proxmoxGroupsEmpty() }));
  await (await section(empty)).findByText("Nenhum pool ainda", {}, SLOW);
  await within(await empty.findByRole("region", { name: "Etiquetas em uso" }, SLOW)).findByText("Nenhuma etiqueta em uso", {}, SLOW);
  reset();

  const forbidden = mount("/proxmox/casa/groups", linux({ failing: { status: 403, code: "forbidden", details: { privilege: "Pool.Audit on /" } } }));
  await (await section(forbidden)).findByText("O token desta conexão não tem permissão para ler os pools: falta Pool.Audit em /.", {}, SLOW);
  reset();

  const w = linux({ failing: { status: 502, code: "proxmox_error", details: { kind: "unreachable" } } });
  const down = mount("/proxmox/casa/groups", w);
  const pools = await section(down);
  const retry = await pools.findByRole("button", { name: "Tentar de novo" }, SLOW);
  const before = callsTo(w, "GET", "/api/v1/proxmox/casa/pools").length;
  fireEvent.click(retry);
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/casa/pools").length).toBe(before + 1), SLOW);
}, LONG);
