/** Console of Proxmox guests and nodes on the web (spec 0098, US-003): the link to the interface of Proxmox, the command of the terminal and every state. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxCluster, proxmoxConsole, proxmoxGuest, proxmoxNodeConsole } from "./fixtures.ts";

const VM = "/proxmox/casa/guests/100";
const CT = "/proxmox/casa/guests/200";
const OPEN = "Abrir console (abre em outra aba)";
const LOGIN = /interface do Proxmox.*pede o login/;
const CT_LOGIN = /console pede o login do container.*pct enter 200/;
const NO_ADDRESS = /conexão local não tem endereço de rede/;

type Detail = Parameters<typeof proxmoxGuest>[0];
type Ui = ReturnType<typeof mount>;
type Scope = ReturnType<typeof within>;

const written: string[] = [];
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
beforeEach(() => {
  written.length = 0;
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => void written.push(text) } });
});
afterEach(() => {
  reset();
  if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
  else delete (navigator as { clipboard?: unknown }).clipboard;
});

const linux = (overrides: Partial<World> = {}) =>
  world({
    edition: "linux",
    proxmox: proxmox(proxmoxCluster()),
    proxmoxGuests: { "casa/100": proxmoxGuest(), "casa/200": proxmoxGuest({ vmid: 200, name: "banco", type: "lxc" }) },
    ...overrides,
  });
/** The VM 100 with other data, and its console built from them. */
const vm = (detail: Detail = {}, options: Parameters<typeof proxmoxConsole>[1] = {}) => {
  const { guest } = proxmoxGuest(detail);
  return linux({ proxmoxGuests: { "casa/100": proxmoxGuest({ ...detail, console: proxmoxConsole(guest, options) }) } });
};

/** The container 200 with other data, and its console built from them. */
const container = (detail: Detail = {}, options: Parameters<typeof proxmoxConsole>[1] = {}) => {
  const own = { vmid: 200, name: "banco", type: "lxc" as const, ...detail };
  return linux({ proxmoxGuests: { "casa/200": proxmoxGuest({ ...own, console: proxmoxConsole(proxmoxGuest(own).guest, options) }) } });
};

const region = async (ui: Ui, name = "Console") => within(await ui.findByRole("region", { name }));
/** The item of one node on `/proxmox`. */
const node = async (ui: Ui, name: string) => within((await (await region(ui, "Nós")).findByText(name)).closest("li")!);
const isGone = (found: unknown) => found === null;
const noLinks = (scope: Scope, name: RegExp) => scope.queryAllByRole("link", { name }).length === 0;
const describedBy = (control: HTMLElement) => (control.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
const shell = (name: string) => `Abrir shell de ${name} (abre em outra aba)`;

/* ------------------------------------------------------------------ AC-016 */

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: Abrir console is a link to the address of the console, in another tab, in the header and in the block", async () => {
  const ui = mount(VM, linux());
  await region(ui);
  const links = await ui.findAllByRole("link", { name: OPEN });
  expect(links.map((link) => [link.getAttribute("href"), link.getAttribute("target")])).toEqual(Array(2).fill([proxmoxConsole(proxmoxGuest().guest).url, "_blank"]));
});

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: the container shows its command, which the button copies and announces", async () => {
  const ui = mount(CT, linux());
  const block = await region(ui);
  await block.findByText("Console do container");
  block.getByText("setupvibe proxmox guest console 200");
  fireEvent.click(await block.findByRole("button", { name: "Copiar" }));
  await block.findByText("Copiado");
  expect(written).toEqual(["setupvibe proxmox guest console 200"]);
  await waitFor(() => expect([...document.querySelectorAll("[aria-live=polite]")].some((live) => /copiado/i.test(live.textContent ?? ""))).toBe(true));
});

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: a VM with a serial port offers the graphical console by the link and the text one by the command", async () => {
  const block = await region(mount(VM, linux()));
  await block.findByText(/porta serial.*gráfico/);
  await block.findByRole("link", { name: OPEN });
  block.getByText("setupvibe proxmox guest console 100");
  block.getByText(/abre o console de texto no terminal/);
  expect(isGone(block.queryByText(/--serial0/))).toBe(true);
});

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: the page reads the console with the guest and starts no operation", async () => {
  const w = linux();
  const ui = mount(VM, w);
  const block = await region(ui);
  fireEvent.click(await block.findByRole("button", { name: "Copiar" }));
  await block.findByText("Copiado");
  expect(callsTo(w, "POST", "/api/v1/operations").length).toBe(0);
  expect(callsTo(w, "GET", "/api/v1/proxmox/casa/guests/100").length).toBe(1);
});

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: a service that does not tell the console shows neither the block nor the action", async () => {
  const ui = mount(VM, linux({ proxmoxGuests: { "casa/100": proxmoxGuest({ console: undefined }) } }));
  await region(ui, "Discos");
  expect([isGone(ui.queryByRole("region", { name: "Console" })), noLinks(ui, /^Abrir console/)]).toEqual([true, true]);
});

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: a container that asks for a login says so and how to enter by the node", async () => {
  for (const mode of ["tty", "console"] as const) {
    const block = await region(mount(CT, container({}, { mode })));
    await block.findByText(CT_LOGIN);
    reset();
  }
});

