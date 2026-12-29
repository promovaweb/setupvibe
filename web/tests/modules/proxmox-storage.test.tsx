/** Defined storages on the web (spec 0100, US-003): the section, the detail, the forms, the password by its own routes and the removal. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxStoragePlans, proxmoxStorages, PVE_FINGERPRINT } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const SECRET = "Tr0c4-esta &+chave";
const ROUTE = "/api/v1/proxmox/casa/storages";

afterEach(reset);

type Scope = ReturnType<typeof within>;
type Storages = ReturnType<typeof proxmoxStorages>;
const linux = (overrides: Partial<World> = {}, storages: World["proxmoxStorages"] = { casa: proxmoxStorages() }) => world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxStorages: storages, ...overrides });
/** The sample with a change in one storage. */
const withRow = (name: string, extra: Partial<Storages["storages"][number]>): Storages => {
  const all = proxmoxStorages();
  return { ...all, storages: all.storages.map((row) => (row.name === name ? { ...row, ...extra } : row)) };
};
const at = (name: string) => `/proxmox/casa/storage/${encodeURIComponent(name)}`;

const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const lastPlan = (w: World) => posts(w).filter((body) => body.dry_run).at(-1);
const created = (w: World) => callsTo(w, "POST", ROUTE).map((call) => call.body);
const secrets = (w: World, name: string) => callsTo(w, "PUT", `${ROUTE}/${name}/secret`).map((call) => call.body);
const reads = (w: World) => callsTo(w, "GET", ROUTE).length;
const body = (action: string, name: string, options: Record<string, unknown> = {}) => ({ command: ["proxmox", "storage", action], args: [name], options: { connection: "casa", ...options } });
const plans = (w: World, command: string, extra: Record<string, unknown> = {}, name = "nas") => {
  w.ops.steps = [{ id: "proxmox-storage", description: "Step" }];
  w.ops.planPayload = { ...proxmoxStoragePlans(name)[`proxmox storage ${command}`], ...extra };
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
};

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const gone = (found: HTMLElement | null) => found === null;
const on = (control: HTMLElement) => control.getAttribute("aria-checked") === "true";
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";
const labels = (form: Scope) => [...form.getByRole("button", { name: /Ver o plano|Atualizar/ }).closest("dialog")!.querySelectorAll("form label[for]")].map((label) => label.textContent);

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Armazenamento" }, SLOW));
const grid = async (ui: Scope) => within(await (await section(ui)).findByRole("grid", { name: "Armazenamentos de casa" }, SLOW));
const row = (table: Scope, name: string) => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === `casa/${name}`)! as HTMLTableRowElement;
/** The open dialog with this title. */
const dialog = async (title: string) => {
  const open = () => [...document.querySelectorAll<HTMLElement>("dialog[open]")].find((entry) => entry.querySelector("h2")?.textContent === title);
  await waitFor(() => expect(open() !== undefined).toBe(true), SLOW);
  return within(open()!);
};
const click = async (scope: Scope, name: string) => {
  await scope.findByRole("button", { name }, SLOW);
  await waitFor(() => expect(disabled(scope.getByRole("button", { name }))).toBe(false), SLOW);
  fireEvent.click(scope.getByRole("button", { name }));
};
/** The item in its own page: the heading of it is the title. */
const detail = async (ui: Scope, name: string) => {
  await ui.findByRole("heading", { level: 1, name }, SLOW);
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const openCreate = async (ui: Scope, kind?: RegExp) => {
  await click(await section(ui), "Novo armazenamento");
  const form = await dialog("Novo armazenamento");
  if (kind) fireEvent.click(form.getByRole("radio", { name: kind }));
  return form;
};
const openEdit = async (ui: Scope, name: string) => {
  await click(await detail(ui, name), "Editar");
  return dialog(`Editar ${name}`);
};
const fillPbs = (form: Scope) => {
  type(form.getByLabelText("Nome"), "cofre2");
  type(form.getByLabelText("Servidor"), "192.0.2.9");
  type(form.getByLabelText("Datastore"), "casa");
  type(form.getByLabelText("Usuário"), "backup@pbs");
  type(form.getByLabelText("Senha"), SECRET);
};
/** The password is in none of the places it must stay out of. */
const nowhere = (w: World) => {
  expect(JSON.stringify(posts(w))).not.toContain(SECRET);
  expect(document.body.textContent).not.toContain(SECRET);
  expect([location.href, JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage })].some((text) => text.includes(SECRET))).toBe(false);
};

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0100 AC-018 US-003 FR-005
test("AC-018: the table has ID, type, contents, nodes, state and the summed use", async () => {
  const table = await grid(mount("/proxmox/casa/storage", linux()));
  expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["ID", "Tipo", "Conteúdos", "Nós", "Estado", "Uso"]);
  expect([...row(table, "local").cells].slice(0, 5).map((cell) => cell.textContent)).toEqual(["localsistema", "Pasta", "Backups, ISOs, Templates de container", "todos", "ligado"]);
  // Not shared: the two nodes are summed. Shared: it is the same space, counted once.
  expect(within(row(table, "local")).getByRole("meter", { name: "Uso somado de local" }).getAttribute("aria-valuenow")).toBe("21");
  expect(row(table, "cofre").textContent).toContain("Proxmox Backup Server");
  expect(row(table, "cofre").cells[5]!.textContent).toContain("900");
  expect(row(table, "local-lvm").cells[3]!.textContent).toBe("pve1");
});

