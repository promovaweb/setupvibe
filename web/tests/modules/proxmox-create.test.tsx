/** Creation of VMs and containers, resources and disks of a guest on the web (spec 0094, US-004). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxBridges, proxmoxCluster, proxmoxConnection, proxmoxGuest, proxmoxImages, proxmoxSettings } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const GIB = 1024 ** 3;
const ISO = "local:iso/debian-13.1.0-amd64-netinst.iso";
const TEMPLATE = "local:vztmpl/debian-13-standard_13.1-2_amd64.tar.zst";
const KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJ8mPq0V6nVZ1x3o4b5c6d7e8f9g0hAiBjCkDlEmFnGo luiz@notebook";

afterEach(reset);

const linux = (overrides: Partial<World> = {}) =>
  world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxGuests: { "casa/100": proxmoxGuest() }, proxmoxImages: { casa: proxmoxImages() }, proxmoxBridges: { casa: proxmoxBridges() }, ...overrides });
const container = () =>
  proxmoxGuest({ vmid: 101, name: "banco", type: "lxc", cores: 2, os: "debian", description: null, onBoot: false, disks: [{ id: "rootfs", source: "local-lvm:vm-101-disk-0", storage: "local-lvm", sizeBytes: 16 * GIB, cdrom: false, mountPoint: "/" }] });

type Ui = ReturnType<typeof mount>;
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (button: HTMLElement) => (button as HTMLButtonElement).disabled;
const isOn = (toggle: HTMLElement) => toggle.getAttribute("aria-checked") === "true";
const invalid = (field: HTMLElement) => field.getAttribute("aria-invalid") === "true";
const gone = (found: HTMLElement | null) => found === null;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map((option) => option.value).filter(Boolean);
const succeed = (w: World, data: Record<string, unknown>) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, ...data } } };
};
const command = (path: string, args: string[], options: Record<string, unknown>) => ({ command: ["proxmox", ...path.split(" ")], args, options: { connection: "casa", ...options } });

const open = async (ui: Ui, name: "Nova VM" | "Novo contêiner") => {
  const region = within(await ui.findByRole("region", { name: "VMs e contêineres" }));
  fireEvent.click(await region.findByRole("button", { name }));
  return within(await ui.findByRole("dialog", { name }));
};
type Form = Awaited<ReturnType<typeof open>>;
const planButton = (form: Form) => form.getByRole("button", { name: "Ver o plano" });
/** The form once the images and the bridges of the node were read. */
const ready = async (form: Form) => {
  await waitFor(() => expect(disabled(planButton(form))).toBe(false));
  return form;
};

/* ------------------------------------------------------------------ AC-025 */

// SPECSFY: SPEC-0094 AC-025 US-004 FR-009 FR-003
test("AC-025: Nova VM opens with the nodes, the storage of VM disks, the ISOs, the bridges and the defaults", async () => {
  const w = linux();
  const form = await ready(await open(mount("/proxmox", w), "Nova VM"));
  // pve2 is offline.
  expect(optionsOf(form.getByLabelText("Nó"))).toEqual(["pve1", "pve3"]);
  expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local-lvm"]);
  expect(optionsOf(form.getByLabelText("ISO"))).toEqual([ISO, "local:iso/ubuntu-26.04-live-server-amd64.iso"]);
  expect(optionsOf(form.getByLabelText("Bridge"))).toEqual(["vmbr0", "vmbr1"]);
  expect(["Nó", "ID", "Núcleos", "Memória (MiB)", "Bridge", "Tipo de sistema", "Firmware"].map((label) => valueOf(form.getByLabelText(label)))).toEqual(["pve1", "", "2", "2048", "vmbr0", "l26", "seabios"]);
  expect(["Agente do QEMU", "Início automático", "Ligar depois de criar"].map((name) => isOn(form.getByRole("switch", { name })))).toEqual([false, false, false]);
  form.getByText(/Vazio usa o próximo livre/);
  expect(["Identificação", "Recursos", "Disco e imagem", "Rede", "Opções"].map((name) => gone(form.queryByRole("group", { name })))).toEqual([false, false, false, false, false]);
  expect(gone(form.queryByLabelText("Swap (MiB)"))).toBe(true);
});

