/** Physical disks and pools of Proxmox on the web (spec 0105, US-003): the lists, the detail with SMART, the new pool, the GPT, the wipe and the removal. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxDisksAnswer, proxmoxDisksEmpty, proxmoxDisksSample, pvePhysicalDisk, type ProxmoxDisksSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const ROUTE = "/api/v1/proxmox/casa";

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

type Scope = ReturnType<typeof within>;
/** A server with the sample; each plan, or its refusal, comes from what the page asked. */
const linux = (sample: ProxmoxDisksSample = proxmoxDisksSample(), overrides: Partial<World> = {}) => {
  const connection = { ...proxmoxCluster(), mode: sample.local ? ("local" as const) : ("api" as const) };
  const w = world({ edition: "linux", proxmox: proxmox(connection), proxmoxDisksState: { casa: sample }, ...overrides });
  w.ops.steps = [{ id: "proxmox-disk", description: "Step" }];
  w.ops.planPayload = (body) => proxmoxDisksAnswer(sample, body.command, body.args, body.options).plan ?? {};
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
  return w;
};
const atDisk = (path: string, node = "pve1") => `/proxmox/casa/disks/device/${node}/${encodeURIComponent(path)}`;
const atPool = (key: string) => `/proxmox/casa/disks/pool/${encodeURIComponent(key)}`;
const sent = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const plans = (w: World) => sent(w).filter((body) => body.dry_run);
const runs = (w: World) => sent(w).filter((body) => body.confirm).map(({ plan_id: _id, ...body }) => body);
const run = (words: string, args: string[], options: Record<string, unknown> = {}) => ({ command: ["proxmox", "disk", ...words.split(" ")], args, options: { connection: "casa", ...options }, confirm: true });

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const fact = (scope: Scope, label: string) => scope.getByText(label, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent ?? "";
const here = () => decodeURIComponent(location.pathname) + location.search;
const absent = (scope: Scope, role: string, name: string | RegExp) => scope.queryByRole(role as "button", { name }) === null;

const section = async (ui: Scope) => within(await ui.findByRole("region", { name: "Discos" }, SLOW));
const grid = async (ui: Scope) => within(await (await section(ui)).findByRole("grid", { name: "Discos de casa" }, SLOW));
const headers = (table: Scope) => table.getAllByRole("columnheader").map((cell: HTMLElement) => cell.textContent);
const row = (table: Scope, path: string, node = "pve1") => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === `casa/${node}${path}`)! as HTMLTableRowElement;
const cells = (table: Scope, path: string, node?: string) => [...row(table, path, node).cells].map((cell) => cell.textContent);
const rowIds = (table: Scope) => table.getAllByRole("row").flatMap((line: HTMLElement) => line.getAttribute("data-row") ?? []);
const pools = async (ui: Scope) => within(await (await section(ui)).findByRole("list", { name: "Pools de casa" }, SLOW));
const pool = async (ui: Scope, name: string) => within((await pools(ui)).getByRole("link", { name }).closest("li")!);
/** The item in its own page: the heading of it is the title. */
const detail = async (ui: Scope, name: string) => {
  await ui.findByRole("heading", { level: 1, name }, SLOW);
  await waitFor(() => expect(document.querySelector('main [role="status"][aria-busy="true"]') === null).toBe(true), SLOW);
  return within(document.querySelector<HTMLElement>("main")!);
};
const openDialog = (title: string) => {
  const open = document.querySelector<HTMLElement>("dialog[open]");
  return open?.querySelector("h2")?.textContent === title ? open : undefined;
};
const dialog = async (title: string) => {
  await waitFor(() => expect(openDialog(title) !== undefined).toBe(true), SLOW);
  return within(openDialog(title)!);
};
const click = async (scope: Scope, name: string) => {
  await scope.findByRole("button", { name }, SLOW);
  await waitFor(() => expect(disabled(scope.getByRole("button", { name }))).toBe(false), SLOW);
  fireEvent.click(scope.getByRole("button", { name }));
};
const confirm = async (title: string, button: string) => {
  await click(await dialog(title), button);
  await (await dialog(title)).findByRole("button", { name: "Fechar" }, SLOW);
};
const newPool = async (ui: Scope) => {
  await click(await section(ui), "Novo pool");
  return dialog("Novo pool");
};
const pick = (scope: Scope, role: "radio" | "switch", name: RegExp) => fireEvent.click(scope.getByRole(role, { name }));
/** pve1 with this many free disks of 1 TB, `/dev/sdg` on. */
const free = (count: number, extra: Partial<ProxmoxDisksSample> = {}) => proxmoxDisksEmpty({ disks: Array.from({ length: count }, (_, index) => pvePhysicalDisk(`/dev/sd${"ghijkl"[index]}`)), ...extra });

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: the disks come in a table with the ID column, model, serial, size, type, use, health and wear", async () => {
  screenOf(1600);
  const table = await grid(mount("/proxmox/casa/disks", linux()));
  expect(headers(table)).toEqual(["ID", "Nó", "Modelo e série", "Tamanho", "Tipo", "Uso", "Saúde", "Desgaste"]);
  expect(cells(table, "/dev/nvme0n1")).toEqual(["/dev/nvme0n1sistema", "pve1", "Samsung SSD 980 1TBS649NX0T123456", "932 GB", "NVMe", "grupo de volumes pve", "boa", "12% usado"]);
  expect(cells(table, "/dev/sdd").slice(5)).toEqual(["sem uso", "boa", "81% usado"]);
  expect(cells(table, "/dev/sde").slice(5)).toEqual(["sem uso", "ruim", "não informa"]);
  expect(cells(table, "/dev/sdf").slice(2)).toEqual(["SanDisk Ultrasem número de série", "57,8 GB", "USB", "vfat", "não informa", "não informa"]);
  expect(cells(table, "/dev/sdb", "pve3")[1]).toBe("pve3");
});

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: the pools come in cards with the kind, the free space in a meter, the disks, the health and the storage", async () => {
  const ui = mount("/proxmox/casa/disks", linux());
  const tank = await pool(ui, "tank");
  tank.getByText("ZFS");
  tank.getByText("saudável");
  tank.getByText("1,1 TB livres de 3,6 TB");
  expect(tank.getByRole("meter", { name: "Uso do pool tank" }).getAttribute("aria-valuenow")).toBe("70");
  tank.getByText("Armazenamento tank");
  expect([tank.getByText("/dev/sda") !== null, tank.getByText("WD-WCC7K0000002") !== null]).toEqual([true, true]);
  const system = (await pool(ui, "pve")).getByRole("button", { name: "Remover o pool pve" });
  expect([disabled(system), describedBy(system)]).toEqual([true, "É do sistema do nó: o SetupVibe nunca o remove."]);
  expect(disabled((await pool(ui, "dados")).getByRole("button", { name: "Remover o pool dados" }))).toBe(false);
});

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: the filter keeps only the disks without use, without changing the address", async () => {
  const ui = mount("/proxmox/casa/disks", linux());
  expect(rowIds(await grid(ui)).length).toBe(8);
  fireEvent.click((await section(ui)).getByRole("switch", { name: "Só sem uso" }));
  await waitFor(() => expect(rowIds(within(ui.getByRole("grid", { name: "Discos de casa" })))).toEqual(["casa/pve1/dev/sdd", "casa/pve1/dev/sde"]), SLOW);
  expect(here()).toBe("/proxmox/casa/disks");
  reset();

  const none = await section(mount("/proxmox/casa/disks", linux(proxmoxDisksSample({ disks: proxmoxDisksSample().disks.filter((disk) => !disk.unused) }))));
  fireEvent.click(await none.findByRole("switch", { name: "Só sem uso" }, SLOW));
  await none.findByText("Nenhum disco sem uso", {}, SLOW);
}, LONG);

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: the whole row opens the disk, with its data, its partitions and SMART in a table", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/disks", w);
  fireEvent.click(row(await grid(ui), "/dev/sde").cells[3]!);
  const panel = await detail(ui, "/dev/sde");
  expect(here()).toBe("/proxmox/casa/disks/device/pve1//dev/sde");
  expect([fact(panel, "Modelo"), fact(panel, "Número de série"), fact(panel, "Tamanho")]).toEqual(["ST4000VN008-2DR166", "ZGY0AAAA", "3,6 TB"]);
  const smart = within(await panel.findByRole("table", { name: "SMART" }, SLOW));
  expect([...(smart.getByText("Reallocated_Sector_Ct").closest("tr") as HTMLTableRowElement).cells].map((cell) => cell.textContent)).toEqual(["Reallocated_Sector_Ctfalhou", "1", "1", "10", "3904"]);
  expect(callsTo(w, "GET", `${ROUTE}/disks/detail`).map((call) => call.query.get("disk"))).toEqual(["/dev/sde"]);
}, LONG);

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: SMART of an NVMe is text, a USB without it says so, and one that took too long tells the reason", async () => {
  const nvme = await detail(mount(atDisk("/dev/nvme0n1"), linux()), "/dev/nvme0n1");
  await nvme.findByText(/Percentage Used:\s+12%/, {}, SLOW);
  nvme.getByText("/dev/nvme0n1p2");
  reset();

  const usb = await detail(mount(atDisk("/dev/sdf"), linux()), "/dev/sdf");
  await usb.findByText("Este disco não informa a saúde.", {}, SLOW);
  reset();

  const slow = proxmoxDisksSample({ healthNotRead: ["pve1"], disks: [pvePhysicalDisk("/dev/sdd", { healthy: null, smart: { available: false, health: null, healthy: null, type: null, attributes: [], text: null, reason: "timed out" } })] });
  const ui = mount(atDisk("/dev/sdd"), linux(slow));
  await (await detail(ui, "/dev/sdd")).findByText(/O SMART não pôde ser lido/, {}, SLOW);
  fireEvent.click((await detail(ui, "/dev/sdd")).getByRole("link", { name: "Voltar" }));
  await (await section(ui)).findByText(/O SMART demorou demais em pve1/, {}, SLOW);
}, LONG);

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: a ZFS pool opens with its state, the tree of disks with the errors and the last check", async () => {
  const panel = await detail(mount(atPool("pve1/zfs/tank"), linux()), "tank");
  const tree = within(await panel.findByRole("table", { name: "Discos do pool" }, SLOW));
  expect([...(tree.getByText("/dev/sdb").closest("tr") as HTMLTableRowElement).cells].map((cell) => cell.textContent)).toEqual(["/dev/sdb", "ONLINE", "0", "0", "3"]);
  panel.getByText(/scrub repaired 0B/);
  expect(fact(panel, "Armazenamento")).toBe("tank");
});

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: loading, no disk, an error with a way to try again, forbidden and offline nodes", async () => {
  const w = linux(proxmoxDisksEmpty({ offlineNodes: ["pve2"] }), { proxmoxDisksError: { all: { status: 504, code: "proxmox_error", details: { kind: "timeout" } } } });
  const scope = await section(mount("/proxmox/casa/disks", w));
  await scope.findByText("O servidor demorou demais para responder.", {}, SLOW);
  w.proxmoxDisksError = {};
  await click(scope, "Tentar de novo");
  await scope.findByText("Nenhum disco lido", {}, SLOW);
  scope.getByText("Sem leitura, por estarem offline: pve2");
  reset();

  const forbidden = await section(mount("/proxmox/casa/disks", linux(undefined, { proxmoxDisksError: { all: { status: 403, code: "proxmox_error", details: { kind: "forbidden" } } } })));
  await forbidden.findByText(/Sys\.Audit/, {}, SLOW);
  reset();

  const ui = mount("/proxmox/casa/disks", linux(undefined, { proxmoxDisksError: { "disk-pools": { status: 502, code: "proxmox_error", details: { kind: "timeout" } } } }));
  await grid(ui);
  (await section(ui)).getByText("Não foi possível ler os pools.");
}, LONG);

