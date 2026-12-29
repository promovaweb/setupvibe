/** Files of Proxmox on the web (spec 0104, US-003): the disk images, the upload with its progress, the template made from an image and the files of cloud-init. */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, FakeUpload, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxBridges, proxmoxCloudInit, proxmoxCluster, proxmoxConnection, proxmoxDiskImages, proxmoxFiles, proxmoxFilesAnswer, proxmoxGuest, proxmoxImages, proxmoxTemplateMade, proxmoxTemplateStopped, PVE_SNIPPET, type ProxmoxFilesSample } from "./fixtures.ts";

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const ROUTE = "/api/v1/proxmox/casa";
const NOBLE = "local:import/noble-server-cloudimg-amd64.qcow2";
const BASE = "local:snippets/base-user.yaml";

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
/** A local server with files; the plan of each command comes from what the page asked. */
const linux = (files: Partial<ProxmoxFilesSample> = {}, overrides: Partial<World> = {}) => {
  const sample = proxmoxFiles(files);
  const connection = proxmoxConnection(sample.token ? {} : { mode: "local", url: null, tokenId: null });
  const guest = proxmoxGuest({ cloudInit: proxmoxCloudInit({ custom: "user=local:snippets/base-user.yaml,network=local:snippets/rede.yaml", customFiles: { user: { volume: BASE, exists: true }, network: { volume: "local:snippets/rede.yaml", exists: false }, meta: null, vendor: null } }) });
  const w = world({ edition: "linux", proxmox: proxmox(connection), proxmoxGuests: { "casa/100": guest }, proxmoxImages: { casa: proxmoxImages({ images: sample.images }) }, proxmoxBridges: { casa: proxmoxBridges() }, proxmoxFiles: { casa: sample }, ...overrides });
  w.ops.steps = [{ id: "proxmox", description: "Step" }];
  w.ops.planPayload = (body) => proxmoxFilesAnswer(sample, body.command, body.args, body.options);
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true } } };
  return w;
};
const sent = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const runs = (w: World) => sent(w).filter((body) => body.confirm).map(({ plan_id: _id, ...body }) => body);
const uploadPlans = (w: World) => callsTo(w, "POST", `${ROUTE}/images/upload`);
const saves = (w: World) => callsTo(w, "PUT", `${ROUTE}/snippets/content`).map((call) => call.body);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const valueOf = (field: HTMLElement) => (field as HTMLInputElement).value;
const disabled = (control: HTMLElement) => (control as HTMLButtonElement).disabled;
const describedBy = (field: HTMLElement) => (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const optionsOf = (select: HTMLElement) => [...select.querySelectorAll("option")].map((option) => option.textContent);
const here = () => decodeURIComponent(location.pathname) + location.search;

const section = async (ui: Scope, name: string) => within(await ui.findByRole("region", { name }, SLOW));
const images = (ui: Scope) => section(ui, "Imagens");
const snippets = (ui: Scope) => section(ui, "Arquivos de cloud-init");
const imageGrid = async (ui: Scope) => within(await (await images(ui)).findByRole("grid", { name: "Imagens de casa" }, SLOW));
const snippetGrid = async (ui: Scope) => within(await (await snippets(ui)).findByRole("grid", { name: "Arquivos de cloud-init de casa" }, SLOW));
const row = (table: Scope, id: string) => table.getAllByRole("row").find((line: HTMLElement) => line.getAttribute("data-row") === id)! as HTMLTableRowElement;
const cells = (table: Scope, id: string) => [...row(table, id).cells].map((cell) => cell.textContent);
const openDialog = (title: string) => {
  const open = document.querySelector<HTMLElement>("dialog[open]");
  return open?.querySelector("h2")?.textContent === title ? open : undefined;
};
const dialog = async (title: string) => {
  await waitFor(() => expect(openDialog(title) !== undefined).toBe(true), SLOW);
  return within(openDialog(title)!);
};
const closed = (title: string) => waitFor(() => expect(openDialog(title) === undefined).toBe(true), SLOW);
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
const openSnippet = async (ui: Scope, name: string) => {
  fireEvent.click(row(await snippetGrid(ui), `casa/pve1/local:snippets/${name}`).cells[1]!);
  return detail(ui, name);
};

/** A file whose whole reading fails the test. */
function fileOf(name: string, size: number): File {
  const file = new File(["x"], name);
  Object.defineProperty(file, "size", { value: size });
  for (const read of ["arrayBuffer", "text", "bytes", "stream"]) Object.defineProperty(file, read, { value: () => { throw new Error(`the page read the file with ${read}`); } });
  return file;
}
const pick = (form: Scope, file: File) => fireEvent.change(form.getByLabelText("Arquivo", { selector: "input" }), { target: { files: [file] } });
const openUpload = async (ui: Scope) => {
  await imageGrid(ui);
  await click(await images(ui), "Enviar");
  const form = await dialog("Enviar imagem");
  await form.findByLabelText("Arquivo", { selector: "input" }, SLOW);
  return form;
};
/** From the page to the bytes leaving it. */
const startUpload = async (ui: Scope, file: File) => {
  const form = await openUpload(ui);
  pick(form, file);
  await click(form, "Ver o plano");
  await click(await dialog(`Enviar ${file.name}`), "Confirmar");
  await waitFor(() => expect(FakeUpload.instances.length).toBe(1), SLOW);
  return dialog(`Enviar ${file.name}`);
};
const leavingAsks = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: the disk images are in the list, with their format, and only they offer Create template", async () => {
  screenOf(1600);
  const ui = mount("/proxmox/casa/images", linux());
  const table = await imageGrid(ui);
  expect(cells(table, `pve1/${NOBLE}`).slice(0, 5)).toEqual(["noble-server-cloudimg-amd64.qcow2", "Imagem de discoqcow2", "local", "pve1", "600 MB"]);
  expect(cells(table, "pve1/local:iso/ubuntu-26.04-live-server-amd64.iso")[1]).toBe("ISO");
  const scope = await images(ui);
  expect(scope.getAllByRole("button", { name: /^Criar modelo/ }).map((button) => button.getAttribute("aria-label"))).toEqual(proxmoxDiskImages().map((image) => `Criar modelo de ${image.name}`));
  scope.getByRole("button", { name: "Enviar" });
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: the files of cloud-init come in a table with the ID column, where they are and who uses them", async () => {
  screenOf(1600);
  const ui = mount("/proxmox/casa/snippets", linux());
  const table = await snippetGrid(ui);
  expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["ID", "Armazenamento", "Nó", "Tamanho", "Em uso por"]);
  expect(cells(table, `casa/pve1/${BASE}`)).toEqual(["base-user.yaml", "local", "pve1", "412 B", "web (100)laboratorio (102)"]);
  expect(cells(table, "casa/pve1/local:snippets/teste.yaml")[4]).toBe("nenhuma máquina");
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: a file opens by the whole row, by the mouse and by the keyboard, with the masked content and the machines", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/snippets", w);
  const file = await openSnippet(ui, "base-user.yaml");
  expect(here()).toBe(`/proxmox/casa/snippets/pve1/${BASE}`);
  const text = await file.findByRole("region", { name: "Conteúdo" }, SLOW);
  await waitFor(() => expect(text.textContent).toBe(PVE_SNIPPET), SLOW);
  expect(text.className).toContain("font-mono");
  file.getByText(/valores sensíveis.*escondidos/);
  file.getByText("web (100)");
  file.getByText(/usuário e fornecedor/);
  expect(callsTo(w, "GET", `${ROUTE}/snippets/content`).map((call) => call.query.get("volume"))).toEqual([BASE]);
  fireEvent.click(file.getByRole("link", { name: "Voltar" }));
  await waitFor(() => expect(here()).toBe("/proxmox/casa/snippets"), SLOW);
  fireEvent.keyDown(row(await snippetGrid(ui), "casa/pve1/local:snippets/rede.yaml"), { key: "Enter" });
  await detail(ui, "rede.yaml");
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: by a token the detail shows the path on the node, New and Edit are off with the reason, and Remove stays", async () => {
  const w = linux({ token: true });
  const ui = mount("/proxmox/casa/snippets", w);
  const file = await openSnippet(ui, "base-user.yaml");
  const path = await file.findByText("/var/lib/vz/snippets/base-user.yaml", {}, SLOW);
  expect(path.className).toContain("font-mono");
  file.getByRole("button", { name: "Copiar" });
  expect(file.queryByRole("region", { name: "Conteúdo" }) === null).toBe(true);
  const edit = file.getByRole("button", { name: "Editar" });
  expect([disabled(edit), /conexão local/.test(describedBy(edit))]).toEqual([true, true]);
  expect(disabled(file.getByRole("button", { name: "Remover" }))).toBe(false);
  fireEvent.click(file.getByRole("link", { name: "Voltar" }));
  const create = await (await snippets(ui)).findByRole("button", { name: "Novo arquivo" }, SLOW);
  expect([disabled(create), /conexão local/.test(describedBy(create))]).toEqual([true, true]);
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: on a phone both lists are cards, and the card of a file is a link to its detail", async () => {
  screenOf(390);
  const ui = mount("/proxmox/casa/snippets", linux());
  const cards = within(await (await snippets(ui)).findByRole("list", { name: "Arquivos de cloud-init de casa" }, SLOW));
  expect(cards.getByRole("link", { name: "rede.yaml" }).getAttribute("href")).toBe("/proxmox/casa/snippets/pve1/local%3Asnippets%2Frede.yaml");
  expect((await snippets(ui)).queryByRole("grid") === null).toBe(true);
  reset();
  const other = mount("/proxmox/casa/images", linux());
  const list = within(await (await images(other)).findByRole("list", { name: "Imagens de casa" }, SLOW));
  list.getByRole("button", { name: "Criar modelo de noble-server-cloudimg-amd64.qcow2" });
  expect((await images(other)).queryByRole("grid") === null).toBe(true);
}, LONG);

