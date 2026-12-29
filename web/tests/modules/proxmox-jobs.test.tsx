/** Backup jobs, uncovered guests and the edition of a backup on the web (spec 0093, US-004). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxBackups, proxmoxCluster, proxmoxConnection, proxmoxFailing, proxmoxGuest, proxmoxJobs, proxmoxUncovered } from "./fixtures.ts";

const READ = "/api/v1/proxmox/casa/backup-jobs";
const SLOW = { timeout: 4000 };
const [ON, OFF] = proxmoxJobs().jobs.map((job) => job.id) as [string, string];
const [PROTECTED, , OLD] = proxmoxBackups().backups.map((backup) => backup.volid) as [string, string, string];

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

const linux = (overrides: Partial<World> = {}) =>
  world({ edition: "linux", proxmox: proxmox(), proxmoxGuests: { "casa/100": proxmoxGuest() }, proxmoxBackups: { casa: proxmoxBackups() }, proxmoxJobs: { casa: proxmoxJobs() }, ...overrides });
/** The item in its own page: the heading of it is the title. */
const item = async (ui: ReturnType<typeof mount>, name: string) => {
  await ui.findByRole("heading", { level: 1, name });
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const page = (w: World, address = "/proxmox/casa/jobs") => mount(address, w);
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const section = async (ui: ReturnType<typeof mount>, name = "Agendamentos") => within(await ui.findByRole("region", { name }));
const table = (ui: ReturnType<typeof mount>) => ui.findByRole("grid", { name: "Agendamentos de casa" });
const disabled = (button: HTMLElement) => (button as HTMLButtonElement).disabled;
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const isOn = (toggle: HTMLElement) => toggle.getAttribute("aria-checked") === "true";
const invalid = (field: HTMLElement) => field.getAttribute("aria-invalid") === "true";
const gone = (found: HTMLElement | null) => found === null;
const succeed = (w: World, data: Record<string, unknown>) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, ...data } } };
};
const refuse = (w: World, message: string) => {
  w.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message } } as any };
};
const command = (action: string, args: string[], options: Record<string, unknown>) => ({ command: ["proxmox", "backup", ...action.split(" ")], args, options: { connection: "casa", ...options } });

