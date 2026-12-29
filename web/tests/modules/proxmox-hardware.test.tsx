/** Images of a server, disks and network cards of a guest on the web (spec 0095, US-004). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxBridges, proxmoxCatalog, proxmoxCluster, proxmoxGuest, proxmoxImages, proxmoxIsoUrl as URL_ISO } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const GIB = 1024 ** 3;
const ISO = "local:iso/debian-13.1.0-amd64-netinst.iso";
const UBUNTU = "ubuntu-26.04-standard_26.04-1_amd64.tar.zst";
const UPID = "UPID:pve1:0001:download:local:root@pam:";

afterEach(reset);

type Guest = ReturnType<typeof proxmoxGuest>["guest"];
const DISKS: Guest["disks"] = [
  { id: "scsi0", source: "local-lvm:vm-100-disk-0", storage: "local-lvm", sizeBytes: 64 * GIB, cdrom: false, mountPoint: null },
  { id: "scsi1", source: "local-lvm:vm-100-disk-1", storage: "local-lvm", sizeBytes: 50 * GIB, cdrom: false, mountPoint: null },
  { id: "ide2", source: "local:iso/debian-13.iso", storage: "local", sizeBytes: null, cdrom: true, mountPoint: null },
];
const container = (extra: Partial<Guest> = {}) =>
  proxmoxGuest({
    vmid: 101, name: "banco", type: "lxc", cores: 2, os: "debian", description: null,
    disks: [
      { id: "rootfs", source: "local-lvm:vm-101-disk-0", storage: "local-lvm", sizeBytes: 16 * GIB, cdrom: false, mountPoint: "/" },
      { id: "mp0", source: "/srv/fotos", storage: null, sizeBytes: null, cdrom: false, mountPoint: "/fotos" },
    ],
    networks: [{ id: "net0", name: "eth0", model: "veth", mac: "BC:24:11:0A:1B:2D", bridge: "vmbr0", vlan: null, firewall: false, ip: "192.168.1.50/24", gateway: "192.168.1.1", ip6: null }],
    ...extra,
  });
const linux = (overrides: Partial<World> = {}) =>
  world({
    edition: "linux",
    proxmox: proxmox(proxmoxCluster()),
    proxmoxGuests: { "casa/100": proxmoxGuest({ disks: DISKS }), "casa/101": container() },
    proxmoxImages: { casa: proxmoxImages() },
    proxmoxCatalog: { casa: proxmoxCatalog() },
    proxmoxBridges: { casa: proxmoxBridges() },
    ...overrides,
  });

type Ui = ReturnType<typeof mount>;
type Scope = ReturnType<typeof within>;
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const isOn = (toggle: HTMLElement) => toggle.getAttribute("aria-checked") === "true";
const invalid = (field: HTMLElement) => field.getAttribute("aria-invalid") === "true";
const gone = (found: HTMLElement | null) => found === null;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map((option) => option.value).filter(Boolean);
const succeed = (w: World, data: Record<string, unknown>) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, ...data } } };
};
const command = (path: string, args: string[], options: Record<string, unknown>) => ({ command: ["proxmox", ...path.split(" ")], args, options: { connection: "casa", ...options } });

const VM = "/proxmox/casa/guests/100";
const CT = "/proxmox/casa/guests/101";
const region = async (ui: Ui, name: string) => within(await ui.findByRole("region", { name }));
const click = async (scope: Scope, name: string) => fireEvent.click(await scope.findByRole("button", { name }));
const dialog = async (ui: Ui, name: string, role: "dialog" | "alertdialog" = "dialog") => within(await ui.findByRole(role, { name }));
/** Clicks once the reads of the form ended and the button is free. */
const press = async (form: Scope, name: string) => {
  await waitFor(() => expect(disabled(form.getByRole("button", { name }))).toBe(false));
  fireEvent.click(form.getByRole("button", { name }));
};
/** The one button of a row, which every row has with the same name, by the row it describes. */
const ofRow = async (scope: Scope, name: string, id: string) => {
  const row = (await scope.findByText(id)).closest("li")!;
  return within(row).queryByRole("button", { name });
};
const openDownload = async (ui: Ui) => {
  await click(await region(ui, "Imagens"), "Baixar imagem");
  return dialog(ui, "Baixar imagem");
};