const CLOUD_IMAGE = "https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-arm64.qcow2";
const NOBLE_IMG = "https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-arm64.img";
/** A server whose `local` of pve1 also takes disk images, beside one that only takes ISOs and an ESXi, which is only read. */
const importing = (content = ["iso", "vztmpl", "import"]) => {
  const cluster = proxmoxCluster();
  const [local, ...others] = cluster.storage;
  return linux({}, { proxmox: proxmox({ ...cluster, storage: [{ ...local!, content }, { ...local!, name: "isos", content: ["iso"] }, { ...local!, name: "vmware", type: "esxi", content: ["import"] }, ...others] }) });
};
const openDownload = async (ui: Scope) => {
  await imageGrid(ui);
  await click(await images(ui), "Baixar imagem");
  return dialog("Baixar imagem");
};

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: the download offers the disk image, and an address that ends in .qcow2 picks it and only the storages that take it", async () => {
  const ui = mount("/proxmox/casa/images", importing());
  const form = await openDownload(ui);
  expect(optionsOf(form.getByLabelText("Tipo"))).toEqual(["Escolha", "ISO", "Template", "Imagem de disco"]);
  type(form.getByLabelText("Endereço da imagem"), "https://example.org/debian-13.iso");
  expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["Escolha", "local", "isos"]);
  for (const extension of ["qcow2", "raw", "vmdk"]) {
    type(form.getByLabelText("Endereço da imagem"), CLOUD_IMAGE.replace("qcow2", extension));
    expect([extension, valueOf(form.getByLabelText("Tipo")), valueOf(form.getByLabelText("Nome do arquivo"))]).toEqual([extension, "disk", `debian-13-genericcloud-arm64.${extension}`]);
    expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local"]);
  }
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: the download of a disk image goes to the plan and to the run with its kind", async () => {
  const w = importing();
  const ui = mount("/proxmox/casa/images", w);
  const form = await openDownload(ui);
  type(form.getByLabelText("Endereço da imagem"), CLOUD_IMAGE);
  await click(form, "Ver o plano");
  await click(await dialog("Baixar debian-13-genericcloud-arm64.qcow2"), "Confirmar");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  const body = { command: ["proxmox", "image", "download"], options: { connection: "casa", node: "pve1", storage: "local", url: CLOUD_IMAGE, filename: "debian-13-genericcloud-arm64.qcow2", kind: "disk" } };
  expect(sent(w)[0]).toMatchObject({ ...body, dry_run: true });
  expect(runs(w)[0]).toMatchObject({ ...body, confirm: true });
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: an .img downloaded as a disk asks for the name with the extension of its format, on the field of the name", async () => {
  const w = importing();
  const ui = mount("/proxmox/casa/images", w);
  const form = await openDownload(ui);
  const name = () => form.getByLabelText("Nome do arquivo");
  type(form.getByLabelText("Endereço da imagem"), NOBLE_IMG);
  expect(valueOf(form.getByLabelText("Tipo"))).toBe("iso");
  expect(describedBy(form.getByLabelText("Tipo"))).toContain("Um .img pode ser ISO ou disco");
  type(form.getByLabelText("Tipo"), "disk");
  expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local"]);
  await click(form, "Ver o plano");
  await waitFor(() => expect(name().getAttribute("aria-invalid")).toBe("true"), SLOW);
  expect(describedBy(name())).toMatch(/\.qcow2, \.raw ou \.vmdk/);
  expect(document.activeElement === name()).toBe(true);
  expect(sent(w)).toEqual([]);
  type(name(), "noble.qcow2");
  expect([name().getAttribute("aria-invalid") === "true", valueOf(form.getByLabelText("Tipo"))]).toEqual([false, "disk"]);
  await click(form, "Ver o plano");
  await dialog("Baixar noble.qcow2");
  expect(sent(w)[0]!.options).toMatchObject({ url: NOBLE_IMG, filename: "noble.qcow2", kind: "disk" });
}, LONG);

