/** CD media, boot order, move of a disk and run of a backup job on the web (spec 0096, US-004). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxGuest, proxmoxImages, proxmoxJobRun, proxmoxJobRuns, proxmoxJobs } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const GIB = 1024 ** 3;
const DEBIAN = "local:iso/debian-13.iso";
const UBUNTU = "local:iso/ubuntu-26.04-live-server-amd64.iso";
const JOB = "backup-1a2b3c4d-5e6f";
const JOB_OFF = "backup-7d8e9f0a-1b2c";
const VM = "/proxmox/casa/guests/100";
const CT = "/proxmox/casa/guests/101";

afterEach(reset);

type Guest = ReturnType<typeof proxmoxGuest>["guest"];
const SYSTEM: Guest["disks"][number] = { id: "scsi0", source: "local-lvm:vm-100-disk-0", storage: "local-lvm", sizeBytes: 64 * GIB, cdrom: false, mountPoint: null };
const DATA: Guest["disks"][number] = { ...SYSTEM, id: "scsi1", source: "local-lvm:vm-100-disk-1", sizeBytes: 50 * GIB };
const DRIVE: Guest["disks"][number] = { id: "ide2", source: DEBIAN, storage: "local", sizeBytes: null, cdrom: true, mountPoint: null };
const web = (extra: Partial<Guest> = {}) => proxmoxGuest({ disks: [SYSTEM, DATA, DRIVE], ...extra });
const banco = (extra: Partial<Guest> = {}) =>
  proxmoxGuest({
    vmid: 101, name: "banco", type: "lxc", cores: 2, os: "debian", description: null, status: "stopped",
    disks: [
      { id: "rootfs", source: "local-lvm:vm-101-disk-0", storage: "local-lvm", sizeBytes: 16 * GIB, cdrom: false, mountPoint: "/" },
      { id: "mp0", source: "/srv/fotos", storage: null, sizeBytes: null, cdrom: false, mountPoint: "/fotos" },
    ],
    ...extra,
  });
/** The cluster with a second storage for disks on pve1, one more only for VMs and one that is off. */
const cluster = () => {
  const base = proxmoxCluster();
  const lvm = base.storage.find((entry) => entry.name === "local-lvm")!;
  return { ...base, storage: [...base.storage, { ...lvm, name: "ssd" }, { ...lvm, name: "vms", content: ["images"] }, { ...lvm, name: "antigo", active: false }] };
};
const linux = (overrides: Partial<World> = {}) =>
  world({
    edition: "linux",
    proxmox: proxmox(cluster()),
    proxmoxGuests: { "casa/100": web(), "casa/101": banco() },
    proxmoxImages: { casa: proxmoxImages() },
    proxmoxJobs: { casa: proxmoxJobs() },
    ...overrides,
  });

type Ui = ReturnType<typeof mount>;
type Scope = ReturnType<typeof within>;
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const guestReads = (w: World) => callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length;
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLSelectElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const isOn = (toggle: HTMLElement) => toggle.getAttribute("aria-checked") === "true";
const gone = (found: HTMLElement | null) => found === null;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map((option) => option.value).filter(Boolean);
const succeed = (w: World, data: Record<string, unknown>) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, ...data } } };
};
const failWith = (w: World, message: string, data?: Record<string, unknown>) => {
  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, message }, ...(data ? { data } : {}) } };
};
const command = (path: string, args: string[], options: Record<string, unknown> = {}) => ({ command: ["proxmox", ...path.split(" ")], args, options: { connection: "casa", ...options } });

