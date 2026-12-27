/**
 * Files of Proxmox in the TUI (spec 0104, FR-008, AC-021 to AC-023): the disk
 * images in the list of images, the upload with its progress and its cancel, the
 * template made from a disk image, the files of cloud-init with their masked
 * content, and the own files in the cloud-init of a machine.
 *
 * The server is a fake over `fetch` or, for a local connection, over the runner
 * of the node; the files sent are small ones in the folder of each test, as the
 * database and the vault are. No test reaches a network, a Proxmox server or
 * the real `pvesh`.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes, type ThemeMode } from "../core/tui/theme";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { hasText, resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { ACCESS_KEYS } from "../tui/proxmox-access";
import { BACKUP_KEYS } from "../tui/proxmox-backups";
import { CLOUD_KEY } from "../tui/proxmox-cloudinit";
import { CLUSTER_KEYS } from "../tui/proxmox-cluster";
import { CONSOLE_KEY } from "../tui/proxmox-console";
import { PROVISION_KEYS } from "../tui/proxmox-create";
import * as data from "../tui/proxmox-data";
import { FILE_KEYS } from "../tui/proxmox-files";
import { WALL_KEYS } from "../tui/proxmox-firewall";
import { HARDWARE_KEYS } from "../tui/proxmox-hardware";
import { JOB_KEYS } from "../tui/proxmox-jobs";
import { LIFECYCLE_KEYS } from "../tui/proxmox-lifecycle";
import { MEDIA_KEYS } from "../tui/proxmox-media";
import { NETWORK_KEYS } from "../tui/proxmox-network";
import { STORAGE_KEYS } from "../tui/proxmox-storage";

const { proxmoxTuiDeps } = data;
const GB = 1024 ** 3;
const MB = 1024 ** 2;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Big frames and many states take more than the default on a busy machine. */
const LONG = 20_000;
const PAGE_DOWN = "\x1b[6~";
const DISK = "local:import/noble-server.qcow2";
const BASE = "local:snippets/base-user.yaml";
const PASSWORD = "S3nha-do-Snippet";
const CONTENT = `#cloud-config\nhostname: web\npassword: ${PASSWORD}\ntimezone: America/Sao_Paulo\n`;
const UPLOAD = "POST /nodes/pve1/storage/local/upload";
const FOLDER = "/var/lib/vz/snippets";
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

type Row = Record<string, any>;