// SPECSFY: SPEC-0094 AC-025 US-004 FR-009 FR-003
test("AC-025: creating sends the fields of the form and the list shows the new VM", async () => {
  const w = linux();
  w.ops.steps = [{ id: "proxmox-vm-create", description: "Create vm 104 (web01)" }];
  succeed(w, { upid: "UPID:pve1:0001:qmcreate:104:root@pam:", exitStatus: "OK", guest: { vmid: 104, name: "web01", type: "vm", node: "pve1", status: "running" } });
  w.ops.onRun = () => {
    const base = proxmoxCluster();
    w.proxmox = proxmox({ ...base, guests: [...base.guests, { ...base.guests[0]!, vmid: 104, name: "web01" }] });
  };
  const ui = mount("/proxmox", w);
  const form = await ready(await open(ui, "Nova VM"));
  type(form.getByLabelText("Nome"), " web01 ");
  type(form.getByLabelText("ID"), "104");
  type(form.getByLabelText("Núcleos"), "4");
  type(form.getByLabelText("Memória (MiB)"), "8192");
  type(form.getByLabelText("Tamanho (GiB)"), "32");
  type(form.getByLabelText("ISO"), ISO);
  type(form.getByLabelText("Bridge"), "vmbr1");
  type(form.getByLabelText("Firmware"), "ovmf");
  fireEvent.click(form.getByRole("switch", { name: "Agente do QEMU" }));
  fireEvent.click(form.getByRole("switch", { name: "Ligar depois de criar" }));
  fireEvent.click(planButton(form));

  const plan = within(await ui.findByRole("dialog", { name: "Criar web01" }));
  await plan.findByText("Create vm 104 (web01)");
  const body = command("vm create", [], { node: "pve1", name: "web01", vmid: "104", cores: "4", memory: "8192", storage: "local-lvm", disk: "32", iso: ISO, bridge: "vmbr1", ostype: "l26", bios: "ovmf", agent: true, start: true });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Confirmar" }));
  await plan.findByText("A VM web01 foi criada.", undefined, SLOW);
  plan.getByText("ID: 104");
  plan.getByText("Estado: ligado");
  expect(runs(w)).toEqual([{ ...body, confirm: true }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await ui.findByRole("link", { name: "web01" });
});

// SPECSFY: SPEC-0094 AC-025 US-004 FR-009 FR-003
test("AC-025: a field that is missing or wrong is pointed and nothing is sent", async () => {
  const w = linux();
  const form = await ready(await open(mount("/proxmox", w), "Nova VM"));
  fireEvent.click(planButton(form));
  await form.findByText(/começando e terminando por letra ou número/);
  form.getByText("Informe o tamanho em GiB inteiros, de 1 em diante.");
  expect([invalid(form.getByLabelText("Nome")), invalid(form.getByLabelText("Tamanho (GiB)")), document.activeElement === form.getByLabelText("Nome")]).toEqual([true, true, true]);
  type(form.getByLabelText("Nome"), "web01");
  type(form.getByLabelText("Tamanho (GiB)"), "10.5");
  type(form.getByLabelText("ID"), "100");
  type(form.getByLabelText("Memória (MiB)"), "8");
  type(form.getByLabelText("Núcleos"), "0");
  fireEvent.click(planButton(form));
  await form.findByText("O ID 100 já está em uso.");
  expect(["Nome", "ID", "Núcleos", "Memória (MiB)", "Tamanho (GiB)"].map((label) => invalid(form.getByLabelText(label)))).toEqual([false, true, true, true, true]);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0094 AC-025 US-004 FR-009 FR-003
test("AC-025: another node brings its own bridges, ISOs and storage", async () => {
  const w = linux();
  const form = await ready(await open(mount("/proxmox", w), "Nova VM"));
  type(form.getByLabelText("ISO"), ISO);
  type(form.getByLabelText("Nó"), "pve3");
  await waitFor(() => expect(optionsOf(form.getByLabelText("ISO"))).toEqual(["local:iso/virtio-win.iso"]));
  await waitFor(() => expect(optionsOf(form.getByLabelText("Bridge"))).toEqual(["vmbr3"]));
  expect(["ISO", "Bridge", "Armazenamento"].map((label) => valueOf(form.getByLabelText(label)))).toEqual(["", "vmbr3", "ssd-lvm"]);
  // The section of images of the page reads them all, without a kind (spec 0095).
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/images").filter((call) => call.query.has("kind")).map((call) => [call.query.get("kind"), call.query.get("node")])).toEqual([["iso", "pve1"], ["iso", "pve3"]]);
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/bridges").map((call) => call.query.get("node"))).toEqual(["pve1", "pve3"]);
});

// SPECSFY: SPEC-0094 AC-025 US-004 FR-009 FR-003
test("AC-025: with more than one server the form asks which one, and the creation goes to it", async () => {
  const w = linux({ proxmox: proxmox(proxmoxCluster(), proxmoxConnection({ name: "escritorio", guests: [] })), proxmoxImages: { casa: proxmoxImages(), escritorio: proxmoxImages() }, proxmoxBridges: { casa: proxmoxBridges(), escritorio: proxmoxBridges() } });
  const form = await ready(await open(mount("/proxmox", w), "Nova VM"));
  expect(optionsOf(form.getByLabelText("Servidor"))).toEqual(["casa", "escritorio"]);
  type(form.getByLabelText("Servidor"), "escritorio");
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/escritorio/bridges").length).toBe(1));
  await ready(form);
  type(form.getByLabelText("Nome"), "web01");
  type(form.getByLabelText("Tamanho (GiB)"), "32");
  fireEvent.click(planButton(form));
  await waitFor(() => expect(posts(w).map((body) => [body.options.connection, body.options.iso])).toEqual([["escritorio", undefined]]));
});

/* ------------------------------------------------------------------ AC-026 */

// SPECSFY: SPEC-0094 AC-026 US-004 FR-009 FR-004
test("AC-026: Novo contêiner opens with the templates, the storage of container disks, the bridges and the defaults", async () => {
  const form = await ready(await open(mount("/proxmox", linux()), "Novo contêiner"));
  expect(optionsOf(form.getByLabelText("Template"))).toEqual([TEMPLATE]);
  expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local-lvm"]);
  expect(optionsOf(form.getByLabelText("Bridge"))).toEqual(["vmbr0", "vmbr1"]);
  expect(["Núcleos", "Memória (MiB)", "Swap (MiB)", "Bridge"].map((label) => valueOf(form.getByLabelText(label)))).toEqual(["1", "512", "512", "vmbr0"]);
  expect(["Privilegiado", "Aninhamento", "Início automático", "Ligar depois de criar"].map((name) => isOn(form.getByRole("switch", { name })))).toEqual([false, false, false, false]);
  expect([gone(form.queryByLabelText("ISO")), gone(form.queryByLabelText("Firmware"))]).toEqual([true, true]);
});

// SPECSFY: SPEC-0094 AC-026 US-004 FR-009 FR-004
test("AC-026: a fixed address shows its fields, which are checked before anything is sent", async () => {
  const w = linux();
  const form = await ready(await open(mount("/proxmox", w), "Novo contêiner"));
  expect([gone(form.queryByLabelText("Endereço com máscara")), gone(form.queryByLabelText("Gateway"))]).toEqual([true, true]);
  fireEvent.click(form.getByRole("radio", { name: "Endereço fixo" }));
  type(form.getByLabelText("Nome"), "app01");
  type(form.getByLabelText("Template"), TEMPLATE);
  type(form.getByLabelText("Tamanho (GiB)"), "8");
  type(form.getByLabelText("Endereço com máscara"), "192.168.1.50");
  type(form.getByLabelText("Gateway"), "192.168.1.300");
  type(form.getByLabelText("Chave pública"), "-----BEGIN OPENSSH PRIVATE KEY-----");
  fireEvent.click(planButton(form));
  await form.findByText("Use um IPv4 com a máscara, como 192.168.1.50/24.");
  expect(["Endereço com máscara", "Gateway", "Chave pública"].map((label) => invalid(form.getByLabelText(label)))).toEqual([true, true, true]);
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("Endereço com máscara"), "192.168.1.50/24");
  type(form.getByLabelText("Gateway"), "192.168.1.1");
  type(form.getByLabelText("Chave pública"), "");
  fireEvent.click(planButton(form));
  await waitFor(() => expect(posts(w).map((body) => [body.options.ip, body.options.gateway])).toEqual([["192.168.1.50/24", "192.168.1.1"]]));
});

// SPECSFY: SPEC-0094 AC-026 US-004 FR-009 FR-004
test("AC-026: creating sends the template, the disk, the key and the options of the form", async () => {
  const w = linux();
  succeed(w, { guest: { vmid: 104, name: "app01", type: "lxc", node: "pve1", status: "stopped" } });
  const ui = mount("/proxmox", w);
  const form = await ready(await open(ui, "Novo contêiner"));
  type(form.getByLabelText("Nome"), "app01");
  type(form.getByLabelText("Template"), TEMPLATE);
  type(form.getByLabelText("Tamanho (GiB)"), "8");
  type(form.getByLabelText("Swap (MiB)"), "0");
  type(form.getByLabelText("Chave pública"), `${KEY}\n`);
  fireEvent.click(form.getByRole("switch", { name: "Aninhamento" }));
  fireEvent.click(form.getByRole("switch", { name: "Início automático" }));
  fireEvent.click(planButton(form));
  const plan = within(await ui.findByRole("dialog", { name: "Criar app01" }));
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("O contêiner app01 foi criado.", undefined, SLOW);
  const body = command("ct create", [], { node: "pve1", hostname: "app01", template: TEMPLATE, cores: "1", memory: "512", swap: "0", storage: "local-lvm", disk: "8", bridge: "vmbr0", ip: "dhcp", "ssh-public-key": KEY, nesting: true, onboot: true });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
});

// SPECSFY: SPEC-0094 AC-026 US-004 FR-009 FR-004
test("AC-026: there is no password field, and the form says how to get in", async () => {
  const form = await ready(await open(mount("/proxmox", linux()), "Novo contêiner"));
  form.getByText(/pela chave pública ou pelo console do nó/);
  expect(document.querySelectorAll("dialog input[type=password]").length).toBe(0);
  expect(gone(form.queryByLabelText(/senha/i))).toBe(true);
});

/* ------------------------------------------------------------------ AC-027 */

const openEdit = async (ui: Ui, name = "web", id = 100) => {
  fireEvent.click(await within(await ui.findByRole("region", { name: "Ações" })).findByRole("button", { name: "Editar" }));
  const form = within(await ui.findByRole("dialog", { name: `Editar ${name} (${id})` }));
  await form.findByLabelText("Núcleos");
  return form;
};
const vmPage = (overrides: Partial<World> = {}) => {
  const w = linux(overrides);
  w.ops.planPayload = { config: proxmoxSettings() };
  return w;
};

// SPECSFY: SPEC-0094 AC-027 US-004 FR-009 FR-005
test("AC-027: Editar opens with the present values and waits for a change", async () => {
  const w = vmPage();
  const form = await openEdit(mount("/proxmox/casa/guests/100", w));
  expect(["Núcleos", "Memória (MiB)", "Nome", "Descrição"].map((label) => valueOf(form.getByLabelText(label)))).toEqual(["4", "8192", "web", "Site e proxy reverso"]);
  expect([isOn(form.getByRole("switch", { name: "Início automático" })), gone(form.queryByLabelText("Swap (MiB)"))]).toEqual([true, true]);
  form.getByText(/só depois de reiniciar/);
  const update = form.getByRole("button", { name: "Atualizar" });
  expect(disabled(update)).toBe(true);
  type(form.getByLabelText("Memória (MiB)"), "4096");
  expect(disabled(update)).toBe(false);
  type(form.getByLabelText("Memória (MiB)"), "8192");
  expect(disabled(update)).toBe(true);
  // The present values came from a dry run: nothing was changed.
  expect(runs(w)).toEqual([]);
});

// SPECSFY: SPEC-0094 AC-027 US-004 FR-009 FR-005
test("AC-027: only what changed is sent, and the detail is read again", async () => {
  const w = vmPage();
  succeed(w, { config: proxmoxSettings({ memoryMiB: 4096 }) });
  const ui = mount("/proxmox/casa/guests/100", w);
  const form = await openEdit(ui);
  type(form.getByLabelText("Memória (MiB)"), "4096");
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  const plan = within(await ui.findByRole("dialog", { name: "Atualizar web" }));
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("web foi atualizado.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest set", ["100"], { memory: "4096" }), confirm: true }]);
  const reads = callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length;
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length).toBe(reads + 1));
});

