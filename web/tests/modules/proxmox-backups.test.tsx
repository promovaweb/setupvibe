/** Backups, restore and migration of Proxmox on the web (spec 0092, US-004). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxBackups, proxmoxCluster, proxmoxConnection, proxmoxFailing, proxmoxGuest } from "./fixtures.ts";

const UPID = "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:vzdump:100:root@pam!setupvibe:";
const READ = "/api/v1/proxmox/casa/backups";
const SLOW = { timeout: 4000 };
const [PROTECTED, CONTAINER, OLD] = proxmoxBackups().backups.map((backup) => backup.volid) as [string, string, string];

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

const off = { status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null } as const;
const guests = {
  "casa/100": proxmoxGuest(),
  "casa/101": proxmoxGuest({ vmid: 101, name: "banco", type: "lxc" }),
  "casa/102": proxmoxGuest({ vmid: 102, name: "laboratorio", ...off }),
};
const linux = (overrides: Partial<World> = {}) => world({ edition: "linux", proxmox: proxmox(), proxmoxGuests: guests, proxmoxBackups: { casa: proxmoxBackups() }, ...overrides });
const cluster = (overrides: Partial<World> = {}) => linux({ proxmox: proxmox(proxmoxCluster()), ...overrides });
/** The item in its own page: the heading of it is the title. */
const item = async (ui: ReturnType<typeof mount>, name: string) => {
  await ui.findByRole("heading", { level: 1, name });
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const page = (w: World) => mount("/proxmox/casa/backups", w);
const guest = (w: World, vmid = 100) => mount(`/proxmox/casa/guests/${vmid}/backups`, w);
const summary = (w: World, vmid = 100) => mount(`/proxmox/casa/guests/${vmid}`, w);
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const reads = (w: World) => callsTo(w, "GET", READ);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const section = async (ui: ReturnType<typeof mount>, name = "Backups") => within(await ui.findByRole("region", { name }));
const disabled = (button: HTMLElement) => (button as HTMLButtonElement).disabled;
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const reasonOf = (button: HTMLElement) => document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent;
const rowIds = (grid: HTMLElement) => [...grid.querySelectorAll("tr[data-row]")].map((row) => row.getAttribute("data-row"));
const succeed = (w: World, data: Record<string, unknown>) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, upid: UPID, exitStatus: "OK", ...data } } };
};