// SPECSFY: SPEC-0105 AC-018 US-003 FR-007
test("AC-018: on a phone the disks are cards, each one whole a link to its detail", async () => {
  screenOf(390);
  const scope = await section(mount("/proxmox/casa/disks", linux()));
  const list = within(await scope.findByRole("list", { name: "Discos de casa" }, SLOW));
  expect(list.getAllByRole("listitem").length).toBe(8);
  const link = list.getByRole("link", { name: "/dev/sdd" });
  expect([link.getAttribute("href"), within(link.closest("li")!).getByText("S6PTNM0R700001") !== null]).toEqual(["/proxmox/casa/disks/device/pve1/%2Fdev%2Fsdd", true]);
});

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0105 AC-019 US-003 FR-007 NFR-001 NFR-003
test("AC-019: a ZFS pool sends the serial of each disk, in the order of the disks, in the plan and in the run", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/disks", w);
  const form = await newPool(ui);
  pick(form, "radio", /^ZFS/);
  type(form.getByLabelText("Nome do pool"), "rapido");
  pick(form, "switch", /^\/dev\/sde/);
  pick(form, "switch", /^\/dev\/sdd/);
  pick(form, "radio", /^Espelho ?a partir de 2/i);
  form.getByText("Capacidade útil estimada");
  form.getByText("932 GB de 4,5 TB em discos");
  await click(form, "Ver o plano");
  const plan = await dialog("Criar o pool rapido");
  await plan.findByText(/Tudo o que houver nos discos escolhidos é apagado/, {}, SLOW);
  plan.getByText(/a capacidade segue o menor/);
  for (const text of ["/dev/sde", "ZGY0AAAA", "/dev/sdd", "S6PTNM0R700001"]) plan.getByText(text);
  plan.getByText(/--device \/dev\/sde --device \/dev\/sdd --expect-serial ZGY0AAAA --expect-serial S6PTNM0R700001/);
  await confirm("Criar o pool rapido", "Confirmar");
  const options = { node: "pve1", kind: "zfs", device: "/dev/sde\n/dev/sdd", "expect-serial": "ZGY0AAAA\nS6PTNM0R700001", raid: "mirror" };
  expect(plans(w).at(-1).options).toEqual({ connection: "casa", ...options });
  expect(runs(w)).toEqual([run("pool create", ["rapido"], options)]);
}, LONG);