// SPECSFY: SPEC-0094 AC-027 US-004 FR-009 FR-005
test("AC-027: an emptied description and the automatic start off are sent, and a wrong value is pointed", async () => {
  const w = vmPage();
  const ui = mount("/proxmox/casa/guests/100", w);
  const form = await openEdit(ui);
  type(form.getByLabelText("Núcleos"), "");
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  await waitFor(() => expect(invalid(form.getByLabelText("Núcleos"))).toBe(true));
  expect(posts(w).length).toBe(1);
  type(form.getByLabelText("Núcleos"), "4");
  type(form.getByLabelText("Descrição"), "");
  fireEvent.click(form.getByRole("switch", { name: "Início automático" }));
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  const plan = within(await ui.findByRole("dialog", { name: "Atualizar web" }));
  // Text and not a boolean: the API takes both, and only this one gives the right command to copy.
  await plan.findByText(new RegExp("--onboot false"));
  expect(posts(w).at(-1)).toEqual({ ...command("guest set", ["100"], { description: "", onboot: "false" }), dry_run: true });
});

// SPECSFY: SPEC-0094 AC-027 US-004 FR-009 FR-005
test("AC-027: a container has the swap, and a configuration that could not be read says why", async () => {
  const w = linux({ proxmoxGuests: { "casa/101": container() } });
  w.ops.refuse = { ok: false, error: { code: 1, message: "Permission check failed (/vms/101, VM.Audit)" } } as any;
  const ui = mount("/proxmox/casa/guests/101", w);
  fireEvent.click(await within(await ui.findByRole("region", { name: "Ações" })).findByRole("button", { name: "Editar" }));
  const form = within(await ui.findByRole("dialog", { name: "Editar banco (101)" }));
  await form.findByText(/Permission check failed/);
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  w.ops.refuse = undefined;
  w.ops.planPayload = { config: proxmoxSettings({ cores: null, memoryMiB: 2048, swapMiB: 512, name: "banco", description: null, onBoot: false }) };
  fireEvent.click(form.getByRole("button", { name: "Tentar de novo" }));
  type(await form.findByLabelText("Swap (MiB)"), "1024");
  // Without a limit of cores the field is empty, and it is not an error.
  expect(valueOf(form.getByLabelText("Núcleos"))).toBe("");
  fireEvent.click(form.getByRole("button", { name: "Atualizar" }));
  await waitFor(() => expect(posts(w).at(-1)).toEqual({ ...command("guest set", ["101"], { swap: "1024" }), dry_run: true }));
});