/* ------------------------------------------------------------------ AC-025 */

// SPECSFY: SPEC-0095 AC-025 US-004 FR-009
test("AC-025: the section shows name, type, storage, node and size of each image", async () => {
  const w = linux();
  const section = await region(mount("/proxmox/casa/images", w), "Imagens");
  const grid = within(await section.findByRole("grid", { name: "Imagens de casa" }));
  const rows = grid.getAllByRole("row").slice(1).map((row) => row.textContent);
  expect(rows.length).toBe(5);
  for (const part of ["debian-13.1.0-amd64-netinst.iso", "ISO", "local", "pve1", "700"]) expect(rows[0]).toContain(part);
  expect(rows[3]).toContain("Template");
  // Every image is read at once, without a filter.
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/images").map((call) => [...call.query.keys()])).toEqual([[]]);
});

// SPECSFY: SPEC-0095 AC-025 US-004 FR-009
test("AC-025: a download by URL takes the name and the type from the address, runs and reads the list again", async () => {
  const w = linux();
  succeed(w, { upid: UPID, exitStatus: "OK", volume: "local:iso/debian-13.2.0-amd64-netinst.iso" });
  w.ops.onRun = () => {
    const { images } = proxmoxImages();
    w.proxmoxImages = { casa: proxmoxImages({ images: [...images, { ...images[0]!, name: "debian-13.2.0-amd64-netinst.iso", volume: "local:iso/debian-13.2.0-amd64-netinst.iso" }] }) };
  };
  const ui = mount("/proxmox/casa/images", w);
  const form = await openDownload(ui);
  expect(optionsOf(form.getByLabelText("Nó"))).toEqual(["pve1", "pve3"]);
  // Only what takes images: neither the disks of the VMs nor the backup server.
  expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local"]);
  type(form.getByLabelText("Endereço da imagem"), URL_ISO);
  expect([valueOf(form.getByLabelText("Nome do arquivo")), valueOf(form.getByLabelText("Tipo"))]).toEqual(["debian-13.2.0-amd64-netinst.iso", "iso"]);
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Baixar debian-13.2.0-amd64-netinst.iso");
  await click(plan, "Confirmar");
  await plan.findByText("Volume: local:iso/debian-13.2.0-amd64-netinst.iso", undefined, SLOW);
  plan.getByText(`UPID: ${UPID}`);
  const body = command("image download", [], { node: "pve1", storage: "local", url: URL_ISO, filename: "debian-13.2.0-amd64-netinst.iso", kind: "iso" });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await (await region(ui, "Imagens")).findByText("debian-13.2.0-amd64-netinst.iso");
});

// SPECSFY: SPEC-0095 AC-025 US-004 FR-009
test("AC-025: a typed name wins over the address, and the checksum goes with its algorithm", async () => {
  const w = linux();
  const form = await openDownload(mount("/proxmox/casa/images", w));
  type(form.getByLabelText("Endereço da imagem"), "https://example.com/baixar?id=7");
  type(form.getByLabelText("Nome do arquivo"), "alpine.tar.xz");
  type(form.getByLabelText("Endereço da imagem"), "https://example.com/baixar?id=8");
  expect([valueOf(form.getByLabelText("Nome do arquivo")), valueOf(form.getByLabelText("Tipo"))]).toEqual(["alpine.tar.xz", "template"]);
  fireEvent.click(form.getByText("Conferir a soma do arquivo"));
  type(form.getByLabelText("Algoritmo"), "sha512");
  type(form.getByLabelText("Soma de conferência"), " abc123 ");
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("image download", [], { node: "pve1", storage: "local", url: "https://example.com/baixar?id=8", filename: "alpine.tar.xz", kind: "template", checksum: "abc123", "checksum-algorithm": "sha512" }), dry_run: true }]));
});