const region = async (ui: Ui, name: string) => within(await ui.findByRole("region", { name }));
const dialog = async (ui: Ui, name: string) => within(await ui.findByRole("dialog", { name }));
const click = async (scope: Scope, name: string | RegExp) => fireEvent.click(await scope.findByRole("button", { name }));
/** Clicks once the reads of the form ended and the button is free. */
const press = async (form: Scope, name: string) => {
  await form.findByRole("button", { name });
  await waitFor(() => expect(disabled(form.getByRole("button", { name }))).toBe(false));
  fireEvent.click(form.getByRole("button", { name }));
};
/** The button of a row, which every row has with the same name, by the row it describes. */
const ofRow = async (scope: Scope, name: string, id: string) => {
  const row = (await scope.findByText(id)).closest("li")!;
  return within(row).queryByRole("button", { name });
};
const openMedia = async (ui: Ui) => {
  fireEvent.click((await ofRow(await region(ui, "Discos"), "Trocar mídia", "ide2"))!);
  return dialog(ui, "Trocar mídia de web");
};
const openBoot = async (ui: Ui) => {
  await click(await region(ui, "Discos"), "Ordem de boot");
  return dialog(ui, "Ordem de boot de web");
};
const openMove = async (ui: Ui, id = "scsi1", name = "web") => {
  fireEvent.click((await ofRow(await region(ui, "Discos"), "Mover", id))!);
  return dialog(ui, `Mover ${id} de ${name}`);
};
const openRun = async (ui: Ui, id = JOB) => {
  await click(await region(ui, "Agendamentos"), `Rodar agora: ${id}`);
  return dialog(ui, "Rodar agendamento agora");
};
/** The devices of the boot dialog in the order shown, `+` on the ones that are in the order. */
const devices = (form: Scope) => form.getAllByRole("switch").map((toggle: HTMLElement) => `${isOn(toggle) ? "+" : "-"}${toggle.getAttribute("aria-label")!.split(" ")[0]}`);

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0096 AC-019 US-004 FR-007
test("AC-019: Trocar mídia opens on the present media, sends the chosen ISO and reads the guest again", async () => {
  const w = linux();
  succeed(w, { upid: "UPID:pve1:0002:qmconfig:100:root@pam:", exitStatus: "OK" });
  const ui = mount(VM, w);
  const form = await openMedia(ui);
  const list = within(await form.findByRole("radiogroup", { name: "Mídia" }));
  await list.findByRole("radio", { name: /ubuntu-26\.04/ });
  // No media, the present one, and the two ISOs of its node: not the one of pve3 nor a template.
  expect(list.getAllByRole("radio").map((radio) => [(radio as HTMLInputElement).value, (radio as HTMLInputElement).checked])).toEqual([["", false], [DEBIAN, true], ["local:iso/debian-13.1.0-amd64-netinst.iso", false], [UBUNTU, false]]);
  fireEvent.click(list.getByRole("radio", { name: /ubuntu-26\.04/ }));
  await press(form, "Atualizar");
  const plan = await dialog(ui, "Trocar mídia de web");
  await click(plan, "Confirmar");
  await plan.findByText(`O leitor ide2 está com ${UBUNTU}.`, undefined, SLOW);
  const body = command("guest media", ["100"], { drive: "ide2", iso: UBUNTU });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  const reads = guestReads(w);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0096 AC-019 US-004 FR-007
test("AC-019: Sem mídia ejects", async () => {
  const w = linux();
  succeed(w, {});
  const ui = mount(VM, w);
  const form = await openMedia(ui);
  fireEvent.click(await form.findByRole("radio", { name: /^Sem mídia/ }));
  await press(form, "Atualizar");
  const plan = await dialog(ui, "Trocar mídia de web");
  await click(plan, "Confirmar");
  await plan.findByText("O leitor ide2 está sem mídia.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest media", ["100"], { drive: "ide2", eject: true }), confirm: true }]);
});

// SPECSFY: SPEC-0096 AC-019 US-004 FR-007
test("AC-019: a VM without a CD drive inserts a media, in another position when ide2 is taken", async () => {
  const w = linux({ proxmoxGuests: { "casa/100": web({ disks: [SYSTEM, { ...DATA, id: "ide2" }] }) } });
  const ui = mount(VM, w);
  await click(await region(ui, "Discos"), "Inserir mídia");
  const form = await dialog(ui, "Inserir mídia em web");
  form.getByText(/o leitor é criado em ide0/);
  expect(gone(form.queryByRole("radio", { name: /^Sem mídia/ }))).toBe(true);
  fireEvent.click(await form.findByRole("radio", { name: /ubuntu-26\.04/ }));
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest media", ["100"], { drive: "ide0", iso: UBUNTU }), dry_run: true }]));
});