/** One node with a storage of files, one of disks and one of ISOs only; `web-01` uses a file of cloud-init. */
function cluster() {
  const self = {
    definitions: [
      { storage: "isos", type: "dir", path: "/srv/isos", content: "iso" },
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,vztmpl,import,snippets" },
      { storage: "local-lvm", type: "lvmthin", content: "images,rootdir" },
    ] as Row[],
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running" },
      { vmid: 101, type: "qemu", node: "pve1", name: "banco", status: "stopped" },
    ] as Row[],
    configs: {
      100: { name: "web-01", ostype: "l26", cores: 2, memory: 4096, scsi0: "local-lvm:vm-100-disk-0,size=32G", ide2: "local-lvm:vm-100-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", ciuser: "ana", cicustom: `user=${BASE}` },
      101: { name: "banco", ostype: "l26", cores: 2, memory: 4096, scsi0: "local-lvm:vm-101-disk-0,size=32G", ide2: "local-lvm:vm-101-cloudinit,media=cdrom", net0: "virtio=BC:24:11:00:00:02,bridge=vmbr0" },
    } as Record<number, Row>,
    volumes: [
      { volid: "local:iso/debian-13.iso", content: "iso", size: 700 * MB },
      { volid: "local:vztmpl/alpine-3.22.tar.xz", content: "vztmpl", size: 3 * MB },
      { volid: DISK, content: "import", format: "qcow2", size: 600 * MB },
      { volid: BASE, content: "snippets", size: CONTENT.length },
      { volid: "local:snippets/rede.yaml", content: "snippets", size: 80 },
    ] as Row[],
    available: 100 * GB,
    nextid: "9000",
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ line: string; form: Record<string, string> }>,
    argv: [] as string[],
    /** Files of the node, by path. */
    files: { [`${FOLDER}/base-user.yaml`]: CONTENT, [`${FOLDER}/rede.yaml`]: "version: 2\n" } as Record<string, string>,
    /** Bytes of the body of an upload that were read, and what it waits for in the middle. */
    received: 0,
    holdUpload: undefined as Promise<void> | undefined,
    holdTasks: undefined as Promise<void> | undefined,
    holdSnippets: undefined as Promise<void> | undefined,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map(({ line, form }) => [line, form] as const),
    /** Anything that changes the server or the disk of the node. */
    changes: () => [...self.sent().map(([line]) => line), ...self.argv.filter((a) => /^(install|mv|mkdir|cp|rm) /.test(a))],
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (found: unknown = null) => Response.json({ data: found });
      const refusal = self.fail[`${method} ${path}`] ?? self.fail[`${method} ${path}?${form.content}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      const upid = (type: string) => ok(`UPID:pve1:0001:0002:0003:${type}::root@pam:`);
      if (path === "/nodes") return ok([{ node: "pve1", status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }]);
      if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "10.0.0.1", local: 1, online: 1 }]);
      if (path === "/cluster/nextid") return ok(self.nextid);
      if (path === "/cluster/resources") return ok(form.type === "storage" ? self.definitions.map((d) => ({ node: "pve1", storage: d.storage, plugintype: d.type, content: d.content, shared: 0, status: "available", disk: 200 * GB, maxdisk: 400 * GB })) : self.guests.map((g) => ({ cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...g })));
      if (path === "/storage") return ok(self.definitions);
      const definition = path.match(/^\/storage\/([^/]+)$/)?.[1];
      if (definition) return ok(self.definitions.find((d) => d.storage === definition));
      if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
      const rest = path.replace("/nodes/pve1/", "");
      if (rest === "storage") return ok(self.definitions.map((d) => ({ storage: d.storage, active: 1, enabled: 1, total: 400 * GB, used: 200 * GB, avail: self.available })));
      if (rest === "network") return ok([{ iface: "vmbr0", active: 1 }, { iface: "vmbr1", active: 1 }]);
      const storage = rest.match(/^storage\/([^/]+)\/content$/)?.[1];
      if (storage) return ok(self.volumes.filter((v) => v.volid.startsWith(`${storage}:`) && (form.content === undefined || v.content === form.content)));
      const [, , volume = ""] = rest.match(/^storage\/([^/]+)\/content\/(.+)$/) ?? [];
      if (method === "GET" && volume) return ok({ size: 3 * GB, format: "qcow2", path: "/var/lib/vz/import/x" });
      if (method === "DELETE") { self.volumes = self.volumes.filter((v) => v.volid !== volume); return upid("imgdel"); }
      if (rest === "storage/local/download-url") { self.volumes.push({ volid: `local:${form.content}/${form.filename}`, content: form.content, size: 400 * MB }); return upid("download"); }
      if (rest === "storage/local/upload") { self.volumes.push({ volid: `local:${form.content}/${form.filename}`, content: form.content, size: self.received }); return upid("imgcopy"); }
      if (method === "POST" && rest === "qemu") { self.guests.push({ vmid: Number(form.vmid), type: "qemu", node: "pve1", name: form.name, status: "stopped" }); self.configs[Number(form.vmid)] = { name: form.name }; return upid("qmcreate"); }
      const [, vmid = "", what] = rest.match(/^qemu\/(\d+)\/([\w/]+)$/) ?? [];
      if (what === "resize" || what === "template") return upid("qm");
      if (what === "cloudinit") return ok(method === "GET" ? [] : null);
      if (what === "status/current") return ok({ ...self.guests.find((g) => String(g.vmid) === vmid), cpus: 2 });
      if (what === "snapshot") return ok([{ name: "current" }]);
      if (what === "config" && method === "GET") return ok(self.configs[Number(vmid)]);
      if (what === "config") {
        const { delete: gone = "", ...values } = form;
        Object.assign(self.configs[Number(vmid)]!, values);
        for (const name of gone.split(",").filter(Boolean)) delete self.configs[Number(vmid)]![name];
        return upid("qmconfig");
      }
      return ok([]);
    },
    async answer(method: string, path: string, form: Record<string, string>): Promise<Response> {
      if (path.includes("/tasks/")) await self.holdTasks;
      if (form.content === "snippets" && method === "GET") await self.holdSnippets;
      return self.handle(method, path, form);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      return self.answer(init.method, decodeURIComponent(at.pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? at.search)));
    },
    /** Reads the body as a server does, stops in the middle while it is held, and ends as `fetch` does when it is cut. */
    upload: async (url: string, init: { body: ReadableStream<Uint8Array>; signal: AbortSignal; headers: Record<string, string> }) => {
      const total = Number(init.headers["Content-Length"]);
      const parts: Uint8Array[] = [];
      for await (const chunk of init.body) {
        parts.push(chunk);
        self.received += chunk.length;
        if (self.received < total / 2 || !self.holdUpload) continue;
        const cut = new Promise<never>((_, reject) => init.signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError"))));
        await Promise.race([self.holdUpload, cut]);
      }
      const form = await new Response(Buffer.concat(parts), { headers: { "Content-Type": init.headers["Content-Type"]! } }).formData();
      const fields: Record<string, string> = {};
      for (const [name, value] of form.entries()) fields[name] = typeof value === "string" ? value : value.name;
      return self.answer("POST", decodeURIComponent(new URL(url).pathname.replace("/api2/json", "")), fields);
    },
    /** The runner of the node: `pvesh` and the few commands that touch its files. Nothing runs. */
    run: async (command: string[]) => {
      self.argv.push(command.join(" "));
      const done = { code: 0, stdout: "", stderr: "" };
      if (command[0] === "cat") return self.files[command.at(-1)!] === undefined ? { ...done, code: 1, stderr: "No such file or directory" } : { ...done, stdout: self.files[command.at(-1)!]! };
      if (command[0] === "install") self.files[command.at(-1)!] = readFileSync(command.at(-2)!, "utf8");
      if (command[0] === "mv") {
        const [from, to] = [command.at(-2)!, command.at(-1)!];
        self.files[to] = self.files[from]!;
        delete self.files[from];
        const volid = `local:snippets/${to.split("/").at(-1)}`;
        if (to.startsWith(FOLDER) && !self.volumes.some((v) => v.volid === volid)) self.volumes.push({ volid, content: "snippets", size: self.files[to]!.length });
      }
      if (command[0] !== "pvesh") return done;
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const body = (await (await self.answer(VERBS[command[1]!]!, command[2]!, form)).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { ...done, stdout: JSON.stringify(body.data) };
    },
  };
  return self;
}
type Server = ReturnType<typeof cluster>;

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; /** The connection runs on the node, as root. */ local?: boolean; before?: (server: Server) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", local = false, before }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvf-"));
  const names = [HOME_VARIABLE, "SETUPVIBE_LANG", MASTER_KEY_VARIABLE, "SETUPVIBE_ICONS"];
  const saved = names.map((name) => process.env[name]);
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  delete process.env[MASTER_KEY_VARIABLE];
  resetTuiLanguage();
  resetIcons();
  const db = openServiceDb({ path: join(dir, "service.db") });
  const server = cluster();
  before?.(server);
  const deps = { db, fetch: server.fetch as never, upload: server.upload as never, run: server.run as never, isRoot: () => true, which: () => local, now: () => new Date("2026-12-27T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection(local ? { name: "casa", local: true } : { name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  const run = spyOn(data, "runProxmox");
  cleanup.push(async () => {
    run.mockRestore();
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const key of Object.keys(proxmoxTuiDeps)) delete (proxmoxTuiDeps as Record<string, unknown>)[key];
    db.close();
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    rmSync(dir, { recursive: true, force: true });
  });
  /** Every frame the test drew, to look for what may not be on any. */
  const seen: string[] = [];
  const frame = () => { const text = ui.captureCharFrame(); seen.push(text); return text; };
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await ui.renderOnce(); } frame(); };
  /** Draws until the text is on the screen; fails with the frame after two seconds. */
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 200 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const column = (at: number) => frame().split("\n").map((l) => l.split("│").at(at) ?? "").join(" ").replace(/[\s█▀▄▌]+/g, " ");
  /** The last panel of each line without borders and line breaks, for a text that wraps; and the first one, which is the one of the lists. */
  const flat = () => column(-2);
  const left = () => column(1);
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + Math.min(4, text.length - 1), y);
    await draw();
  };
  /** Every page of the panel, which a short terminal only shows with PgDn. */
  const pages = async (n = 5) => { let text = flat(); for (let i = 0; i < n; i++) { await key(PAGE_DOWN); text += flat(); } return text; };
  /** Tab until the field is on the screen, in a form that scrolls, and then a click on it. */
  const field = async (label: string) => {
    for (let i = 0; i < 40 && !frame().includes(`│  ${label}`); i++) await key("TAB");
    await click(`│  ${label}`);
  };
  /** Steps a choice until the option is the chosen one. */
  const option = async (label: string, value: string) => {
    await field(label);
    const on = () => new RegExp(`│  ${label}.*(?:◉ |‹ )${value}(?: |$)`, "m").test(frame());
    for (let i = 0; i < 40 && !on(); i++) await key("ARROW_RIGHT");
    if (!on()) throw new Error(`${value} is not chosen:\n${frame()}`);
  };
  /** Clears the field with the focus and types another value. */
  const retype = async (label: string, text: string) => { await field(label); for (let i = 0; i < 40; i++) await key("BACKSPACE"); await type(text); };
  const images = async () => { await see("scsi0"); await key("y"); await see("debian-13.iso"); };
  const snippets = async (first: string | RegExp = "▌ base-user.yaml") => { await see("scsi0"); await key("\\"); await see(first); };
  /** Selects a line with the arrows. */
  const pick = async (name: string) => {
    const at = () => frame().includes(`▌ ${name}`);
    for (let i = 0; i < 12; i++) await key("k");
    for (let i = 0; i < 12 && !at(); i++) await key("j");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
  };
  const bar = () => frame().split("\n")[height - 1]!;
  /** What the screen asked the command last. */
  const asked = () => run.mock.calls.at(-1)![0];
  /** A file of the person; returns its path. */
  const file = (name: string, content: string | Uint8Array = "conteudo") => { const path = join(dir, name); writeFileSync(path, content); return path; };
  /** The panels under the header, which carries the clock and the real system. The folder and the time change on each run. */
  const pinned = async (name: string) => {
    const panels = frame().replaceAll(dir, "/home/ana/x".padEnd(dir.length, "x")).replace(/\d+ s\b/g, "0 s").split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const at = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(at, panels);
    expect(panels).toBe(await at.text());
  };
  await see("web-01");
  return { ui, server, run, dir, width, height, seen, frame, flat, left, draw, see, key, type, click, pages, field, option, retype, images, snippets, pick, bar, asked, file, pinned };
}
type Harness = Awaited<ReturnType<typeof fixture>>;

/** Opens the upload and fills the path of the file. */
async function uploading(h: Harness, path: string) {
  await h.images();
  await h.key("e");
  await h.see("Enviar imagem para casa");
  await h.field("Arquivo");
  await h.type(path);
}
/** From the form to the server, up to what is on the screen in the middle. */
async function sending(h: Harness, path: string) {
  await uploading(h, path);
  await h.option("Armazenamento", "local");
  await h.key("RETURN");
  await h.see("Tecle e de novo");
  await h.key("e");
}
const CLOUD_IMAGE = "https://cloud.debian.org/images/debian-13-genericcloud.qcow2";
const NOBLE_IMG = "https://cloud-images.ubuntu.com/noble-minimal.img";
/** The words of the download form alone, without the panels around it, for a text that wraps. */
function downloadForm(h: Harness): string {
  const lines = h.frame().split("\n");
  const from = lines.findIndex((line) => line.includes("╭─ Baixar imagem em"));
  const left = lines[from]!.indexOf("╭─ Baixar");
  const right = lines[from]!.indexOf("╮", left);
  return lines.slice(from, lines.findIndex((line) => line.includes("Esc cancela"))).map((line) => line.slice(left + 1, right)).join(" ").replace(/\s+/g, " ");
}
/** Opens the download and fills the address. */
async function downloading(h: Harness, url: string) {
  await h.images();
  await h.key("n");
  await h.see("Baixar imagem em casa");
  await h.field("Endereço");
  await h.type(url);
}
const held = () => { let free = () => {}; const promise = new Promise<void>((resolve) => { free = resolve; }); return { promise, free: () => free() }; };
const logsOf = (dir: string) => readdirSync(join(dir, "logs")).map((name) => readFileSync(join(dir, "logs", name), "utf8")).join("\n");

describe("Disk images, the upload and the template in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: the list has the disk images with their format, and f goes through the types`, async () => {
      const h = await fixture({ width, height });
      await h.images();
      expect(h.frame()).toContain("y · Imagens · 3 · casa");
      await h.pick("noble-server.qcow2");
      expect(h.left()).toContain("Imagens de disco · 1");
      expect(h.left()).toContain("qcow2 · local · pve1 · 600 MB");
      // In the shortest terminal the selected image scrolls the buttons away: the key bar has them.
      if (height > 24) for (const button of ["[n] Baixar", "[e] Enviar", "[t] Criar modelo", "[f] Tipo", "[d] Apagar"]) expect(h.frame()).toContain(button);
      await h.pinned("files-images");
      await h.key("f");
      await h.see("Imagens · 1/3 · ISO");
      expect(h.frame()).not.toContain("[t] Criar modelo");
      await h.key("f");
      await h.key("f");
      await h.see("Imagens · 1/3 · Disco");
      expect(h.frame()).toContain("▌ noble-server.qcow2");
      expect(h.frame()).not.toContain("debian-13.iso");
      await h.key("ESCAPE");
      await h.see("Imagens · 3 · casa");
      await h.key("ESCAPE");
      await h.see("Máquinas · ");
      expect(h.server.changes()).toEqual([]);
    }, LONG);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: an upload goes by path, with a meter of what was sent, and x cancels it after asking`, async () => {
      const h = await fixture({ width, height });
      const path = h.file("fedora.qcow2", new Uint8Array(8 * MB));
      const wait = held();
      h.server.holdUpload = wait.promise;
      await sending(h, path);
      await h.see("Em andamento · Enviar imagem");
      await h.see(/━+ +\d+% .*de 8,?\.?0? ?MB/);
      expect(h.asked()).toMatchObject({ path: ["image", "upload"], args: [path], options: { node: "pve1", storage: "local" } });
      expect(h.frame()).toMatch(/\[x\] Cancelar o envio/);
      expect(h.bar()).toContain("cancelar o envio");
      // The meter moves ten times a second at most: after a second it has what went for real.
      await Bun.sleep(1100);
      await h.draw();
      await h.pinned("files-upload");
      await h.key("x");
      await h.see("Cancelar o envio de fedora.qcow2?");
      await h.key("ESCAPE");
      expect(h.frame()).toContain("Em andamento · Enviar imagem");
      expect(h.frame()).not.toContain("Cancelar o envio de fedora.qcow2?");
      await h.key("x");
      await h.key("x");
      await h.see("○ Enviar imagem · fedora.qcow2 · cancelado");
      expect(h.flat()).toContain("Nada foi gravado no armazenamento");
      expect(h.server.sent()).toEqual([]);
      wait.free();
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 the plan of an upload has the file, the size, the destination and the space, and the end selects the new image", async () => {
    const h = await fixture();
    const path = h.file("fedora.qcow2", new Uint8Array(2 * MB));
    await uploading(h, path);
    expect(h.frame()).toMatch(/◉ local/);
    // The storage that only takes ISOs is not offered for a disk image.
    expect(h.frame()).not.toMatch(/[○◉] isos/);
    await h.key("RETURN");
    await h.see("Plano · Enviar imagem");
    await h.see("Tecle e de novo");
    const plan = (await h.pages(3)).replaceAll(" ", "");
    for (const part of ["TipoDisco", "2.0MB", "100GB", "local:import/fedora.qcow2", "proxmoximageupload", "/upload"]) expect(plan).toContain(part);
    expect(h.server.changes()).toEqual([]);
    const wait = held();
    h.server.holdTasks = wait.promise;
    await h.key("e");
    await h.see("✓ Envio do arquivo");
    // Proxmox has the file: there is nothing left to cut.
    expect(h.frame()).not.toContain("[x] Cancelar o envio");
    await h.key("x");
    expect(h.frame()).not.toContain("Cancelar o envio de");
    wait.free();
    await h.see("✓ Enviar imagem");
    expect(h.server.sent()).toEqual([[UPLOAD, { content: "import", filename: "fedora.qcow2" }]]);
    await h.key("RETURN");
    await h.see("▌ fedora.qcow2");
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 a file that exists is a refusal that only its name, typed, turns into a replacement", async () => {
    const h = await fixture();
    await uploading(h, h.file("debian-13.iso"));
    await h.option("Armazenamento", "local");
    await h.key("RETURN");
    await h.see("Digite o nome debian-13.iso");
    expect(h.flat()).toContain("✗ Já existe local:iso/debian-13.iso em pve1");
    expect(h.flat()).toContain("--overwrite");
    await h.type("outro");
    await h.key("RETURN");
    expect(h.flat()).toContain("✗ O texto não confere");
    expect(h.server.changes()).toEqual([]);
    for (let i = 0; i < 5; i++) await h.key("BACKSPACE");
    await h.type("debian-13.iso");
    await h.key("RETURN");
    await h.see("✓ Enviar imagem");
    expect(h.asked().options.overwrite).toBe(true);
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 no storage that takes the type, no space, a wrong checksum and a missing file keep the form as it was filled", async () => {
    const none = await fixture({ before: (s) => { s.definitions[1]!.content = "iso,vztmpl"; } });
    await uploading(none, none.file("fedora.qcow2"));
    await none.field("Armazenamento");
    expect(none.frame()).toContain("Nenhum armazenamento");
    await none.key("RETURN");
    expect(none.frame()).toContain("Enviar imagem para casa");
    expect(none.frame()).toContain("Imagens de disco");
    await none.key("ESCAPE");

    const full = await fixture({ before: (s) => { s.available = 3; } });
    const path = full.file("fedora.iso");
    await uploading(full, path);
    await full.key("RETURN");
    await full.see("O plano foi recusado");
    expect(full.flat()).toContain("O arquivo não cabe no armazenamento");
    await full.key("RETURN");
    await full.see("Enviar imagem para casa");
    expect(full.frame()).toContain("fedora.iso");
    await full.key("ESCAPE");

    const sum = await fixture();
    await uploading(sum, sum.file("fedora.iso"));
    await sum.option("Verificação", "sha256");
    await sum.field("Soma");
    await sum.type("xyz");
    await sum.key("RETURN");
    expect(sum.frame()).toContain("Use só dígitos hexadecimais.");
    await sum.retype("Soma", "ab".repeat(32));
    await sum.key("RETURN");
    await sum.see("Tecle e de novo");
    expect(sum.asked().options).toMatchObject({ "checksum-algorithm": "sha256", checksum: "ab".repeat(32) });

    const gone = await fixture();
    await uploading(gone, join(gone.dir, "sumiu.iso"));
    await gone.key("RETURN");
    await gone.see("O arquivo não existe nesta máquina");
    expect(gone.flat()).toContain("→ Confira o caminho no formulário");
    expect(gone.server.changes()).toEqual([]);
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 a token without the privilege is told which one and where", async () => {
    const h = await fixture({ before: (s) => { s.fail[UPLOAD] = { status: 403, message: "Permission check failed" }; } });
    await sending(h, h.file("a.iso"));
    await h.see("✗ Enviar imagem");
    expect(h.flat()).toMatch(/Datastore\.AllocateTemplate/);
    expect(h.flat()).toMatch(/\/storage\/local/);
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 the copy of a local connection says that it has no meter and no cancel", async () => {
    const h = await fixture({ local: true });
    const wait = held();
    const run = h.server.run;
    proxmoxTuiDeps.run = (async (command: string[]) => { if (command[0] === "install") await wait.promise; return run(command); }) as never;
    await sending(h, h.file("a.iso"));
    await h.see("Em andamento · Enviar imagem");
    await h.see("A cópia no próprio nó não informa quanto falta");
    expect(h.frame()).not.toContain("[x] Cancelar");
    wait.free();
    await h.see("✓ Enviar imagem");
  }, LONG);

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: a template is made from the selected disk image, step by step`, async () => {
      const h = await fixture({ width, height });
      await h.images();
      await h.pick("noble-server.qcow2");
      await h.key("t");
      await h.see("Criar modelo de noble-server.qcow2");
      for (const label of ["ID", "Nome", "Armazenamento", "Memória", "Núcleos", "Bridge", "Disco"]) { await h.field(label); expect(h.frame()).toContain(`│  ${label}`); }
      await h.field("ID");
      await h.pinned("files-template");
      await h.retype("Disco", "20");
      await h.key("RETURN");
      await h.see("Tecle t de novo");
      const plan = await h.pages(5);
      for (const part of [/VM 9000 · noble-server/, /1 → Criar|1\. Criar a VM 9000/, /2\. Aumentar o disco para 20 GiB/, /3\. Converter em modelo/, /vmbr0/]) expect(plan).toMatch(part);
      expect(h.server.changes()).toEqual([]);
      await h.key("t");
      await h.see("✓ Criar modelo");
      expect(h.server.sent().map(([line]) => line)).toEqual(["POST /nodes/pve1/qemu", "PUT /nodes/pve1/qemu/9000/resize", "POST /nodes/pve1/qemu/9000/template"]);
      expect(h.server.sent()[0]![1]).toMatchObject({ vmid: "9000", name: "noble-server", memory: "2048", cores: "2", net0: "virtio,bridge=vmbr0" });
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 a template that stops in the middle has each step, what failed and the commands that finish it", async () => {
    const h = await fixture({ before: (s) => { s.fail["PUT /nodes/pve1/qemu/9000/resize"] = { status: 500, message: "no space left" }; } });
    await h.images();
    await h.pick("noble-server.qcow2");
    await h.key("t");
    await h.see("Criar modelo de");
    await h.retype("Disco", "20");
    await h.key("RETURN");
    await h.see("Tecle t de novo");
    await h.key("t");
    await h.see("✗ Criar modelo");
    const text = await h.pages(4);
    for (const part of [/✓ Criar a VM 9000 · feito/, /✗ Aumentar o disco para 20 GiB · falhou/, /○ Converter em modelo · não rodou/, /no space left/, /guest resize 9000 --disk scsi0 --size 20G/, /No nó pve1, como root/, /qm template 9000/, /guest remove 9000/]) expect(text).toMatch(part);
    expect(text).not.toContain("(on node");
    // The same form would ask for the id of the VM that is there.
    expect(h.bar()).not.toContain("formulário");
  }, LONG);
});