// SPECSFY: SPEC-0104 AC-018 US-003 FR-007
test("AC-018: without a storage that takes disk images the download says so on the field and offers no plan", async () => {
  const ui = mount("/proxmox/casa/images", importing(["iso", "vztmpl"]));
  const form = await openDownload(ui);
  type(form.getByLabelText("Endereço da imagem"), CLOUD_IMAGE);
  expect(describedBy(form.getByLabelText("Armazenamento"))).toContain("Nenhum armazenamento ligado aceita este tipo de arquivo");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  type(form.getByLabelText("Endereço da imagem"), "https://example.org/debian-13.iso");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(false);
}, LONG);

/* ------------------------------------------------------------------ AC-019 */

// SPECSFY: SPEC-0104 AC-019 US-003 FR-007 NFR-002
test("AC-019: the plan of an upload goes with the size and no body, and the form offers only what takes the kind", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  const form = await openUpload(ui);
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  pick(form, fileOf("debian-13.2.0.iso", 700 * 1024 ** 2));
  expect(valueOf(form.getByLabelText("Tipo"))).toBe("iso");
  expect(optionsOf(form.getByLabelText("Nó"))).toEqual(["pve1", "pve3"]);
  expect(optionsOf(form.getByLabelText("Armazenamento"))).toEqual(["local, 70,0 GB livres", "nas, 500 MB livres"]);
  pick(form, fileOf("noble-minimal.qcow2", 5000));
  expect(valueOf(form.getByLabelText("Tipo"))).toBe("disk");
  expect(optionsOf(form.getByLabelText("Nó"))).toEqual(["pve1"]);
  await click(form, "Ver o plano");
  const plan = await dialog("Enviar noble-minimal.qcow2");
  await plan.findByText("local:import/noble-minimal.qcow2", {}, SLOW);
  const [call] = uploadPlans(w);
  expect(call!.body).toBe(undefined);
  expect(Object.fromEntries(call!.query)).toEqual({ node: "pve1", storage: "local", filename: "noble-minimal.qcow2", kind: "disk", dry_run: "true", size: "5000" });
  expect(FakeUpload.instances.length).toBe(0);
}, LONG);