// SPECSFY: SPEC-0105 AC-019 US-003 FR-007 NFR-001 NFR-003
test("AC-019: a level of ZFS with too few disks says it at the field, and the plan waits", async () => {
  const form = await newPool(mount("/proxmox/casa/disks", linux(free(3))));
  pick(form, "radio", /^ZFS/);
  type(form.getByLabelText("Nome do pool"), "rapido");
  pick(form, "switch", /^\/dev\/sdg/);
  pick(form, "radio", /^RAID-Z ?a partir de 3/i);
  const level = () => form.getByRole("radiogroup", { name: "Nível do ZFS" });
  expect([describedBy(level()), level().getAttribute("aria-invalid"), disabled(form.getByRole("button", { name: "Ver o plano" }))]).toEqual(["RAID-Z pede 3 discos ou mais, e há 1 escolhido.", "true", true]);
  pick(form, "switch", /^\/dev\/sdh/);
  pick(form, "switch", /^\/dev\/sdi/);
  form.getByText("1,8 TB de 2,7 TB em discos");
  expect([describedBy(level()), disabled(form.getByRole("button", { name: "Ver o plano" }))]).toEqual(["", false]);
}, LONG);

// SPECSFY: SPEC-0105 AC-019 US-003 FR-007 NFR-001 NFR-003
test("AC-019: only disks without use are offered, one for LVM, LVM-thin and a directory", async () => {
  const w = linux();
  const form = await newPool(mount("/proxmox/casa/disks", w));
  const offered = () => within(form.getByRole("radiogroup", { name: "Disco" })).getAllByRole("radio").map((radio) => (radio as HTMLInputElement).value);
  for (const kind of [/^LVM-thin/, /^LVM ?um/i, /^Diretório/]) {
    pick(form, "radio", kind);
    expect(offered()).toEqual(["/dev/sdd", "/dev/sde"]);
  }
  type(form.getByLabelText("Nome do pool"), "arquivos");
  type(form.getByLabelText("Sistema de arquivos"), "xfs");
  pick(form, "radio", /^\/dev\/sdd.*S6PTNM0R700001/);
  fireEvent.click(form.getByRole("switch", { name: "Registrar o armazenamento" }));
  await click(form, "Ver o plano");
  await confirm("Criar o pool arquivos", "Confirmar");
  expect(runs(w)).toEqual([run("pool create", ["arquivos"], { node: "pve1", kind: "directory", device: "/dev/sdd", "expect-serial": "S6PTNM0R700001", filesystem: "xfs", "no-storage": true })]);
}, LONG);