describe("The download of a disk image in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-021
    test(`AC-021 ${width}×${height}: an address of a disk image offers only the storages that take it, and is downloaded as one`, async () => {
      const h = await fixture({ width, height, before: (server) => server.definitions.push({ storage: "vmware", type: "esxi", content: "import" }) });
      await downloading(h, CLOUD_IMAGE);
      await h.field("Tipo");
      expect(h.frame()).toContain("Pelo final do nome: Disco.");
      expect(h.frame()).toMatch(/◉ local/);
      for (const other of ["isos", "vmware"]) expect(h.frame()).not.toMatch(new RegExp(`[○◉] ${other}`));
      await h.key("RETURN");
      await h.see("Plano · Baixar imagem");
      await h.see("Tecle n de novo");
      expect((await h.pages(3)).replaceAll(" ", "")).toContain("local:import/debian-13-genericcloud.qcow2");
      expect(h.server.changes()).toEqual([]);
      await h.key("n");
      await h.see("✓ Baixar imagem");
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/storage/local/download-url", { content: "import", filename: "debian-13-genericcloud.qcow2", url: CLOUD_IMAGE }]]);
    }, LONG);
  }

  // SPECSFY: AC-021
  test("AC-021 an .img downloaded as a disk asks for the name with the extension of its format, on that field", async () => {
    const h = await fixture();
    await downloading(h, NOBLE_IMG);
    await h.field("Tipo");
    expect(downloadForm(h)).toContain("Um .img é ISO, a não ser que você escolha Disco.");
    await h.option("Tipo", "Disco");
    await h.field("Nome do arquivo");
    expect(downloadForm(h)).toContain("O Proxmox não aceita disco com .img.");
    await h.field("Armazenamento");
    await h.key("RETURN");
    expect(downloadForm(h)).toContain("O Proxmox não aceita disco com .img. Dê um nome que termine em .qcow2, .raw ou .vmdk.");
    expect(h.frame()).not.toContain("Plano · Baixar imagem");
    expect(h.run).not.toHaveBeenCalled();
    // The refusal leaves the focus on the name: typing goes there.
    await h.type("noble.qcow2");
    await h.key("RETURN");
    await h.see("Plano · Baixar imagem");
    await h.see("Tecle n de novo");
    expect(h.asked()).toMatchObject({ path: ["image", "download"], options: { url: NOBLE_IMG, filename: "noble.qcow2", kind: "disk", storage: "local" } });
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 without a storage that takes disk images the download says which content is missing and keeps the form", async () => {
    const h = await fixture({ before: (server) => { server.definitions[1]!.content = "iso,vztmpl,snippets"; server.volumes = server.volumes.filter((v) => v.content !== "import"); } });
    await downloading(h, CLOUD_IMAGE);
    await h.field("Armazenamento");
    const missing = "Nenhum armazenamento ativo de pve1 guarda Imagens de disco. Ligue o conteúdo com a tecla =.";
    expect(downloadForm(h)).toContain(missing);
    await h.field("Tipo");
    await h.key("RETURN");
    expect(downloadForm(h)).toContain(missing);
    expect(h.frame()).toContain("Baixar imagem em casa");
    expect(h.run).not.toHaveBeenCalled();
  }, LONG);
});

