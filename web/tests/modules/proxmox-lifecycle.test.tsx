/** Snapshots, clone and removal on the detail of a Proxmox guest (spec 0091, US-004). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxGuest, proxmoxSnapshots } from "./fixtures.ts";

const UPID = "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:qmsnapshot:100:root@pam!setupvibe:";
const READ = "/api/v1/proxmox/casa/guests/100/snapshots";
const SLOW = { timeout: 4000 };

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

const off = { status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null } as const;
const guests = {
  "casa/100": proxmoxGuest(),
  "casa/101": proxmoxGuest({ vmid: 101, name: "banco", type: "lxc" }),
  "casa/102": proxmoxGuest({ vmid: 102, name: "laboratorio", ...off }),
  "casa/9000": proxmoxGuest({ vmid: 9000, name: "debian-13-modelo", template: true, ...off }),
};
const linux = (overrides: Partial<World> = {}) =>
  world({ edition: "linux", proxmox: proxmox(), proxmoxGuests: guests, proxmoxSnapshots: { "casa/100": proxmoxSnapshots() }, ...overrides });
/** The item in its own page: the heading of it is the title. */
const item = async (ui: ReturnType<typeof mount>, name: string) => {
  await ui.findByRole("heading", { level: 1, name });
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
/** The snapshots of a guest have their own page. */
const snapshotsOf = (w: World, vmid = 100) => mount(`/proxmox/casa/guests/${vmid}/snapshots`, w);
const open = (w: World, vmid = 100) => mount(`/proxmox/casa/guests/${vmid}`, w);
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const section = async (ui: ReturnType<typeof mount>) => within(await ui.findByRole("region", { name: "Snapshots" }));
const disabled = (button: HTMLElement) => (button as HTMLButtonElement).disabled;
// Inside waitFor, absence is compared as a boolean: printing an element that is still there costs seconds.
const succeed = (w: World, data: Record<string, unknown>) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, upid: UPID, exitStatus: "OK", ...data } } };
};

/* ------------------------------------------------------------------ AC-021 */

// SPECSFY: SPEC-0091 AC-021 US-004 FR-009
test("AC-021: the section lists the snapshots with name, description, date and memory", async () => {
  const ui = snapshotsOf(linux());
  const grid = within(await ui.findByRole("grid", { name: "Snapshots de web" }));
  for (const header of [/^ID/, /^Descrição/, /^Data/, /^Memória/]) grid.getByRole("columnheader", { name: header });
  expect(grid.getAllByRole("row").slice(1).map((row) => row.getAttribute("data-row"))).toEqual(["antes-upgrade", "limpo"]);
  const first = grid.getAllByRole("row")[1]!;
  expect(first.textContent).toContain("Antes de atualizar o PHP");
  expect(first.textContent).toContain("2026");
  expect(first.textContent).toContain("guardada");
  expect(grid.getAllByRole("row")[2]!.textContent).toContain("não guardada");
});

// SPECSFY: SPEC-0091 AC-021 US-004 FR-002 FR-009
test("AC-021: creating sends the operation with name, description and memory, and reads the list again", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-snapshot-create", description: "Create snapshot pre-php of vm 100 (web)" }];
  succeed(w, { snapshot: { name: "pre-php" } });
  const ui = snapshotsOf(w);
  await ui.findByRole("grid", { name: "Snapshots de web" });
  fireEvent.click((await section(ui)).getByRole("button", { name: "Criar snapshot" }));
  const form = within(await ui.findByRole("dialog", { name: "Criar snapshot de web (100)" }));
  type(form.getByLabelText("Nome"), "pre-php");
  type(form.getByLabelText("Descrição"), "  Antes do PHP 9 ");
  fireEvent.click(form.getByRole("switch", { name: "Guardar a memória" }));
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("dialog", { name: "Criar snapshot pre-php" }));
  await plan.findByText("Create snapshot pre-php of vm 100 (web)");
  const body = { command: ["proxmox", "snapshot", "create"], args: ["100", "pre-php"], options: { connection: "casa", description: "Antes do PHP 9", vmstate: true } };
  expect(posts(w)).toEqual([{ ...body, dry_run: true }]);
  const reads = callsTo(w, "GET", READ).length;
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText(`UPID: ${UPID}`, undefined, SLOW);
  plan.getByText("Tarefa no Proxmox: OK");
  expect(runs(w)).toEqual([{ ...body, confirm: true, plan_id: "plan-1" }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", READ).length).toBe(reads + 1));
});

