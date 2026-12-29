/** Network of the nodes on the web (spec 0099, US-003): the section, the detail, the forms, the removal and the pending changes. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxConnection, proxmoxInterface, proxmoxNetwork, PVE_DIGEST, PVE_PENDING } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const NEW_DIGEST = "ab12".repeat(16);

afterEach(reset);

type Network = ReturnType<typeof proxmoxNetwork>;
type Row = Network["interfaces"][number];
type Scope = ReturnType<typeof within>;
const linux = (overrides: Partial<World> = {}, network: World["proxmoxNetwork"] = { casa: proxmoxNetwork() }) => world({ edition: "linux", proxmox: proxmox(proxmoxCluster()), proxmoxNetwork: network, ...overrides });
/** The sample with a change in one interface. */
const withRow = (node: string, name: string, extra: Partial<Row>): Network => {
  const all = proxmoxNetwork();
  return { ...all, interfaces: all.interfaces.map((row) => (row.node === node && row.name === name ? { ...row, ...extra } : row)) };
};
const at = (node: string, name: string) => `/proxmox/casa/network/${node}/${encodeURIComponent(name)}`;

const posts = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => posts(w).filter((body) => body.confirm).map(({ plan_id: _id, ...sent }) => sent);
const lastPlan = (w: World) => posts(w).filter((body) => body.dry_run).at(-1);
const reads = (w: World) => callsTo(w, "GET", "/api/v1/proxmox/casa/network").length;
const body = (action: string, args: string[], options: Record<string, unknown>) => ({ command: ["proxmox", "network", action], args, options: { connection: "casa", ...options } });
const steps = (id: string) => [{ id: `proxmox-network-${id}`, description: `Step of ${id}` }];
const succeed = (w: World, data: Record<string, unknown> = {}) => {
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, pending: true, ...data } } };
};
const failWith = (w: World, message: string) => {
  w.ops.outcome = { status: "failed", exit_code: 2, result: { ok: false, error: { code: 2, message } } };
};

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const gone = (found: HTMLElement | null) => found === null;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map((option) => option.value).filter(Boolean);
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Rede" }, SLOW));
const grid = async (ui: Scope, node: string) => within(await (await section(ui)).findByRole("grid", { name: `Interfaces de ${node}` }, SLOW));
/** The marks of the interface are in the name of its link. */
const row = (table: Scope, name: string) => table.getAllByRole("link").find((link: HTMLElement) => (link.textContent ?? "").replace(/(gerência|pendente|somente leitura)+$/, "") === name)!.closest("tr")!;
/** The open dialog with this title. */
const dialog = async (title: string) => {
  const open = () => [...document.querySelectorAll<HTMLElement>("dialog[open]")].find((entry) => entry.querySelector("h2")?.textContent === title);
  await waitFor(() => expect(open() !== undefined).toBe(true), SLOW);
  return within(open()!);
};
const click = async (scope: Scope, name: string) => {
  await waitFor(() => expect(disabled(scope.getByRole("button", { name }))).toBe(false), SLOW);
  fireEvent.click(scope.getByRole("button", { name }));
};
/** The item in its own page: the heading of it is the title. */
const detail = async (ui: Scope, name: string) => {
  await ui.findByRole("heading", { level: 1, name }, SLOW);
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const openCreate = async (ui: Scope) => {
  await click(await section(ui), "Nova interface");
  return dialog("Nova interface");
};
const openEdit = async (ui: Scope, name: string) => {
  await click(await detail(ui, name), "Editar");
  return dialog(`Editar ${name}`);
};

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0099 AC-018 US-003 FR-006
test("AC-018: one table per online node, with ID, type, state, address, ports and start", async () => {
  const ui = mount("/proxmox/casa/network", linux());
  const pve1 = await grid(ui, "pve1");
  expect(pve1.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["ID", "Tipo", "Estado", "Endereço", "Portas ou membros", "Sobe no boot"]);
  expect([...row(pve1, "vmbr0").cells].map((cell) => cell.textContent)).toEqual(["vmbr0gerência", "Bridge", "ativa", "192.168.1.10/24", "eno1", "sim"]);
  const vlan = row(pve1, "vmbr0.20").textContent ?? "";
  for (const part of ["VLAN", "10.0.20.2/24", "2001:db8:20::2/64"]) expect(vlan).toContain(part);
  expect(row(pve1, "bond0").textContent).toContain("eno2, eno3");
  expect(row(pve1, "eno4").textContent).toContain("inativa");
  const pve3 = await grid(ui, "pve3");
  expect(row(pve3, "eno2").textContent).toContain("DHCP");
  // The offline node is named and has no table.
  const all = await section(ui);
  all.getByText(/Sem leitura.*pve2/);
  expect(gone(all.queryByRole("grid", { name: "Interfaces de pve2" }))).toBe(true);
});

// SPECSFY: SPEC-0099 AC-018 US-003 FR-006
test("AC-018: the management interface, the pending one and the one that is only read carry their marks", async () => {
  const pve1 = await grid(mount("/proxmox/casa/network", linux()), "pve1");
  expect(row(pve1, "vmbr0").textContent).toContain("gerência");
  expect(row(pve1, "vmbr1").textContent).toContain("pendente");
  expect(row(pve1, "vmbr1").textContent).not.toContain("gerência");
  expect(row(pve1, "ovsbr0").textContent).toContain("somente leitura");
  expect(row(pve1, "ovsbr0").textContent).toContain("OVSBridge");
});

// SPECSFY: SPEC-0099 AC-018 US-003 FR-006
test("AC-018: the whole row opens the detail, by mouse and by keyboard, with the fields and who uses it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/network", w);
  const pve1 = await grid(ui, "pve1");
  fireEvent.click(row(pve1, "vmbr1").cells[3]!);
  const vmbr1 = await detail(ui, "vmbr1");
  expect(location.pathname + location.search).toBe("/proxmox/casa/network/pve1/vmbr1");
  expect(fact(vmbr1, "Portas")).toBe("bond0");
  expect(fact(vmbr1, "MTU")).toBe("9000");
  expect(fact(vmbr1, "Comentário")).toBe("Rede interna");
  await vmbr1.findByRole("link", { name: "web" }, SLOW);
  vmbr1.getByRole("link", { name: "banco" });
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/network/vmbr1")[0]!.query.get("node")).toBe("pve1");
  fireEvent.click(vmbr1.getByRole("link", { name: "Voltar" }));
  fireEvent.keyDown(row(await grid(ui, "pve1"), "bond0"), { key: "Enter" });
  const bond = await detail(ui, "bond0");
  expect(fact(bond, "Modo")).toBe("active-backup");
  expect(fact(bond, "Primária")).toBe("eno2");
  await waitFor(() => expect(fact(bond, "Faz parte de")).toBe("vmbr1"), SLOW);
});