describe("Files of cloud-init in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-022
    test(`AC-022 ${width}×${height}: each file has its storage, size and use, and the content comes masked and says so`, async () => {
      const h = await fixture({ width, height, local: true });
      await h.snippets();
      expect(h.frame()).toContain("\\ · Arquivos de cloud-init · 2");
      expect(h.frame()).toMatch(/base-user\.yaml .*● em uso/);
      expect(h.left()).toContain(`local · pve1 · ${CONTENT.length} B`);
      // The content is read after a pause; in a short terminal it is under the fold.
      if (width >= 110) await h.see(/mascarad/);
      else { await Bun.sleep(300); await h.draw(); }
      await h.pinned("files-snippets");
      // Below 110 columns the detail is under the selected file, over the next one.
      const text = `${h.left()} ${await h.pages(4)}`;
      expect(text).toMatch(/rede\.yaml .*○ sem uso/);
      for (const part of [/Usado por web-01 \(100\) · user/, /password: \(oculta\)/, /timezone: America\/Sao_Paulo/, /mascarado: senhas/]) expect(text).toMatch(part);
      expect(h.seen.join("")).not.toContain(PASSWORD);
      expect(h.server.changes()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Máquinas · ");
    }, LONG);
  }

  // SPECSFY: AC-022
  test("AC-022 a file is written from a path: the plan has the destination and never the content", async () => {
    const h = await fixture({ local: true });
    await h.snippets();
    await h.key("n");
    await h.see("Novo arquivo de cloud-init em casa");
    await h.field("Nome");
    await h.type("novo.yaml");
    await h.field("Arquivo");
    const path = h.file("origem.yaml", CONTENT);
    await h.type(path);
    await h.key("RETURN");
    await h.see("Tecle n de novo");
    const plan = (await h.pages(3)).replaceAll(" ", "");
    for (const part of [`${FOLDER}/novo.yaml`, `${CONTENT.length}B`, "--from"]) expect(plan).toContain(part);
    expect(plan).not.toContain("timezone");
    expect(h.server.changes()).toEqual([]);
    await h.key("n");
    await h.see("✓ Gravar arquivo");
    expect(h.server.files[`${FOLDER}/novo.yaml`]).toBe(CONTENT);
    expect(h.asked()).toMatchObject({ path: ["snippet", "write"], args: ["novo.yaml"], options: { storage: "local", from: path } });
    await h.key("RETURN");
    await h.see("▌ novo.yaml");
    expect([h.seen.join(""), logsOf(h.dir), ...h.server.argv].join("\n")).not.toContain(PASSWORD);
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the update of a file in use says who uses it, asks for its name and refuses the masked text", async () => {
    const h = await fixture({ local: true });
    await h.snippets();
    await h.key("i");
    await h.see("Atualizar base-user.yaml");
    await h.type(h.file("mascarado.yaml", "#cloud-config\npassword: (oculta)\n"));
    await h.key("RETURN");
    await h.see("O plano foi recusado");
    expect(h.flat()).toContain("ainda tem um valor mascarado");
    await h.key("RETURN");
    await h.see("Atualizar base-user.yaml");
    await h.retype("Arquivo", "");
    for (let i = 0; i < 120; i++) await h.key("BACKSPACE");
    await h.type(h.file("certo.yaml", "#cloud-config\nhostname: novo\n"));
    await h.key("RETURN");
    await h.see("Digite o nome base-user.yaml");
    expect(h.flat()).toContain("web-01 (100)");
    expect(h.flat()).toContain("--overwrite");
    await h.type("base-user.yaml");
    await h.key("RETURN");
    await h.see("✓ Gravar arquivo");
    expect(h.server.files[`${FOLDER}/base-user.yaml`]).toContain("hostname: novo");
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 by token the panel has the path on the node, the writes are off with the reason, and the removal works", async () => {
    const h = await fixture();
    await h.snippets();
    const text = await h.pages(3);
    expect(text).toContain(`${FOLDER}/base-user.yaml`);
    expect(text).toMatch(/só aparece com uma conexão local/);
    expect(h.left()).toMatch(/○ \[n\] Novo arquivo · \[i\] Atualizar/);
    expect(h.bar()).not.toContain("criar");
    for (const key of ["n", "i"]) {
      await h.key(key);
      await h.see("O plano foi recusado");
      expect(h.flat()).toContain("A API do Proxmox não recebe nem mostra o conteúdo");
      expect(h.flat()).toContain("→ Grave o arquivo no nó, em /var/lib/vz/snippets/");
      await h.key("ESCAPE");
    }
    await h.pick("rede.yaml");
    await h.key("d");
    await h.see("Tecle d de novo");
    await h.key("d");
    await h.see("✓ Remover arquivo");
    expect(h.server.changes()).toEqual(["DELETE /nodes/pve1/storage/local/content/local:snippets/rede.yaml"]);
    expect(h.server.argv).toEqual([]);
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 a file in use is only removed by its name, typed, which adds --force", async () => {
    const h = await fixture();
    await h.snippets();
    await h.key("d");
    await h.see("Digite o nome base-user.yaml");
    expect(h.flat()).toContain("✗ Em uso por web-01 (100)");
    expect(h.flat()).toContain("--force");
    await h.type("base-user.yaml");
    await h.key("RETURN");
    await h.see("✓ Remover arquivo");
    expect(h.asked().options).toMatchObject({ node: "pve1", force: true });
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the filter, the empty list, the read, the error and the privilege have their own words", async () => {
    const h = await fixture();
    await h.snippets();
    await h.key("/");
    await h.type("rede");
    await h.see("Arquivos de cloud-init · 1/2");
    expect(h.frame()).not.toContain("base-user.yaml");
    await h.key("RETURN");
    await h.key("ESCAPE");
    await h.see("base-user.yaml");
    expect(h.frame()).toContain("▌ rede.yaml");

    const wait = held();
    const reading = await fixture({ before: (s) => { s.holdSnippets = wait.promise; } });
    await reading.snippets("… Lendo os arquivos de cloud-init");
    wait.free();
    await reading.see("▌ base-user.yaml");

    const off = await fixture({ before: (s) => { s.definitions[1]!.content = "iso"; } });
    await off.snippets("○ Nenhum armazenamento guarda arquivos de cloud-init");
    expect(off.left()).toContain("proxmox storage set");

    const empty = await fixture({ before: (s) => { s.volumes = s.volumes.filter((v) => v.content !== "snippets"); } });
    await empty.snippets("○ Nenhum arquivo de cloud-init");
    expect(empty.left()).toContain("Datastore.Allocate");

    const broken = await fixture({ before: (s) => { s.fail["GET /nodes/pve1/storage/local/content?snippets"] = { status: 500, message: "disk is gone" }; } });
    await broken.snippets("✗ com erro");
    expect(broken.left()).toContain("disk is gone");

    const forbidden = await fixture({ before: (s) => { s.fail["DELETE /nodes/pve1/storage/local/content/local:snippets/rede.yaml"] = { status: 403, message: "Permission check failed" }; } });
    await forbidden.snippets();
    await forbidden.pick("rede.yaml");
    await forbidden.key("d");
    await forbidden.see("Tecle d de novo");
    await forbidden.key("d");
    await forbidden.see("✗ Remover arquivo");
    expect(forbidden.flat()).toMatch(/Datastore\.Allocate/);
    expect(forbidden.flat()).toMatch(/\/storage\/local/);
  }, LONG);
});