// SPECSFY: SPEC-0104 AC-019 US-003 FR-007 NFR-002
test("AC-019: the upload sends the File itself to its route, tells the bytes that left and ends with the result", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  const file = fileOf("noble-minimal.qcow2", 4 * 1024 ** 2);
  const sending = await startUpload(ui, file);
  const upload = FakeUpload.last();
  expect(upload.body === file).toBe(true);
  expect([upload.method, upload.url.pathname, upload.headers["content-type"]]).toEqual(["POST", `${ROUTE}/images/upload`, "application/octet-stream"]);
  expect(Object.fromEntries(upload.url.searchParams)).toEqual({ node: "pve1", storage: "local", filename: "noble-minimal.qcow2", kind: "disk" });
  upload.progress(1024 ** 2, file.size);
  const bar = await sending.findByRole("progressbar", { name: "Envio de noble-minimal.qcow2" }, SLOW);
  await waitFor(() => expect(bar.getAttribute("aria-valuenow")).toBe("25"), SLOW);
  sending.getByText("1,0 MB de 4,0 MB");
  expect(bar.getAttribute("aria-valuetext")).toContain("1,0 MB de 4,0 MB");
  const reads = callsTo(w, "GET", `${ROUTE}/images`).length;
  upload.progress(file.size, file.size);
  await sending.findByText(/o Proxmox está gravando/, {}, SLOW);
  upload.answer(201, { data: { id: "op-1", status: "succeeded", result: { ok: true, data: { changed: true, volume: "local:import/noble-minimal.qcow2" } } } });
  await sending.findByText("A imagem noble-minimal.qcow2 foi enviada.", {}, SLOW);
  await click(sending, "Fechar");
  await waitFor(() => expect(callsTo(w, "GET", `${ROUTE}/images`).length).toBeGreaterThan(reads), SLOW);
  expect(sent(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0104 AC-019 US-003 FR-007 NFR-002
test("AC-019: a template is made from the image of the row, with the steps in the plan and in the result", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  await imageGrid(ui);
  await click(await images(ui), "Criar modelo de noble-server-cloudimg-amd64.qcow2");
  const form = await dialog("Criar modelo");
  expect(valueOf(form.getByLabelText("Nome do modelo"))).toBe("noble-server-cloudimg-amd64");
  type(form.getByLabelText("Nome do modelo"), "ubuntu-24-04");
  type(form.getByLabelText("Id"), "9001");
  type(form.getByLabelText("Disco (GiB)"), "20");
  await click(form, "Ver o plano");
  const plan = await dialog("Criar modelo ubuntu-24-04");
  await plan.findByText("Passos", {}, SLOW);
  expect(plan.getAllByRole("listitem").map((item) => item.textContent)).toEqual([expect.stringContaining("Criar a VM 9001"), expect.stringContaining("Aumentar o disco para 20 GiB"), expect.stringContaining("Converter em modelo")]);
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: proxmoxTemplateMade() } };
  await click(plan, "Confirmar");
  await (await dialog("Criar modelo ubuntu-24-04")).findByText("O modelo ubuntu-24-04 foi criado com o id 9001.", {}, SLOW);
  expect(plan.getAllByText("feito").length).toBe(3);
  expect(runs(w)).toEqual([{ command: ["proxmox", "image", "template"], args: [NOBLE], options: { connection: "casa", node: "pve1", name: "ubuntu-24-04", vmid: "9001", storage: "local-lvm", memory: "2048", cores: "2", bridge: "vmbr0", "disk-size": "20" }, confirm: true }]);
}, LONG);