// SPECSFY: SPEC-0100 AC-018 US-003 FR-005
test("AC-018: the marks and the states are words: system, shared, read only, off and inactive on a node", async () => {
  const ui = mount("/proxmox/casa/storage", linux());
  const table = await grid(ui);
  expect(row(table, "nas").textContent).toContain("compartilhado");
  expect(row(table, "ceph").textContent).toContain("somente leitura");
  expect(row(table, "ceph").textContent).toContain("rbd");
  expect(row(table, "publico").cells[4]!.textContent).toBe("inativo em pve3");
  expect(row(table, "usb").cells[4]!.textContent).toBe("desligado");
  // The use per node, which was here before, stays.
  (await section(ui)).getByRole("meter", { name: "Uso de local-lvm em pve1" });
});

// SPECSFY: SPEC-0100 AC-018 US-003 FR-005
test("AC-018: the whole row opens the detail, by mouse and by keyboard, with the fields, the use per node and who uses it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/storage", w);
  fireEvent.click(row(await grid(ui), "local-lvm").cells[2]!);
  const lvm = await detail(ui, "local-lvm");
  expect(location.pathname + location.search).toBe("/proxmox/casa/storage/local-lvm");
  expect([fact(lvm, "Grupo de volumes"), fact(lvm, "Thin pool")]).toEqual(["pve", "data"]);
  lvm.getByRole("meter", { name: "Uso de local-lvm em pve1" });
  await lvm.findByRole("link", { name: "web" }, SLOW);
  lvm.getByRole("link", { name: "banco" });
  expect(callsTo(w, "GET", `${ROUTE}/local-lvm`).length > 0).toBe(true);
  fireEvent.click(lvm.getByRole("link", { name: "Voltar" }));
  fireEvent.keyDown(row(await grid(ui), "nas"), { key: "Enter" });
  const nas = await detail(ui, "nas");
  expect([fact(nas, "Servidor"), fact(nas, "Exportação"), fact(nas, "Opções de montagem")]).toEqual(["192.0.2.5", "/volume1/pve", "vers=4.2"]);
  await waitFor(() => expect(gone(nas.queryByText("Backups", { selector: "dt" }))).toBe(false), SLOW);
  expect(fact(nas, "Backups")).toBe("12");
  expect(fact(nas, "Agendamentos")).toContain("backup-1a2b3c4d-5e6f");
});