describe("Own files in the cloud-init of a machine", () => {
  const form = async (h: Harness, name = "banco (101)") => {
    await h.see("scsi0");
    if (name.startsWith("banco")) { await h.key("j"); await h.see("Detalhes · banco"); await h.see("scsi0"); }
    await h.key(",");
    await h.see("▌ Editar");
    await h.key("RETURN");
    await h.see(`Cloud-init de ${name}`);
  };

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-023
    test(`AC-023 ${width}×${height}: each part is a choice between none and the files, and the plan has both values and what user replaces`, async () => {
      const h = await fixture({ width, height });
      await form(h);
      for (const label of ["Arquivo network", "Arquivo meta", "Arquivo vendor", "Arquivo user"]) await h.field(label);
      await h.option("Arquivo user", "local:snippets/base-user.yaml");
      await h.key("RETURN");
      await h.see("Tecle , de novo");
      const plan = await h.pages(4);
      expect(plan).toMatch(/Arquivo user nenhum → local:snippets\/base-user\.yaml/);
      expect(plan).toMatch(/troca o usuário, a senha e as chaves/);
      expect(h.server.changes()).toEqual([]);
      await h.key(",");
      await h.see("✓ Editar cloud-init");
      expect(h.server.sent()[0]).toEqual(["POST /nodes/pve1/qemu/101/config", { cicustom: `user=${BASE}` }]);
    }, LONG);
  }

  // SPECSFY: AC-023
  test("AC-023 the panel has each own file, and none takes the part out", async () => {
    const h = await fixture();
    await h.see("scsi0");
    await h.key(",");
    await h.see("▌ Editar");
    expect(await h.pages(2)).toContain("Arquivo user local:snippets/base-user.yaml");
    await h.key("RETURN");
    await h.see("Cloud-init de web-01 (100)");
    await h.option("Arquivo user", "nenhum");
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    const plan = await h.pages(3);
    expect(plan).toMatch(/Arquivo user local:snippets\/base-user\.yaml → nenhum/);
    expect(plan).not.toMatch(/troca o usuário/);
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()[0]).toEqual(["POST /nodes/pve1/qemu/100/config", { delete: "cicustom" }]);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 a file that is not on the list stays chosen with a mark, and is not sent again", async () => {
    const h = await fixture({ before: (s) => { s.configs[100]!.cicustom = "user=local:snippets/sumiu.yaml"; } });
    await form(h, "web-01 (100)");
    await h.field("Arquivo user");
    expect(h.frame()).toContain("‹ ! local:snippets/sumiu.yaml ›");
    expect(h.frame()).toContain("O arquivo escolhido não está mais na lista do nó.");
    await h.option("Arquivo network", "local:snippets/rede.yaml");
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    expect(h.asked().options).toMatchObject({ "custom-network": "local:snippets/rede.yaml" });
    expect(h.asked().options).not.toHaveProperty("custom-user");
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 a refused change keeps the choice, and a failed read of the files leaves the other fields", async () => {
    const h = await fixture({ before: (s) => { s.fail["POST /nodes/pve1/qemu/101/config"] = { status: 403, message: "Permission check failed" }; } });
    await form(h);
    await h.option("Arquivo vendor", "local:snippets/rede.yaml");
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    await h.key(",");
    await h.see("✗ Editar cloud-init");
    expect(h.flat()).toContain("VM.Config.Cloudinit");
    await h.key("RETURN");
    await h.see("Cloud-init de banco (101)");
    await h.field("Arquivo vendor");
    expect(h.frame()).toMatch(/Arquivo vendor.*(?:◉ |‹ )local:snippets\/rede\.yaml/);

    const blind = await fixture({ before: (s) => { s.fail["GET /nodes/pve1/storage/local/content?snippets"] = { status: 500, message: "disk is gone" }; } });
    await form(blind);
    await blind.field("Arquivo user");
    expect(blind.frame()).toContain("Não deu para ler os arquivos");
  }, LONG);
});