// SPECSFY: SPEC-0099 AC-018 US-003 FR-006
test("AC-018: the detail of the management interface explains the mark, and its VLANs and gateway show", async () => {
  const vmbr0 = await detail(mount(at("pve1", "vmbr0"), linux()), "vmbr0");
  vmbr0.getByText(/O nó pve1 é alcançado por esta interface/);
  expect(fact(vmbr0, "Gateway")).toBe("192.168.1.1");
  await waitFor(() => expect(fact(vmbr0, "VLANs sobre ela")).toBe("vmbr0.20"), SLOW);
});

// SPECSFY: SPEC-0099 AC-018 US-003 FR-006
test("AC-018: a read that failed offers another try, and a lack of permission names the role", async () => {
  const w = linux({}, { casa: { status: 502, code: "timeout", details: { kind: "timeout" } } });
  const ui = mount("/proxmox/casa/network", w);
  await (await section(ui)).findByText("O servidor demorou demais para responder.", undefined, SLOW);
  w.proxmoxNetwork = { casa: { status: 403, code: "forbidden", details: { kind: "forbidden" } } };
  await click(await section(ui), "Tentar de novo");
  await (await section(ui)).findByText(/PVEAuditor/, undefined, SLOW);
  w.proxmoxNetwork = { casa: proxmoxNetwork() };
  await click(await section(ui), "Tentar de novo");
  await grid(ui, "pve1");
});