/* ------------------------------------------------------------------ AC-021 */

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: /proxmox lists every backup with volume, guest, date, size, storage and protection", async () => {
  screenOf(1440);
  const ui = page(linux());
  const grid = await ui.findByRole("grid", { name: "Backups de casa" });
  for (const header of [/^ID/, /^VM ou container/, /^Data/, /^Tamanho/, /^Armazenamento/, /^Proteção/]) within(grid).getByRole("columnheader", { name: header });
  expect(rowIds(grid)).toEqual([PROTECTED, CONTAINER, OLD].map((volid) => `casa/pve1/${volid}`));
  const first = grid.querySelector("tr[data-row]")!.textContent!;
  for (const part of [PROTECTED, "100", "web", "2026", "12", "local", "protegido"]) expect([part, first.includes(part)]).toEqual([part, true]);
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: at 1024 px the guest and the protection go under the ID, so the table fits", async () => {
  screenOf(1024);
  const ui = page(linux());
  const grid = await ui.findByRole("grid", { name: "Backups de casa" });
  expect(within(grid).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["ID", "Data", "Tamanho", "Ações"]);
  const id = grid.querySelector("tr[data-row] td")!.textContent!;
  for (const part of [PROTECTED, "web", "100", "protegido"]) expect([part, id.includes(part)]).toEqual([part, true]);
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: the detail of a VM reads only its backups and offers Fazer backup", async () => {
  const w = linux();
  const ui = guest(w);
  const grid = await ui.findByRole("grid", { name: "Backups de web" });
  expect(rowIds(grid)).toEqual([PROTECTED, OLD].map((volid) => `casa/pve1/${volid}`));
  expect(reads(w).map((call) => call.query.get("vmid"))).toEqual(["100"]);
  (await section(ui)).getByRole("button", { name: "Fazer backup" });
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-002 FR-008
test("AC-021: creating sends the operation with the choices and reads the list again", async () => {
  const w = cluster();
  w.ops.steps = [{ id: "proxmox-backup-create", description: "Back up vm 100 (web) to local, mode stop" }];
  succeed(w, { plan: {}, backup: { volid: "local:backup/novo.vma.gz", size: 1024 } });
  const ui = guest(w);
  await ui.findByRole("grid", { name: "Backups de web" });
  fireEvent.click((await section(ui)).getByRole("button", { name: "Fazer backup" }));
  const form = within(await ui.findByRole("dialog", { name: "Fazer backup de web (100)" }));
  await form.findByRole("option", { name: "local" });
  // Disks of VMs live on local-lvm: it takes no backup.
  expect(form.queryByRole("option", { name: "local-lvm" }) === null).toBe(true);
  expect(form.queryByText(/desligad[oa] durante a cópia/) === null).toBe(true);
  type(form.getByLabelText("Armazenamento"), "local");
  fireEvent.click(form.getByRole("radio", { name: /^Desligar/ }));
  await form.findByText(/desligad[oa] durante a cópia/);
  type(form.getByLabelText("Compressão"), "gzip");
  type(form.getByLabelText("Anotações"), "  Antes do PHP 9 ");
  fireEvent.click(form.getByRole("switch", { name: "Proteger contra exclusão" }));
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("dialog", { name: "Fazer backup de web em local" }));
  await plan.findByText(/^Back up vm 100/);
  const body = { command: ["proxmox", "backup", "create"], args: ["100"], options: { connection: "casa", storage: "local", mode: "stop", compress: "gzip", notes: "Antes do PHP 9", protected: true } };
  expect(posts(w)).toEqual([{ ...body, dry_run: true }]);
  const before = reads(w).length;
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText(`UPID: ${UPID}`, undefined, SLOW);
  plan.getByText("Tarefa no Proxmox: OK");
  expect(runs(w)).toEqual([{ ...body, confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(reads(w).length).toBe(before + 1));
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-002 FR-008
test("AC-021: with two storages one must be chosen, and a Proxmox Backup Server takes no compression", async () => {
  const w = cluster();
  const ui = guest(w);
  fireEvent.click(await (await section(ui)).findByRole("button", { name: "Fazer backup" }));
  const form = within(await ui.findByRole("dialog", { name: "Fazer backup de web (100)" }));
  await form.findByRole("option", { name: "cofre" });
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await form.findByText("Escolha onde guardar o backup.");
  expect(form.getByLabelText("Armazenamento").getAttribute("aria-invalid")).toBe("true");
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("Armazenamento"), "cofre");
  await form.findByText(/Proxmox Backup Server já comprime/);
  expect(form.queryByLabelText("Compressão") === null).toBe(true);
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await waitFor(() => expect(posts(w)[0]?.options).toEqual({ connection: "casa", storage: "cofre", mode: "snapshot" }));
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: without a backup the section offers one, and on the page the guest is chosen in the form", async () => {
  const w = linux({ proxmoxBackups: {} });
  const ui = page(w);
  const region = await section(ui);
  await region.findByText("Nenhum backup ainda");
  fireEvent.click(region.getByRole("button", { name: "Fazer backup" }));
  const form = within(await ui.findByRole("dialog", { name: "Fazer backup" }));
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await form.findByText("Escolha a VM ou o container.");
  type(form.getByLabelText("VM ou container"), "101");
  // The only storage of the node is already chosen.
  await waitFor(() => expect(valueOf(form.getByLabelText("Armazenamento"))).toBe("local"));
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await waitFor(() => expect(posts(w)).toEqual([{ command: ["proxmox", "backup", "create"], args: ["101"], options: { connection: "casa", storage: "local", mode: "snapshot", compress: "zstd" }, dry_run: true }]));
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: the row opens the detail of the backup in its own page, by keyboard and by mouse", async () => {
  const ui = page(linux());
  const grid = await ui.findByRole("grid", { name: "Backups de casa" });
  fireEvent.keyDown(grid.querySelector("tr[data-row]")!, { key: "Enter" });
  const panel = await item(ui, "Backup de web");
  expect(decodeURIComponent(location.pathname) + location.search).toBe(`/proxmox/casa/backups/pve1/${PROTECTED}`);
  panel.getByText("Antes de atualizar o PHP");
  panel.getByText(PROTECTED);
  fireEvent.click(panel.getByRole("link", { name: "Voltar" }));
  fireEvent.click((await ui.findByRole("grid", { name: "Backups de casa" })).querySelector("tr[data-row$='tar.zst'] td:nth-child(2)")!);
  const other = await item(ui, "Backup de banco");
  fireEvent.click(other.getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(location.pathname + location.search).toBe("/proxmox/casa/backups"));
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: a server that fails says why inside the section and the rest of the page stays", async () => {
  const w = linux({ proxmoxBackups: { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const ui = page(w);
  const region = await section(ui);
  await region.findByText("O servidor demorou demais para responder.");
  ui.getByRole("heading", { level: 1, name: "casa" });
  // Spec 0121: the schedules are a link of the Backups group.
  ui.getByRole("link", { name: "Agendamentos" });
  w.proxmoxBackups = { casa: proxmoxBackups() };
  fireEvent.click(region.getByRole("button", { name: "Tentar de novo" }));
  await ui.findByRole("grid", { name: "Backups de casa" });
});

// SPECSFY: SPEC-0092 AC-021 US-004 FR-008
test("AC-021: each server that answers has its own page", async () => {
  const servers = () => linux({ proxmox: proxmox(proxmoxConnection(), proxmoxConnection({ name: "escritorio" }), proxmoxFailing("cliente")) });
  await (await section(page(servers()), "Backups")).findByRole("grid", { name: "Backups de casa" });
  reset();
  await (await section(mount("/proxmox/escritorio/backups", servers()), "Backups")).findByText("Nenhum backup ainda");
  reset();
  const failing = mount("/proxmox/cliente/backups", servers());
  await failing.findByText("O servidor não respondeu neste endereço.");
  expect(failing.queryByRole("region", { name: "Backups" }) === null).toBe(true);
});

/* ------------------------------------------------------------------ AC-022 */

const restoring = (w: World, vmid = 104) => {
  w.ops.steps = [{ id: "proxmox-backup-restore", description: `Restore the backup to ${vmid}` }];
  w.ops.planPayload = { vmid, unique: true, warning: null };
  return w;
};

// SPECSFY: SPEC-0092 AC-022 US-004 FR-004 FR-008
test("AC-022: restoring opens with the next free ID and the storage, and offers the new guest", async () => {
  const w = restoring(linux());
  succeed(w, { guest: { vmid: 104, name: "web", type: "vm", node: "pve1", status: "stopped" } });
  const ui = guest(w);
  fireEvent.click(await ui.findByRole("button", { name: `Restaurar backup: ${OLD}` }));
  const form = within(await ui.findByRole("dialog", { name: "Restaurar backup de web" }));
  await waitFor(() => expect(valueOf(form.getByLabelText("ID"))).toBe("104"));
  await form.findByRole("option", { name: "local-lvm" });
  expect(form.queryByRole("option", { name: "local" }) === null).toBe(true);
  type(form.getByLabelText("Armazenamento"), "local-lvm");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("dialog", { name: "Restaurar no ID 104" }));
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText(`UPID: ${UPID}`, undefined, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "backup", "restore"], args: [OLD], options: { connection: "casa", vmid: "104", storage: "local-lvm" }, confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  expect((await ui.findByRole("link", { name: "Abrir web" })).getAttribute("href")).toBe("/proxmox/casa/guests/104");
});

// SPECSFY: SPEC-0092 AC-022 US-004 FR-004 FR-008 NFR-001
test("AC-022: replacing a guest shows the loss and waits for its ID typed", async () => {
  const stopped = proxmoxConnection();
  stopped.guests[0] = { ...stopped.guests[0]!, ...off };
  const w = restoring(linux({ proxmox: proxmox(stopped) }));
  succeed(w, { guest: { vmid: 100, name: "web", type: "vm", node: "pve1", status: "stopped" } });
  const ui = guest(w);
  fireEvent.click(await ui.findByRole("button", { name: `Restaurar backup: ${OLD}` }));
  const form = within(await ui.findByRole("dialog", { name: "Restaurar backup de web" }));
  await form.findByRole("option", { name: "local-lvm" });
  fireEvent.click(form.getByRole("switch", { name: "Substituir o guest existente" }));
  await waitFor(() => expect(valueOf(form.getByLabelText("ID"))).toBe("100"));
  w.ops.planPayload = { vmid: 100, unique: false, warning: "The present disks of vm 100 (web) are deleted and replaced by the ones of the backup. This cannot be undone." };
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("alertdialog", { name: "Substituir web (100)" }));
  await plan.findByText(/Os discos atuais de web são apagados/);
  const confirm = await plan.findByRole("button", { name: "Confirmar" });
  expect(disabled(confirm)).toBe(true);
  type(plan.getByLabelText("Digite o ID para confirmar"), "10");
  expect(disabled(confirm)).toBe(true);
  type(plan.getByLabelText("Digite o ID para confirmar"), "100");
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await plan.findByText(`UPID: ${UPID}`, undefined, SLOW);
  const body = { command: ["proxmox", "backup", "restore"], args: [OLD], options: { connection: "casa", vmid: "100", force: true, confirm: "100" } };
  expect(runs(w)).toEqual([{ ...body, confirm: true }]);
  // The plan already carries the confirmation: the service compares the options of the two.
  for (const sent of posts(w).filter((entry) => entry.dry_run && entry.options.force)) expect(sent).toEqual({ ...body, dry_run: true });
});

// SPECSFY: SPEC-0092 AC-022 US-004 FR-004 FR-008 NFR-001
test("AC-022: an ID in use, a guest that is on and one of the other type are refused in the field", async () => {
  const w = restoring(linux());
  const ui = guest(w);
  fireEvent.click(await ui.findByRole("button", { name: `Restaurar backup: ${OLD}` }));
  const form = within(await ui.findByRole("dialog", { name: "Restaurar backup de web" }));
  await form.findByRole("option", { name: "local-lvm" });
  await waitFor(() => expect(valueOf(form.getByLabelText("ID"))).toBe("104"));
  const sent = posts(w).length;
  const refused = async (id: string, message: RegExp) => {
    type(form.getByLabelText("ID"), id);
    fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
    await form.findByText(message);
    expect(form.getByLabelText("ID").getAttribute("aria-invalid")).toBe("true");
  };
  await refused("99", /Use um número de 100 a 999999999/);
  await refused("102", /O ID 102 já está em uso/);
  fireEvent.click(form.getByRole("switch", { name: "Substituir o guest existente" }));
  await refused("100", /Desligue web antes/);
  await refused("101", /101 é de outro tipo/);
  await refused("555", /Nenhuma VM ou container usa o ID 555/);
  expect(posts(w).length).toBe(sent);
});

// SPECSFY: SPEC-0092 AC-022 US-004 FR-004 FR-008
test("AC-022: a container asks the storage of its disks", async () => {
  const two = proxmoxConnection();
  two.storage.push({ ...two.storage[1]!, name: "ssd" });
  const w = restoring(linux({ proxmox: proxmox(two) }));
  const ui = page(w);
  fireEvent.click(await ui.findByRole("button", { name: `Restaurar backup: ${CONTAINER}` }));
  const form = within(await ui.findByRole("dialog", { name: "Restaurar backup de banco" }));
  await waitFor(() => expect(valueOf(form.getByLabelText("ID"))).toBe("104"));
  const sent = posts(w).length;
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await form.findByText("Escolha onde ficam os discos do container.");
  expect(posts(w).length).toBe(sent);
  type(form.getByLabelText("Armazenamento"), "ssd");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await waitFor(() => expect(posts(w).at(-1)?.options).toEqual({ connection: "casa", vmid: "104", storage: "ssd" }));
});

// SPECSFY: SPEC-0092 AC-022 US-004 FR-003 FR-008 NFR-001
test("AC-022: deleting a backup asks its volume typed", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-backup-remove", description: "Remove the backup" }];
  succeed(w, { removed: true });
  w.ops.onRun = () => {
    w.proxmoxBackups = { casa: proxmoxBackups({ backups: proxmoxBackups().backups.slice(0, 2) }) };
  };
  const ui = guest(w);
  fireEvent.click(await ui.findByRole("button", { name: `Apagar backup: ${OLD}` }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Apagar backup de web" }));
  const confirm = await dialog.findByRole("button", { name: "Confirmar remoção" });
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o ID do backup para confirmar"), PROTECTED);
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o ID do backup para confirmar"), OLD);
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await dialog.findByText("O backup foi apagado.", undefined, SLOW);
  const body = { command: ["proxmox", "backup", "remove"], args: [OLD], options: { connection: "casa", confirm: OLD } };
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(ui.queryByRole("button", { name: `Apagar backup: ${OLD}` }) === null).toBe(true));
});

// SPECSFY: SPEC-0092 AC-022 US-004 FR-003 FR-008 NFR-001
test("AC-022: a protected backup keeps Apagar disabled and says why", async () => {
  const w = linux();
  const ui = guest(w);
  const grid = await ui.findByRole("grid", { name: "Backups de web" });
  expect(disabled(within(grid).getByRole("button", { name: `Apagar backup: ${PROTECTED}` }))).toBe(true);
  fireEvent.click(within(grid).getByRole("link", { name: PROTECTED }));
  const panel = await item(ui, "Backup de web");
  const remove = panel.getByRole("button", { name: "Apagar" });
  expect(disabled(remove)).toBe(true);
  expect(reasonOf(remove)).toBe("Backup protegido. Tire a proteção em Editar antes de apagar.");
  fireEvent.click(remove);
  expect(ui.queryByRole("alertdialog") === null).toBe(true);
  expect(posts(w)).toEqual([]);
});

/* ------------------------------------------------------------------ AC-023 */

// SPECSFY: SPEC-0092 AC-023 US-004 FR-005 FR-008
test("AC-023: migrating lists the online nodes and asks to copy the local disks", async () => {
  const w = cluster();
  w.ops.steps = [{ id: "proxmox-guest-migrate", description: "Migrate vm 100 (web) from pve1 to pve3, online" }];
  w.ops.planPayload = { node: "pve1", target: "pve3", mode: "online", needsLocalDisks: true, localDisks: [{ volid: "local-lvm:vm-100-disk-0", sizeBytes: 1024 }] };
  succeed(w, { plan: { status: "running" }, node: "pve3" });
  const ui = summary(w);
  const migrate = await ui.findByRole("button", { name: "Migrar" });
  await waitFor(() => expect(disabled(migrate)).toBe(false));
  fireEvent.click(migrate);
  const form = within(await ui.findByRole("dialog", { name: "Migrar web (100)" }));
  const target = form.getByLabelText("Nó de destino");
  // The present node and the offline one are not destinations.
  expect([...target.querySelectorAll("option")].map((option) => option.value).filter(Boolean)).toEqual(["pve3"]);
  await form.findByText(/continua ligada/);
  const copy = await form.findByRole("switch", { name: "Copiar os discos locais" });
  form.getByText(/local-lvm:vm-100-disk-0/);
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await form.findByText("Esta máquina só migra com a cópia dos discos locais.");
  fireEvent.click(copy);
  type(form.getByLabelText("Armazenamento de destino"), "ssd-lvm");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("dialog", { name: "Migrar web para pve3" }));
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("Agora no nó pve3.", undefined, SLOW);
  expect(runs(w)).toEqual([{ command: ["proxmox", "guest", "migrate"], args: ["100"], options: { connection: "casa", target: "pve3", "with-local-disks": true, "target-storage": "ssd-lvm" }, confirm: true }]);
  const before = callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length;
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length).toBe(before + 1));
});

