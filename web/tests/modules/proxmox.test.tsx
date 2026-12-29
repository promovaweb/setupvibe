/** Proxmox of the web (spec 0090, US-004): the page, the form, the states and the power actions. */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxConnection, proxmoxFailing, proxmoxGuest } from "./fixtures.ts";

const GUESTS = "VMs e containers";
const SECRET = "7c1d9f2e-5b3a-4c8d-9e6f-0a1b2c3d4e5f";
const UPID = "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:qmshutdown:100:root@pam!setupvibe:";

const realMatchMedia = globalThis.matchMedia;
/** Answers every width question as a phone of 390 px would. */
function phone() {
  const fake = (query: string) => {
    const min = query.match(/min-width:\s*([\d.]+)rem/);
    const max = query.match(/max-width:\s*([\d.]+)rem/);
    if (!min && !max) return realMatchMedia.call(window, query);
    const matches = (!min || 390 >= Number(min[1]) * 16) && (!max || 390 <= Number(max[1]) * 16);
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

const linux = (overrides: Partial<World> = {}) => world({ edition: "linux", proxmox: proxmox(), ...overrides });
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const additions = (w: World) => callsTo(w, "POST", "/api/v1/proxmox/connections").map((call) => call.body);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const rowIds = (grid: HTMLElement) => [...grid.querySelectorAll("tr[data-row]")].map((row) => row.getAttribute("data-row"));
const card = async (ui: ReturnType<typeof mount>, name: string) => within(await ui.findByRole("article", { name }));

async function menuOf(ui: ReturnType<typeof mount>, guest: string) {
  fireEvent.click(await ui.findByRole("button", { name: `Ações de ${guest}` }));
  return within(await ui.findByRole("menu", { name: `Ações de ${guest}` }));
}

// SPECSFY: SPEC-0090 AC-019 US-004 FR-005 FR-006 FR-008 FR-014
test("AC-019: the page shows connections, nodes with meters and guests, and the storage has its own", async () => {
  const ui = mount("/proxmox/casa", linux());
  // Spec 0121: the full list, the nodes of a cluster and the facts live on the page of the server.
  await ui.findByRole("heading", { level: 1, name: "casa" });
  await ui.findByText("https://pve.casa.lan:8006");

  const nodes = within(await ui.findByRole("region", { name: "Nós" }));
  expect((await nodes.findByRole("meter", { name: "CPU de pve1" })).getAttribute("aria-valuenow")).toBe("23");
  expect(nodes.getByRole("meter", { name: "Memória de pve1" }).getAttribute("aria-valuenow")).toBe("63");

  const grid = await ui.findByRole("grid", { name: GUESTS });
  within(grid).getByRole("columnheader", { name: /^ID/ });
  expect(rowIds(grid)).toEqual(["casa/100", "casa/101", "casa/102", "casa/103", "casa/200", "casa/9000"]);
  within(grid).getByText("100");

  reset();
  const own = mount("/proxmox/casa/storage", linux());
  const storage = within(await own.findByRole("region", { name: "Armazenamento" }));
  expect((await storage.findByRole("meter", { name: "Uso de local-lvm em pve1" })).getAttribute("aria-valuenow")).toBe("82");
  // A storage nobody could read has no bar.
  storage.getByText("nas");
  expect(storage.queryByRole("meter", { name: "Uso de nas em pve2" })).toBeNull();
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-006 FR-014
test("AC-019: the guests filter by node, type, state and text, without changing the address", async () => {
  const ui = mount("/proxmox/casa", linux());
  const grid = () => ui.getByRole("grid", { name: GUESTS });
  type(await ui.findByLabelText("Filtrar por tipo"), "lxc");
  await waitFor(() => expect(rowIds(grid())).toEqual(["casa/101"]));
  expect(location.pathname + location.search).toBe("/proxmox/casa");
  type(ui.getByLabelText("Filtrar por tipo"), "");
  type(ui.getByLabelText("Filtrar por nó"), "pve2");
  await waitFor(() => expect(rowIds(grid())).toEqual(["casa/200"]));
  type(ui.getByLabelText("Filtrar por nó"), "");
  type(ui.getByLabelText("Filtrar por estado"), "paused");
  await waitFor(() => expect(rowIds(grid())).toEqual(["casa/103"]));
  type(ui.getByLabelText("Filtrar por nome ou ID"), "nada disso");
  await ui.findByText("Nenhuma VM ou container com esses filtros");
  fireEvent.click(ui.getByRole("button", { name: "Limpar filtros" }));
  await waitFor(() => expect(rowIds(grid()).length).toBe(6));
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-011 FR-014
test("AC-019: Desligar on VM 100 shows the plan, runs after the confirmation and tells the outcome", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-guest-shutdown", description: "Shut down vm 100 (web) on node pve1" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { plan: { status: "running" }, changed: true, upid: UPID, exitStatus: "OK", status: "stopped", log: [] } } };
  const ui = mount("/proxmox/casa", w);
  fireEvent.click((await menuOf(ui, "web")).getByRole("menuitem", { name: "Desligar" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Desligar web (100)" }));
  await dialog.findByText("Shut down vm 100 (web) on node pve1");
  const body = { command: ["proxmox", "guest", "shutdown"], args: ["100"], options: { connection: "casa" } };
  expect(posts(w)).toEqual([{ ...body, dry_run: true }]);

  fireEvent.click(await dialog.findByRole("button", { name: "Confirmar" }));
  await dialog.findByText(`UPID: ${UPID}`, undefined, { timeout: 4000 });
  dialog.getByText("Tarefa no Proxmox: OK");
  dialog.getByText("Estado: ligado → desligado");
  expect(posts(w)[1]).toEqual({ ...body, confirm: true, plan_id: "plan-1" });

  const reads = callsTo(w, "GET", "/api/v1/proxmox").length;
  fireEvent.click(await dialog.findByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox").length).toBe(reads + 1));
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-011 FR-014
test("AC-019: Parar à força asks the id of the guest before it can be confirmed", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-guest-stop", description: "Stop vm 100 (web) on node pve1" }];
  const ui = mount("/proxmox/casa", w);
  fireEvent.click((await menuOf(ui, "web")).getByRole("menuitem", { name: "Parar à força" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Parar à força web (100)" }));
  const confirm = (await dialog.findByRole("button", { name: "Confirmar" })) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  type(dialog.getByLabelText("Digite o ID para confirmar"), "101");
  expect(confirm.disabled).toBe(true);
  type(dialog.getByLabelText("Digite o ID para confirmar"), "100");
  await waitFor(() => expect(confirm.disabled).toBe(false));
  fireEvent.click(confirm);
  const body = { command: ["proxmox", "guest", "stop"], args: ["100"], options: { connection: "casa", confirm: "100" } };
  await waitFor(() => expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]));
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-011 FR-014
test("AC-019: each guest offers only the actions its state takes", async () => {
  const ui = mount("/proxmox/casa", linux());
  const offered = async (guest: string) => {
    const menu = await menuOf(ui, guest);
    const names = menu.getAllByRole("menuitem").map((entry) => entry.textContent);
    fireEvent.click(ui.getByRole("button", { name: `Ações de ${guest}` }));
    return names;
  };
  expect(await offered("web")).toEqual(["Desligar", "Reiniciar", "Suspender", "Parar à força"]);
  expect(await offered("banco")).toEqual(["Desligar", "Reiniciar", "Parar à força"]);
  expect(await offered("laboratorio")).toEqual(["Ligar"]);
  expect(await offered("janela")).toEqual(["Retomar", "Parar à força"]);
  // A template and a guest nobody can see have no action.
  expect(ui.queryByRole("button", { name: "Ações de debian-13-modelo" })).toBeNull();
  expect(ui.queryByRole("button", { name: "Ações de filial" })).toBeNull();
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-006 FR-014
test("AC-019: the whole row leads to the detail, by mouse and by keyboard", async () => {
  const w = linux({ proxmoxGuests: { "casa/100": proxmoxGuest() } });
  const ui = mount("/proxmox/casa", w);
  const grid = await ui.findByRole("grid", { name: GUESTS });
  fireEvent.click(grid.querySelector("tr[data-row='casa/100'] td:last-of-type") ?? grid);
  fireEvent.keyDown(grid.querySelector("tr[data-row='casa/100']")!, { key: "Enter" });
  await waitFor(() => expect(location.pathname).toBe("/proxmox/casa/guests/100"));
  await ui.findByRole("heading", { level: 1, name: "web" });
  await ui.findByText("local-lvm:vm-100-disk-0");
  ui.getByText("vmbr0");
  ui.getByText("3 d 4 h");
  fireEvent.click(await ui.findByRole("button", { name: "Reiniciar" }));
  await ui.findByRole("dialog", { name: "Reiniciar web (100)" });
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-006 FR-014
test("AC-019: a guest that does not exist says so and leads back", async () => {
  const ui = mount("/proxmox/casa/guests/999", linux());
  await ui.findByText("Esta VM ou container não existe");
  expect((await ui.findAllByRole("link", { name: "Voltar a casa" }))[0]!.getAttribute("href")).toBe("/proxmox/casa");
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-014
test("AC-019: without a connection the page is the form to add a server", async () => {
  const ui = mount("/proxmox", linux({ proxmox: { connections: [] } }));
  await ui.findByText("Nenhum servidor Proxmox conectado");
  await ui.findByRole("form", { name: "Adicionar servidor" });
  expect(ui.queryByRole("grid")).toBeNull();
});

// SPECSFY: SPEC-0090 AC-019 US-004 FR-014
test("AC-019: the menu and the Home have Proxmox only on the editions that manage it", async () => {
  let ui = mount("/", linux());
  const home = await waitFor(() => {
    const found = document.querySelector("[data-home-card='proxmox']") as HTMLElement;
    expect(found?.textContent).toContain("2/6");
    return found;
  });
  expect(home.getAttribute("href")).toBe("/proxmox");
  expect(document.querySelector("aside a[href='/proxmox']")).not.toBeNull();
  reset();

  const w = world({ edition: "macos", proxmox: proxmox() });
  ui = mount("/proxmox", w);
  await ui.findByRole("heading", { level: 1, name: "Este módulo não existe nesta edição" });
  expect(document.querySelector("aside a[href='/proxmox']")).toBeNull();
  expect(callsTo(w, "GET", "/api/v1/proxmox")).toEqual([]);
});

/** Fills the form of an API connection. */
function fill(form: ReturnType<typeof within>, values: { name?: string; url?: string; token?: string; secret?: string }) {
  type(form.getByLabelText("Nome"), values.name ?? "casa");
  type(form.getByLabelText("Endereço"), values.url ?? "https://pve.casa.lan:8006");
  type(form.getByLabelText("Identificador do token"), values.token ?? "root@pam!setupvibe");
  type(form.getByLabelText("Segredo do token"), values.secret ?? SECRET);
}

// SPECSFY: SPEC-0090 AC-026 US-004 FR-002 FR-014 NFR-001
test("AC-026: sending the form adds the connection and the secret leaves the page", async () => {
  const w = linux({ proxmox: { connections: [] } });
  w.onAddProxmox = (body) => {
    w.proxmox = proxmox();
    return { status: 201, data: { connection: { name: body.name, mode: "api", url: body.url, tokenId: body.tokenId, tlsVerify: true, testedAt: null, version: null } } };
  };
  const ui = mount("/proxmox", w);
  const form = within(await ui.findByRole("form", { name: "Adicionar servidor" }));
  const secret = form.getByLabelText("Segredo do token") as HTMLInputElement;
  expect(secret.type).toBe("password");
  fill(form, {});
  fireEvent.click(form.getByRole("button", { name: "Adicionar servidor" }));
  expect(secret.value).toBe("");
  await card(ui, "casa");
  expect(additions(w)).toEqual([{ name: "casa", mode: "api", url: "https://pve.casa.lan:8006", tokenId: "root@pam!setupvibe", tokenSecret: SECRET }]);
  expect(browserLeftovers()).not.toContain(SECRET);
  expect(location.href).not.toContain(SECRET);
});

// SPECSFY: SPEC-0090 AC-026 US-004 FR-002 FR-014 NFR-001
test("AC-026: an address without https shows the error in the field and sends nothing", async () => {
  const w = linux({ proxmox: { connections: [] } });
  const ui = mount("/proxmox", w);
  const form = within(await ui.findByRole("form", { name: "Adicionar servidor" }));
  fill(form, { url: "http://pve.casa.lan:8006" });
  fireEvent.click(form.getByRole("button", { name: "Adicionar servidor" }));
  const field = form.getByLabelText("Endereço");
  await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  form.getByText("Use um endereço que comece com https://, como https://pve.exemplo.com:8006.");
  expect(additions(w)).toEqual([]);
});

// SPECSFY: SPEC-0090 AC-026 US-004 FR-002 FR-014
test("AC-026: a refusal of the service lands on its field and asks the secret again", async () => {
  const w = linux();
  w.onAddProxmox = () => ({ status: 409, code: "conflict", details: { field: "name" } });
  const ui = mount("/proxmox", w);
  fireEvent.click(await ui.findByRole("button", { name: "Adicionar servidor" }));
  const form = within(await ui.findByRole("form", { name: "Adicionar servidor" }));
  fill(form, {});
  fireEvent.click(form.getByRole("button", { name: "Adicionar servidor" }));
  await form.findByText("Já existe um servidor com este nome.");
  form.getByText("Digite o segredo de novo: ele não fica guardado nesta página.");
});

// SPECSFY: SPEC-0090 AC-026 US-004 FR-002 FR-014
test("AC-026: the local mode asks only the name", async () => {
  const w = linux({ proxmox: { connections: [] } });
  w.onAddProxmox = () => ({ status: 201, data: { connection: {} } });
  const ui = mount("/proxmox", w);
  const form = within(await ui.findByRole("form", { name: "Adicionar servidor" }));
  fireEvent.click(form.getByRole("radio", { name: "Nesta máquina" }));
  expect(form.queryByLabelText("Segredo do token")).toBeNull();
  type(form.getByLabelText("Nome"), "local");
  fireEvent.click(form.getByRole("button", { name: "Adicionar servidor" }));
  await waitFor(() => expect(additions(w)).toEqual([{ name: "local", mode: "local" }]));
});

// SPECSFY: SPEC-0090 AC-027 US-004 FR-014 NFR-002
test("AC-027: a connection with an error shows it with Testar and the others stay", async () => {
  const w = linux({ proxmox: proxmox(proxmoxConnection(), proxmoxFailing()) });
  w.ops.steps = [{ id: "test", description: "Test the connection escritorio" }];
  const ui = mount("/proxmox", w);
  const broken = await card(ui, "escritorio");
  // Spec 0121: one state per server; the card says it did not answer and the test sits in its menu.
  broken.getByText("Sem resposta");
  broken.getByText("https://10.0.0.5:8006 recusou a conexão.");
  await card(ui, "casa");
  // The simple list leaves the template out; the page of the server keeps it.
  expect(within(await ui.findByRole("table", { name: GUESTS })).getAllByRole("row").length).toBe(1 + 5);
  fireEvent.click((await menuOf(ui, "escritorio")).getByRole("menuitem", { name: "Testar conexão" }));
  await ui.findByRole("dialog", { name: "Testar escritorio" });
  await waitFor(() => expect(posts(w)).toEqual([{ command: ["proxmox", "connection", "test"], args: ["escritorio"], options: {}, dry_run: true }]));
});

// SPECSFY: SPEC-0090 AC-027 US-004 FR-014
test("AC-027: with more than one server, each one has its own page with only what is of it", async () => {
  const office = proxmoxConnection({ name: "escritorio", nodes: [], storage: [], guests: [{ ...proxmoxConnection().guests[0]!, vmid: 300, name: "erp" }] });
  const ui = mount("/proxmox", linux({ proxmox: proxmox(proxmoxConnection(), office) }));
  expect([...(await ui.findByRole("table", { name: GUESTS })).querySelectorAll("[data-guest]")].map((row) => row.getAttribute("data-guest"))).toContain("300");
  await card(ui, "casa");
  fireEvent.click((await card(ui, "escritorio")).getByRole("link", { name: "escritorio" }));
  await ui.findByRole("heading", { level: 1, name: "escritorio" });
  expect(location.pathname + location.search).toBe("/proxmox/escritorio");
  await waitFor(() => expect(rowIds(ui.getByRole("grid", { name: GUESTS }))).toEqual(["escritorio/300"]));
});

// SPECSFY: SPEC-0090 AC-027 US-004 FR-014
test("AC-027: a lack of permission is told apart from a server that is down", async () => {
  const ui = mount("/proxmox", linux({ proxmox: proxmox(proxmoxFailing("cliente", "forbidden")) }));
  (await card(ui, "cliente")).getByText("O token não tem permissão para ler este servidor.");
});

// SPECSFY: SPEC-0090 AC-027 US-004 FR-014 NFR-002
test("AC-027: an offline node has no meters and a connection without TLS verification warns", async () => {
  // Spec 0121: the nodes of a cluster and the notice of the certificate live on the page of the server.
  const ui = mount("/proxmox/casa", linux({ proxmox: proxmox(proxmoxConnection({ tlsVerify: false })) }));
  const nodes = within(await ui.findByRole("region", { name: "Nós" }));
  await nodes.findByText("pve2");
  nodes.getByText("offline");
  expect(nodes.queryAllByRole("meter").map((meter) => meter.getAttribute("aria-label"))).toEqual(["CPU de pve1", "Memória de pve1"]);
  ui.getByText("A verificação do certificado está desligada.");
});

// SPECSFY: SPEC-0090 AC-027 US-004 FR-014
test("AC-027: removing a server asks its name and says Proxmox stays as it is", async () => {
  const w = linux();
  w.ops.steps = [{ id: "remove", description: "Remove the connection casa" }];
  const ui = mount("/proxmox", w);
  fireEvent.click((await menuOf(ui, "casa")).getByRole("menuitem", { name: "Remover do SetupVibe" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Remover servidor casa" }));
  await dialog.findByText(/O Proxmox, as VMs e os containers ficam intactos/);
  const confirm = (await dialog.findByRole("button", { name: "Confirmar remoção" })) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  type(dialog.getByLabelText("Digite o nome do servidor para confirmar"), "casa");
  await waitFor(() => expect(confirm.disabled).toBe(false));
  expect(posts(w)).toEqual([{ command: ["proxmox", "connection", "remove"], args: ["casa"], options: { confirm: "casa" }, dry_run: true }]);
});

// SPECSFY: SPEC-0090 AC-027 US-004 FR-014 NFR-002
test("AC-027: at 390 px the table becomes a list of cards with links and actions", async () => {
  phone();
  const ui = mount("/proxmox/casa", linux());
  const list = within(await ui.findByRole("list", { name: GUESTS }));
  expect(ui.queryByRole("grid")).toBeNull();
  expect(list.getByRole("link", { name: /web/ }).getAttribute("href")).toBe("/proxmox/casa/guests/100");
  expect((await menuOf(ui, "web")).getAllByRole("menuitem").length).toBe(4);
});