// SPECSFY: SPEC-0104 AC-019 US-003 FR-007 NFR-002
test("AC-019: a new file goes by its own route, never by the operations, and leaves nothing in the browser", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/snippets", w);
  await snippetGrid(ui);
  await click(await snippets(ui), "Novo arquivo");
  const form = await dialog("Novo arquivo de cloud-init");
  const content = "#cloud-config\nuser: ana\nruncmd:\n  - echo segredo-digitado\n";
  type(await form.findByLabelText("Nome do arquivo", {}, SLOW), "novo.yaml");
  type(form.getByLabelText("Conteúdo"), content);
  expect(form.getByLabelText("Conteúdo").className).toContain("font-mono");
  await click(form, "Ver o plano");
  const plan = await dialog("Gravar novo.yaml");
  await plan.findByText("/var/lib/vz/snippets/novo.yaml", {}, SLOW);
  expect(plan.queryByText(/segredo-digitado/) === null).toBe(true);
  await click(plan, "Confirmar");
  await (await dialog("Gravar novo.yaml")).findByText("O arquivo novo.yaml foi gravado.", {}, SLOW);
  const body = { name: "novo.yaml", storage: "local", node: "pve1", content };
  expect(saves(w)).toEqual([{ ...body, dry_run: true }, body]);
  await click(plan, "Fechar");
  await closed("Gravar novo.yaml");
  expect(sent(w)).toEqual([]);
  expect(browserLeftovers()).not.toContain("segredo-digitado");
  expect(location.href).not.toContain("segredo");
}, LONG);