// SPECSFY: SPEC-0096 AC-019 US-004 FR-007
test("AC-019: Ordem de boot moves ide2 to the first place, the focus follows the row and the new order is sent", async () => {
  const w = linux();
  succeed(w, { order: ["ide2", "scsi0", "net0"] });
  const ui = mount(VM, w);
  const form = await openBoot(ui);
  expect(devices(form)).toEqual(["+scsi0", "+ide2", "+net0", "-scsi1"]);
  expect([disabled(form.getByRole("button", { name: "Subir scsi0" })), disabled(form.getByRole("button", { name: "Descer net0" })), disabled(form.getByRole("button", { name: "Subir scsi1" }))]).toEqual([true, true, true]);
  fireEvent.click(form.getByRole("button", { name: "Subir net0" }));
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Subir net0");
  fireEvent.click(form.getByRole("button", { name: "Descer net0" }));
  fireEvent.click(form.getByRole("button", { name: "Subir ide2" }));
  expect(devices(form)).toEqual(["+ide2", "+scsi0", "+net0", "-scsi1"]);
  // At the top there is no way up: the focus stays on the row, in the other button.
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Descer ide2");
  await press(form, "Atualizar");
  const plan = await dialog(ui, "Ordem de boot de web");
  await click(plan, "Confirmar");
  await plan.findByText("A ordem de boot foi atualizada.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest boot", ["100"], { order: "ide2,scsi0,net0" }), confirm: true }]);
  const reads = guestReads(w);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0096 AC-019 US-004 FR-007
