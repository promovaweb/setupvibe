/** Cloud-init of a VM on the web (spec 0097, US-003): the section, the form, the drive, the image and the generated configuration. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCloudInit, proxmoxCloudInitNoDrive, proxmoxCluster, proxmoxGuest, proxmoxPublicKey } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const VM = "/proxmox/casa/guests/100";
const BARE = "/proxmox/casa/guests/110";
const CT = "/proxmox/casa/guests/200";
const ANA = proxmoxPublicKey("a", "ana@notebook");
const DEPLOY = proxmoxPublicKey("b", "deploy@ci");
const NEW = proxmoxPublicKey("c", "novo@casa");

afterEach(reset);

type CloudInit = ReturnType<typeof proxmoxCloudInit>;
type Guest = ReturnType<typeof proxmoxGuest>["guest"];
const web = (cloudInit: Partial<CloudInit> = {}, guest: Partial<Guest> = {}) => proxmoxGuest({ cloudInit: proxmoxCloudInit(cloudInit), ...guest });
const linux = (overrides: Partial<World> = {}) =>
  world({
    edition: "linux",
    proxmox: proxmox(proxmoxCluster()),
    proxmoxGuests: {
      "casa/100": web(),
      "casa/110": proxmoxGuest({ vmid: 110, name: "nova", status: "stopped", cloudInit: proxmoxCloudInitNoDrive() }),
      "casa/200": proxmoxGuest({ vmid: 200, name: "banco", type: "lxc", cloudInit: null }),
    },
    ...overrides,
  });
const only = (guest: ReturnType<typeof proxmoxGuest>, overrides: Partial<World> = {}) => linux({ proxmoxGuests: { "casa/100": guest }, ...overrides });

type Ui = ReturnType<typeof mount>;
type Scope = ReturnType<typeof within>;
const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const guestReads = (w: World, vmid = 100) => callsTo(w, "GET", `/api/v1/proxmox/casa/guests/${vmid}`).length;
const command = (path: string, args: string[], options: Record<string, unknown> = {}) => ({ command: ["proxmox", "guest", "cloudinit", path], args, options: { connection: "casa", ...options } });
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const isOn = (toggle: HTMLElement) => toggle.getAttribute("aria-checked") === "true";
const gone = (found: HTMLElement | null) => found === null;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map((option) => option.value).filter(Boolean);
/** The message a field is tied to. */
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const succeed = (w: World, data: Record<string, unknown> = {}) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, ...data } } };
};

const region = async (ui: Ui) => within(await ui.findByRole("region", { name: "Cloud-init" }));
const dialog = async (ui: Ui, name: string, role = "dialog") => within(await ui.findByRole(role, { name }));
const click = async (scope: Scope, name: string) => fireEvent.click(await scope.findByRole("button", { name }));
const openForm = async (ui: Ui, name = "web") => {
  await click(await region(ui), "Editar");
  return dialog(ui, `Cloud-init de ${name}`);
};
const send = (form: Scope) => form.getByRole("button", { name: "Atualizar" });
/** The value under a label of the section. */
const fact = (section: Scope, label: string) => section.getByText(label).parentElement!.querySelector("dd")!.textContent ?? "";
/** Confirms the plan of a dialog, waits for the sentence of its result and closes it. */
const finish = async (plan: Scope, done: string, confirm = "Confirmar") => {
  await click(plan, confirm);
  await plan.findByText(done, undefined, SLOW);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
};

/* ------------------------------------------------------------------ AC-022 */

// SPECSFY: SPEC-0097 AC-022 US-003 FR-007
test("AC-022: the section shows the drive, the user, the keys, the network of each card and the DNS", async () => {
  const section = await region(mount(VM, linux()));
  expect(fact(section, "Unidade")).toContain("ide0");
  expect(fact(section, "Unidade")).toContain("local-lvm:vm-100-cloudinit");
  expect(fact(section, "Usuário")).toBe("debian");
  expect(fact(section, "Senha")).toBe("sem senha");
  for (const part of ["2 chaves", "ssh-ed25519", "ana@notebook", "deploy@ci"]) expect(fact(section, "Chaves públicas de SSH")).toContain(part);
  for (const part of ["vmbr0", "192.168.1.20/24", "192.168.1.1", "IPv6 automático"]) expect(fact(section, "Rede de net0")).toContain(part);
  expect(fact(section, "Servidores de nomes")).toBe("1.1.1.1 9.9.9.9");
  expect(fact(section, "Domínio de busca")).toBe("casa.lan");
  expect(fact(section, "Atualizar pacotes")).toBe("sim");
  // Only shown when the VM has them.
  expect([gone(section.queryByText("Tipo")), gone(section.queryByText("Arquivos próprios"))]).toEqual([true, true]);
});