// SPECSFY: SPEC-0095 AC-025 US-004 FR-009
test("AC-025: the catalog filters by section, refuses what is already there and sends the chosen template", async () => {
  const w = linux();
  const form = await openDownload(mount("/proxmox/casa/images", w));
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/image-catalog").length).toBe(0);
  fireEvent.click(form.getByRole("radio", { name: "Catálogo" }));
  const list = within(await form.findByRole("radiogroup", { name: "Template" }));
  expect(list.getAllByRole("radio").length).toBe(4);
  const there = list.getByRole("radio", { name: /debian-13-standard/ });
  expect([disabled(there), /Já baixado/.test(there.closest("label")!.textContent!)]).toEqual([true, true]);
  // Nothing chosen yet: the plan is not asked.
  await press(form, "Ver o plano");
  await form.findByText("Escolha o template.");
  expect(posts(w)).toEqual([]);
  expect(optionsOf(form.getByLabelText("Seção"))).toEqual(["system", "turnkeylinux"]);
  type(form.getByLabelText("Seção"), "system");
  await waitFor(() => expect(within(form.getByRole("radiogroup", { name: "Template" })).getAllByRole("radio").length).toBe(3));
  fireEvent.click(form.getByRole("radio", { name: /ubuntu-26\.04-standard/ }));
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("image download", [], { node: "pve1", storage: "local", template: UBUNTU }), dry_run: true }]));
});