// SPECSFY: SPEC-0098 AC-016 US-003 FR-006
test("AC-016: a container in the shell mode, one that is off and a VM do not speak of that login", async () => {
  for (const [path, w] of [[CT, container({}, { mode: "shell" })], [CT, container({ status: "stopped" })], [VM, linux()]] as const) {
    const block = await region(mount(path, w));
    await block.findByText(/^Console (do container|de texto)/);
    expect(isGone(block.queryByText(/pct enter/))).toBe(true);
    reset();
  }
});

/* ------------------------------------------------------------------ AC-017 */

// SPECSFY: SPEC-0098 AC-017 US-003 FR-006
test("AC-017: each online node offers Abrir shell, which opens its address in another tab", async () => {
  const ui = mount("/proxmox/casa", linux());
  for (const name of ["pve1", "pve3"]) {
    const link = await (await node(ui, name)).findByRole("link", { name: shell(name) });
    expect([link.getAttribute("href"), link.getAttribute("target")]).toEqual([proxmoxNodeConsole(name).url, "_blank"]);
  }
});

// SPECSFY: SPEC-0098 AC-017 US-003 FR-006
test("AC-017: the command of the shell is in a detail the person opens, with the button that copies it", async () => {
  const ui = mount("/proxmox/casa", linux());
  const item = await node(ui, "pve1");
  const command = await item.findByText("setupvibe proxmox node console pve1");
  const detail = command.closest("details")!;
  expect(detail.open).toBe(false);
  detail.open = true;
  fireEvent.click(within(detail).getByRole("button", { name: "Copiar" }));
  await within(detail).findByText("Copiado");
  expect(written).toEqual(["setupvibe proxmox node console pve1"]);
});

// SPECSFY: SPEC-0098 AC-017 US-003 FR-006
test("AC-017: an offline node offers neither the shell nor its command", async () => {
  const ui = mount("/proxmox/casa", linux());
  await (await node(ui, "pve1")).findByRole("link", { name: shell("pve1") });
  const item = await node(ui, "pve2");
  expect([noLinks(item, /^Abrir shell/), isGone(item.queryByText(/node console/))]).toEqual([true, true]);
});

// SPECSFY: SPEC-0098 AC-017 US-003 FR-006 NFR-001
test("AC-017: on a machine that is off, Abrir console is disabled and tied to the reason", async () => {
  const ui = mount(VM, vm({ status: "stopped" }));
  const block = await region(ui);
  await block.findByText("O console só abre com a máquina ligada.");
  const links = await ui.findAllByRole("link", { name: /^Abrir console/ });
  expect(links.map((link) => [link.getAttribute("aria-disabled"), link.hasAttribute("href"), describedBy(link)])).toEqual(Array(2).fill(["true", false, "O console só abre com a máquina ligada."]));
  expect(isGone(block.queryByText(/guest console/))).toBe(true);
});