// SPECSFY: SPEC-0104 AC-019 US-003 FR-007 NFR-002
test("AC-019: Edit opens with the present content, waits for a change and saves over the file", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/snippets", w);
  await click(await openSnippet(ui, "base-user.yaml"), "Editar");
  const form = await dialog("Editar base-user.yaml");
  expect(valueOf(form.getByLabelText("Conteúdo"))).toBe(PVE_SNIPPET);
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(form.getByLabelText("Conteúdo"), `${PVE_SNIPPET}timezone: America/Sao_Paulo\n`);
  await click(form, "Atualizar");
  const plan = await dialog("Gravar base-user.yaml");
  await plan.findByText("web (100)", {}, SLOW);
  await click(plan, "Confirmar");
  await (await dialog("Gravar base-user.yaml")).findByText("O arquivo base-user.yaml foi gravado.", {}, SLOW);
  expect(saves(w).at(-1)).toEqual({ name: "base-user.yaml", storage: "local", node: "pve1", content: `${PVE_SNIPPET}timezone: America/Sao_Paulo\n`, overwrite: true });
  expect(sent(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0104 AC-019 US-003 FR-007 NFR-002
test("AC-019: the cloud-init of the machine has a list per part, warns about the user and sends only what changed", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/guests/100", w);
  const panel = await section(ui, "Cloud-init");
  panel.getByText("local:snippets/base-user.yaml");
  panel.getByText(/não existe no nó/);
  await click(panel, "Editar");
  const form = await dialog("Cloud-init de web");
  await waitFor(() => expect(optionsOf(form.getByLabelText("Fornecedor")).length).toBe(4), SLOW);
  expect(optionsOf(form.getByLabelText("Fornecedor"))).toEqual(["nenhum", "local:snippets/base-user.yaml", "local:snippets/rede.yaml", "local:snippets/teste.yaml"]);
  expect([valueOf(form.getByLabelText("Usuário e sistema")), valueOf(form.getByLabelText("Metadados"))]).toEqual([BASE, ""]);
  expect(form.queryByText(/substitui o usuário/) === null).toBe(true);
  type(form.getByLabelText("Usuário e sistema"), "local:snippets/teste.yaml");
  form.getByText(/substitui o usuário/);
  type(form.getByLabelText("Rede"), "");
  await click(form, "Atualizar");
  await click(await dialog("Cloud-init de web"), "Confirmar");
  await waitFor(() => expect(runs(w).length).toBe(1), SLOW);
  expect(runs(w)[0]).toEqual({ command: ["proxmox", "guest", "cloudinit", "set"], args: ["100"], options: { connection: "casa", "custom-user": "local:snippets/teste.yaml", "custom-network": "" }, confirm: true });
}, LONG);

/* ------------------------------------------------------------------ AC-020 */

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: an image that exists is sent with overwrite only after the switch, with the machines that use it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  const form = await openUpload(ui);
  pick(form, fileOf("ubuntu-26.04-live-server-amd64.iso", 5000));
  await click(form, "Ver o plano");
  const plan = await dialog("Enviar ubuntu-26.04-live-server-amd64.iso");
  await plan.findByText(/já existe neste armazenamento/, {}, SLOW);
  await plan.findByText(/web \(100\)/, {}, SLOW);
  expect(disabled(plan.getByRole("button", { name: "Confirmar" }))).toBe(true);
  expect(FakeUpload.instances.length).toBe(0);
  fireEvent.click(plan.getByRole("switch", { name: "Substituir o arquivo que existe" }));
  await click(plan, "Confirmar");
  await waitFor(() => expect(FakeUpload.instances.length).toBe(1), SLOW);
  expect(FakeUpload.last().url.searchParams.get("overwrite")).toBe("true");
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a file of cloud-init that exists is saved over only after the switch, with the machines that use it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/snippets", w);
  await snippetGrid(ui);
  await click(await snippets(ui), "Novo arquivo");
  const form = await dialog("Novo arquivo de cloud-init");
  type(await form.findByLabelText("Nome do arquivo", {}, SLOW), "base-user.yaml");
  type(form.getByLabelText("Conteúdo"), "#cloud-config\n");
  await click(form, "Ver o plano");
  const plan = await dialog("Gravar base-user.yaml");
  await plan.findByText("web (100)", {}, SLOW);
  expect(disabled(plan.getByRole("button", { name: "Confirmar" }))).toBe(true);
  fireEvent.click(plan.getByRole("switch", { name: "Substituir o arquivo que existe" }));
  await click(plan, "Confirmar");
  await (await dialog("Gravar base-user.yaml")).findByText("O arquivo base-user.yaml foi gravado.", {}, SLOW);
  expect(saves(w).map((body) => [body.dry_run, body.overwrite])).toEqual([[true, undefined], [undefined, true]]);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a file in use is removed only after the switch that sends force, and one in no use without it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/snippets", w);
  await click(await openSnippet(ui, "base-user.yaml"), "Remover");
  const plan = await dialog("Remover base-user.yaml");
  await plan.findByText("web (100)", {}, SLOW);
  expect(disabled(plan.getByRole("button", { name: "Confirmar remoção" }))).toBe(true);
  fireEvent.click(plan.getByRole("switch", { name: "Remover mesmo em uso" }));
  await click(plan, "Confirmar remoção");
  await (await dialog("Remover base-user.yaml")).findByText("O arquivo base-user.yaml foi removido.", {}, SLOW);
  await click(plan, "Fechar");
  await closed("Remover base-user.yaml");
  await click(await openSnippet(ui, "teste.yaml"), "Remover");
  const free = await dialog("Remover teste.yaml");
  await free.findByText("nenhuma máquina", {}, SLOW);
  expect(free.queryByRole("switch") === null).toBe(true);
  await click(free, "Confirmar remoção");
  await waitFor(() => expect(runs(w).length).toBe(2), SLOW);
  const removal = (volume: string, options: object = {}) => ({ command: ["proxmox", "snippet", "remove"], args: [volume], options: { connection: "casa", node: "pve1", ...options }, confirm: true });
  expect(runs(w)).toEqual([removal(BASE, { force: true }), removal("local:snippets/teste.yaml")]);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: while the file leaves, the tab asks before closing, the dialog stays open and Cancel cuts it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  expect(leavingAsks()).toBe(false);
  const file = fileOf("noble-minimal.qcow2", 1000);
  const sending = await startUpload(ui, file);
  FakeUpload.last().progress(100, 1000);
  expect(leavingAsks()).toBe(true);
  const open = openDialog("Enviar noble-minimal.qcow2")!;
  fireEvent(open, new Event("cancel", { cancelable: true }));
  fireEvent.click(open);
  fireEvent.keyDown(open, { key: "Escape" });
  expect([openDialog("Enviar noble-minimal.qcow2") === open, FakeUpload.last().aborted]).toEqual([true, false]);
  await click(sending, "Cancelar");
  await sending.findByText("O envio foi cancelado.", {}, SLOW);
  expect([FakeUpload.last().aborted, leavingAsks()]).toEqual([true, false]);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: the form refuses the extension, the lack of space and a checksum that is not one, each tied to its field", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  const form = await openUpload(ui);
  pick(form, fileOf("fotos.zip", 10));
  expect(describedBy(form.getByLabelText("Arquivo", { selector: "input" }))).toContain("não é de uma imagem");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  pick(form, fileOf("grande.qcow2", 90 * 1024 ** 3));
  expect(describedBy(form.getByLabelText("Armazenamento"))).toContain("Não cabe");
  expect(disabled(form.getByRole("button", { name: "Ver o plano" }))).toBe(true);
  // An `.img` may be either, and Proxmox takes no disk with this extension.
  pick(form, fileOf("noble (1).img", 10));
  expect(valueOf(form.getByLabelText("Tipo"))).toBe("");
  type(form.getByLabelText("Tipo"), "disk");
  expect(valueOf(form.getByLabelText("Nome no destino"))).toBe("noble-1.qcow2");
  type(form.getByLabelText("Soma de conferência"), "xyz");
  fireEvent.blur(form.getByLabelText("Soma de conferência"));
  expect(form.getByLabelText("Soma de conferência").getAttribute("aria-invalid")).toBe("true");
  expect(uploadPlans(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a plan refused by the service and an upload that Proxmox refused show the reason", async () => {
  const w = linux({}, { onFile: (call) => (call.query.get("filename") === "ruim.iso" ? { status: 400, code: "invalid_argument", message: "Storage nas is not a folder.", details: { field: "storage" } } : undefined) });
  const ui = mount("/proxmox/casa/images", w);
  const form = await openUpload(ui);
  pick(form, fileOf("ruim.iso", 10));
  await click(form, "Ver o plano");
  await (await dialog("Enviar ruim.iso")).findByText("Storage nas is not a folder.", {}, SLOW);
  await click(await dialog("Enviar ruim.iso"), "Fechar");
  pick(await dialog("Enviar imagem"), fileOf("boa.iso", 10));
  await click(await dialog("Enviar imagem"), "Ver o plano");
  await click(await dialog("Enviar boa.iso"), "Confirmar");
  await waitFor(() => expect(FakeUpload.instances.length).toBe(1), SLOW);
  FakeUpload.last().answer(201, { data: { id: "op-1", status: "failed", result: { ok: false, error: { code: 5, message: "checksum mismatch" } } } });
  await (await dialog("Enviar boa.iso")).findByText("checksum mismatch", {}, SLOW);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a template that stops in the middle tells what was done and the commands that finish it", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/images", w);
  await imageGrid(ui);
  await click(await images(ui), "Criar modelo de noble-server-cloudimg-amd64.qcow2");
  const form = await dialog("Criar modelo");
  type(form.getByLabelText("Disco (GiB)"), "20");
  await click(form, "Ver o plano");
  const title = "Criar modelo noble-server-cloudimg-amd64";
  const stopped = proxmoxTemplateStopped();
  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, data: stopped, error: { code: 5, message: "stopped" } } };
  await click(await dialog(title), "Confirmar");
  const end = await dialog(title);
  await end.findByText(/parou no meio/, {}, SLOW);
  end.getByText(stopped.failure.message);
  end.getByText(stopped.failure.finish[0]!);
  end.getByText("No nó pve1, como root:");
  end.getByText(stopped.failure.finish[1]!);
  end.getByText(stopped.failure.remove);
  expect([end.getAllByText("feito").length, end.getAllByText("falhou").length, end.getAllByText("não rodou").length]).toEqual([1, 1, 1]);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: a hidden value cannot be saved in place of the real one", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa/snippets", w);
  await click(await openSnippet(ui, "teste.yaml"), "Editar");
  const form = await dialog("Editar teste.yaml");
  const content = form.getByLabelText("Conteúdo");
  type(content, `${valueOf(content)}timezone: UTC\n`);
  expect(describedBy(content)).toContain("linha 3");
  expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(true);
  type(content, "#cloud-config\nuser: ana\ntimezone: UTC\n");
  await waitFor(() => expect(disabled(form.getByRole("button", { name: "Atualizar" }))).toBe(false), SLOW);
  expect(saves(w)).toEqual([]);
}, LONG);