// SPECSFY: SPEC-0099 AC-018 US-003 FR-006
test("AC-018: a node without an interface says so, and one without a bridge tells that the token may not see them", async () => {
  const all = proxmoxNetwork();
  const ui = mount("/proxmox/casa/network", linux({}, { casa: { ...all, interfaces: all.interfaces.filter((entry) => entry.node === "pve1" && entry.type === "eth") } }));
  const network = await section(ui);
  await network.findByText("Nenhuma interface em pve3", undefined, SLOW);
  expect(network.getAllByText(/SDN\.Audit/).length).toBe(2);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: a new bridge has the next free name, takes free ports and goes through the plan", async () => {
  const w = linux();
  w.ops.steps = steps("create");
  w.ops.planPayload = { type: "bridge", name: "vmbr2", values: [{ field: "ports", value: "eno4" }, { field: "autostart", value: "yes" }], warning: null, touchesManagement: false };
  succeed(w);
  const ui = mount("/proxmox/casa/network", w);
  const form = await openCreate(ui);
  expect(valueOf(form.getByLabelText("Nome"))).toBe("vmbr2");
  // In another bridge or bond, only read, or another bridge: not offered.
  expect(within(form.getByRole("group", { name: "Portas" })).getAllByRole("switch").map((toggle: HTMLElement) => toggle.getAttribute("aria-label"))).toEqual(["eno4", "eno5"]);
  fireEvent.click(form.getByRole("switch", { name: "eno4" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Criar vmbr2");
  await plan.findByText(/fica pendente/, undefined, SLOW);
  expect(fact(plan, "Portas")).toBe("eno4");
  expect(fact(plan, "Sobe no boot")).toBe("sim");
  const before = reads(w);
  await click(plan, "Confirmar");
  await plan.findByText("A interface vmbr2 foi salva.", undefined, SLOW);
  plan.getByText(/só entra em uso depois de aplicada/);
  expect(runs(w)).toEqual([{ ...body("create", [], { node: "pve1", type: "bridge", name: "vmbr2", ports: "eno4" }), confirm: true }]);
  await click(plan, "Fechar");
  await waitFor(() => expect(reads(w) > before).toBe(true), SLOW);
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: a VLAN takes its name from the interface and the number, and a number out of range is refused", async () => {
  const w = linux();
  w.ops.steps = steps("create");
  const form = await openCreate(mount("/proxmox/casa/network", w));
  fireEvent.click(form.getByRole("radio", { name: /^VLAN/ }));
  type(form.getByLabelText("Interface de base"), "vmbr1");
  const number = form.getByLabelText("Número da VLAN");
  type(number, "4095");
  fireEvent.blur(number);
  expect(describedBy(number)).toContain("1 a 4094");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(number, "30");
  form.getByText("vmbr1.30");
  type(form.getByLabelText("Endereço IPv4"), "10.0.30.1/24");
  await click(form, "Ver o plano");
  await dialog("Criar vmbr1.30");
  expect(lastPlan(w)).toEqual({ ...body("create", [], { node: "pve1", type: "vlan", name: "vmbr1.30", address: "10.0.30.1/24" }), dry_run: true });
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: a bond asks two members, and the primary only in the mode that has one", async () => {
  const w = linux();
  w.ops.steps = steps("create");
  const form = await openCreate(mount("/proxmox/casa/network", w));
  fireEvent.click(form.getByRole("radio", { name: /^Bond/ }));
  expect(valueOf(form.getByLabelText("Nome"))).toBe("bond1");
  expect(gone(form.queryByLabelText("Primária"))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "eno4" }));
  expect(describedBy(form.getByRole("group", { name: "Membros" }))).toContain("pelo menos dois");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "eno5" }));
  expect(optionsOf(form.getByLabelText("Modo")).length).toBe(7);
  type(form.getByLabelText("Modo"), "active-backup");
  expect(optionsOf(form.getByLabelText("Primária"))).toEqual(["eno4", "eno5"]);
  type(form.getByLabelText("Primária"), "eno5");
  fireEvent.click(form.getByRole("switch", { name: "Subir no boot" }));
  await click(form, "Ver o plano");
  await dialog("Criar bond1");
  expect(lastPlan(w)).toEqual({ ...body("create", [], { node: "pve1", type: "bond", name: "bond1", members: "eno4,eno5", "bond-mode": "active-backup", "bond-primary": "eno5", "no-autostart": true }), dry_run: true });
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: an address, a gateway and an MTU that are wrong say so on their field, and the node is only asked when there is more than one", async () => {
  const form = await openCreate(mount("/proxmox/casa/network", linux()));
  expect(optionsOf(form.getByLabelText("Nó"))).toEqual(["pve1", "pve3"]);
  const leave = (label: string, value: string) => {
    const field = form.getByLabelText(label);
    type(field, value);
    fireEvent.blur(field);
    return describedBy(field);
  };
  expect(leave("Endereço IPv4", "10.0.1.1")).toContain("máscara");
  expect(leave("Endereço IPv4", "10.0.1.1/24")).not.toContain("máscara");
  expect(leave("Gateway IPv4", "10.0.1.254")).toContain("vmbr0");
  expect(leave("Gateway IPv6", "fd00::1")).toContain("endereço");
  expect(leave("MTU", "900")).toContain("1280");
  expect(leave("Nome", "vmbr0")).toContain("já existe");
  reset();
  const all = proxmoxNetwork();
  const one = await openCreate(mount("/proxmox/casa/network", linux({ proxmox: proxmox(proxmoxConnection()) }, { casa: { ...all, nodes: all.nodes.slice(0, 1) } })));
  expect(gone(one.queryByLabelText("Nó"))).toBe(true);
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: editing sends only what changed, and the plan shows the present and the new value", async () => {
  const w = linux();
  w.ops.steps = steps("set");
  w.ops.planPayload = { type: "bridge", name: "vmbr1", changes: [{ field: "comment", current: "Rede interna", next: "Laboratório" }, { field: "mtu", current: "9000", next: null }], warning: null, touchesManagement: false };
  succeed(w);
  const form = await openEdit(mount(at("pve1", "vmbr1"), w), "vmbr1");
  const send = form.getByRole("button", { name: "Atualizar" });
  expect(disabled(send)).toBe(true);
  expect([gone(form.queryByLabelText("Nome")), gone(form.queryByLabelText("Nó"))]).toEqual([true, true]);
  type(form.getByLabelText("Comentário"), "Laboratório");
  expect(disabled(send)).toBe(false);
  type(form.getByLabelText("Comentário"), "Rede interna");
  expect(disabled(send)).toBe(true);
  type(form.getByLabelText("Comentário"), "Laboratório");
  type(form.getByLabelText("MTU"), "");
  fireEvent.click(send);
  const plan = await dialog("Alterar vmbr1");
  const table = within(await plan.findByRole("table", undefined, SLOW));
  expect(table.getAllByRole("row").map((line) => [...(line as HTMLTableRowElement).cells].map((cell) => cell.textContent))).toEqual([["Campo", "Atual", "Novo"], ["Comentário", "Rede interna", "Laboratório"], ["MTU", "9000", "vazio"]]);
  await click(plan, "Confirmar");
  await plan.findByText("A mudança de vmbr1 foi salva.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body("set", ["vmbr1"], { node: "pve1", comment: "Laboratório", mtu: "" }), confirm: true }]);
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: a physical interface only takes the comment, the MTU and the start, and one by DHCP asks a fixed address", async () => {
  const w = linux();
  const form = await openEdit(mount(at("pve1", "eno4"), w), "eno4");
  expect(gone(form.queryByLabelText("Endereço IPv4"))).toBe(true);
  form.getByLabelText("MTU");
  fireEvent.click(form.getByRole("switch", { name: "Subir no boot" }));
  await click(form, "Atualizar");
  await dialog("Alterar eno4");
  expect(lastPlan(w)).toEqual({ ...body("set", ["eno4"], { node: "pve1", autostart: true }), dry_run: true });
  reset();
  const other = linux();
  const dhcp = await openEdit(mount(at("pve3", "vmbr9"), other), "vmbr9");
  dhcp.getByText(/pede um endereço fixo/);
  type(dhcp.getByLabelText("Comentário"), "Laboratório");
  expect(disabled(dhcp.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(dhcp.getByLabelText("Endereço IPv4"), "10.0.9.1/24");
  await click(dhcp, "Atualizar");
  await dialog("Alterar vmbr9");
  expect(lastPlan(other)).toEqual({ ...body("set", ["vmbr9"], { node: "pve3", address: "10.0.9.1/24", comment: "Laboratório" }), dry_run: true });
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: editing the management interface asks one more confirmation, which goes with the request", async () => {
  const w = linux();
  const form = await openEdit(mount(at("pve1", "vmbr0"), w), "vmbr0");
  type(form.getByLabelText("Comentário"), "Gerência");
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  fireEvent.click(form.getByRole("switch", { name: "Sei que o nó pode ficar inalcançável" }));
  await click(form, "Atualizar");
  await dialog("Alterar vmbr0");
  expect(lastPlan(w)).toEqual({ ...body("set", ["vmbr0"], { node: "pve1", comment: "Gerência", "allow-management": true }), dry_run: true });
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: the plan of a removal tells what the interface has and which machines lose the network", async () => {
  const w = linux();
  const target = proxmoxNetwork().interfaces.find((entry) => entry.node === "pve1" && entry.name === "vmbr1")!;
  const { usedBy, ...own } = proxmoxInterface(target).interface;
  w.ops.steps = steps("remove");
  w.ops.planPayload = { name: "vmbr1", interface: own, usedBy, warning: "Without network on this bridge: vm 100 (web).", touchesManagement: false };
  succeed(w);
  await click(await detail(mount(at("pve1", "vmbr1"), w), "vmbr1"), "Remover");
  const plan = await dialog("Remover vmbr1");
  await plan.findByText(/Ficam sem rede.*web \(100\), banco \(101\)/, undefined, SLOW);
  expect(fact(plan, "Endereço")).toBe("10.0.2.1/24");
  await click(plan, "Confirmar remoção");
  await plan.findByText("A remoção de vmbr1 foi salva.", undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body("remove", ["vmbr1"], { node: "pve1" }), confirm: true }]);
});