const openResize = async (ui: Ui, name = "Aumentar scsi0 de web") => {
  fireEvent.click(await ui.findByRole("button", { name: "Aumentar" }));
  return within(await ui.findByRole("dialog", { name }));
};

// SPECSFY: SPEC-0094 AC-027 US-004 FR-009 FR-006
test("AC-027: Aumentar adds to the disk, shows before and after and warns that it does not shrink", async () => {
  const w = vmPage();
  succeed(w, { disk: { id: "scsi0", sizeBytes: 74 * GIB } });
  const ui = mount("/proxmox/casa/guests/100", w);
  // The CD drive has no such action: there is a single button.
  const form = await openResize(ui);
  form.getByText(/não diminui depois/);
  form.getByText(/partição de dentro da VM/);
  type(form.getByLabelText("Acrescentar (GiB)"), "+10");
  form.getByText("64 GiB");
  form.getByText("74 GiB");
  fireEvent.click(planButton(form));
  const plan = within(await ui.findByRole("dialog", { name: "Aumentar scsi0 de web" }));
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("O disco scsi0 foi aumentado.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest resize", ["100"], { disk: "scsi0", size: "+10G" }), confirm: true }]);
  const reads = callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length;
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length).toBe(reads + 1));
});

// SPECSFY: SPEC-0094 AC-027 US-004 FR-009 FR-006
test("AC-027: a final size goes without the plus sign and is refused when it is not larger", async () => {
  const w = linux({ proxmoxGuests: { "casa/101": container() } });
  const ui = mount("/proxmox/casa/guests/101", w);
  const form = await openResize(ui, "Aumentar rootfs de banco");
  // In a container Proxmox grows the file system by itself.
  expect(gone(form.queryByText(/partição de dentro da VM/))).toBe(true);
  fireEvent.click(form.getByRole("radio", { name: /Tamanho final/ }));
  type(form.getByLabelText("Tamanho final (GiB)"), "16");
  fireEvent.click(planButton(form));
  await form.findByText("O disco só cresce: use mais que 16 GiB.");
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("Tamanho final (GiB)"), "20");
  fireEvent.click(planButton(form));
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest resize", ["101"], { disk: "rootfs", size: "20G" }), dry_run: true }]));
});