/* ------------------------------------------------------------------ AC-023 */

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 FR-001
test("AC-023: the section lists the jobs with ID, schedule, machines, storage, retention, next run and the toggle", async () => {
  screenOf(1440);
  const ui = page(linux());
  const grid = await table(ui);
  expect(within(grid).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["ID", "Horário", "Máquinas", "Armazenamento", "Retenção", "Próxima execução", "Ligado", "Ações"]);
  const [first, second] = [...grid.querySelectorAll("tr[data-row]")].map((row) => row.textContent!) as [string, string];
  for (const part of [ON, "seg a sex às 02:00", "web, banco", "local", "7 dias, 4 semanas", "2026", "ligado"]) expect([part, first.includes(part)]).toEqual([part, true]);
  // The job that is off has no next run and says so in words.
  for (const part of [OFF, "sáb às 03:00", "Todas, menos laboratorio", "a do armazenamento", "nenhuma", "desligado"]) expect([part, second.includes(part)]).toEqual([part, true]);
  expect(isOn(within(grid).getByRole("switch", { name: `Ligado: ${ON}` }))).toBe(true);
  expect(isOn(within(grid).getByRole("switch", { name: `Ligado: ${OFF}` }))).toBe(false);
});

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 FR-001
test("AC-023: the row opens the detail in its own page, by keyboard and by mouse, with the machines covered", async () => {
  screenOf(1440);
  const w = linux();
  const ui = page(w);
  const grid = await table(ui);
  fireEvent.keyDown(grid.querySelector("tr[data-row]")!, { key: "Enter" });
  const panel = await item(ui, ON);
  expect(decodeURIComponent(location.pathname) + location.search).toBe(`/proxmox/casa/jobs/${ON}`);
  const covered = within(await panel.findByRole("list", { name: "Máquinas cobertas" }));
  expect(covered.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["web", "/proxmox/casa/guests/100"], ["banco", "/proxmox/casa/guests/101"]]);
  panel.getByText("Produção");
  expect(callsTo(w, "GET", `${READ}/${ON}`).length).toBe(1);
  fireEvent.click(panel.getByRole("link", { name: "Voltar" }));
  fireEvent.click((await table(ui)).querySelectorAll("tr[data-row] td:nth-child(2)")[1]!);
  await waitFor(() => expect(callsTo(w, "GET", `${READ}/${OFF}`).length).toBe(1));
  fireEvent.click((await item(ui, OFF)).getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(location.pathname + location.search).toBe("/proxmox/casa/jobs"));
});

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 FR-001
test("AC-023: without a job the section is empty and offers Novo agendamento", async () => {
  const ui = page(linux({ proxmoxJobs: {} }));
  const region = await section(ui);
  await region.findByText("Nenhum agendamento ainda");
  fireEvent.click(region.getByRole("button", { name: "Novo agendamento" }));
  await ui.findByRole("dialog", { name: "Novo agendamento" });
});

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 FR-001
test("AC-023: a read that fails says the cause inside the section and can be tried again", async () => {
  const w = linux({ proxmoxJobs: { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const ui = page(w);
  const region = await section(ui);
  await region.findByText("O servidor demorou demais para responder.");
  ui.getByRole("heading", { level: 1, name: "casa" });
  w.proxmoxJobs = { casa: proxmoxJobs() };
  fireEvent.click(region.getByRole("button", { name: "Tentar de novo" }));
  await table(ui);
});

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 FR-001
test("AC-023: a detail that fails keeps the facts of the job and can be tried again", async () => {
  const w = linux();
  const ui = page(w);
  await table(ui);
  w.proxmoxJobError = { status: 502, code: "proxmox_error", details: { kind: "timeout" } };
  fireEvent.click(within(await table(ui)).getByRole("link", { name: ON }));
  const panel = await item(ui, ON);
  await panel.findByText("Não foi possível ler as máquinas deste agendamento.");
  panel.getByText("Produção");
  w.proxmoxJobError = undefined;
  fireEvent.click(panel.getByRole("button", { name: "Tentar de novo" }));
  await panel.findByRole("list", { name: "Máquinas cobertas" });
});

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 NFR-003
test("AC-023: at 390 px the jobs become cards with the same link, toggle and actions", async () => {
  screenOf(390);
  const ui = page(linux());
  const list = within(await ui.findByRole("list", { name: "Agendamentos de casa" }));
  expect(gone(ui.queryByRole("grid"))).toBe(true);
  expect(list.getAllByRole("listitem").length).toBe(2);
  expect(list.getByRole("link", { name: ON }).getAttribute("href")).toBe(`/proxmox/casa/jobs/${encodeURIComponent(ON)}`);
  expect(isOn(list.getByRole("switch", { name: `Ligado: ${ON}` }))).toBe(true);
  fireEvent.click(list.getByRole("button", { name: `Editar agendamento: ${ON}` }));
  await ui.findByRole("dialog", { name: "Editar agendamento" });
});

// SPECSFY: SPEC-0093 AC-023 US-004 FR-009 FR-001
test("AC-023: each server that answers has its own page of jobs", async () => {
  const servers = () => linux({ proxmox: proxmox(proxmoxConnection(), proxmoxConnection({ name: "escritorio" }), proxmoxFailing("cliente")) });
  await (await section(page(servers()), "Agendamentos")).findByRole("grid", { name: "Agendamentos de casa" });
  reset();
  await (await section(mount("/proxmox/escritorio/jobs", servers()), "Agendamentos")).findByText("Nenhum agendamento ainda");
  reset();
  const failing = mount("/proxmox/cliente/jobs", servers());
  await failing.findByText("O servidor não respondeu neste endereço.");
  expect(failing.queryByRole("region", { name: "Agendamentos" }) === null).toBe(true);
});

/* ------------------------------------------------------------------ AC-024 */

const openNew = async (ui: ReturnType<typeof mount>) => {
  const region = await section(ui);
  fireEvent.click(await region.findByRole("button", { name: "Novo agendamento" }));
  return within(await ui.findByRole("dialog", { name: "Novo agendamento" }));
};
const openEdit = async (ui: ReturnType<typeof mount>, id = ON) => {
  fireEvent.click(await ui.findByRole("button", { name: `Editar agendamento: ${id}` }));
  return within(await ui.findByRole("dialog", { name: "Editar agendamento" }));
};

// SPECSFY: SPEC-0093 AC-024 US-004 FR-009 FR-003
test("AC-024: creating sends the choices of the form and the list shows the new job", async () => {
  const w = linux({ proxmox: proxmox(proxmoxCluster()) });
  w.ops.steps = [{ id: "backup-job", description: "Create a backup job of 100,101 to local, mon..fri 02:00" }];
  succeed(w, { id: "backup-novo" });
  w.ops.onRun = () => {
    w.proxmoxJobs = { casa: proxmoxJobs({ jobs: [...proxmoxJobs().jobs, { ...proxmoxJobs().jobs[0]!, id: "backup-novo" }] }) };
  };
  const ui = page(w);
  const form = await openNew(ui);
  fireEvent.click(form.getByRole("button", { name: "Dias úteis às 2h" }));
  expect(valueOf(form.getByLabelText("Horário"))).toBe("mon..fri 02:00");
  // Disks of VMs live on local-lvm: it takes no backup.
  expect(gone(form.queryByRole("option", { name: "local-lvm" }))).toBe(true);
  type(form.getByLabelText("Armazenamento"), "local");
  fireEvent.click(form.getByRole("switch", { name: "web (100)" }));
  fireEvent.click(form.getByRole("switch", { name: "banco (101)" }));
  type(form.getByLabelText("Compressão"), "gzip");
  type(form.getByLabelText("Retenção"), "rules");
  type(form.getByLabelText("Dias"), "7");
  type(form.getByLabelText("Semanas"), "4");
  type(form.getByLabelText("Modelo de anotações"), "{{guestname}}");
  type(form.getByLabelText("Comentário"), " Produção ");
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));

  const plan = within(await ui.findByRole("dialog", { name: "Criar agendamento em local" }));
  await plan.findByText(/^Create a backup job/);
  plan.getByText(/passam da retenção são apagados/);
  const body = command("job create", [], { schedule: "mon..fri 02:00", storage: "local", vmid: "100,101", mode: "snapshot", compress: "gzip", "keep-daily": "7", "keep-weekly": "4", "notes-template": "{{guestname}}", comment: "Produção" });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Confirmar" }));
  await plan.findByText("ID: backup-novo", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body, confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await ui.findByRole("link", { name: "backup-novo" });
});

// SPECSFY: SPEC-0093 AC-024 US-004 FR-009 FR-003
test("AC-024: without a schedule, a storage or a machine the form points the field and sends nothing", async () => {
  const w = linux({ proxmox: proxmox(proxmoxCluster()) });
  const ui = page(w);
  const form = await openNew(ui);
  const go = () => fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  go();
  await form.findByText("Diga quando o backup roda.");
  form.getByText("Escolha onde guardar os backups.");
  form.getByText("Escolha ao menos uma máquina.");
  expect(invalid(form.getByLabelText("Horário"))).toBe(true);
  expect(invalid(form.getByLabelText("Armazenamento"))).toBe(true);
  expect(document.activeElement === form.getByLabelText("Horário")).toBe(true);
  type(form.getByLabelText("Horário"), "02:00");
  type(form.getByLabelText("Armazenamento"), "local");
  go();
  await waitFor(() => expect(document.activeElement === form.getByRole("switch", { name: "web (100)" })).toBe(true));
  fireEvent.click(form.getByRole("radio", { name: "Pool" }));
  go();
  await form.findByText("Informe o nome do pool.");
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0093 AC-024 US-004 FR-009 FR-003
test("AC-024: a Proxmox Backup Server hides the compression, and all the machines take exceptions", async () => {
  const w = linux({ proxmox: proxmox(proxmoxCluster()) });
  const ui = page(w);
  const form = await openNew(ui);
  fireEvent.click(form.getByRole("button", { name: "Todo dia às 2h" }));
  type(form.getByLabelText("Armazenamento"), "cofre");
  await form.findByText(/Proxmox Backup Server já comprime/);
  expect(gone(form.queryByLabelText("Compressão"))).toBe(true);
  fireEvent.click(form.getByRole("radio", { name: "Todas" }));
  fireEvent.click(form.getByRole("switch", { name: "laboratorio (102)" }));
  type(form.getByLabelText("Nó"), "pve1");
  type(form.getByLabelText("Retenção"), "all");
  fireEvent.click(form.getByRole("switch", { name: "Ligado" }));
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("job create", [], { schedule: "02:00", storage: "cofre", all: true, exclude: "102", node: "pve1", mode: "snapshot", "keep-all": true, disabled: true }), dry_run: true }]));
});