test("AC-019: the detail marks the boot disk and shows the order; a container has neither action", async () => {
  const ui = mount(VM, linux());
  const disks = await region(ui, "Discos");
  expect((await disks.findByText("scsi0")).closest("li")!.textContent).toContain("Disco de boot");
  expect(disks.getByText("scsi1").closest("li")!.textContent).not.toContain("Disco de boot");
  (await region(ui, "Visão geral")).getByText("scsi0, ide2, net0");
  reset();
  const other = mount(CT, linux());
  const mounts = await region(other, "Discos");
  await mounts.findByText("rootfs");
  expect(["Trocar mídia", "Inserir mídia", "Ordem de boot"].map((name) => gone(mounts.queryByRole("button", { name })))).toEqual([true, true, true]);
});

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0096 AC-020 US-004 FR-007 NFR-002
test("AC-020: Mover offers the other storages of the node, shows the progress, sends the choice and reads the guest again", async () => {
  const w = linux();
  w.ops.hold = true;
  succeed(w, { upid: "UPID:pve1:0003:qmmove:100:root@pam:", exitStatus: "OK", disk: { ...DATA, source: "ssd:vm-100-disk-1", storage: "ssd" }, unused: "unused0" });
  const ui = mount(VM, w);
  const form = await openMove(ui);
  await waitFor(() => expect(optionsOf(form.getByLabelText("Armazenamento de destino"))).toEqual(["ssd", "vms"]));
  form.getByText(/fica guardado como disco sem uso e continua ocupando espaço em local-lvm/);
  await press(form, "Ver o plano");
  await form.findByText("Escolha o armazenamento de destino.");
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("Armazenamento de destino"), "ssd");
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Mover scsi1 de web");
  await click(plan, "Confirmar");
  await plan.findByText("Em execução");
  // Nothing to send again while the task runs.
  expect([gone(plan.queryByRole("button", { name: "Confirmar" })), disabled(plan.getByRole("button", { name: "Execução em andamento" }))]).toEqual([true, true]);
  w.ops.hold = false;
  await plan.findByText("Volume novo: ssd:vm-100-disk-1", undefined, SLOW);
  plan.getByText("Volume guardado como: unused0");
  plan.getByText("Tarefa no Proxmox: OK");
  expect(runs(w)).toEqual([{ ...command("guest disk move", ["100"], { disk: "scsi1", storage: "ssd" }), confirm: true }]);
  const reads = guestReads(w);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0096 AC-020 US-004 FR-007 NFR-002
test("AC-020: Apagar o volume antigo and the format go with the operation, and the plan says that the volume is lost", async () => {
  const w = linux();
  const ui = mount(VM, w);
  const form = await openMove(ui);
  await waitFor(() => expect(optionsOf(form.getByLabelText("Armazenamento de destino")).length).toBe(2));
  type(form.getByLabelText("Armazenamento de destino"), "ssd");
  fireEvent.click(form.getByRole("switch", { name: "Apagar o volume antigo" }));
  expect(optionsOf(form.getByLabelText("Formato"))).toEqual(["raw", "qcow2", "vmdk"]);
  type(form.getByLabelText("Formato"), "qcow2");
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Mover scsi1 de web");
  await plan.findByText(/local-lvm:vm-100-disk-1, é apagado depois da cópia/);
  await click(plan, "Confirmar");
  await waitFor(() => expect(runs(w)).toEqual([{ ...command("guest disk move", ["100"], { disk: "scsi1", storage: "ssd", "delete-source": true, format: "qcow2" }), confirm: true }]));
});

// SPECSFY: SPEC-0096 AC-020 US-004 FR-007 NFR-002
test("AC-020: a task that fails shows the message of Proxmox and gives the form back with its values", async () => {
  const w = linux();
  failWith(w, "Proxmox task failed: storage migration failed: no space left");
  const ui = mount(VM, w);
  let form = await openMove(ui);
  await waitFor(() => expect(optionsOf(form.getByLabelText("Armazenamento de destino")).length).toBe(2));
  type(form.getByLabelText("Armazenamento de destino"), "ssd");
  fireEvent.click(form.getByRole("switch", { name: "Apagar o volume antigo" }));
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Mover scsi1 de web");
  await click(plan, "Confirmar");
  await plan.findByText(/no space left/, undefined, SLOW);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  form = await dialog(ui, "Mover scsi1 de web");
  expect([valueOf(await form.findByLabelText("Armazenamento de destino")), isOn(form.getByRole("switch", { name: "Apagar o volume antigo" }))]).toEqual(["ssd", true]);
  // A run happened, so leaving the form reads the guest again.
  const reads = guestReads(w);
  fireEvent.click(form.getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0096 AC-020 US-004 FR-007 NFR-002
test("AC-020: a container moves its volume while off, without a format, and waits for the shutdown while on", async () => {
  const w = linux();
  const ui = mount(CT, w);
  const mounts = await region(ui, "Discos");
  // A folder of the node is not a volume.
  expect(gone(await ofRow(mounts, "Mover", "mp0"))).toBe(true);
  const form = await openMove(ui, "rootfs", "banco");
  // Only one other storage takes containers: it comes chosen.
  await waitFor(() => expect(valueOf(form.getByLabelText("Armazenamento de destino"))).toBe("ssd"));
  expect(gone(form.queryByLabelText("Formato"))).toBe(true);
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest disk move", ["101"], { disk: "rootfs", storage: "ssd" }), dry_run: true }]));
  reset();
  const on = mount(CT, linux({ proxmoxGuests: { "casa/101": banco({ status: "running" }) } }));
  const running = await region(on, "Discos");
  expect(disabled((await ofRow(running, "Mover", "rootfs"))!)).toBe(true);
  running.getByText("Para mover um disco, desligue antes o container.");
});

// SPECSFY: SPEC-0096 AC-020 US-004 FR-007 NFR-002
test("AC-020: neither the CD drive nor an unused disk can be moved", async () => {
  const ui = mount(VM, linux({ proxmoxGuests: { "casa/100": web({ unusedDisks: [{ id: "unused0", volume: "local-lvm:vm-100-disk-7" }] }) } }));
  const disks = await region(ui, "Discos");
  expect([await ofRow(disks, "Mover", "scsi0"), await ofRow(disks, "Mover", "ide2"), await ofRow(disks, "Mover", "unused0")].map(gone)).toEqual([false, true, true]);
});

/* ------------------------------------------------------------------ AC-021 */

// SPECSFY: SPEC-0096 AC-021 US-004 FR-007
test("AC-021: Rodar agora shows the machines of each node and the options before anything runs", async () => {
  const w = linux();
  w.ops.planPayload = { ...proxmoxJobRun() };
  const form = await openRun(mount("/proxmox/casa/jobs", w));
  const nodes = within(await form.findByRole("list", { name: "Máquinas por nó" })).getAllByRole("listitem").map((row) => row.textContent);
  expect(nodes.length).toBe(2);
  for (const part of ["pve1", "web (100), banco (101)"]) expect(nodes[0]).toContain(part);
  for (const part of ["pve3", "loja (300)"]) expect(nodes[1]).toContain(part);
  form.getByText("local");
  form.getByText("7 dias, 4 semanas");
  form.getByText("protected=1");
  form.getByText("exclude-path=/tmp /var/cache");
  expect(posts(w)).toEqual([{ ...command("backup job run", [JOB]), dry_run: true }]);
});

// SPECSFY: SPEC-0096 AC-021 US-004 FR-007
test("AC-021: confirming runs the job, shows the node in progress and ends with the result of each one", async () => {
  const w = linux();
  w.ops.planPayload = { ...proxmoxJobRun() };
  w.ops.hold = true;
  const ui = mount("/proxmox/casa/jobs", w);
  const form = await openRun(ui);
  await click(form, "Confirmar");
  await form.findByText("Em execução");
  w.ops.events = [{ item: JOB, action: "backup job run", status: "start" }, { item: JOB, action: "backup job run", status: "info", message: "Task UPID:pve1:0009:vzdump::root@pam:" }, { item: JOB, action: "backup job run", status: "info", message: "Task UPID:pve3:000A:vzdump::root@pam:" }];
  const progress = await form.findByRole("list", { name: "Máquinas por nó" });
  await waitFor(() => expect(within(progress).getAllByRole("listitem").map((row) => /terminou|em andamento|na fila/.exec(row.textContent!)?.[0])).toEqual(["terminou", "em andamento"]), SLOW);
  expect(disabled(form.getByRole("button", { name: "Execução em andamento" }))).toBe(true);
  succeed(w, { failed: false, runs: proxmoxJobRuns().map((run) => ({ ...run, ok: true, message: "OK" })) });
  w.ops.hold = false;
  await form.findByText("O agendamento rodou em todos os nós.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("backup job run", [JOB]), confirm: true }]);
  const reads = callsTo(w, "GET", "/api/v1/proxmox").length;
  fireEvent.click(form.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox").length).toBe(reads + 1));
});

// SPECSFY: SPEC-0096 AC-021 US-004 FR-007
test("AC-021: when one node fails the result keeps the lines of both, with the message of the one that failed", async () => {
  const w = linux();
  w.ops.planPayload = { ...proxmoxJobRun() };
  failWith(w, "The backup job failed on 1 of 2 nodes.", { failed: true, runs: proxmoxJobRuns() });
  const form = await openRun(mount("/proxmox/casa/jobs", w));
  await click(form, "Confirmar");
  await form.findByText("O backup falhou em 1 de 2 nós.", undefined, SLOW);
  const rows = within(form.getByRole("list", { name: "Resultado por nó" })).getAllByRole("listitem").map((row) => row.textContent);
  for (const part of ["pve1", "concluído", "web (100), banco (101)", "UPID:pve1:0009:vzdump::root@pam:"]) expect(rows[0]).toContain(part);
  for (const part of ["pve3", "falhou", "loja (300)", "Proxmox task failed: job errors"]) expect(rows[1]).toContain(part);
});

// SPECSFY: SPEC-0096 AC-021 US-004 FR-007
test("AC-021: a job that is off warns before it runs, as does what stays out", async () => {
  const w = linux();
  w.ops.planPayload = { ...proxmoxJobRun({ job: { enabled: false }, mode: "stop", warning: "The job is off; running it now does not turn it on. Node pve2 is offline: 200 stay out. No longer exist: 777. Each guest stays off while its backup is copied. Something new of the command." }) };
  const form = await openRun(mount("/proxmox/casa/jobs", w), JOB_OFF);
  await form.findByText("O agendamento está desligado, e rodar agora não muda isso.");
  form.getByText("O nó pve2 está offline. Ficam de fora: filial (200).");
  form.getByText("Não existem mais: 777.");
  form.getByText("As máquinas ficam desligadas durante a cópia.");
  form.getByText("Something new of the command.");
  expect(disabled(form.getByRole("button", { name: "Confirmar" }))).toBe(false);
});

/* ------------------------------------------------------------------ AC-022 */

// SPECSFY: SPEC-0096 AC-022 US-004 FR-007 NFR-001
test("AC-022: the button waits for a change of the media and of the order", async () => {
  const w = linux();
  const ui = mount(VM, w);
  const media = await openMedia(ui);
  await media.findByRole("radio", { name: /ubuntu-26\.04/ });
  const send = () => disabled(media.getByRole("button", { name: "Atualizar" }));
  expect(send()).toBe(true);
  fireEvent.click(media.getByRole("radio", { name: /ubuntu-26\.04/ }));
  expect(send()).toBe(false);
  fireEvent.click(media.getByRole("radio", { name: /debian-13\.iso/ }));
  expect(send()).toBe(true);
  fireEvent.click(media.getByRole("button", { name: "Cancelar" }));
  const boot = await openBoot(ui);
  const update = () => disabled(boot.getByRole("button", { name: "Atualizar" }));
  expect(update()).toBe(true);
  fireEvent.click(boot.getByRole("button", { name: "Descer scsi0" }));
  expect(update()).toBe(false);
  fireEvent.click(boot.getByRole("button", { name: "Subir scsi0" }));
  expect(update()).toBe(true);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0096 AC-022 US-004 FR-007 NFR-001
test("AC-022: without an ISO the dialog points to Baixar imagem and still ejects", async () => {
  const w = linux({ proxmoxImages: { casa: proxmoxImages({ images: [] }) } });
  const form = await openMedia(mount(VM, w));
  await form.findByText("Nenhuma ISO em pve1");
  form.getByText(/Baixar imagem/);
  expect(form.getByRole("link", { name: "Ir para o Proxmox" }).getAttribute("href")).toBe("/proxmox/casa/images");
  fireEvent.click(form.getByRole("radio", { name: /^Sem mídia/ }));
  await press(form, "Atualizar");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest media", ["100"], { drive: "ide2", eject: true }), dry_run: true }]));
});

// SPECSFY: SPEC-0096 AC-022 US-004 FR-007 NFR-001
test("AC-022: without another storage Mover explains and does not go on", async () => {
  const w = linux({ proxmox: proxmox(proxmoxCluster()) });
  const form = await openMove(mount(VM, w));
  await form.findByText("Não há para onde mover");
  expect([disabled(form.getByRole("button", { name: "Ver o plano" })), gone(form.queryByLabelText("Armazenamento de destino"))]).toEqual([true, true]);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0096 AC-022 US-004 FR-007 NFR-001
test("AC-022: ISOs that cannot be read say why and can be read again", async () => {
  const w = linux({ proxmoxImages: { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const form = await openMedia(mount(VM, w));
  await form.findByText("Não foi possível ler as ISOs.");
  form.getByText(/demorou demais para responder/);
  w.proxmoxImages = { casa: proxmoxImages() };
  await click(form, "Tentar de novo");
  await form.findByRole("radio", { name: /ubuntu-26\.04/ });
});

// SPECSFY: SPEC-0096 AC-022 US-004 FR-007 NFR-001
test("AC-022: an order without a disk warns, one without a device does not go, and a VM that is on starts so only later", async () => {
  const form = await openBoot(mount(VM, linux()));
  form.getByText("A VM não está desligada: a ordem nova vale no próximo início.");
  const warning = "Nenhum disco está na ordem: a VM pode não iniciar o sistema.";
  expect(gone(form.queryByText(warning))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "scsi0 na ordem de boot" }));
  form.getByText(warning);
  expect(devices(form)).toEqual(["+ide2", "+net0", "-scsi0", "-scsi1"]);
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(false);
  fireEvent.click(form.getByRole("switch", { name: "ide2 na ordem de boot" }));
  fireEvent.click(form.getByRole("switch", { name: "net0 na ordem de boot" }));
  form.getByText("Ligue pelo menos um dispositivo.");
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
});

// SPECSFY: SPEC-0096 AC-022 US-004 FR-007 NFR-001
test("AC-022: a refused plan shows its cause and the form comes back; a refused job run shows it too", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 4, message: 'vm 100 has no boot device "net0"' } };
  const ui = mount(VM, w);
  let form = await openBoot(ui);
  fireEvent.click(form.getByRole("button", { name: "Subir ide2" }));
  await press(form, "Atualizar");
  await (await dialog(ui, "Ordem de boot de web")).findByText(/has no boot device/);
  fireEvent.click((await dialog(ui, "Ordem de boot de web")).getByRole("button", { name: "Fechar" }));
  form = await dialog(ui, "Ordem de boot de web");
  await form.findByRole("switch", { name: "ide2 na ordem de boot" });
  expect(devices(form)).toEqual(["+ide2", "+scsi0", "+net0", "-scsi1"]);
  reset();
  const other = linux();
  other.ops.refuse = { ok: false, error: { code: 4, message: "covers no VM or container that exists" } };
  const run = await openRun(mount("/proxmox/casa/jobs", other));
  await run.findByText(/covers no VM or container/);
  expect(gone(run.queryByRole("button", { name: "Confirmar" }))).toBe(true);
});