// SPECSFY: SPEC-0097 AC-022 US-003 FR-007
test("AC-022: Editar opens with the present values, sends only the new user and reads the guest again", async () => {
  const w = linux();
  succeed(w, { plan: { changes: [{ field: "user", from: "debian", to: "admin" }] }, regenerated: true });
  const ui = mount(VM, w);
  const form = await openForm(ui);
  expect(valueOf(form.getByLabelText("Usuário"))).toBe("debian");
  expect(valueOf(form.getByLabelText("Chaves públicas de SSH"))).toBe(`${ANA}\n${DEPLOY}`);
  form.getByText("2 chaves válidas");
  expect(valueOf(form.getByLabelText("Servidores de nomes"))).toBe("1.1.1.1 9.9.9.9");
  type(form.getByLabelText("Usuário"), "admin");
  fireEvent.click(send(form));
  const plan = await dialog(ui, "Cloud-init de web");
  await plan.findByText(/A VM não está desligada/);
  await click(plan, "Confirmar");
  await plan.findByText("O cloud-init foi atualizado.", undefined, SLOW);
  plan.getByText("Mudou: Usuário");
  plan.getByText("A imagem foi refeita.");
  const body = command("set", ["100"], { user: "admin" });
  expect(posts(w)).toEqual([{ ...body, dry_run: true }, { ...body, confirm: true, plan_id: "plan-1" }]);
  const reads = guestReads(w);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0097 AC-022 US-003 FR-007
test("AC-022: the button waits for a change, and going back to the present value turns it off", async () => {
  const w = linux();
  const form = await openForm(mount(VM, w));
  expect(disabled(send(form))).toBe(true);
  type(form.getByLabelText("Usuário"), "admin");
  expect(disabled(send(form))).toBe(false);
  type(form.getByLabelText("Usuário"), " debian ");
  expect(disabled(send(form))).toBe(true);
  // An empty line between the keys is not another list.
  type(form.getByLabelText("Chaves públicas de SSH"), `${ANA}\n\n${DEPLOY}\n`);
  expect(disabled(send(form))).toBe(true);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0097 AC-022 US-003 FR-007
test("AC-022: a fixed address of a card goes with its gateway, and the other card stays out", async () => {
  const networks: CloudInit["networks"] = [
    { net: "net0", bridge: "vmbr0", configured: true, ip: "dhcp", gateway: null, ip6: null, gateway6: null },
    { net: "net1", bridge: "vmbr1", configured: false, ip: null, gateway: null, ip6: null, gateway6: null },
  ];
  const w = only(web({ networks }));
  const form = await openForm(mount(VM, w));
  const card = within(form.getByRole("group", { name: "net0 em vmbr0" }));
  form.getByRole("group", { name: "net1 em vmbr1" });
  expect(valueOf(card.getByLabelText("IPv4"))).toBe("dhcp");
  type(card.getByLabelText("IPv4"), "fixed");
  // Without the address there is nothing to send.
  expect(disabled(send(form))).toBe(true);
  type(card.getByLabelText("Endereço IPv4"), "192.168.1.30/24");
  type(card.getByLabelText("Gateway IPv4"), "192.168.1.1");
  fireEvent.click(send(form));
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("set", ["100"], { ip: "net0=192.168.1.30/24,gw=192.168.1.1" }), dry_run: true }]));
});

// SPECSFY: SPEC-0097 AC-022 US-003 FR-007
test("AC-022: every field that changed goes in one operation, the two families of two cards included", async () => {
  const networks: CloudInit["networks"] = [...proxmoxCloudInit().networks, { net: "net1", bridge: "vmbr1", configured: false, ip: null, gateway: null, ip6: null, gateway6: null }];
  const w = only(web({ networks }));
  const form = await openForm(mount(VM, w));
  type(form.getByLabelText("Usuário"), "");
  type(form.getByLabelText("Chaves públicas de SSH"), `${ANA}\n${NEW}`);
  const first = within(form.getByRole("group", { name: "net0 em vmbr0" }));
  type(first.getByLabelText("IPv4"), "none");
  type(first.getByLabelText("IPv6"), "fixed");
  type(first.getByLabelText("Endereço IPv6"), "2001:db8::5/64");
  type(first.getByLabelText("Gateway IPv6"), "2001:db8::1");
  const second = within(form.getByRole("group", { name: "net1 em vmbr1" }));
  type(second.getByLabelText("IPv4"), "dhcp");
  type(second.getByLabelText("IPv6"), "auto");
  type(form.getByLabelText("Servidores de nomes"), "1.1.1.1, 2606:4700:4700::1111");
  type(form.getByLabelText("Domínio de busca"), "");
  fireEvent.click(form.getByRole("switch", { name: "Atualizar pacotes no primeiro início" }));
  fireEvent.click(send(form));
  const options = { user: "", "ssh-key": `${ANA}\n${NEW}`, ip: "net0=\nnet1=dhcp", ip6: "net0=2001:db8::5/64,gw=2001:db8::1\nnet1=auto", nameserver: "1.1.1.1 2606:4700:4700::1111", searchdomain: "", upgrade: "off" };
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("set", ["100"], options), dry_run: true }]));
});