// SPECSFY: SPEC-0105 AC-019 US-003 FR-007 NFR-001 NFR-003
test("AC-019: the name is checked at its field, and one in use is refused there", async () => {
  const form = await newPool(mount("/proxmox/casa/disks", linux()));
  const name = form.getByLabelText("Nome do pool");
  for (const [value, message] of [["1dados", "comece com uma letra"], ["dados", "já é usado"], ["local-lvm", "já é usado"]] as const) {
    type(name, value);
    fireEvent.blur(name);
    await waitFor(() => expect(describedBy(name)).toContain(message), SLOW);
  }
  pick(form, "radio", /^ZFS/);
  type(name, "mirror1");
  await waitFor(() => expect(describedBy(name)).toContain("reservado pelo ZFS"), SLOW);
}, LONG);

// SPECSFY: SPEC-0105 AC-019 US-003 FR-007 NFR-001 NFR-003
test("AC-019: without a free disk the form says what to do, and a disk without a serial goes without the check, said in the plan", async () => {
  const none = await newPool(mount("/proxmox/casa/disks", linux(proxmoxDisksSample({ disks: proxmoxDisksSample().disks.filter((disk) => !disk.unused) }))));
  none.getByText("Nenhum disco sem uso em pve1");
  expect(absent(none, "button", "Ver o plano")).toBe(true);
  reset();

  const w = linux(proxmoxDisksEmpty({ disks: [pvePhysicalDisk("/dev/sdg", { serial: null })] }));
  const form = await newPool(mount("/proxmox/casa/disks", w));
  type(form.getByLabelText("Nome do pool"), "novo");
  pick(form, "radio", /^\/dev\/sdg/);
  await click(form, "Ver o plano");
  await (await dialog("Criar o pool novo")).findByText(/\/dev\/sdg não informa o número de série/, {}, SLOW);
  await confirm("Criar o pool novo", "Confirmar");
  expect("expect-serial" in runs(w)[0]!.options).toBe(false);
}, LONG);