// SPECSFY: SPEC-0091 AC-021 US-004 FR-009
test("AC-021: without a snapshot the section explains itself and offers to create one", async () => {
  const ui = snapshotsOf(linux({ proxmoxSnapshots: {} }));
  const region = await section(ui);
  await region.findByText("Nenhum snapshot ainda");
  fireEvent.click(region.getByRole("button", { name: "Criar snapshot" }));
  await ui.findByRole("dialog", { name: "Criar snapshot de web (100)" });
});

// SPECSFY: SPEC-0091 AC-021 US-004 FR-002 FR-009
test("AC-021: an invalid, reserved or repeated name shows the error in the field and sends nothing", async () => {
  const w = linux();
  const ui = snapshotsOf(w);
  await ui.findByRole("grid", { name: "Snapshots de web" });
  fireEvent.click((await section(ui)).getByRole("button", { name: "Criar snapshot" }));
  const form = within(await ui.findByRole("dialog", { name: "Criar snapshot de web (100)" }));
  const field = form.getByLabelText("Nome");
  const refused = async (value: string, message: RegExp) => {
    type(field, value);
    fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
    await form.findByText(message);
    expect(field.getAttribute("aria-invalid")).toBe("true");
  };
  await refused("1 nome", /Comece com uma letra/);
  await refused("current", /reservado pelo Proxmox/);
  await refused("limpo", /Já existe um snapshot com este nome/);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0091 AC-021 US-004 FR-002 FR-009
test("AC-021: only a running VM offers to keep the memory", async () => {
  for (const vmid of [101, 102]) {
    const ui = snapshotsOf(linux(), vmid);
    fireEvent.click(await (await section(ui)).findByRole("button", { name: "Criar snapshot" }));
    const form = within(await ui.findByRole("dialog", { name: /^Criar snapshot de/ }));
    form.getByLabelText("Nome");
    expect(form.queryByRole("switch")).toBeNull();
    reset();
  }
});

// SPECSFY: SPEC-0091 AC-021 US-004 FR-009
test("AC-021: the row opens the detail of the snapshot in its own page, by keyboard and by mouse", async () => {
  const ui = snapshotsOf(linux());
  const grid = await ui.findByRole("grid", { name: "Snapshots de web" });
  fireEvent.keyDown(grid.querySelector("tr[data-row='limpo']")!, { key: "Enter" });
  const panel = await item(ui, "limpo");
  expect(location.pathname + location.search).toBe("/proxmox/casa/guests/100/snapshots/limpo");
  panel.getByRole("button", { name: "Voltar a este snapshot" });
  fireEvent.click(panel.getByRole("link", { name: "Voltar" }));
  const again = await ui.findByRole("grid", { name: "Snapshots de web" });
  fireEvent.click(again.querySelector("tr[data-row='antes-upgrade'] td:nth-child(2)")!);
  const other = await item(ui, "antes-upgrade");
  // The parent lives only in the detail.
  other.getByText("limpo");
  fireEvent.click(other.getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(location.pathname + location.search).toBe("/proxmox/casa/guests/100/snapshots"));
});

// SPECSFY: SPEC-0091 AC-021 US-004 FR-009
test("AC-021: a server that fails says why inside the section and the guest stays on the page", async () => {
  const w = linux({ proxmoxSnapshots: { "casa/100": { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const ui = snapshotsOf(w);
  const region = await section(ui);
  await region.findByText("O servidor demorou demais para responder.");
  ui.getByRole("heading", { level: 1, name: "web" });
  ui.getByRole("tab", { name: "Resumo" });
  w.proxmoxSnapshots = { "casa/100": proxmoxSnapshots() };
  fireEvent.click(region.getByRole("button", { name: "Tentar de novo" }));
  await ui.findByRole("grid", { name: "Snapshots de web" });
});

/* ------------------------------------------------------------------ AC-022 */

// SPECSFY: SPEC-0091 AC-022 US-004 FR-003 FR-009 NFR-001
test("AC-022: going back shows the loss of the plan and waits for the name typed", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-snapshot-rollback", description: "Roll back to snapshot limpo of vm 100 (web)" }];
  w.ops.planPayload = { status: "running", warning: 'Everything that changed after "limpo" will be lost.' };
  succeed(w, { plan: { status: "running" }, status: "stopped" });
  const ui = snapshotsOf(w);
  fireEvent.click(await ui.findByRole("button", { name: "Voltar a este snapshot: limpo" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Voltar web ao snapshot limpo" }));
  await dialog.findByText('Tudo o que mudou depois de "limpo" será perdido.');
  const confirm = await dialog.findByRole("button", { name: "Confirmar" });
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o nome do snapshot para confirmar"), "limp");
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o nome do snapshot para confirmar"), "limpo");
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await dialog.findByText("Estado: ligado → desligado", undefined, SLOW);
  const body = { command: ["proxmox", "snapshot", "rollback"], args: ["100", "limpo"], options: { connection: "casa", confirm: "limpo" } };
  expect(runs(w).map(({ plan_id: _id, ...sent }) => sent)).toEqual([{ ...body, confirm: true }]);
  // The plan already carries the confirmation: the service compares the options of the two.
  for (const plan of posts(w).filter((sent) => sent.dry_run)) expect(plan).toEqual({ ...body, dry_run: true });
});

// SPECSFY: SPEC-0091 AC-022 US-004 FR-003 FR-009 NFR-001
test("AC-022: a loss this version does not know is shown as the plan wrote it", async () => {
  const w = linux();
  w.ops.planPayload = { warning: "The replica of this guest stops." };
  const ui = snapshotsOf(w);
  fireEvent.click(await ui.findByRole("button", { name: "Voltar a este snapshot: limpo" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Voltar web ao snapshot limpo" }));
  await dialog.findByText("The replica of this guest stops.");
});

// SPECSFY: SPEC-0091 AC-022 US-004 FR-004 FR-009 NFR-001
test("AC-022: deleting a snapshot asks its name before the button is released", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-snapshot-remove", description: "Remove snapshot limpo of vm 100 (web)" }];
  succeed(w, {});
  w.ops.onRun = () => {
    w.proxmoxSnapshots = { "casa/100": { ...proxmoxSnapshots(), snapshots: proxmoxSnapshots().snapshots.slice(0, 1) } };
  };
  const ui = snapshotsOf(w);
  fireEvent.click(await ui.findByRole("button", { name: "Apagar snapshot: limpo" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Apagar o snapshot limpo" }));
  const confirm = await dialog.findByRole("button", { name: "Confirmar remoção" });
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o nome do snapshot para confirmar"), "limpo");
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await dialog.findByText("O snapshot limpo foi apagado.", undefined, SLOW);
  const body = { command: ["proxmox", "snapshot", "remove"], args: ["100", "limpo"], options: { connection: "casa", confirm: "limpo" } };
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(ui.queryByRole("button", { name: "Apagar snapshot: limpo" }) === null).toBe(true));
});

// SPECSFY: SPEC-0091 AC-022 US-004 FR-006 FR-009 NFR-001
test("AC-022: removing a stopped VM asks its ID, takes the cleanup and leads back to the server", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-guest-remove", description: "Remove vm 102 (laboratorio)" }];
  succeed(w, { removed: true });
  const ui = open(w, 102);
  fireEvent.click(await within(await ui.findByRole("region", { name: "Ações" })).findByRole("button", { name: "Remover" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Remover laboratorio (102)" }));
  await dialog.findByText("A VM laboratorio e os discos dela são apagados. Não há como desfazer.");
  fireEvent.click(await dialog.findByRole("switch", { name: "Limpar também o que cita esta VM" }));
  await waitFor(() => expect(posts(w).length).toBe(2));
  const confirm = await dialog.findByRole("button", { name: "Confirmar remoção" });
  type(await dialog.findByLabelText("Digite o ID para confirmar"), "100");
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o ID para confirmar"), "102");
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await dialog.findByText("O Proxmox removeu laboratorio.", undefined, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "guest", "remove"], args: ["102"], options: { connection: "casa", confirm: "102", purge: true }, confirm: true, plan_id: "plan-2" }]);
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(location.pathname + location.search).toBe("/proxmox/casa"));
});

// SPECSFY: SPEC-0091 AC-022 US-004 FR-006 FR-009 NFR-001
test("AC-022: with the VM running, Remover is disabled and says why", async () => {
  const w = linux();
  const ui = open(w);
  const remove = await within(await ui.findByRole("region", { name: "Ações" })).findByRole("button", { name: "Remover" });
  expect(disabled(remove)).toBe(true);
  const reason = document.getElementById(remove.getAttribute("aria-describedby") ?? "");
  expect(reason?.textContent).toBe("Desligue antes de remover.");
  fireEvent.click(remove);
  expect(ui.queryByRole("alertdialog")).toBeNull();
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0091 AC-022 US-004 FR-006 FR-009 NFR-001
test("AC-022: a removal that fails keeps the person on the guest", async () => {
  const w = linux();
  w.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "linked clones still use this template" } } };
  const ui = open(w, 9000);
  fireEvent.click(await within(await ui.findByRole("region", { name: "Ações" })).findByRole("button", { name: "Remover" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Remover debian-13-modelo (9000)" }));
  type(await dialog.findByLabelText("Digite o ID para confirmar"), "9000");
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar remoção" }));
  await dialog.findByText("linked clones still use this template", undefined, SLOW);
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(ui.queryByRole("alertdialog") === null).toBe(true));
  expect(location.pathname).toBe("/proxmox/casa/guests/9000");
});

/* ------------------------------------------------------------------ AC-023 */

/** Answers the plan of the clone with the next free id, as the command does. */
const cloning = (w: World, newid = 104) => {
  w.ops.steps = [{ id: "proxmox-guest-clone", description: "Clone vm 9000 (debian-13-modelo) to 104 (web-02), linked" }];
  w.ops.planPayload = { newid };
  return w;
};

// SPECSFY: SPEC-0091 AC-023 US-004 FR-005 FR-009
test("AC-023: cloning a template opens with the next free ID and linked, and offers the new guest", async () => {
  const w = cloning(linux());
  succeed(w, { guest: { vmid: 104, name: "web-02", type: "vm", node: "pve1", status: "stopped" } });
  const ui = open(w, 9000);
  fireEvent.click(await ui.findByRole("button", { name: "Clonar" }));
  const form = within(await ui.findByRole("dialog", { name: "Clonar debian-13-modelo (9000)" }));
  await waitFor(() => expect((form.getByLabelText("ID") as HTMLInputElement).value).toBe("104"));
  expect((form.getByRole("radio", { name: /^Ligado/ }) as HTMLInputElement).checked).toBe(true);
  form.getByLabelText("Nó");
  expect((form.getByLabelText("Armazenamento") as HTMLSelectElement).disabled).toBe(true);
  type(form.getByLabelText("Nome"), "web-02");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("dialog", { name: "Clonar debian-13-modelo em web-02" }));
  await plan.findByText(/^Clone vm 9000/);
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText(`UPID: ${UPID}`, undefined, SLOW);
  const body = { command: ["proxmox", "guest", "clone"], args: ["9000"], options: { connection: "casa", name: "web-02", newid: "104", linked: true } };
  expect(runs(w).map(({ plan_id: _id, ...sent }) => sent)).toEqual([{ ...body, confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  const link = await ui.findByRole("link", { name: "Abrir web-02" });
  expect(link.getAttribute("href")).toBe("/proxmox/casa/guests/104");
});

// SPECSFY: SPEC-0091 AC-023 US-004 FR-005 FR-009
test("AC-023: outside a template only a full clone is available, with node and storage", async () => {
  const w = cloning(linux());
  const ui = open(w);
  fireEvent.click(await ui.findByRole("button", { name: "Clonar" }));
  const form = within(await ui.findByRole("dialog", { name: "Clonar web (100)" }));
  await waitFor(() => expect((form.getByLabelText("ID") as HTMLInputElement).value).toBe("104"));
  expect((form.getByRole("radio", { name: /^Completo/ }) as HTMLInputElement).checked).toBe(true);
  expect((form.getByRole("radio", { name: /^Ligado/ }) as HTMLInputElement).disabled).toBe(true);
  await form.findByRole("option", { name: "local-lvm" });
  // Only what takes the disks of a VM: "local" keeps ISOs and backups.
  expect(form.queryByRole("option", { name: "local" })).toBeNull();
  // An offline node takes no clone.
  expect(form.queryByRole("option", { name: "pve2" })).toBeNull();
  type(form.getByLabelText("Nome"), "web-copia");
  type(form.getByLabelText("ID"), "120");
  type(form.getByLabelText("Nó"), "pve1");
  type(form.getByLabelText("Armazenamento"), "local-lvm");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await ui.findByRole("dialog", { name: "Clonar web em web-copia" });
  await waitFor(() => expect(posts(w).at(-1)).toEqual({ command: ["proxmox", "guest", "clone"], args: ["100"], options: { connection: "casa", name: "web-copia", newid: "120", full: true, target: "pve1", storage: "local-lvm" }, dry_run: true }));
});

// SPECSFY: SPEC-0091 AC-023 US-004 FR-005 FR-009
test("AC-023: a name with a space and an ID out of range show the error in the field and send nothing", async () => {
  const w = cloning(linux());
  const ui = open(w, 9000);
  fireEvent.click(await ui.findByRole("button", { name: "Clonar" }));
  const form = within(await ui.findByRole("dialog", { name: "Clonar debian-13-modelo (9000)" }));
  await waitFor(() => expect((form.getByLabelText("ID") as HTMLInputElement).value).toBe("104"));
  const sent = posts(w).length;
  type(form.getByLabelText("Nome"), "web 02");
  type(form.getByLabelText("ID"), "99");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await form.findByText(/Use letras, números, hífens e pontos/);
  form.getByText("Use um número de 100 a 999999999.");
  expect(form.getByLabelText("Nome").getAttribute("aria-invalid")).toBe("true");
  expect(form.getByLabelText("ID").getAttribute("aria-invalid")).toBe("true");
  type(form.getByLabelText("ID"), "100");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await form.findByText("O ID 100 já está em uso.");
  expect(posts(w).length).toBe(sent);
});

// SPECSFY: SPEC-0091 AC-023 US-004 FR-009
test("AC-023: at 390 px the snapshots become a list of cards with the same link and actions", async () => {
  phone();
  const ui = snapshotsOf(linux());
  const list = within(await ui.findByRole("list", { name: "Snapshots de web" }));
  expect(ui.queryByRole("grid")).toBeNull();
  expect(list.getAllByRole("listitem").length).toBe(2);
  expect(list.getByRole("link", { name: "limpo" }).getAttribute("href")).toBe("/proxmox/casa/guests/100/snapshots/limpo");
  list.getByRole("button", { name: "Apagar snapshot: limpo" });
  fireEvent.click(list.getByRole("button", { name: "Voltar a este snapshot: limpo" }));
  await ui.findByRole("alertdialog", { name: "Voltar web ao snapshot limpo" });
});