// SPECSFY: SPEC-0097 AC-022 US-003 FR-007
test("AC-022: an empty list of keys takes them all out", async () => {
  const w = linux();
  const form = await openForm(mount(VM, w));
  type(form.getByLabelText("Chaves públicas de SSH"), "");
  form.getByText("Nenhuma chave");
  fireEvent.click(send(form));
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("set", ["100"], { "no-ssh-keys": true }), dry_run: true }]));
});

/* ------------------------------------------------------------------ AC-023 */

// SPECSFY: SPEC-0097 AC-023 US-003 FR-007
test("AC-023: a VM without a drive explains what is missing and adds one, with the storage on a list", async () => {
  const w = linux();
  succeed(w, { drive: { id: "ide2", volume: "local-lvm:vm-110-cloudinit", storage: "local-lvm" }, upid: "UPID:pve1:0004:qmconfig:110:root@pam:", exitStatus: "OK" });
  const ui = mount(BARE, w);
  const section = await region(ui);
  section.getByText(/só chegam a ela com uma unidade/);
  expect(["Ver configuração", "Regenerar imagem", "Remover unidade"].map((name) => gone(section.queryByRole("button", { name })))).toEqual([true, true, true]);
  await click(section, "Adicionar unidade");
  const form = await dialog(ui, "Adicionar unidade em nova");
  const storage = await form.findByLabelText("Armazenamento");
  await waitFor(() => expect(optionsOf(storage)).toEqual(["local-lvm"]));
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  const plan = await dialog(ui, "Adicionar unidade em nova");
  await click(plan, "Confirmar");
  await plan.findByText("A unidade foi adicionada a nova.", undefined, SLOW);
  plan.getByText("Volume: local-lvm:vm-110-cloudinit");
  expect(runs(w)).toEqual([{ ...command("drive", ["110"], { storage: "local-lvm" }), confirm: true }]);
  const reads = guestReads(w, 110);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(guestReads(w, 110)).toBe(reads + 1));
});