// SPECSFY: SPEC-0100 AC-018 US-003 FR-005
test("AC-018: the detail says only whether there is a password and an encryption key", async () => {
  const ui = mount(at("cofre"), linux());
  const pbs = await detail(ui, "cofre");
  expect([fact(pbs, "Senha"), fact(pbs, "Chave de criptografia")]).toEqual(["senha definida", "definida"]);
  expect(fact(pbs, "Impressão digital")).toBe(PVE_FINGERPRINT);
  reset();
  const cifs = await detail(mount(at("publico"), linux()), "publico");
  expect(fact(cifs, "Senha")).toBe("sem senha");
  expect(gone(cifs.queryByText("Chave de criptografia"))).toBe(true);
  reset();
  const dir = await detail(mount(at("local"), linux()), "local");
  expect(gone(dir.queryByText("Senha"))).toBe(true);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: a new NFS shows the plan, is created on the confirmation and the list is read again", async () => {
  const w = linux();
  const form = await openCreate(mount("/proxmox/casa/storage", w), /^NFS/);
  type(form.getByLabelText("Nome"), "nas2");
  type(form.getByLabelText("Servidor"), "192.0.2.5");
  type(form.getByLabelText("Exportação"), "/volume1/iso");
  expect(on(form.getByRole("switch", { name: "Discos de VM" }))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "Discos de VM" }));
  fireEvent.click(form.getByRole("switch", { name: "ISOs" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Criar nas2");
  await plan.findByText("Como fica o armazenamento", undefined, SLOW);
  expect([fact(plan, "Tipo"), fact(plan, "Servidor"), fact(plan, "Conteúdos"), fact(plan, "Nós")]).toEqual(["NFS", "192.0.2.5", "ISOs", "todos"]);
  const sent = { name: "nas2", type: "nfs", content: ["iso"], server: "192.0.2.5", export: "/volume1/iso" };
  expect(created(w)).toEqual([{ ...sent, dry_run: true }]);
  plan.getByText(/setupvibe linux proxmox storage create nas2 .*--type nfs/);
  const before = reads(w);
  await click(plan, "Confirmar");
  await plan.findByText("O armazenamento nas2 foi criado.", undefined, SLOW);
  expect(created(w)).toEqual([{ ...sent, dry_run: true }, sent]);
  await click(plan, "Fechar");
  await waitFor(() => expect(reads(w) > before).toBe(true), SLOW);
});

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: a password goes only to the route of the storages, and its field is empty after the send", async () => {
  const w = linux();
  const form = await openCreate(mount("/proxmox/casa/storage", w), /^Proxmox Backup Server/);
  const field = form.getByLabelText("Senha") as HTMLInputElement;
  expect([field.type, field.autocomplete, field.value]).toEqual(["password", "new-password", ""]);
  fillPbs(form);
  await click(form, "Ver o plano");
  const plan = await dialog("Criar cofre2");
  await plan.findByText("Como fica o armazenamento", undefined, SLOW);
  expect(fact(plan, "Senha")).toBe("senha definida");
  plan.getByText(/--password-stdin/);
  nowhere(w);
  // Back to the form: the values stay and the password does not.
  await click(plan, "Cancelar");
  const again = await dialog("Novo armazenamento");
  expect([valueOf(again.getByLabelText("Nome")), valueOf(again.getByLabelText("Senha"))]).toEqual(["cofre2", ""]);
  expect(describedBy(again.getByLabelText("Senha"))).toContain("Digite a senha de novo");
  expect(disabled(again.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(again.getByLabelText("Senha"), SECRET);
  await click(again, "Ver o plano");
  const second = await dialog("Criar cofre2");
  await click(second, "Confirmar");
  await second.findByText("O armazenamento cofre2 foi criado.", undefined, SLOW);
  expect(created(w).map((sent) => [sent.password, sent.dry_run])).toEqual([[SECRET, true], [SECRET, true], [SECRET, undefined]]);
  expect(posts(w)).toEqual([]);
  nowhere(w);
});

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: a creation that fails after the plan shows the whole error and gives the form back without the password", async () => {
  const w = linux({ onStorageSecret: (call) => (call.body.dry_run ? undefined : { status: 502, code: "server_error", message: "create storage failed: 401 authentication failure" }) });
  const form = await openCreate(mount("/proxmox/casa/storage", w), /^Proxmox Backup Server/);
  fillPbs(form);
  await click(form, "Ver o plano");
  const plan = await dialog("Criar cofre2");
  await click(plan, "Confirmar");
  await plan.findByText("create storage failed: 401 authentication failure", undefined, SLOW);
  await click(plan, "Fechar");
  const again = await dialog("Novo armazenamento");
  expect([valueOf(again.getByLabelText("Servidor")), valueOf(again.getByLabelText("Senha"))]).toEqual(["192.0.2.9", ""]);
  nowhere(w);
});

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: an edit sends only what changed, with the emptied field as an empty value, and the plan shows both values", async () => {
  const w = linux();
  plans(w, "set", { changes: [{ field: "content", current: "backup, iso", next: "backup" }, { field: "mountOptions", current: "vers=4.2", next: null }, { field: "nodes", current: "every node", next: "pve1" }], warning: "2 ISOs in nas will no longer appear in Proxmox; the data stays where it is." });
  const form = await openEdit(mount(at("nas"), w), "nas");
  const send = form.getByRole("button", { name: "Atualizar" });
  expect(disabled(send)).toBe(true);
  // The fixed ones are only read.
  expect([gone(form.queryByLabelText("Servidor")), gone(form.queryByLabelText("Nome")), fact(form, "Exportação")]).toEqual([true, true, "/volume1/pve"]);
  fireEvent.click(form.getByRole("switch", { name: "ISOs" }));
  expect(disabled(send)).toBe(false);
  fireEvent.click(form.getByRole("switch", { name: "ISOs" }));
  expect(disabled(send)).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "ISOs" }));
  type(form.getByLabelText("Opções de montagem"), "");
  fireEvent.click(form.getByRole("switch", { name: "Todos os nós" }));
  expect(disabled(send)).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "pve1" }));
  fireEvent.click(send);
  const plan = await dialog("Alterar nas");
  const table = within(await plan.findByRole("table", undefined, SLOW));
  expect(table.getAllByRole("row").map((line) => [...(line as HTMLTableRowElement).cells].map((cell) => cell.textContent))).toEqual([["Campo", "Atual", "Novo"], ["Conteúdos", "Backups, ISOs", "Backups"], ["Opções de montagem", "vers=4.2", "vazio"], ["Nós", "todos", "pve1"]]);
  plan.getByText(/Deixam de aparecer no Proxmox.*2/);
  await click(plan, "Confirmar");
  await plan.findByText("O armazenamento nas foi alterado.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body("set", "nas", { content: "backup", nodes: "pve1", "mount-options": "" }), confirm: true }]);
  expect(secrets(w, "nas")).toEqual([]);
});

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: a new password alone goes to its route after a confirmation, and no operation is sent", async () => {
  const w = linux();
  const form = await openEdit(mount(at("cofre"), w), "cofre");
  const field = form.getByLabelText("Nova senha") as HTMLInputElement;
  expect([field.type, field.autocomplete, field.value]).toEqual(["password", "new-password", ""]);
  type(field, SECRET);
  await click(form, "Atualizar");
  const plan = await dialog("Alterar cofre");
  await plan.findByText(/A senha é trocada/, undefined, SLOW);
  expect(secrets(w, "cofre")).toEqual([]);
  await click(plan, "Confirmar");
  await plan.findByText("O armazenamento cofre foi alterado.", undefined, SLOW);
  expect([secrets(w, "cofre"), posts(w)]).toEqual([[{ password: SECRET }], []]);
  nowhere(w);
});

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: fields and password together: the operation has no password, which follows by its route; if that fails, it is told", async () => {
  const w = linux({ onStorageSecret: () => ({ status: 502, code: "server_error", message: "401 authentication failure" }) });
  plans(w, "set", { changes: [{ field: "namespace", current: "lab", next: "lab/web" }], warning: null }, "cofre");
  const ui = mount(at("cofre"), w);
  const form = await openEdit(ui, "cofre");
  type(form.getByLabelText("Namespace"), "lab/web");
  type(form.getByLabelText("Nova senha"), SECRET);
  await click(form, "Atualizar");
  const plan = await dialog("Alterar cofre");
  await plan.findByText(/A senha é trocada/, undefined, SLOW);
  await click(plan, "Confirmar");
  await plan.findByText(/Os campos foram salvos, mas a senha não foi trocada/, undefined, SLOW);
  plan.getByText(/401 authentication failure/);
  expect(runs(w)).toEqual([{ ...body("set", "cofre", { namespace: "lab/web" }), confirm: true }]);
  expect(secrets(w, "cofre")).toEqual([{ password: SECRET }]);
  nowhere(w);
  const before = reads(w);
  await click(plan, "Fechar");
  await waitFor(() => expect(reads(w) > before).toBe(true), SLOW);
});