// SPECSFY: SPEC-0095 AC-025 US-004 FR-009
test("AC-025: an empty catalog says why and does not go on; read again, it does", async () => {
  const w = linux({ proxmoxCatalog: {} });
  const form = await openDownload(mount("/proxmox/casa/images", w));
  fireEvent.click(form.getByRole("radio", { name: "Catálogo" }));
  await form.findByText("O catálogo de pve1 está vazio");
  form.getByText("pveam update");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  w.proxmoxCatalog = { casa: proxmoxCatalog() };
  fireEvent.click(form.getByRole("button", { name: "Ler de novo" }));
  await form.findByRole("radiogroup", { name: "Template" });
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0095 AC-025 US-004 FR-009
test("AC-025: without images the section offers the download, and a failed read says the cause and tries again", async () => {
  const w = linux({ proxmoxImages: { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const ui = mount("/proxmox/casa/images", w);
  const section = await region(ui, "Imagens");
  await section.findByText("O servidor demorou demais para responder.");
  w.proxmoxImages = { casa: proxmoxImages({ images: [] }) };
  await click(section, "Tentar de novo");
  await section.findByText("Nenhuma imagem neste servidor");
  section.getByText(/instala o sistema de uma VM/);
  expect(section.getAllByRole("button", { name: "Baixar imagem" }).length).toBe(1);
  await openDownload(ui);
});

/* ------------------------------------------------------------------ AC-026 */

const openImageRemoval = async (ui: Ui) => {
  await click(await region(ui, "Imagens"), `Apagar ${ISO} de pve1`);
  return dialog(ui, "Apagar imagem", "alertdialog");
};

// SPECSFY: SPEC-0095 AC-026 US-004 FR-009 NFR-001
test("AC-026: the button waits for the volume, and the machines that use the ISO are named", async () => {
  const w = linux();
  w.ops.planPayload = { usedBy: [100], unchecked: [] };
  const form = await openImageRemoval(mount("/proxmox/casa/images", w));
  await form.findByText(/Está no leitor de CD de: web \(100\)/);
  const confirm = await form.findByRole("button", { name: "Confirmar remoção" });
  expect(disabled(confirm)).toBe(true);
  type(form.getByLabelText("Digite o volume para confirmar"), "local:iso/debian");
  expect(disabled(confirm)).toBe(true);
  type(form.getByLabelText("Digite o volume para confirmar"), ISO);
  expect(disabled(confirm)).toBe(false);
  expect(runs(w)).toEqual([]);
});

// SPECSFY: SPEC-0095 AC-026 US-004 FR-009 NFR-001
test("AC-026: confirming sends the volume, its node and the confirmation, and the list is read again", async () => {
  const w = linux();
  succeed(w, { removed: true, volume: ISO });
  w.ops.onRun = () => {
    w.proxmoxImages = { casa: proxmoxImages({ images: proxmoxImages().images.filter((image) => image.volume !== ISO) }) };
  };
  const ui = mount("/proxmox/casa/images", w);
  const form = await openImageRemoval(ui);
  type(await form.findByLabelText("Digite o volume para confirmar"), ISO);
  await press(form, "Confirmar remoção");
  await form.findByText("A imagem foi apagada.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("image remove", [ISO], { node: "pve1", confirm: ISO }), confirm: true }]);
  fireEvent.click(form.getByRole("button", { name: "Fechar" }));
  const section = await region(ui, "Imagens");
  await waitFor(() => expect(gone(section.queryByText("debian-13.1.0-amd64-netinst.iso"))).toBe(true));
});

// SPECSFY: SPEC-0095 AC-026 US-004 FR-009 NFR-001
test("AC-026: an address, a name or a type that the command refuses is pointed and no plan is asked", async () => {
  const w = linux();
  const form = await openDownload(mount("/proxmox/casa/images", w));
  const address = form.getByLabelText("Endereço da imagem");
  type(address, "ftp://x/a.iso");
  await press(form, "Ver o plano");
  await form.findByText("Use um endereço completo, de http:// ou https:// até o nome do arquivo.");
  expect([invalid(address), document.activeElement === address]).toEqual([true, true]);
  type(address, "https://luiz:segredo@example.com/a.iso");
  await press(form, "Ver o plano");
  await form.findByText(/sem usuário nem credencial/);
  type(address, "https://example.com/baixar");
  type(form.getByLabelText("Nome do arquivo"), "meu arquivo.iso");
  await press(form, "Ver o plano");
  await form.findByText(/Use só letras sem acento, números, pontos, hífens e sublinhados/);
  type(form.getByLabelText("Nome do arquivo"), "leia-me.txt");
  await press(form, "Ver o plano");
  await form.findByText(/O nome precisa terminar em/);
  type(form.getByLabelText("Nome do arquivo"), "a.iso");
  type(form.getByLabelText("Tipo"), "template");
  await press(form, "Ver o plano");
  await form.findByText("O nome do arquivo é de outro tipo.");
  expect(posts(w)).toEqual([]);
});

/* ------------------------------------------------------------------ AC-027 */

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: a new disk of a VM sends the storage, the size and the bus, shows the task and reads the guest again", async () => {
  const w = linux();
  w.ops.hold = true;
  succeed(w, { upid: "UPID:pve1:0002:qmconfig:100:root@pam:", exitStatus: "OK", disk: { id: "scsi2", sizeBytes: 50 * GIB } });
  const ui = mount(VM, w);
  await click(await region(ui, "Discos"), "Adicionar disco");
  const form = await dialog(ui, "Adicionar disco em web");
  await waitFor(() => expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local-lvm"]));
  expect([valueOf(form.getByLabelText("Barramento")), gone(form.queryByLabelText("Caminho de montagem"))]).toEqual(["scsi", true]);
  type(form.getByLabelText("Tamanho (GiB)"), "50");
  fireEvent.click(form.getByRole("switch", { name: "Descarte" }));
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Adicionar disco em web");
  await click(plan, "Confirmar");
  await plan.findByText("Em execução");
  w.ops.hold = false;
  await plan.findByText("Disco: scsi2", undefined, SLOW);
  plan.getByText("Tarefa no Proxmox: OK");
  expect(runs(w)).toEqual([{ ...command("guest disk add", ["100"], { storage: "local-lvm", size: "50", bus: "scsi", discard: true }), confirm: true }]);
  const reads = callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length;
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length).toBe(reads + 1));
});

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: SSD hides on the virtio bus and is not sent, and a wrong size is pointed", async () => {
  const w = linux();
  const ui = mount(VM, w);
  await click(await region(ui, "Discos"), "Adicionar disco");
  const form = await dialog(ui, "Adicionar disco em web");
  fireEvent.click(form.getByRole("switch", { name: "SSD" }));
  type(form.getByLabelText("Barramento"), "virtio");
  expect(gone(form.queryByRole("switch", { name: "SSD" }))).toBe(true);
  type(form.getByLabelText("Tamanho (GiB)"), "1.5");
  await press(form, "Ver o plano");
  await form.findByText("Informe o tamanho em GiB inteiros, de 1 em diante.");
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("Tamanho (GiB)"), "10");
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest disk add", ["100"], { storage: "local-lvm", size: "10", bus: "virtio" }), dry_run: true }]));
});

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: a container asks the mount path, without a bus, and may stay out of the backup", async () => {
  const w = linux();
  const ui = mount(CT, w);
  await click(await region(ui, "Discos"), "Adicionar disco");
  const form = await dialog(ui, "Adicionar disco em banco");
  expect([gone(form.queryByLabelText("Barramento")), gone(form.queryByRole("switch", { name: "SSD" })), isOn(form.getByRole("switch", { name: "Entra no backup" }))]).toEqual([true, true, true]);
  type(form.getByLabelText("Tamanho (GiB)"), "20");
  for (const [path, message] of [["dados", /começa com uma barra/], ["/a/../b", /sem vírgula/], ["/", /disco principal/], ["/fotos/", "Este caminho já é do disco mp0."]] as const) {
    type(form.getByLabelText("Caminho de montagem"), path);
    await press(form, "Ver o plano");
    await form.findByText(message);
  }
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("Caminho de montagem"), "/dados");
  fireEvent.click(form.getByRole("switch", { name: "Entra no backup" }));
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest disk add", ["101"], { storage: "local-lvm", size: "20", path: "/dados", "no-backup": true }), dry_run: true }]));
});

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: Remover keeps the volume, and deletes it only with the toggle and the id typed", async () => {
  const w = linux();
  succeed(w, { destroyed: true, unused: null });
  const ui = mount(VM, w);
  const disks = await region(ui, "Discos");
  // Neither the boot disk nor the CD drive goes away.
  expect([await ofRow(disks, "Remover", "scsi0"), await ofRow(disks, "Remover", "ide2")].map(gone)).toEqual([true, true]);
  fireEvent.click((await ofRow(disks, "Remover", "scsi1"))!);
  const form = await dialog(ui, "Remover scsi1 de web", "alertdialog");
  await form.findByText(/fica guardado como disco sem uso/);
  form.getByText(/local-lvm:vm-100-disk-1/);
  expect(gone(form.queryByLabelText("Digite o ID para confirmar"))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "Apagar o volume" }));
  type(await form.findByLabelText("Digite o ID para confirmar"), "100");
  await press(form, "Confirmar remoção");
  await form.findByText("O disco scsi1 e o volume dele foram apagados.", undefined, SLOW);
  expect(posts(w)[0]).toEqual({ ...command("guest disk remove", ["100"], { disk: "scsi1" }), dry_run: true });
  expect(runs(w)).toEqual([{ ...command("guest disk remove", ["100"], { disk: "scsi1", destroy: true, confirm: "100" }), confirm: true }]);
});

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: an unused disk is listed apart and can only be deleted, with the id typed", async () => {
  const w = linux({ proxmoxGuests: { "casa/100": proxmoxGuest({ unusedDisks: [{ id: "unused0", volume: "local-lvm:vm-100-disk-7" }] }), "casa/101": container() } });
  const ui = mount(VM, w);
  const disks = await region(ui, "Discos");
  await disks.findByText("Sem uso");
  fireEvent.click((await ofRow(disks, "Apagar", "unused0"))!);
  const form = await dialog(ui, "Apagar unused0 de web", "alertdialog");
  const confirm = await form.findByRole("button", { name: "Confirmar remoção" });
  expect([disabled(confirm), gone(form.queryByRole("switch"))]).toEqual([true, true]);
  type(form.getByLabelText("Digite o ID para confirmar"), "100");
  await press(form, "Confirmar remoção");
  await waitFor(() => expect(runs(w)).toEqual([{ ...command("guest disk remove", ["100"], { disk: "unused0", destroy: true, confirm: "100" }), confirm: true }]));
});

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: a folder of the node is only taken out, and the main disk of a container stays", async () => {
  const ui = mount(CT, linux());
  const mounts = await region(ui, "Discos");
  expect(gone(await ofRow(mounts, "Remover", "rootfs"))).toBe(true);
  fireEvent.click((await ofRow(mounts, "Remover", "mp0"))!);
  const folder = await dialog(ui, "Remover mp0 de banco", "alertdialog");
  await folder.findByText(/continua no nó como está/);
  expect(gone(folder.queryByRole("switch"))).toBe(true);
});