// SPECSFY: SPEC-0097 AC-023 US-003 FR-007
test("AC-023: pending changes are named by the labels of the screen, and Regenerar imagem opens the plan with them", async () => {
  const w = only(web({ pending: ["user", "network:net0", "sshKeys"] }));
  succeed(w, { hadPending: true });
  const ui = mount(VM, w);
  const section = await region(ui);
  section.getByText("Ainda não estão na imagem: Usuário, Rede de net0, Chaves públicas de SSH.");
  await click(section, "Regenerar imagem");
  const plan = await dialog(ui, "Regenerar imagem de web");
  await plan.findByText(/Entram na imagem: Usuário, Rede de net0, Chaves públicas de SSH\./);
  const reads = guestReads(w);
  await finish(plan, "A imagem foi refeita.");
  expect(runs(w)).toEqual([{ ...command("regenerate", ["100"]), confirm: true }]);
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0097 AC-023 US-003 FR-007
test("AC-023: without a pending change there is no notice, and the image can still be made again", async () => {
  const ui = mount(VM, linux());
  const section = await region(ui);
  expect(gone(section.queryByText(/Ainda não estão na imagem/))).toBe(true);
  await click(section, "Regenerar imagem");
  await (await dialog(ui, "Regenerar imagem de web")).findByText(/não informou mudança pendente/);
});

// SPECSFY: SPEC-0097 AC-023 US-003 FR-007
test("AC-023: Ver configuração shows the text of the user, with the password masked, and changes to the network and the metadata", async () => {
  const w = linux();
  const ui = mount(VM, w);
  await click(await region(ui), "Ver configuração");
  const view = await dialog(ui, "Configuração gerada de web");
  const text = await view.findByRole("region", { name: "Usuário" });
  expect(text.textContent).toContain("#cloud-config");
  expect(text.textContent).toContain("password: (oculta)");
  expect(text.tabIndex).toBe(0);
  fireEvent.click(view.getByRole("radio", { name: "Rede" }));
  expect((await view.findByRole("region", { name: "Rede" })).textContent).toContain("subnets:");
  fireEvent.click(view.getByRole("radio", { name: "Metadados" }));
  expect((await view.findByRole("region", { name: "Metadados" })).textContent).toContain("instance-id:");
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100/cloudinit-dump").map((call) => call.query.get("type"))).toEqual(["user", "network", "meta"]);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0097 AC-023 US-003 FR-007
test("AC-023: Remover unidade says which volume goes away and that the fields stay, without a text to type", async () => {
  const w = linux();
  succeed(w, { drive: null, destroyed: true });
  const ui = mount(VM, w);
  await click(await region(ui), "Remover unidade");
  const plan = await dialog(ui, "Remover unidade de web", "alertdialog");
  await plan.findByText(/O volume local-lvm:vm-100-cloudinit é apagado\. Os campos ficam guardados/);
  expect(gone(plan.queryByRole("textbox"))).toBe(true);
  const reads = guestReads(w);
  await finish(plan, "A unidade foi removida.", "Confirmar remoção");
  expect(runs(w)).toEqual([{ ...command("drive", ["100"], { remove: true }), confirm: true }]);
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

/* ------------------------------------------------------------------ AC-024 */

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001 NFR-002
test("AC-024: a container has no Cloud-init section", async () => {
  const ui = mount(CT, linux());
  await ui.findByRole("region", { name: "Discos" });
  expect(gone(ui.queryByRole("region", { name: "Cloud-init" }))).toBe(true);
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001 NFR-002
test("AC-024: a text that is not a public key turns the button off and the error tells the line, never the text", async () => {
  const w = linux();
  const form = await openForm(mount(VM, w));
  const keys = form.getByLabelText("Chaves públicas de SSH");
  type(keys, `${ANA}\nisto-nao-e-chave`);
  expect([keys.getAttribute("aria-invalid"), disabled(send(form))]).toEqual(["true", true]);
  expect(describedBy(keys)).toContain("Linha 2: isto não é uma chave pública.");
  expect(describedBy(keys)).not.toContain("isto-nao-e-chave");
  form.getByText("1 chave válida");
  type(keys, "-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----");
  expect(describedBy(keys)).toContain("Linha 1: isto é uma chave privada");
  expect(disabled(send(form))).toBe(true);
  type(keys, NEW);
  expect([keys.getAttribute("aria-invalid"), disabled(send(form))]).toEqual([null, false]);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001
test("AC-024: a user, an address, a gateway and a DNS that are not valid say so in the field and keep the button off", async () => {
  const form = await openForm(mount(VM, linux()));
  const card = within(form.getByRole("group", { name: "net0 em vmbr0" }));
  const cases: Array<[HTMLElement, string, string, RegExp]> = [
    [form.getByLabelText("Usuário"), "Ana Maria", "debian", /minúsculas/],
    [card.getByLabelText("Endereço IPv4"), "192.168.1.20", "192.168.1.20/24", /IPv4 com a máscara/],
    [card.getByLabelText("Endereço IPv4"), "192.168.1.20/4", "192.168.1.20/24", /IPv4 com a máscara/],
    [card.getByLabelText("Gateway IPv4"), "192.168.1", "192.168.1.1", /IPv4/],
    [form.getByLabelText("Servidores de nomes"), "1.1.1.1 dns", "1.1.1.1 9.9.9.9", /endereços IP/],
    [form.getByLabelText("Domínio de busca"), "casa lan", "casa.lan", /casa\.lan/],
  ];
  for (const [field, wrong, right, message] of cases) {
    type(field, wrong);
    fireEvent.blur(field);
    expect([wrong, field.getAttribute("aria-invalid"), disabled(send(form))]).toEqual([wrong, "true", true]);
    expect(describedBy(field)).toMatch(message);
    type(field, right);
    expect([right, field.getAttribute("aria-invalid")]).toEqual([right, null]);
  }
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001
test("AC-024: a refused plan shows the cause and the form comes back filled", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 4, message: 'vm 100 has no network card "net0"' } };
  const ui = mount(VM, w);
  let form = await openForm(ui);
  type(form.getByLabelText("Usuário"), "admin");
  fireEvent.click(send(form));
  const plan = await dialog(ui, "Cloud-init de web");
  await plan.findByText(/has no network card/);
  expect(gone(plan.queryByRole("button", { name: "Confirmar" }))).toBe(true);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  form = await dialog(ui, "Cloud-init de web");
  expect(valueOf(await form.findByLabelText("Usuário"))).toBe("admin");
  expect(disabled(send(form))).toBe(false);
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001
test("AC-024: a task that fails shows its message, and leaving the form reads the guest again", async () => {
  const w = linux();
  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, message: "The configuration was saved, but the image was not regenerated: timeout" } } };
  const ui = mount(VM, w);
  let form = await openForm(ui);
  type(form.getByLabelText("Usuário"), "admin");
  fireEvent.click(send(form));
  const plan = await dialog(ui, "Cloud-init de web");
  await click(plan, "Confirmar");
  await plan.findByText(/the image was not regenerated/, undefined, SLOW);
  fireEvent.click(plan.getByRole("button", { name: "Fechar" }));
  form = await dialog(ui, "Cloud-init de web");
  const reads = guestReads(w);
  await click(form, "Cancelar");
  await waitFor(() => expect(guestReads(w)).toBe(reads + 1));
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-002
test("AC-024: with a stored password the form only offers to take it out, and no field takes one", async () => {
  const w = only(web({ passwordSet: true }));
  const ui = mount(VM, w);
  expect(fact(await region(ui), "Senha")).toBe("definida");
  const form = await openForm(ui);
  form.getByText(/Há uma senha gravada/);
  expect(document.querySelectorAll('input[type="password"]').length).toBe(0);
  expect(form.getAllByRole("textbox").filter((field) => /senha/i.test((field as HTMLInputElement).labels?.[0]?.textContent ?? "")).length).toBe(0);
  const toggle = form.getByRole("switch", { name: "Tirar a senha" });
  expect(isOn(toggle)).toBe(false);
  fireEvent.click(toggle);
  fireEvent.click(send(form));
  await waitFor(() => expect(posts(w)).toEqual([{ ...command("set", ["100"], { "clear-password": true }), dry_run: true }]));
  reset();
  const other = await openForm(mount(VM, linux()));
  expect(gone(other.queryByRole("switch", { name: "Tirar a senha" }))).toBe(true);
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001
test("AC-024: without a storage for the drive the dialog explains and does not go on", async () => {
  const base = proxmoxCluster();
  const w = linux({ proxmox: proxmox({ ...base, storage: base.storage.map((entry) => (entry.node === "pve1" ? { ...entry, content: entry.content.filter((kind) => kind !== "images") } : entry)) }) });
  const ui = mount(BARE, w);
  await click(await region(ui), "Adicionar unidade");
  const form = await dialog(ui, "Adicionar unidade em nova");
  await form.findByText("Nenhum armazenamento para a unidade");
  expect([disabled(form.getByRole("button", { name: "Ver o plano" })), gone(form.queryByLabelText("Armazenamento"))]).toEqual([true, true]);
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001
test("AC-024: a configuration that cannot be read says why and is read again, and own files are pointed out", async () => {
  const w = only(web({ custom: "user=local:snippets/web.yml" }), { proxmoxDumpError: { status: 502, code: "timeout", details: { kind: "timeout" } } });
  const ui = mount(VM, w);
  const section = await region(ui);
  expect(fact(section, "Arquivos próprios")).toContain("local:snippets/web.yml");
  await click(section, "Ver configuração");
  const view = await dialog(ui, "Configuração gerada de web");
  view.getByText(/A VM usa arquivos próprios/);
  await view.findByText("Não foi possível ler a configuração.");
  view.getByText(/demorou demais para responder/);
  w.proxmoxDumpError = undefined;
  await click(view, "Tentar de novo");
  expect((await view.findByRole("region", { name: "Usuário" })).textContent).toContain("#cloud-config");
});

// SPECSFY: SPEC-0097 AC-024 US-003 FR-007 NFR-001
test("AC-024: a stored key that could not be read is announced as lost if the list changes, and a VM without a card says so", async () => {
  const sshKeys: CloudInit["sshKeys"] = [proxmoxCloudInit().sshKeys[0]!, { type: "unknown", comment: null, fingerprint: null, key: null }];
  const w = only(web({ sshKeys, networks: [], warning: "The pending changes of cloud-init could not be read (forbidden).", pending: null }));
  const ui = mount(VM, w);
  const section = await region(ui);
  section.getByText(/Não deu para ler as mudanças pendentes/);
  expect(fact(section, "Chaves públicas de SSH")).toContain("Chave que não deu para ler");
  const form = await openForm(ui);
  expect(valueOf(form.getByLabelText("Chaves públicas de SSH"))).toBe(ANA);
  form.getByText(/1 chave gravada sem leitura/);
  form.getByText(/Esta VM não tem placa de rede/);
  expect(disabled(send(form))).toBe(true);
});