// SPECSFY: SPEC-0099 AC-019 US-003 FR-006
test("AC-019: a refused plan shows why and gives the form back with its values; a plan that changes nothing has nothing to confirm", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 2, message: "The interface vmbr2 already exists on node pve1" } };
  const ui = mount("/proxmox/casa/network", w);
  const form = await openCreate(ui);
  type(form.getByLabelText("Comentário"), "Laboratório");
  await click(form, "Ver o plano");
  const refused = await dialog("Criar vmbr2");
  await refused.findByText(/already exists/, undefined, SLOW);
  await click(refused, "Fechar");
  expect(valueOf((await dialog("Nova interface")).getByLabelText("Comentário"))).toBe("Laboratório");
  reset();
  const same = linux();
  same.ops.planPayload = { type: "bridge", name: "vmbr1", changes: [], warning: null, touchesManagement: false };
  const edit = await openEdit(mount(at("pve1", "vmbr1"), same), "vmbr1");
  type(edit.getByLabelText("Comentário"), "Laboratório");
  await click(edit, "Atualizar");
  const plan = await dialog("Alterar vmbr1");
  await plan.findByText(/Nada a mudar/, undefined, SLOW);
  expect(gone(plan.queryByRole("button", { name: "Confirmar" }))).toBe(true);
});