// SPECSFY: SPEC-0093 AC-024 US-004 FR-009 FR-004
test("AC-024: editing opens with the present values and sends only the new schedule", async () => {
  const w = linux();
  succeed(w, { id: ON });
  const ui = page(w);
  const form = await openEdit(ui);
  expect([valueOf(form.getByLabelText("Horário")), valueOf(form.getByLabelText("Armazenamento")), valueOf(form.getByLabelText("Compressão")), valueOf(form.getByLabelText("Retenção")), valueOf(form.getByLabelText("Dias")), valueOf(form.getByLabelText("Comentário"))]).toEqual(["mon..fri 02:00", "local", "zstd", "rules", "7", "Produção"]);
  expect(form.getAllByRole("switch", { checked: true }).map((toggle) => toggle.getAttribute("aria-label")).filter(Boolean)).toEqual(["web (100)", "banco (101)"]);
  const update = form.getByRole("button", { name: "Atualizar" });
  expect(disabled(update)).toBe(true);
  type(form.getByLabelText("Horário"), "sat 04:00");
  expect(disabled(update)).toBe(false);
  fireEvent.click(update);
  const plan = within(await ui.findByRole("dialog", { name: "Atualizar agendamento" }));
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("O agendamento foi atualizado.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("job update", [ON], { schedule: "sat 04:00" }), confirm: true }]);
});

// SPECSFY: SPEC-0093 AC-024 US-004 FR-009 FR-004
test("AC-024: editing takes out what was emptied, changes one rule of the retention and the machines", async () => {
  const w = linux();
  const ui = page(w);
  const form = await openEdit(ui);
  type(form.getByLabelText("Comentário"), "");
  type(form.getByLabelText("Semanas"), "");
  type(form.getByLabelText("Meses"), "6");
  fireEvent.click(form.getByRole("switch", { name: "banco (101)" }));
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("job update", [ON], { vmid: "100", "keep-weekly": "0", "keep-monthly": "6", clear: "comment" }), dry_run: true }]));
  // Leaving the plan brings the form back as it was.
  fireEvent.click(within(await ui.findByRole("dialog", { name: "Atualizar agendamento" })).getByRole("button", { name: "Cancelar" }));
  const again = within(await ui.findByRole("dialog", { name: "Editar agendamento" }));
  expect(valueOf(again.getByLabelText("Meses"))).toBe("6");
  type(again.getByLabelText("Retenção"), "storage");
  fireEvent.click(again.getByRole("button", { name: "Atualizar" }));
  await waitFor(() => expect(posts(w).at(-1)).toEqual({ ...command("job update", [ON], { vmid: "100", clear: "retention,comment" }), dry_run: true }));
});