// SPECSFY: SPEC-0095 AC-027 US-004 FR-009 NFR-002
test("AC-027: the message of Proxmox shows when the task fails, and the form comes back after a refused plan", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 1, message: "vm 100 has no free position for a disk" } } as any;
  const ui = mount(VM, w);
  await click(await region(ui, "Discos"), "Adicionar disco");
  let form = await dialog(ui, "Adicionar disco em web");
  type(form.getByLabelText("Tamanho (GiB)"), "10");
  await press(form, "Ver o plano");
  await form.findByText(/no free position/).catch(async () => (await dialog(ui, "Adicionar disco em web")).findByText(/no free position/));
  fireEvent.click((await dialog(ui, "Adicionar disco em web")).getByRole("button", { name: "Fechar" }));
  w.ops.refuse = undefined;
  w.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "Proxmox task failed: no space left on device" } } as any };
  form = await dialog(ui, "Adicionar disco em web");
  expect(valueOf(await form.findByLabelText("Tamanho (GiB)"))).toBe("10");
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Adicionar disco em web");
  await click(plan, "Confirmar");
  await plan.findByText(/no space left on device/, undefined, SLOW);
});

/* ------------------------------------------------------------------ AC-028 */

const openNicEdit = async (ui: Ui, name = "web") => {
  fireEvent.click((await ofRow(await region(ui, "Redes"), "Editar", "net0"))!);
  return dialog(ui, `Editar net0 de ${name}`);
};