// SPECSFY: SPEC-0100 AC-019 US-003 FR-005 NFR-002
test("AC-019: the plan of a removal says that only the definition goes, what stops showing and which job loses its place", async () => {
  const w = linux();
  plans(w, "remove");
  await click(await detail(mount(at("nas"), w), "nas"), "Remover");
  const plan = await dialog("Remover nas");
  await plan.findByText(/Só a definição sai do Proxmox. Os dados ficam onde estão/, undefined, SLOW);
  plan.getByText(/Deixam de aparecer no Proxmox.*Backups: 12/);
  plan.getByText(/backup-1a2b3c4d-5e6f/);
  await click(plan, "Confirmar remoção");
  await plan.findByText("A definição de nas foi removida.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body("remove", "nas"), confirm: true }]);
});

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: Remover is off on the storage of the system and on one that is only read, each with its reason", async () => {
  for (const [name, reason, edit] of [["local", /sistema/, false], ["ceph", /só é lido/, true]] as const) {
    const panel = await detail(mount(at(name), linux()), name);
    const remove = panel.getByRole("button", { name: "Remover" });
    expect([name, disabled(remove), disabled(panel.getByRole("button", { name: "Editar" }))]).toEqual([name, true, edit]);
    expect(describedBy(remove)).toMatch(reason);
    reset();
  }
  // The one of the system is neither turned off nor limited to some nodes.
  const form = await openEdit(mount(at("local"), linux()), "local");
  const state = form.getByRole("switch", { name: "Ligado" });
  expect([disabled(state), gone(form.queryByRole("switch", { name: "Todos os nós" }))]).toEqual([true, true]);
  expect(describedBy(state)).toMatch(/sistema/);
});

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: a removal refused by disks of machines shows the machines and has nothing to confirm", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 2, message: "local-lvm is not removed: these machines have disks in it: vm 100 (web), lxc 101 (banco). Move or remove their disks first." } };
  await click(await detail(mount(at("local-lvm"), w), "local-lvm"), "Remover");
  const plan = await dialog("Remover local-lvm");
  await plan.findByText(/máquinas têm discos em local-lvm/, undefined, SLOW);
  expect(plan.getAllByRole("listitem").map((item: HTMLElement) => item.textContent)).toEqual(["web (100)", "banco (101)"]);
  expect(gone(plan.queryByRole("button", { name: "Confirmar remoção" }))).toBe(true);
});

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: turning off one that machines in use have waits for the toggle, which sends force", async () => {
  const w = linux();
  plans(w, "set", { changes: [{ field: "enabled", current: "yes", next: "no" }], needsForce: true, warning: "Machines that are on have disks in local-lvm: vm 100 (web). Without it they do not start again, and are not backed up, migrated or given snapshots." }, "local-lvm");
  const form = await openEdit(mount(at("local-lvm"), w), "local-lvm");
  fireEvent.click(form.getByRole("switch", { name: "Ligado" }));
  await click(form, "Atualizar");
  const plan = await dialog("Alterar local-lvm");
  const toggle = await plan.findByRole("switch", { name: "Sei que as máquinas ligadas perdem o disco" }, SLOW);
  plan.getByText(/web \(100\)/);
  expect(disabled(plan.getByRole("button", { name: "Confirmar" }))).toBe(true);
  fireEvent.click(toggle);
  await click(plan, "Confirmar");
  await plan.findByText("O armazenamento local-lvm foi alterado.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body("set", "local-lvm", { disable: true, force: true }), confirm: true }]);
});

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: the form has only the fields and the contents of the chosen type", async () => {
  const form = await openCreate(mount("/proxmox/casa/storage", linux()));
  expect(form.getAllByRole("radio").length).toBe(7);
  const contents = () => within(form.getByRole("group", { name: "Conteúdos" })).getAllByRole("switch").map((toggle: HTMLElement) => toggle.getAttribute("aria-label"));
  const own: Array<[RegExp, string[], number, boolean]> = [
    [/^Pasta/, ["Caminho"], 8, false],
    [/^NFS/, ["Servidor", "Exportação", "Opções de montagem"], 7, false],
    [/^CIFS/, ["Servidor", "Compartilhamento", "Usuário", "Senha", "Domínio", "Versão do SMB", "Opções de montagem"], 7, false],
    [/^Proxmox Backup Server/, ["Servidor", "Datastore", "Usuário", "Senha", "Namespace", "Impressão digital", "Retenção"], 2, false],
    [/^LVM ?Discos/, ["Grupo de volumes"], 2, true],
    [/^LVM thin/, ["Grupo de volumes", "Thin pool"], 2, true],
    [/^ZFS/, ["Pool"], 2, true],
  ];
  for (const [kind, fields, count, exists] of own) {
    fireEvent.click(form.getByRole("radio", { name: kind }));
    expect([String(kind), labels(form).filter((label) => !["Nome", "Todos os nós", "Ligado"].includes(label!))]).toEqual([String(kind), fields]);
    expect([String(kind), contents().length, gone(form.queryByText(/precisam? existir no nó/)) === !exists]).toEqual([String(kind), count, true]);
  }
});

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: a wrong value says so on its field, and so does what the service refuses", async () => {
  const w = linux({ onStorageSecret: () => ({ status: 422, code: "invalid_field", message: "This connection is local, and pvesh only takes it as an argument.", details: { field: "password" } }) });
  const form = await openCreate(mount("/proxmox/casa/storage", w), /^Proxmox Backup Server/);
  const leave = (label: string, value: string) => {
    const field = form.getByLabelText(label);
    type(field, value);
    fireEvent.blur(field);
    return describedBy(field);
  };
  expect(leave("Nome", "nas")).toContain("já existe");
  expect(leave("Nome", "9x")).toContain("letra");
  expect(leave("Servidor", "http:/x")).toContain("sem o protocolo");
  expect(leave("Usuário", "backup")).toContain("usuario@realm");
  expect(leave("Impressão digital", "AA:BB")).toContain("32 pares");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(form.getByLabelText("Impressão digital"), "");
  fillPbs(form);
  await click(form, "Ver o plano");
  await waitFor(() => expect(created(w).length).toBe(1), SLOW);
  const again = await dialog("Novo armazenamento");
  const field = again.getByLabelText("Senha");
  expect([field.getAttribute("aria-invalid"), valueOf(field)]).toEqual(["true", ""]);
  expect(describedBy(field)).toContain("This connection is local");
  reset();
  // The mount options are stored with the operation: a password in them never leaves the form.
  const other = linux();
  const edit = await openEdit(mount(at("nas"), other), "nas");
  type(edit.getByLabelText("Opções de montagem"), "vers=3,password=abc");
  fireEvent.blur(edit.getByLabelText("Opções de montagem"));
  expect(describedBy(edit.getByLabelText("Opções de montagem"))).toContain("senha");
  expect([disabled(edit.getByRole("button", { name: "Atualizar" })), posts(other).length]).toEqual([true, 0]);
});

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: the section treats a failed read, a lack of permission, an empty list and an offline node", async () => {
  const w = linux({}, { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } });
  const ui = mount("/proxmox/casa/storage", w);
  await (await section(ui)).findByText("O servidor demorou demais para responder.", undefined, SLOW);
  // The use per node comes with the page and stays.
  (await section(ui)).getByRole("meter", { name: "Uso de local-lvm em pve1" });
  w.proxmoxStorages = { casa: { status: 403, code: "forbidden", details: { kind: "forbidden" } } };
  await click(await section(ui), "Tentar de novo");
  const denied = await (await section(ui)).findByText(/Datastore\.Audit/, undefined, SLOW);
  expect(denied.textContent).toContain("Datastore.Allocate");
  w.proxmoxStorages = { casa: proxmoxStorages({ storages: [] }) };
  await click(await section(ui), "Tentar de novo");
  await (await section(ui)).findByText("Nenhum armazenamento definido", undefined, SLOW);
  reset();
  const offline = mount("/proxmox/casa/storage", linux());
  await grid(offline);
  (await section(offline)).getByText(/Sem leitura.*pve2/);
});

// SPECSFY: SPEC-0100 AC-020 US-003 FR-005 NFR-001 NFR-003
test("AC-020: who uses it that cannot be read offers another try, and a plan that changes nothing has nothing to confirm", async () => {
  const w = linux({ proxmoxStorageUse: { nas: { status: 502, code: "timeout" } } }, { casa: withRow("nas", { enabled: false, usage: [] }) });
  const ui = mount(at("nas"), w);
  const panel = await detail(ui, "nas");
  await panel.findByText("Não foi possível ler quem usa este armazenamento.", undefined, SLOW);
  w.proxmoxStorageUse = {};
  await click(panel, "Tentar de novo");
  await panel.findByText("Agendamentos", { selector: "dt" }, SLOW);
  plans(w, "set", { changes: [], warning: null });
  const form = await openEdit(ui, "nas");
  fireEvent.click(form.getByRole("switch", { name: "Ligado" }));
  await click(form, "Atualizar");
  const plan = await dialog("Alterar nas");
  await plan.findByText(/Nada a mudar/, undefined, SLOW);
  expect(gone(plan.queryByRole("button", { name: "Confirmar" }))).toBe(true);
});