// SPECSFY: SPEC-0092 AC-023 US-004 FR-005 FR-008
test("AC-023: a running container warns that it restarts and has no local disk to accept", async () => {
  const w = cluster();
  w.ops.planPayload = { mode: "restart", needsLocalDisks: false, localDisks: null };
  const ui = summary(w, 101);
  const migrate = await ui.findByRole("button", { name: "Migrar" });
  await waitFor(() => expect(disabled(migrate)).toBe(false));
  fireEvent.click(migrate);
  const form = within(await ui.findByRole("dialog", { name: "Migrar banco (101)" }));
  await form.findByText(/O container reinicia/);
  expect(form.queryByRole("switch") === null).toBe(true);
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  const plan = within(await ui.findByRole("dialog", { name: "Migrar banco para pve3" }));
  await plan.findByText(/O container reinicia/);
  expect(posts(w).at(-1)).toEqual({ command: ["proxmox", "guest", "migrate"], args: ["101"], options: { connection: "casa", target: "pve3" }, dry_run: true });
});

// SPECSFY: SPEC-0092 AC-023 US-004 FR-005 FR-008
test("AC-023: a node Proxmox refuses shows the reason in the field", async () => {
  const w = cluster();
  w.ops.refuse = { ok: false, error: { code: 2, message: "Proxmox does not allow vm 100 on node pve3: unavailable storages: nas." } } as any;
  const ui = summary(w);
  const migrate = await ui.findByRole("button", { name: "Migrar" });
  await waitFor(() => expect(disabled(migrate)).toBe(false));
  fireEvent.click(migrate);
  const form = within(await ui.findByRole("dialog", { name: "Migrar web (100)" }));
  await form.findByText(/unavailable storages: nas/);
  const sent = posts(w).length;
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  expect(form.getByLabelText("Nó de destino").getAttribute("aria-invalid")).toBe("true");
  expect(posts(w).length).toBe(sent);
});