// SPECSFY: SPEC-0105 AC-019 US-003 FR-007 NFR-001 NFR-003
test("AC-019: Initialize sends the serial, and what Proxmox answers to a run that failed is shown", async () => {
  const w = linux();
  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, message: "sgdisk failed" } } };
  await click(await detail(mount(atDisk("/dev/sdd"), w), "/dev/sdd"), "Inicializar");
  const plan = await dialog("Inicializar /dev/sdd");
  await plan.findByText("S6PTNM0R700001", {}, SLOW);
  plan.getByText("Samsung SSD 870 EVO 1TB");
  await confirm("Inicializar /dev/sdd", "Confirmar");
  (await dialog("Inicializar /dev/sdd")).getByText("sgdisk failed");
  expect(runs(w)).toEqual([run("init", ["/dev/sdd"], { node: "pve1", "expect-serial": "S6PTNM0R700001" })]);
}, LONG);

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0105 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: on a local connection Wipe waits for the typed path and sends confirm", async () => {
  const sample = proxmoxDisksSample({ local: true });
  sample.disks.find((disk) => disk.path === "/dev/sdf")!.serial = "USB-0001";
  const w = linux(sample);
  await click(await detail(mount(atDisk("/dev/sdf"), w), "/dev/sdf"), "Limpar");
  const plan = await dialog("Limpar /dev/sdf");
  const path = await plan.findByLabelText("Digite /dev/sdf para confirmar", {}, SLOW);
  plan.getByText(/Todos os dados do disco e das partições são perdidos/);
  for (const text of ["SanDisk Ultra", "USB-0001"]) plan.getByText(text);
  expect(plan.getAllByText("57,8 GB").length).toBeGreaterThan(0);
  const button = () => plan.getByRole("button", { name: "Limpar o disco" });
  expect(disabled(button())).toBe(true);
  type(path, "/dev/sde");
  expect(disabled(button())).toBe(true);
  type(path, "/dev/sdf");
  await confirm("Limpar /dev/sdf", "Limpar o disco");
  const options = { node: "pve1", "expect-serial": "USB-0001", confirm: "/dev/sdf" };
  expect(plans(w).at(-1).options).toEqual({ connection: "casa", ...options });
  expect(runs(w)).toEqual([run("wipe", ["/dev/sdf"], options)]);
}, LONG);