/* ------------------------------------------------------------------ AC-028 */

// SPECSFY: SPEC-0094 AC-028 US-004 FR-009
test("AC-028: without an ISO the VM goes without media, and the form says how to send one", async () => {
  const w = linux({ proxmoxImages: {} });
  const form = await ready(await open(mount("/proxmox", w), "Nova VM"));
  form.getByText(/Nenhuma ISO neste nó/);
  form.getByText(/sem mídia de instalação/);
  type(form.getByLabelText("Nome"), "web01");
  type(form.getByLabelText("Tamanho (GiB)"), "32");
  fireEvent.click(planButton(form));
  await waitFor(() => expect(posts(w).map((body) => ["iso" in body.options, body.options.name])).toEqual([[false, "web01"]]));
});

// SPECSFY: SPEC-0094 AC-028 US-004 FR-009
test("AC-028: without a template the container form is empty, says the next step and creates nothing", async () => {
  const w = linux({ proxmoxImages: { casa: proxmoxImages({ images: proxmoxImages().images.filter((image) => image.kind === "iso") }) } });
  const form = await open(mount("/proxmox", w), "Novo contêiner");
  await form.findByText("Nenhum template de contêiner neste nó");
  form.getByText(/Baixar imagem/);
  expect(disabled(planButton(form))).toBe(true);
  // Another node may have one, and the list can be read again after the download.
  form.getByLabelText("Nó");
  w.proxmoxImages = { casa: proxmoxImages() };
  fireEvent.click(form.getByRole("button", { name: "Ler de novo" }));
  await waitFor(() => expect(optionsOf(form.getByLabelText("Template"))).toEqual([TEMPLATE]));
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0094 AC-028 US-004 FR-009
test("AC-028: images or bridges that cannot be read say the cause and can be tried again", async () => {
  const w = linux({ proxmoxImages: { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } }, proxmoxBridges: { casa: { status: 502, code: "unreachable", details: { kind: "unreachable" } } } });
  const form = await open(mount("/proxmox", w), "Nova VM");
  await form.findByText("Não foi possível ler as ISOs.");
  await form.findByText("Não foi possível ler as bridges.");
  form.getByText(/demorou demais para responder/);
  form.getByText(/não respondeu neste endereço/);
  type(form.getByLabelText("Nome"), "web01");
  type(form.getByLabelText("Tamanho (GiB)"), "32");
  fireEvent.click(planButton(form));
  expect(posts(w)).toEqual([]);
  w.proxmoxImages = { casa: proxmoxImages() };
  w.proxmoxBridges = { casa: proxmoxBridges() };
  for (const button of form.getAllByRole("button", { name: "Tentar de novo" })) fireEvent.click(button);
  await waitFor(() => expect(optionsOf(form.getByLabelText("ISO")).length).toBe(2));
  await waitFor(() => expect(valueOf(form.getByLabelText("Bridge"))).toBe("vmbr0"));
  expect(valueOf(form.getByLabelText("Nome"))).toBe("web01");
});

const planned = async (w: World) => {
  const ui = mount("/proxmox", w);
  const form = await ready(await open(ui, "Nova VM"));
  type(form.getByLabelText("Nome"), "web01");
  type(form.getByLabelText("Tamanho (GiB)"), "32");
  fireEvent.click(planButton(form));
  return { ui, plan: within(await ui.findByRole("dialog", { name: "Criar web01" })) };
};

// SPECSFY: SPEC-0094 AC-028 US-004 FR-009 NFR-002
test("AC-028: the dialog shows the progress while the task runs and the message of Proxmox when it fails", async () => {
  const w = linux();
  w.ops.hold = true;
  w.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "Proxmox task failed: no space left on device" } } as any };
  const { plan } = await planned(w);
  fireEvent.click(await plan.findByRole("button", { name: "Confirmar" }));
  await plan.findByText("Em execução");
  expect(disabled(plan.getByRole("button", { name: "Execução em andamento" }))).toBe(true);
  w.ops.hold = false;
  await plan.findByText(/no space left on device/, undefined, SLOW);
});

// SPECSFY: SPEC-0094 AC-028 US-004 FR-009 NFR-002
test("AC-028: a plan that is refused says the cause, and closing it brings the form back as it was", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 1, message: "Node pve1 is offline." } } as any;
  const { ui, plan } = await planned(w);
  await plan.findByText(/Node pve1 is offline/);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  const form = within(await ui.findByRole("dialog", { name: "Nova VM" }));
  expect(["Nome", "Tamanho (GiB)"].map((label) => valueOf(form.getByLabelText(label)))).toEqual(["web01", "32"]);
});