// SPECSFY: SPEC-0092 AC-023 US-004 FR-005 FR-008
test("AC-023: without a cluster Migrar is disabled and says why", async () => {
  const single = proxmoxConnection();
  single.nodes = single.nodes.slice(0, 1);
  const w = linux({ proxmox: proxmox(single) });
  const ui = summary(w);
  const migrate = await ui.findByRole("button", { name: "Migrar" });
  await waitFor(() => expect(reasonOf(migrate)).toBe("Este servidor tem um nó só. Para migrar, ele precisa de um cluster com outro nó."));
  expect(disabled(migrate)).toBe(true);
  fireEvent.click(migrate);
  expect(ui.queryByRole("dialog") === null).toBe(true);
});

// SPECSFY: SPEC-0092 AC-023 US-004 FR-008
test("AC-023: at 390 px the backups become a list of cards with the same link and actions", async () => {
  screenOf(390);
  const ui = page(linux());
  const list = within(await ui.findByRole("list", { name: "Backups de casa" }));
  expect(ui.queryByRole("grid") === null).toBe(true);
  expect(list.getAllByRole("listitem").length).toBe(3);
  expect(list.getByRole("link", { name: OLD }).getAttribute("href")).toBe(`/proxmox/casa/backups/pve1/${encodeURIComponent(OLD)}`);
  expect(disabled(list.getByRole("button", { name: `Apagar backup: ${PROTECTED}` }))).toBe(true);
  fireEvent.click(list.getByRole("button", { name: `Restaurar backup: ${OLD}` }));
  await ui.findByRole("dialog", { name: "Restaurar backup de web" });
});