// SPECSFY: SPEC-0104 AC-020 US-003 FR-007 NFR-001 NFR-003
test("AC-020: the section tells a failed read with a retry, a missing privilege, an empty list and no storage that takes files", async () => {
  const w = linux({}, { proxmoxFilesError: { snippets: { status: 502, code: "timeout", details: { kind: "timeout" } } } });
  const ui = mount("/proxmox/casa/snippets", w);
  await (await snippets(ui)).findByText("O servidor demorou demais para responder.", {}, SLOW);
  w.proxmoxFilesError = {};
  await click(await snippets(ui), "Tentar de novo");
  await snippetGrid(ui);
  reset();

  const refused = mount("/proxmox/casa/snippets", linux({}, { proxmoxFilesError: { snippets: { status: 403, code: "forbidden", details: { kind: "forbidden" } } } }));
  await (await snippets(refused)).findByText(/Datastore\.Allocate/, {}, SLOW);
  reset();

  const empty = mount("/proxmox/casa/snippets", linux({ snippets: [], token: true }));
  await (await snippets(empty)).findByText("Nenhum arquivo de cloud-init", {}, SLOW);
  (await snippets(empty)).getByText(/Datastore\.Allocate/);
  reset();

  const none = mount("/proxmox/casa/snippets", linux({ snippets: [], targets: [] }));
  await (await snippets(none)).findByText("Nenhum armazenamento aceita arquivos de cloud-init", {}, SLOW);
  (await snippets(none)).getByText("setupvibe linux proxmox storage set local --content iso,vztmpl,backup,snippets --connection casa");
  expect((await snippets(none)).queryByRole("button", { name: "Novo arquivo" }) === null).toBe(true);
}, LONG);