// SPECSFY: SPEC-0098 AC-017 US-003 FR-006 NFR-001
test("AC-017: on a template, Abrir console is disabled and tied to its own reason", async () => {
  const ui = mount(VM, vm({ status: "stopped", template: true }));
  await region(ui);
  const links = await ui.findAllByRole("link", { name: /^Abrir console/ });
  expect(links.map((link) => [link.getAttribute("aria-disabled"), link.hasAttribute("href"), /modelo/.test(describedBy(link))])).toEqual(Array(2).fill(["true", false, true]));
});

// SPECSFY: SPEC-0098 AC-017 US-003 FR-006
test("AC-017: a VM without a serial port keeps the link and explains how to have the text console", async () => {
  const block = await region(mount(VM, vm({}, { serial: false })));
  const link = await block.findByRole("link", { name: OPEN });
  expect([link.hasAttribute("href"), link.hasAttribute("aria-disabled")]).toEqual([true, false]);
  block.getByText("Console gráfico da VM");
  block.getByText(/console de texto pede uma porta serial/);
  block.getByText("qm set 100 --serial0 socket");
  expect(isGone(block.queryByText(/guest console/))).toBe(true);
});

/* ------------------------------------------------------------------ AC-018 */

// SPECSFY: SPEC-0098 AC-018 US-003 FR-006 NFR-002
test("AC-018: the address has no ticket, token nor user, and the text says Proxmox asks for the login", async () => {
  const ui = mount(VM, linux());
  const block = await region(ui);
  const href = (await block.findByRole("link", { name: OPEN })).getAttribute("href")!;
  expect(href).not.toMatch(/ticket|token|user|root|pam|secret/i);
  block.getByText(LOGIN);
});

// SPECSFY: SPEC-0098 AC-018 US-003 FR-006 NFR-002
test("AC-018: no link hands the page of origin to the new tab, on the guest and on the nodes", async () => {
  const guest = mount(VM, linux());
  await region(guest);
  const rels = (await guest.findAllByRole("link", { name: OPEN })).map((link) => link.getAttribute("rel"));
  reset();
  const page = mount("/proxmox/casa", linux());
  await node(page, "pve1");
  const shells = (await page.findAllByRole("link", { name: /^Abrir shell/ })).map((link) => link.getAttribute("rel"));
  expect([rels, shells]).toEqual([Array(2).fill("noopener noreferrer"), Array(2).fill("noopener noreferrer")]);
});

// SPECSFY: SPEC-0098 AC-018 US-003 FR-006 NFR-001
test("AC-018: the name of each link starts with its visible text and says it opens another tab", async () => {
  const ui = mount("/proxmox/casa", linux());
  const link = await (await node(ui, "pve1")).findByRole("link", { name: shell("pve1") });
  expect([link.getAttribute("aria-label")!.startsWith(link.textContent!.trim()), link.textContent!.trim()]).toEqual([true, "Abrir shell"]);
});

// SPECSFY: SPEC-0098 AC-018 US-003 FR-006 NFR-001
test("AC-018: without an address the block explains it and shows only the command", async () => {
  const ui = mount(VM, vm({}, { address: false }));
  const block = await region(ui);
  await block.findByText(NO_ADDRESS);
  block.getByText("setupvibe proxmox guest console 100");
  expect([noLinks(ui, /^Abrir console/), isGone(block.queryByText(LOGIN))]).toEqual([true, true]);
});

// SPECSFY: SPEC-0098 AC-018 US-003 FR-006 NFR-001
test("AC-018: a node without an address explains it and shows only the command", async () => {
  const cluster = proxmoxCluster();
  const nodes = cluster.nodes.map((entry) => (entry.name === "pve1" ? { ...entry, console: proxmoxNodeConsole("pve1", { address: false }) } : entry));
  const ui = mount("/proxmox/casa", linux({ proxmox: proxmox({ ...cluster, nodes }) }));
  const item = await node(ui, "pve1");
  await item.findByText(NO_ADDRESS);
  item.getByText("setupvibe proxmox node console pve1");
  expect(noLinks(item, /^Abrir shell/)).toBe(true);
});