/* ------------------------------------------------------------------ AC-020 */

const pendingPlan = (extra: Record<string, unknown> = {}) => ({ node: "pve1", pending: PVE_PENDING, pendingDigest: PVE_DIGEST, touchesManagement: false, warning: null, ...extra });

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: the pending changes show over the table, in a region the keyboard reaches; the other node has none", async () => {
  const ui = mount("/proxmox/casa/network", linux());
  await grid(ui, "pve1");
  const network = await section(ui);
  const difference = network.getByRole("region", { name: "Mudanças pendentes de pve1" });
  expect(difference.tabIndex).toBe(0);
  expect(difference.textContent).toContain("+\taddress 10.0.2.1/24");
  network.getByRole("button", { name: "Aplicar" });
  network.getByRole("button", { name: "Descartar" });
  network.getByText("Sem mudanças pendentes.");
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: applying confirms the plan that carries the digest of the difference, follows the task and reads again", async () => {
  const w = linux();
  w.ops.steps = steps("apply");
  w.ops.planPayload = pendingPlan();
  w.ops.hold = true;
  succeed(w, { upid: "UPID:pve1:0001:srvreload", exitStatus: "OK", network: { node: "pve1", pending: null, pendingKnown: true, management: ["vmbr0"] } });
  const ui = mount("/proxmox/casa/network", w);
  await click(await section(ui), "Aplicar");
  const plan = await dialog("Aplicar mudanças de pve1");
  await plan.findByText(/A rede de pve1 é recarregada/, undefined, SLOW);
  expect(plan.getByRole("region", { name: "Mudanças pendentes de pve1" }).textContent).toContain("bridge-ports bond0");
  await click(plan, "Confirmar");
  await plan.findByText("Em execução", undefined, SLOW);
  const before = reads(w);
  w.ops.hold = false;
  await plan.findByText("As mudanças de pve1 foram aplicadas.", undefined, SLOW);
  plan.getByText("UPID:pve1:0001:srvreload");
  const first = body("apply", [], { node: "pve1" });
  const second = body("apply", [], { node: "pve1", expect: PVE_DIGEST });
  expect(posts(w)).toEqual([{ ...first, dry_run: true }, { ...second, dry_run: true }, { ...second, confirm: true, plan_id: "plan-2" }]);
  await click(plan, "Fechar");
  await waitFor(() => expect(reads(w) > before).toBe(true), SLOW);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: changes that touch the management wait for the extra confirmation, in the plan and in the run", async () => {
  const w = linux();
  w.ops.steps = steps("apply");
  w.ops.planPayload = pendingPlan({ touchesManagement: true });
  succeed(w, { upid: "UPID:pve1:0001:srvreload", exitStatus: "OK", network: null });
  await click(await section(mount("/proxmox/casa/network", w)), "Aplicar");
  const plan = await dialog("Aplicar mudanças de pve1");
  const toggle = await plan.findByRole("switch", { name: "Sei que o nó pode ficar inalcançável" }, SLOW);
  expect(disabled(plan.getByRole("button", { name: "Confirmar" }))).toBe(true);
  fireEvent.click(toggle);
  await click(plan, "Confirmar");
  await plan.findByText(/não foi possível ler a rede depois/i, undefined, SLOW);
  expect(runs(w)).toEqual([{ ...body("apply", [], { node: "pve1", expect: PVE_DIGEST, "allow-management": true }), confirm: true }]);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: a difference that changed since the plan runs nothing, says why and is read again", async () => {
  const w = linux();
  w.ops.steps = steps("revert");
  w.ops.planPayload = pendingPlan();
  failWith(w, "The pending changes of node pve1 changed since the plan, so nothing was sent. Read the plan again, with --dry-run, before going on.");
  await click(await section(mount("/proxmox/casa/network", w)), "Descartar");
  const plan = await dialog("Descartar mudanças de pve1");
  await click(plan, "Confirmar");
  await plan.findByText(/mudaram desde o plano/, undefined, SLOW);
  w.ops.planPayload = pendingPlan({ pending: "+auto vmbr7", pendingDigest: NEW_DIGEST });
  succeed(w);
  await click(plan, "Ler de novo");
  const again = await dialog("Descartar mudanças de pve1");
  await again.findByText(/auto vmbr7/, undefined, SLOW);
  await click(again, "Confirmar");
  await again.findByText("As mudanças pendentes de pve1 foram descartadas.", undefined, SLOW);
  expect(runs(w).map((sent) => sent.options.expect)).toEqual([PVE_DIGEST, NEW_DIGEST]);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: a difference that changed between the two plans cannot be confirmed", async () => {
  const w = linux();
  w.ops.steps = steps("apply");
  w.ops.planPayload = (sent) => pendingPlan(sent.options.expect ? { pending: "+auto vmbr7", pendingDigest: NEW_DIGEST } : {});
  await click(await section(mount("/proxmox/casa/network", w)), "Aplicar");
  const plan = await dialog("Aplicar mudanças de pve1");
  await plan.findByText(/mudaram desde o plano/, undefined, SLOW);
  expect(gone(plan.queryByRole("button", { name: "Confirmar" }))).toBe(true);
  plan.getByRole("button", { name: "Ler de novo" });
  expect(runs(w)).toEqual([]);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: a task that failed shows its message, and a plan without changes any more has nothing to confirm", async () => {
  const w = linux();
  w.ops.steps = steps("apply");
  w.ops.planPayload = pendingPlan();
  failWith(w, "The task ended with: ifreload failed");
  const ui = mount("/proxmox/casa/network", w);
  await click(await section(ui), "Aplicar");
  const plan = await dialog("Aplicar mudanças de pve1");
  await click(plan, "Confirmar");
  await plan.findByText(/ifreload failed/, undefined, SLOW);
  w.ops.steps = [];
  w.ops.planPayload = pendingPlan({ pending: null, pendingDigest: null });
  await click(plan, "Ler de novo");
  const again = await dialog("Aplicar mudanças de pve1");
  await again.findByText(/Nada a mudar/, undefined, SLOW);
  expect(gone(again.queryByRole("button", { name: "Confirmar" }))).toBe(true);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: when the changes cannot be known, the section says so and offers neither action", async () => {
  const all = proxmoxNetwork();
  const ui = mount("/proxmox/casa/network", linux({}, { casa: { ...all, nodes: all.nodes.map((node) => ({ ...node, pending: null, pendingKnown: false })) } }));
  await grid(ui, "pve1");
  const network = await section(ui);
  expect(network.getAllByText(/Não é possível saber se há mudanças pendentes/).length).toBe(2);
  expect(["Sem mudanças pendentes."].map((text) => gone(network.queryByText(text)))).toEqual([true]);
  expect(["Aplicar", "Descartar"].map((name) => gone(network.queryByRole("button", { name })))).toEqual([true, true]);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: with the management interface unknown, applying and removing say the change may touch it", async () => {
  const all = proxmoxNetwork();
  const w = linux({}, { casa: { ...all, nodes: all.nodes.map((node) => ({ ...node, management: [] })) } });
  w.ops.steps = steps("apply");
  w.ops.planPayload = pendingPlan({ touchesManagement: true });
  const ui = mount("/proxmox/casa/network", w);
  await click(await section(ui), "Aplicar");
  const plan = await dialog("Aplicar mudanças de pve1");
  await plan.findByText(/pode tocar nela/, undefined, SLOW);
  await click(plan, "Cancelar");
  w.ops.planPayload = {};
  fireEvent.click(row(await section(ui), "vmbr1").cells[0]!);
  await click(await detail(ui, "vmbr1"), "Remover");
  await (await dialog("Remover vmbr1")).findByText(/pode tocar nela/, undefined, SLOW);
});

// SPECSFY: SPEC-0099 AC-020 US-003 FR-006 NFR-001 NFR-002
test("AC-020: Remover is off on the management, on a physical interface and on one that is only read, each with its reason", async () => {
  for (const [name, reason] of [["vmbr0", /alcançado/], ["eno4", /física/], ["ovsbr0", /só é lid[ao]/]] as const) {
    const remove = (await detail(mount(at("pve1", name), linux()), name)).getByRole("button", { name: "Remover" });
    expect([name, disabled(remove)]).toEqual([name, true]);
    expect(describedBy(remove)).toMatch(reason);
    reset();
  }
  // Without a known management interface every edit asks the extra confirmation.
  const all = withRow("pve1", "vmbr0", { management: false });
  const form = await openEdit(mount(at("pve1", "vmbr1"), linux({}, { casa: { ...all, nodes: all.nodes.map((node) => ({ ...node, management: [] })) } })), "vmbr1");
  form.getByRole("switch", { name: "Sei que o nó pode ficar inalcançável" });
});