// SPECSFY: SPEC-0095 AC-028 US-004 FR-009
test("AC-028: a new card of a VM offers the bridges of its node and sends the choices", async () => {
  const w = linux();
  succeed(w, { nic: { id: "net1" } });
  const ui = mount(VM, w);
  await click(await region(ui, "Redes"), "Adicionar placa");
  const form = await dialog(ui, "Adicionar placa em web");
  await waitFor(() => expect(optionsOf(form.getByLabelText("Bridge"))).toEqual(["vmbr0", "vmbr1"]));
  expect([valueOf(form.getByLabelText("Modelo")), isOn(form.getByRole("switch", { name: "Firewall" })), gone(form.queryByRole("radio", { name: "DHCP" }))]).toEqual(["virtio", false, true]);
  form.getByText(/pode cortar o acesso/);
  type(form.getByLabelText("Bridge"), "vmbr1");
  type(form.getByLabelText("VLAN"), "4095");
  await press(form, "Ver o plano");
  await form.findByText("Use um número de 1 a 4094, ou deixe vazio.");
  expect(posts(w)).toEqual([]);
  type(form.getByLabelText("VLAN"), "30");
  fireEvent.click(form.getByRole("switch", { name: "Firewall" }));
  await press(form, "Ver o plano");
  const plan = await dialog(ui, "Adicionar placa em web");
  await click(plan, "Confirmar");
  await plan.findByText("Placa: net1", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest nic add", ["100"], { bridge: "vmbr1", vlan: "30", firewall: true, model: "virtio" }), confirm: true }]);
});

// SPECSFY: SPEC-0095 AC-028 US-004 FR-009
test("AC-028: a new card of a container asks the address, and bridges that cannot be read can be tried again", async () => {
  const w = linux({ proxmoxBridges: { casa: { status: 502, code: "unreachable", details: { kind: "unreachable" } } } });
  const ui = mount(CT, w);
  await click(await region(ui, "Redes"), "Adicionar placa");
  const form = await dialog(ui, "Adicionar placa em banco");
  await form.findByText("Não foi possível ler as bridges.");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  w.proxmoxBridges = { casa: proxmoxBridges() };
  await click(form, "Tentar de novo");
  expect(gone(form.queryByLabelText("Modelo"))).toBe(true);
  fireEvent.click(form.getByRole("radio", { name: "Endereço fixo" }));
  type(form.getByLabelText("Endereço com máscara"), "10.0.0.5");
  await press(form, "Ver o plano");
  await form.findByText("Use um IPv4 com a máscara, como 192.168.1.50/24.");
  type(form.getByLabelText("Endereço com máscara"), "10.0.0.5/24");
  type(form.getByLabelText("Gateway"), "10.0.0.1");
  await press(form, "Ver o plano");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest nic add", ["101"], { bridge: "vmbr0", ip: "10.0.0.5/24", gateway: "10.0.0.1" }), dry_run: true }]));
});

// SPECSFY: SPEC-0095 AC-028 US-004 FR-009
test("AC-028: Editar opens with the present values, waits for a change and sends only what changed", async () => {
  const w = linux();
  const ui = mount(VM, w);
  const form = await openNicEdit(ui);
  await waitFor(() => expect(optionsOf(form.getByLabelText("Bridge"))).toEqual(["vmbr0", "vmbr1"]));
  expect([valueOf(form.getByLabelText("Bridge")), valueOf(form.getByLabelText("VLAN")), isOn(form.getByRole("switch", { name: "Firewall" })), valueOf(form.getByLabelText("Modelo"))]).toEqual(["vmbr0", "20", true, "virtio"]);
  const update = form.getByRole("button", { name: "Atualizar" });
  expect(disabled(update)).toBe(true);
  type(form.getByLabelText("Bridge"), "vmbr1");
  expect(disabled(update)).toBe(false);
  type(form.getByLabelText("Bridge"), "vmbr0");
  expect(disabled(update)).toBe(true);
  type(form.getByLabelText("VLAN"), "");
  fireEvent.click(form.getByRole("switch", { name: "Firewall" }));
  fireEvent.click(update);
  const plan = await dialog(ui, "Atualizar net0 de web");
  await click(plan, "Confirmar");
  await plan.findByText("A placa net0 foi atualizada.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest nic set", ["100"], { nic: "net0", vlan: "none", firewall: "false" }), confirm: true }]);
});