describe("Keys, languages and parity of the files", () => {
  /** What the tab handles outside an open screen of files. */
  const taken = new Set<string>([
    "S", "s", "R", "z", "v", "x", ...[BACKUP_KEYS, JOB_KEYS, PROVISION_KEYS, LIFECYCLE_KEYS, HARDWARE_KEYS, MEDIA_KEYS, NETWORK_KEYS, STORAGE_KEYS, ACCESS_KEYS, WALL_KEYS, CLUSTER_KEYS].flatMap((keys) => Object.values(keys)),
    CLOUD_KEY, CONSOLE_KEY, "a", "u", "c", "g", "/", "f", "e", "t", "j", "k", "tab", "escape", "backspace", "pageup", "pagedown", "up", "down", "left", "right", "return", "?", "q", "L", "T", "E", "P", ..."0123456789",
  ]);

  // SPECSFY: AC-021
  test("AC-021 no new key takes an old one, on the tab or in the images", async () => {
    expect(taken.has(FILE_KEYS.panel)).toBe(false);
    // Upload, template and type only act inside the images, where these did nothing.
    const inImages = ["n", "d", "y", "p", "o", "h", ";", "=", "-", "[", "]", "a", "u", "c", "g", "j", "k"];
    for (const key of [FILE_KEYS.upload, FILE_KEYS.template, FILE_KEYS.type]) expect(inImages).not.toContain(key);
    const h = await fixture();
    await h.see("scsi0");
    // On the guests the same letters keep what they did.
    await h.key("t");
    await h.see(/CD/);
    await h.key("ESCAPE");
    await h.key("e");
    await h.see(/g · .*1\/2 · ligado/);
    await h.key("ESCAPE");
    await h.key("f");
    await h.see(/g · .*2\/2 · VM/i);
  }, LONG);

  // SPECSFY: AC-022
  test("AC-022 the key opens the files from every panel, the help has it, its own bar has what it does, and a click does the same", async () => {
    const h = await fixture({ width: 200, height: 60 });
    await h.see("scsi0");
    for (const panel of ["y", ";", "=", "-", "[", "]", "c"]) {
      await h.key(panel);
      await h.key("\\");
      await h.see("\\ · Arquivos de cloud-init");
    }
    await h.see("▌ base-user.yaml");
    for (const part of ["d  remover", "/  filtro", "?  ajuda", "q  sair"]) expect(h.bar()).toContain(part);
    await h.click("rede.yaml");
    await h.see("▌ rede.yaml");
    await h.click("[d] Remover");
    await h.see("Plano · Remover arquivo");
    await h.key("ESCAPE");
    // The help has the keys of the panel with the focus: the guests have the one that opens the files.
    await h.key("g");
    await h.key("?");
    await h.see(/\\ +arquivos/);
  }, LONG);

  // SPECSFY: AC-023
  test("AC-023 every text of the files exists in both languages, and only in the TUI", () => {
    const keys = TEXT_KEYS.concat(TUI_ONLY_KEYS).filter((key) => key.startsWith("px.fl."));
    expect(keys.length).toBeGreaterThan(40);
    for (const key of keys) {
      expect(TUI_ONLY_KEYS).toContain(key);
      expect(tr(key, {}, "pt-BR")).not.toBe(key);
      expect(tr(key, {}, "en")).not.toBe(key);
    }
    for (const key of ["px.im.group.disk", "px.im.kind.disk", "px.err.masked"]) expect(hasText(key)).toBe(true);
  });

  // SPECSFY: AC-023
  test("AC-023 the screen speaks English too", async () => {
    const h = await fixture({ en: true });
    await h.see("scsi0");
    await h.key("\\");
    await h.see(tr("px.fl.title", {}, "en"));
    await h.see("▌ base-user.yaml");
    expect(h.frame()).toContain(tr("px.fl.inUse", {}, "en"));
    await h.key("y");
    await h.see(tr("px.im.group.disk", {}, "en"));
  }, LONG);

  // SPECSFY: AC-021
  test("AC-021 the commands of the files have their keys in the parity", () => {
    const actions = parityRows("linux").find((row) => row.tui === "proxmox")!.actions;
    for (const [label, key] of [["upload image", FILE_KEYS.upload], ["create template from image", FILE_KEYS.template], ["save snippet", FILE_KEYS.create], ["remove snippet", FILE_KEYS.remove], ["proxmox snippet list", FILE_KEYS.panel], ["proxmox snippet show", FILE_KEYS.panel], ["proxmox image targets", FILE_KEYS.upload]] as const) {
      expect([label, actions.find((action) => action.label === label)?.key]).toEqual([label, key]);
    }
  });
});