/* ------------------------------------------------------------------ AC-025 */

const flip = async (ui: ReturnType<typeof mount>, id = ON) => {
  const toggle = await ui.findByRole("switch", { name: `Ligado: ${id}` });
  fireEvent.click(toggle);
};
const toggleOf = (ui: ReturnType<typeof mount>, id = ON) => ui.getByRole("switch", { name: `Ligado: ${id}`, hidden: true });

// SPECSFY: SPEC-0093 AC-025 US-004 FR-009
test("AC-025: the toggle of a job that is on sends disable and stays off", async () => {
  const w = linux();
  succeed(w, { id: ON });
  w.ops.onRun = () => {
    w.proxmoxJobs = { casa: proxmoxJobs({ jobs: proxmoxJobs().jobs.map((job) => ({ ...job, enabled: false, nextRun: null })) }) };
  };
  const ui = page(w);
  await flip(ui);
  const plan = within(await ui.findByRole("dialog", { name: "Desligar agendamento" }));
  await plan.findByText(new RegExp(`Agendamento ${ON}`));
  await plan.findByText(/ficam sem este backup automático/);
  // In progress: the toggle already shows the new state and takes no other click.
  expect([isOn(toggleOf(ui)), disabled(toggleOf(ui))]).toEqual([false, true]);
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("O agendamento está desligado.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("job update", [ON], { disable: true }), confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect([isOn(toggleOf(ui)), disabled(toggleOf(ui))]).toEqual([false, false]));
});

// SPECSFY: SPEC-0093 AC-025 US-004 FR-009
test("AC-025: the toggle goes back when the operation fails and when the plan is cancelled", async () => {
  const w = linux();
  refuse(w, "Permission check failed (/, Sys.Modify)");
  const ui = page(w);
  await flip(ui, OFF);
  const plan = within(await ui.findByRole("dialog", { name: "Ligar agendamento" }));
  expect(isOn(toggleOf(ui, OFF))).toBe(true);
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText(/Permission check failed/, undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("job update", [OFF], { enable: true }), confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect([isOn(toggleOf(ui, OFF)), disabled(toggleOf(ui, OFF))]).toEqual([false, false]));
  await flip(ui);
  fireEvent.click(within(await ui.findByRole("dialog", { name: "Desligar agendamento" })).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(isOn(toggleOf(ui))).toBe(true));
});

// SPECSFY: SPEC-0093 AC-025 US-004 FR-009 FR-005 NFR-001
test("AC-025: deleting a job asks its ID typed, lists the machines and says the backups are kept", async () => {
  const w = linux();
  succeed(w, { removed: true, id: ON });
  w.ops.onRun = () => {
    w.proxmoxJobs = { casa: proxmoxJobs({ jobs: proxmoxJobs().jobs.slice(1) }) };
  };
  const ui = page(w);
  fireEvent.click(await ui.findByRole("button", { name: `Apagar agendamento: ${ON}` }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Apagar agendamento" }));
  await dialog.findByText(/web \(100\), banco \(101\)/);
  dialog.getByText(/Os backups já feitos são mantidos/);
  const confirm = await dialog.findByRole("button", { name: "Confirmar remoção" });
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o ID do agendamento para confirmar"), OFF);
  expect(disabled(confirm)).toBe(true);
  type(dialog.getByLabelText("Digite o ID do agendamento para confirmar"), ON);
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await dialog.findByText("O agendamento foi apagado.", undefined, SLOW);
  const body = command("job remove", [ON], { confirm: ON });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(gone(ui.queryByRole("button", { name: `Apagar agendamento: ${ON}` }))).toBe(true));
});

// SPECSFY: SPEC-0093 AC-025 US-004 FR-009 FR-002
test("AC-025: the machines outside every job are named, and the form opens with them chosen", async () => {
  const ui = page(linux({ proxmoxUncovered: { casa: proxmoxUncovered() } }));
  const region = await section(ui);
  const notice = await region.findByText("Sem backup agendado: laboratorio (102), janela (103).");
  fireEvent.click(within(notice.closest("[data-slot=alert]") as HTMLElement).getByRole("button", { name: "Agendar estas máquinas" }));
  const form = within(await ui.findByRole("dialog", { name: "Novo agendamento" }));
  expect(["web (100)", "banco (101)", "laboratorio (102)", "janela (103)"].map((name) => isOn(form.getByRole("switch", { name })))).toEqual([false, false, true, true]);
});

// SPECSFY: SPEC-0093 AC-025 US-004 FR-009 FR-002
test("AC-025: with every machine covered there is no notice, and a check that fails says so", async () => {
  const w = linux();
  const ui = page(w);
  await table(ui);
  await waitFor(() => expect(callsTo(w, "GET", `${READ}/uncovered`).length).toBe(1));
  expect(gone(ui.queryByText(/Sem backup agendado/))).toBe(true);
  reset();
  const failing = page(linux({ proxmoxUncovered: { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } } }));
  await failing.findByText("Não foi possível conferir quais máquinas estão sem backup agendado.");
  await table(failing);
});

/* ------------------------------------------------------------------ AC-026 */

const openBackup = async (ui: ReturnType<typeof mount>, volid: string) => {
  fireEvent.click(await ui.findByRole("link", { name: volid }));
  const panel = await item(ui, "Backup de web");
  fireEvent.click(panel.getByRole("button", { name: "Editar" }));
  return within(await ui.findByRole("dialog", { name: "Editar backup de web" }));
};

// SPECSFY: SPEC-0093 AC-026 US-004 FR-009 FR-006
test("AC-026: changing the note sends only the note, and an empty one erases it", async () => {
  const w = linux();
  succeed(w, {});
  const ui = page(w, "/proxmox/casa/backups");
  const form = await openBackup(ui, PROTECTED);
  const update = form.getByRole("button", { name: "Atualizar" });
  expect([valueOf(form.getByLabelText("Anotações")), isOn(form.getByRole("switch", { name: "Protegido" })), disabled(update)]).toEqual(["Antes de atualizar o PHP", true, true]);
  type(form.getByLabelText("Anotações"), "Antes do PHP 9");
  fireEvent.click(update);
  const plan = within(await ui.findByRole("dialog", { name: "Atualizar backup de web" }));
  fireEvent.click(await plan.findByRole("button", { name: "Cancelar" }));
  const again = within(await ui.findByRole("dialog", { name: "Editar backup de web" }));
  type(again.getByLabelText("Anotações"), "");
  fireEvent.click(again.getByRole("button", { name: "Atualizar" }));
  const last = within(await ui.findByRole("dialog", { name: "Atualizar backup de web" }));
  fireEvent.click(await last.findByRole("button", { name: "Confirmar" }));
  await last.findByText("O backup foi atualizado.", undefined, SLOW);
  expect(posts(w).map((body) => body.options)).toEqual([{ connection: "casa", notes: "Antes do PHP 9" }, { connection: "casa", notes: "" }, { connection: "casa", notes: "" }]);
  expect(posts(w)[0]).toEqual({ ...command("update", [PROTECTED], { notes: "Antes do PHP 9" }), dry_run: true });
});

// SPECSFY: SPEC-0093 AC-026 US-004 FR-009 FR-006
test("AC-026: protecting asks no volume typed", async () => {
  const w = linux();
  succeed(w, {});
  const ui = page(w, "/proxmox/casa/backups");
  const form = await openBackup(ui, OLD);
  fireEvent.click(form.getByRole("switch", { name: "Protegido" }));
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  const plan = within(await ui.findByRole("dialog", { name: "Atualizar backup de web" }));
  const confirm = await plan.findByRole("button", { name: "Confirmar" });
  expect([disabled(confirm), gone(plan.queryByLabelText("Digite o ID do backup para confirmar"))]).toEqual([false, true]);
  fireEvent.click(confirm);
  await plan.findByText("O backup foi atualizado.", undefined, SLOW);
  // Text and not a boolean: the API takes both, and only this one gives the right command to copy.
  expect(runs(w)).toEqual([{ ...command("update", [OLD], { protected: "true" }), confirm: true }]);
});

// SPECSFY: SPEC-0093 AC-026 US-004 FR-009 FR-006 NFR-001
test("AC-026: taking the protection off warns about the retention and waits for the volume typed", async () => {
  const w = linux();
  succeed(w, {});
  w.ops.onRun = () => {
    w.proxmoxBackups = { casa: proxmoxBackups({ backups: proxmoxBackups().backups.map((backup) => ({ ...backup, protected: false })) }) };
  };
  const ui = page(w, "/proxmox/casa/backups");
  const form = await openBackup(ui, PROTECTED);
  fireEvent.click(form.getByRole("switch", { name: "Protegido" }));
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  const plan = within(await ui.findByRole("alertdialog", { name: "Tirar a proteção do backup de web" }));
  await plan.findByText(/pode ser apagado, também pela retenção/);
  plan.getByText(new RegExp("--protected false"));
  const confirm = await plan.findByRole("button", { name: "Confirmar" });
  expect(disabled(confirm)).toBe(true);
  type(plan.getByLabelText("Digite o ID do backup para confirmar"), OLD);
  expect(disabled(confirm)).toBe(true);
  type(plan.getByLabelText("Digite o ID do backup para confirmar"), PROTECTED);
  await waitFor(() => expect(disabled(confirm)).toBe(false));
  fireEvent.click(confirm);
  await plan.findByText("O backup foi atualizado.", undefined, SLOW);
  const body = command("update", [PROTECTED], { protected: "false", confirm: PROTECTED });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(disabled((within(document.querySelector<HTMLElement>("main")!)).getByRole("button", { name: "Apagar", hidden: true }))).toBe(false));
});