// SPECSFY: SPEC-0105 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: with an API token Wipe shows the command of the node in place of the button", async () => {
  const w = linux();
  await click(await detail(mount(atDisk("/dev/sdd"), w), "/dev/sdd"), "Limpar");
  const plan = await dialog("Limpar /dev/sdd");
  await plan.findByText("setupvibe proxmox disk wipe /dev/sdd --node pve1 --expect-serial S6PTNM0R700001 --confirm /dev/sdd", {}, SLOW);
  plan.getByText(/recusa todo token de API/);
  expect([absent(plan, "button", "Limpar o disco"), absent(plan, "button", "Confirmar"), plan.queryByRole("textbox") === null]).toEqual([true, true, true]);
  expect(runs(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0105 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a disk of the system has no action, and one in use has them off with its owner", async () => {
  const system = await detail(mount(atDisk("/dev/nvme0n1"), linux()), "/dev/nvme0n1");
  system.getByText("sistema");
  system.getByText(/O SetupVibe nunca escreve nele/);
  expect([absent(system, "button", "Inicializar"), absent(system, "button", "Limpar")]).toEqual([true, true]);
  reset();

  const used = await detail(mount(atDisk("/dev/sda"), linux()), "/dev/sda");
  for (const name of ["Inicializar", "Limpar"]) {
    const button = used.getByRole("button", { name });
    expect([disabled(button), describedBy(button)]).toEqual([true, "Está em uso pelo pool ZFS tank."]);
  }
}, LONG);

// SPECSFY: SPEC-0105 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: Remove a pool waits for its typed name and sends confirm-name and the cleanups chosen", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/disks", w);
  await click(await pool(ui, "dados"), "Remover o pool dados");
  const form = await dialog("Remover o pool dados");
  expect(form.getByRole("switch", { name: "Tirar o armazenamento" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(form.getByRole("switch", { name: "Limpar os discos" }));
  await click(form, "Ver o plano");
  const plan = await dialog("Remover o pool dados");
  const name = await plan.findByLabelText("Digite dados para confirmar", {}, SLOW);
  plan.getByText("Todos os dados do pool são perdidos.");
  plan.getByText(/2 volumes lógicos/);
  plan.getByText("1903E1E0AAAA");
  const button = () => plan.getByRole("button", { name: "Confirmar remoção" });
  expect(disabled(button())).toBe(true);
  type(name, "tank");
  expect(disabled(button())).toBe(true);
  type(name, "dados");
  await confirm("Remover o pool dados", "Confirmar remoção");
  expect(runs(w)).toEqual([run("pool remove", ["dados"], { node: "pve1", kind: "lvm", "cleanup-config": true, "cleanup-disks": true, "confirm-name": "dados" })]);
}, LONG);

// SPECSFY: SPEC-0105 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a pool with disks of machines is refused with the machines and no way on", async () => {
  const w = linux();
  w.ops.refuse = { ok: false, error: { code: 2, message: proxmoxDisksAnswer(proxmoxDisksSample(), ["proxmox", "disk", "pool", "remove"], ["tank"], { node: "pve1", kind: "zfs" }).refused! } };
  await click(await detail(mount(atPool("pve1/zfs/tank"), w), "tank"), "Remover");
  await click(await dialog("Remover o pool tank"), "Ver o plano");
  const refused = await dialog("Remover o pool tank");
  await refused.findByText("Estas máquinas têm discos no pool. Mova ou remova os discos delas antes:", {}, SLOW);
  expect(refused.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["VM 100 (web)", "Container 101 (banco)"]);
  expect([absent(refused, "button", "Confirmar remoção"), runs(w).length]).toEqual([true, 0]);
}, LONG);

// SPECSFY: SPEC-0105 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: another disk at the same path is refused, with both serial numbers", async () => {
  const w = linux(proxmoxDisksSample({ local: true }));
  w.ops.refuse = { ok: false, error: { code: 2, message: "/dev/sdd is not the disk of the plan: expected the serial number S6PTNM0R700001, and found ZGY0AAAA. Nothing was sent: see the disks again." } };
  await click(await detail(mount(atDisk("/dev/sdd"), w), "/dev/sdd"), "Limpar");
  await (await dialog("Limpar /dev/sdd")).findByText("O disco em /dev/sdd mudou: a tela mostrou a série S6PTNM0R700001 e agora há ZGY0AAAA ali. Nada foi enviado. Leia os discos de novo.", {}, SLOW);
  expect(runs(w)).toEqual([]);
}, LONG);