// SPECSFY: SPEC-0095 AC-028 US-004 FR-009
test("AC-028: in a container the gateway only leaves with DHCP, which is sent alone", async () => {
  const w = linux();
  const form = await openNicEdit(mount(CT, w), "banco");
  expect([valueOf(form.getByLabelText("Endereço com máscara")), valueOf(form.getByLabelText("Gateway"))]).toEqual(["192.168.1.50/24", "192.168.1.1"]);
  type(form.getByLabelText("Gateway"), "");
  await press(form, "Atualizar");
  await form.findByText(/só sai com DHCP/);
  expect(posts(w)).toEqual([]);
  fireEvent.click(form.getByRole("radio", { name: "DHCP" }));
  await press(form, "Atualizar");
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("guest nic set", ["101"], { nic: "net0", ip: "dhcp" }), dry_run: true }]));
});

// SPECSFY: SPEC-0095 AC-028 US-004 FR-009
test("AC-028: removing the only card says the machine is left without a network, and the guest is read again", async () => {
  const w = linux();
  succeed(w, { removed: true });
  const ui = mount(VM, w);
  fireEvent.click((await ofRow(await region(ui, "Redes"), "Remover", "net0"))!);
  const form = await dialog(ui, "Remover net0 de web", "alertdialog");
  await form.findByText(/É a única placa: a máquina fica sem rede/);
  await press(form, "Confirmar remoção");
  await form.findByText("A placa net0 foi removida.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...command("guest nic remove", ["100"], { nic: "net0" }), confirm: true }]);
  const reads = callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length;
  fireEvent.click(form.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length).toBe(reads + 1));
});
