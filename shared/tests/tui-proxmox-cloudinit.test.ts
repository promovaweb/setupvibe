/**
 * Cloud-init of a VM in the Proxmox module of the TUI (spec 0097, FR-008,
 * AC-025 to AC-027): its screen, the edition, the drive, the image and the
 * generated configuration, and what a container or a refusal says.
 *
 * The server is a fake `fetch` that keeps what each write changed; the
 * database and the vault live in a temporary folder. No test reaches a
 * network, a Proxmox server or `pvesh`, and no value here is a password.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { withEdition } from "../core/app/edition";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes, type ThemeMode } from "../core/tui/theme";
import { parityRows } from "../parity";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { hasText, resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { proxmoxTuiDeps } from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const GB = 1024 ** 3;
const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const PAGE_DOWN = "\x1b[6~";
/** A public key made for the tests, from 32 equal bytes. */
const keyOf = (byte: number, comment: string) => `ssh-ed25519 ${Buffer.concat([Buffer.from([0, 0, 0, 11]), Buffer.from("ssh-ed25519"), Buffer.from([0, 0, 0, 32]), Buffer.alloc(32, byte)]).toString("base64")} ${comment}`;
const KEY_A = keyOf(1, "ana@notebook");
const KEY_B = keyOf(2, "ci@build");
const KEY_C = keyOf(3, "nova@casa");
const HIDDEN = "password: (oculta)";

type Params = Record<string, string>;

/** Simulated node: a VM with cloud-init, one without the drive, a template with it and a container. */
function cluster() {
  const calls: string[] = [];
  const guest = (vmid: number, type: string, name: string, status = "running", extra = {}) => ({ vmid, type, name, node: "pve1", status, cpu: 0.05, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, maxdisk: 32 * GB, uptime: 3600, ...extra });
  const self = {
    calls,
    guests: [guest(100, "qemu", "web-01", "stopped"), guest(110, "qemu", "nova", "stopped"), guest(120, "qemu", "modelo", "stopped", { template: 1 }), guest(200, "lxc", "cache")] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web-01", ostype: "l26", cores: 2, memory: "4096", scsi0: "local-lvm:vm-100-disk-0,size=32G", ide2: "local-lvm:vm-100-cloudinit,media=cdrom,size=4M", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", net1: "virtio=BC:24:11:00:00:02,bridge=vmbr1",
        ciuser: "deploy", cipassword: "(oculta)", sshkeys: encodeURIComponent(`${KEY_A}\n${KEY_B}\n`), ipconfig0: "ip=192.168.1.10/24,gw=192.168.1.1,ip6=auto", nameserver: "1.1.1.1",
      },
      110: { name: "nova", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:vm-110-disk-0,size=32G", net0: "virtio=BC:24:11:00:00:03,bridge=vmbr0" },
      120: { name: "modelo", ostype: "l26", cores: 2, memory: 2048, scsi0: "local-lvm:base-120-disk-0,size=32G", ide2: "local-lvm:vm-120-cloudinit,media=cdrom,size=4M" },
      200: { hostname: "cache", ostype: "debian", cores: 1, memory: 512, rootfs: "local-lvm:vm-200-disk-0,size=8G", net0: "name=eth0,bridge=vmbr0" },
    } as Record<string, Record<string, any>>,
    storages: [["local-lvm", "images,rootdir"], ["ssd", "images"], ["local", "iso,vztmpl"]] as Array<[string, string]>,
    pending: [{ key: "ciuser", value: "admin", pending: "deploy" }] as Array<Record<string, unknown>>,
    dumps: {
      user: `#cloud-config\nhostname: web-01\nuser: deploy\n${HIDDEN}\nssh_authorized_keys:\n  - ${KEY_A}\n  - ${KEY_B}\nchpasswd:\n  expire: False\npackage_upgrade: true`,
      network: "version: 1\nconfig:\n    - type: physical\n      name: eth0",
      meta: "instance-id: 0f3a",
    } as Record<string, string>,
    refuse: undefined as { status: number; message: string } | undefined,
    broken: undefined as { status: number; message: string } | undefined,
    exitstatus: "OK",
    /** Holds the writes, or the tasks. */
    hold: undefined as Promise<void> | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    /** Path and form of each write. */
    sent: () => self.writes().map((call): [string, Params] => { const [path, query] = call.split("?"); return [path!, Object.fromEntries(new URLSearchParams(query))]; }),
    reply(method: string, path: string, params: Params): unknown {
      if (path === "/nodes") return [{ node: "pve1", status: "online", cpu: 0.24, maxcpu: 8, mem: 10 * GB, maxmem: 16 * GB }];
      if (path === "/cluster/resources" && params.type === "storage") return self.storages.map(([storage, content]) => ({ storage, node: "pve1", plugintype: "dir", content, disk: 200 * GB, maxdisk: 400 * GB, status: "available", shared: 0 }));
      if (path === "/cluster/resources") return self.guests;
      const [, , rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
      if (rest.startsWith("tasks/")) return { status: "stopped", exitstatus: self.exitstatus };
      if (rest.startsWith("storage/")) return [];
      const [, vmid = "", what] = rest.match(/^(?:qemu|lxc)\/(\d+)\/([\w/]+)$/) ?? [];
      const config = self.configs[vmid]!;
      if (what === "status/current") return { ...self.guests.find((g) => String(g.vmid) === vmid), cpus: 2 };
      if (what === "snapshot") return [{ name: "current" }];
      if (what === "cloudinit/dump") return self.dumps[params.type!];
      if (what === "cloudinit") { if (method === "GET") return self.pending; self.pending = []; return null; }
      if (what === "config" && method === "GET") return config;
      if (what === "config") {
        const { delete: gone, ...set } = params;
        Object.assign(config, Object.fromEntries(Object.entries(set).map(([id, value]) => [id, value.replace(/^(.+):cloudinit$/, `$1:vm-${vmid}-cloudinit,media=cdrom`)])));
        for (const id of gone?.split(",") ?? []) delete config[id];
        return `UPID:pve1:0001:0002:0003:qmconfig:${vmid}:root@pam:`;
      }
      throw new Error(`no route ${method} ${path}`);
    },
    fetch: async (url: string, init: { method: string; body?: string }) => {
      const at = new URL(url);
      const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
      const query = init.body ?? at.searchParams.toString();
      calls.push(`${init.method} ${path}${query ? `?${query}` : ""}`);
      const fail = ({ status, message }: { status: number; message: string }) => Response.json({ data: null, message }, { status });
      if (init.method !== "GET" && self.refuse) return fail(self.refuse);
      if (path.endsWith("/cloudinit/dump") && self.broken) return fail(self.broken);
      if (init.method !== "GET" || path.includes("/tasks/")) await self.hold;
      return Response.json({ data: self.reply(init.method, path, Object.fromEntries(new URLSearchParams(query))) });
    },
  };
  return self;
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; ready?: string; before?: (server: ReturnType<typeof cluster>) => void }

async function fixture({ width = 120, height = 40, en = false, theme = "night", before, ready }: Setup = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-pvc-"));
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
  const deps: ProxmoxDeps = { db, fetch: server.fetch as never, which: () => false, now: () => new Date("2026-12-26T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes[theme]);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const key of Object.keys(proxmoxTuiDeps)) delete proxmoxTuiDeps[key as keyof ProxmoxDeps];
    db.close();
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    rmSync(dir, { recursive: true, force: true });
  });
  const frame = () => readFrame(ui);
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await ui.renderOnce(); } };
  /** Draws until the text is on the screen; fails with the frame after fifteen seconds. */
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  /** The last panel of each line without borders and line breaks, for a text that wraps. */
  const flat = () => frame().split("\n").map((l) => l.split("│").at(-2) ?? "").join(" ").replace(/[\s█▀▄▌]+/g, " ");
  /** Everything on the screen without borders and line breaks. */
  const words = () => frame().replace(/[\s│█▀▄▌]+/g, " ");
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const keys = async (...list: string[]) => { for (const name of list) await key(name); };
  const backTab = async () => { ui.mockInput.pressTab({ shift: true }); await draw(); };
  /** Clicks the label of a field of the dialog, and not the same word in the panels around it. */
  const label = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((l) => l.includes(`│  ${text}`));
    if (y < 0) throw new Error(`"${text}" is not in the dialog:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(`│  ${text}`) + 4, y);
    await draw();
  };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string, last = false) => {
    const lines = frame().split("\n");
    const y = last ? lines.findLastIndex((line) => line.includes(text)) : lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + 1, y);
    await draw();
  };
  await see(ready ?? "scsi0");
  /** Every page of the plan, which a short terminal only shows with PgDn. */
  const end = async () => { let text = flat(); for (let i = 0; i < 4; i++) { await key(PAGE_DOWN); text += flat(); } return text.replace(/- (?=[\w-])/g, "-"); };
  /** Selects another guest and waits for its detail. */
  const select = async (vmid: number, name: string) => {
    for (let i = 0; i < 5 && !frame().includes(`${en ? "Details" : "Detalhes"} · ${name}`); i++) await key("j");
    await see(`${en ? "Details" : "Detalhes"} · ${name}`);
    for (let i = 0; i < 1500 && !server.calls.some((c) => c.startsWith("GET") && c.endsWith(`/${vmid}/config`)); i++) await Bun.sleep(10);
    await Bun.sleep(20);
    await draw();
  };
  /** Text of a dialog, without what is around it. */
  const form = (start: string) => {
    const lines = frame().split("\n");
    const top = lines.findIndex((l) => l.includes(`╭─ ${start}`));
    const left = lines[top]!.indexOf(`╭─ ${start}`);
    const right = lines[top]!.indexOf("╮", left);
    return lines.slice(top + 1, lines.findIndex((l, i) => i > top && l[left] === "╰")).map((l) => l.slice(left + 1, right)).join(" ").replace(/\s+/g, " ");
  };
  /** Opens the cloud-init of the selected VM and waits for it. */
  const open = async (text: string | RegExp = "Regenerar imagem") => { await key(","); await see(text); };
  /** Runs an action of the list by a click. */
  const run = async (action: string, text: string | RegExp) => { await click(action); await see(text); };
  /** Color of the first span with the text, as #rrggbb. */
  const colorOf = (text: string) => {
    const [r, g, b] = ui.captureSpans().lines.flatMap((line) => line.spans).find((s) => s.text.includes(text))!.fg.toInts();
    return `#${[r!, g!, b!].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
    const file = Bun.file(new URL(`./tui-frames/proxmox-${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_PROXMOX_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  return { ui, server, dir, width, height, frame, flat, words, draw, see, key, keys, backTab, label, type, click, end, form, select, open, run, colorOf, pinned };
}

/** What every form keeps on the screen, whatever its length. */
const FRAME_OF_FORM = ["Ver o plano", "Cancelar", "Esc cancela"];
const CONFIG = "POST /nodes/pve1/qemu/100/config";
const IMAGE: [string, Params] = ["PUT /nodes/pve1/qemu/100/cloudinit", {}];
const LONG = Array.from({ length: 60 }, (_, i) => `linha-${i + 1}: valor`).join("\n");

describe("The cloud-init of a VM and its edition in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 ${width}×${height}: the key opens the drive, the user, the keys, the network of each card, the DNS and what is pending`, async () => {
      const h = await fixture({ width, height });
      await h.open();
      for (const action of ["Editar", "Regenerar imagem", "Ver configuração", "Remover unidade"]) expect(h.frame()).toContain(action);
      expect(h.frame()).not.toContain("Adicionar unidade");
      const text = await h.end();
      for (const part of ["ide2 local-lvm:vm-100-cloudinit", "Usuário deploy", "Senha definida", "ssh-ed25519 ana@notebook", "ssh-ed25519 ci@build", "192.168.1.10/24", "gateway 192.168.1.1", "IPv6 automático", "DNS 1.1.1.1", "Rede net1 sem configuração", "Pendente Usuário"]) expect(text).toContain(part);
      expect(text).toContain("! Ainda não estão na imagem: Usuário.");
      expect(h.server.writes()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Detalhes · web-01");
      expect(h.frame()).toContain("Máquinas · 4/4");
    });

    // SPECSFY: AC-025
    test(`AC-025 ${width}×${height}: another user goes through the plan, with the present value and the new one, and the image is made again`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.open();
      await h.key("RETURN");
      await h.see("Cloud-init de web-01 (100)");
      for (const part of ["Usuário", ...FRAME_OF_FORM]) expect(h.form("Cloud-init de")).toContain(part);
      for (let i = 0; i < 6; i++) await h.key("BACKSPACE");
      await h.type("admin");
      await h.key("RETURN");
      await h.see("Plano · Editar cloud-init");
      await h.see("Tecle , de novo");
      expect(h.server.writes()).toEqual([]);
      const text = await h.end();
      expect(text).toContain("Usuário deploy → admin");
      expect(text.replaceAll(" ", "")).toContain("proxmoxguestcloudinitset100--connectioncasa--useradmin--yes");
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key(",");
      await h.see("Em andamento · Editar");
      await h.see(/━+ *0\/3/);
      free();
      await h.see("✓ Editar cloud-init");
      expect(h.server.sent()).toEqual([[CONFIG, { ciuser: "admin" }], IMAGE]);
      expect(await h.end()).toContain("Imagem refeita");
      expect(readdirSync(join(h.dir, "logs")).some((f) => f.includes("proxmox-guest-cloudinit-set"))).toBe(true);
      await h.key("RETURN");
      await h.see("Regenerar imagem");
      for (let i = 0; i < 50 && !(await h.end()).includes("Usuário admin"); i++) await Bun.sleep(10);
      expect(await h.end()).toContain("Pendente nada informado");
    });
  }

  // SPECSFY: AC-025
  test("AC-025 going on without a change says that nothing changed, and no command runs", async () => {
    const h = await fixture();
    await h.open();
    await h.click("Editar");
    await h.see("Cloud-init de web-01 (100)");
    const before = h.server.calls.length;
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Nada mudou.");
    expect(h.server.calls.length).toBe(before);
    await h.key("ESCAPE");
    expect(h.frame()).not.toContain("Plano");
  });

  // SPECSFY: AC-025
  test("AC-025 a key goes out, a pasted one comes in, and the whole list is sent", async () => {
    const h = await fixture();
    await h.open();
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.click("■ ssh-ed25519 ana@notebook");
    expect(h.frame()).toContain("Chaves SSH · 1/2");
    await h.key("TAB");
    await h.ui.mockInput.pasteBracketedText(`${KEY_C}\n`);
    await h.draw();
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    const text = await h.end();
    expect(text).toContain("Chaves SSH 2 chave(s) → 2 chave(s)");
    expect(text).toContain("Entra ssh-ed25519 nova@casa");
    expect(text).toContain("Sai ssh-ed25519 ana@notebook");
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()).toEqual([[CONFIG, { sshkeys: encodeURIComponent(`${KEY_B}\n${KEY_C}`) }], IMAGE]);
  });

  // SPECSFY: AC-025
  test("AC-025 without any marked key they all go out", async () => {
    const h = await fixture();
    await h.open();
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.keys("TAB", "n", "RETURN");
    await h.see("Tecle , de novo");
    expect(await h.end()).toContain("2 chave(s) → nenhuma");
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()[0]).toEqual([CONFIG, { delete: "sshkeys" }]);
  });

  // SPECSFY: AC-025
  test("AC-025 a stored key that cannot be read is on the list, with the notice that it leaves when the list changes", async () => {
    const h = await fixture({ before: (server) => { server.configs[100]!.sshkeys = encodeURIComponent(`${KEY_A}\ntexto-solto`); } });
    await h.open("Não deu para ler");
    expect(h.frame()).not.toContain("texto-solto");
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.key("TAB");
    expect(h.form("Cloud-init de")).toContain("! Uma chave que não deu para ler sai da VM se a lista mudar.");
    // The other fields do not touch the list.
    await h.key("ESCAPE");
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.type("x");
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    expect(await h.end()).not.toContain("--ssh-key");
    await h.key("ESCAPE");
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.click("■ Não deu para ler");
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()[0]).toEqual([CONFIG, { sshkeys: encodeURIComponent(KEY_A) }]);
  });

  // SPECSFY: AC-025
  test("AC-025 a fixed address asks for the address and the gateway, and each card is sent on its own", async () => {
    const h = await fixture({ height: 60 });
    await h.open();
    await h.key("RETURN");
    await h.see("IPv4 · net0");
    expect(h.form("Cloud-init de")).toContain("Endereço IPv4 · net0 192.168.1.10/24");
    expect(h.form("Cloud-init de")).not.toContain("Endereço IPv4 · net1");
    const pick = async (label: string, option: string) => {
      const lines = h.frame().split("\n");
      const y = lines.findIndex((l) => l.includes(label));
      await h.ui.mockMouse.click(lines[y]!.indexOf(option, lines[y]!.indexOf(label)) + 1, y);
      await h.draw();
    };
    await pick("IPv4 · net0", "○ DHCP");
    expect(h.form("Cloud-init de")).not.toContain("Endereço IPv4 · net0");
    await pick("IPv4 · net1", "○ Fixo");
    await h.key("TAB");
    await h.type("10.0.0.5/24");
    await h.key("TAB");
    await h.type("10.0.0.1");
    await pick("IPv6 · net1", "○ Fixo");
    await h.key("TAB");
    await h.type("2001:db8::5/64");
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    const text = await h.end();
    expect(text).toMatch(/Rede net0 192\.168\.1\.10\/24 · gateway 192\.168\.1\.1 · IPv6 automático → IPv4 DHCP · IPv6 automático/);
    expect(text).toContain("Rede net1 sem configuração → 10.0.0.5/24 · gateway 10.0.0.1 · 2001:db8::5/64");
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()[0]).toEqual([CONFIG, { ipconfig0: "ip=dhcp,ip6=auto", ipconfig1: "ip=10.0.0.5/24,gw=10.0.0.1,ip6=2001:db8::5/64" }]);
  });

  // SPECSFY: AC-025
  test("AC-025 the form says that there is a password and only offers to take it out", async () => {
    const h = await fixture();
    await h.open();
    await h.key("RETURN");
    await h.see("Tirar a senha");
    const text = h.form("Cloud-init de");
    expect(text).toMatch(/Tirar a senha ◉ Não ○ Sim/);
    expect(text.replace("Tirar a senha", "")).not.toMatch(/senha +[^H]/);
    for (let i = 0; i < 7; i++) await h.backTab();
    expect(h.form("Cloud-init de")).toContain("Há uma senha gravada.");
    await h.keys(" ", "RETURN");
    await h.see("Tecle , de novo");
    expect(await h.end()).toContain("Senha definida → sem senha");
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()[0]).toEqual([CONFIG, { delete: "cipassword" }]);
    await h.key("RETURN");
    await h.see("sem senha");
    await h.key("RETURN");
    await h.see("Cloud-init de web-01 (100)");
    expect(h.form("Cloud-init de")).not.toContain("Tirar a senha");
  });

  // SPECSFY: AC-025
  test("AC-025 the DNS, the domain and the packages change, and an empty field takes the value out", async () => {
    const h = await fixture();
    await h.open();
    await h.key("RETURN");
    await h.see("Cloud-init de web-01 (100)");
    await h.label("DNS");
    for (let i = 0; i < 7; i++) await h.key("BACKSPACE");
    await h.key("TAB");
    await h.type("casa.lan");
    await h.keys("TAB", " ", "RETURN");
    await h.see("Tecle , de novo");
    const text = await h.end();
    for (const part of ["DNS 1.1.1.1 → o do nó", "Domínio o do nó → casa.lan", "Pacotes atualiza no primeiro início → não atualiza"]) expect(text).toContain(part);
    await h.key(",");
    await h.see("✓ Editar cloud-init");
    expect(h.server.sent()[0]).toEqual([CONFIG, { searchdomain: "casa.lan", ciupgrade: "0", delete: "nameserver" }]);
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 ${width}×${height}: a form with four cards scrolls, and the field with the focus is always on the screen`, async () => {
      const h = await fixture({ width, height, before: (server) => {
        for (const n of [0, 1, 2, 3]) Object.assign(server.configs[100]!, { [`net${n}`]: `virtio=BC:24:11:00:00:0${n},bridge=vmbr${n}`, [`ipconfig${n}`]: `ip=10.0.${n}.5/24,gw=10.0.${n}.1,ip6=2001:db8:${n}::5/64,gw6=2001:db8:${n}::1` });
        server.configs[100]!.sshkeys = encodeURIComponent(Array.from({ length: 9 }, (_, i) => keyOf(i + 10, `pessoa-${i}@casa`)).join("\n"));
      } });
      await h.open();
      await h.key("RETURN");
      await h.see("Cloud-init de web-01 (100)");
      const accent = h.colorOf("Usuário");
      const labels = ["Usuário", "Chaves SSH", "Chave nova", ...[0, 1, 2, 3].flatMap((n) => [`IPv4 · net${n}`, `Endereço IPv4 · net${n}`, `Gateway IPv4 · net${n}`, `IPv6 · net${n}`, `Endereço IPv6 · net${n}`, `Gateway IPv6 · net${n}`]), "DNS", "Domínio", "Atualizar pacotes", "Tirar a senha", "Arquivo user", "Arquivo network", "Arquivo meta", "Arquivo vendor"];
      for (const label of labels) {
        expect(h.form("Cloud-init de")).toContain(label);
        const lit = h.ui.captureSpans().lines.flatMap((l) => l.spans).filter((s) => s.text.trim().startsWith(label));
        expect(lit.some((s) => { const [r, g, b] = s.fg.toInts(); return `#${[r!, g!, b!].map((v) => v.toString(16).padStart(2, "0")).join("")}` === accent; })).toBe(true);
        for (const part of FRAME_OF_FORM) expect(h.form("Cloud-init de")).toContain(part);
        await h.key("TAB");
      }
      // The list walks inside its own window.
      await h.keys("TAB", "TAB", "TAB");
      for (let i = 0; i < 8; i++) await h.key("ARROW_DOWN");
      expect(h.frame()).toMatch(/▌■ ssh-ed25519 pessoa-8@casa/);
    });
  }

  // SPECSFY: AC-025
  test("AC-025 the detail of the machine has the cloud-init only when there is one", async () => {
    const h = await fixture();
    expect(h.flat()).toContain("Cloud-init ide2 · deploy · 2 chave(s)");
    await h.select(110, "nova");
    expect(h.flat()).not.toMatch(/Cloud-init (?!\[)/);
    h.server.configs[110]!.ciuser = "ana";
    await h.key("u");
    await h.see("sem unidade · ana");
  });

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-025
    test(`AC-025 reference frames of the screen, of the form and of the generated configuration · ${width}×${height}`, async () => {
      const h = await fixture({ width, height });
      await h.open();
      await h.pinned("cloudinit");
      await h.key("RETURN");
      await h.see("Cloud-init de web-01 (100)");
      await h.pinned("cloudinit-form");
      await h.key("ESCAPE");
      await h.run("Ver configuração", HIDDEN);
      await h.pinned("cloudinit-dump");
    });
  }
});

describe("The drive, the image and the generated configuration in the TUI", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: a VM without the drive gets one in the storage of the list`, async () => {
      const h = await fixture({ width, height });
      await h.select(110, "nova");
      await h.open("Adicionar unidade");
      for (const action of ["Regenerar imagem", "Ver configuração", "Remover unidade"]) expect(h.frame()).not.toContain(action);
      expect(await h.end()).toContain("! Sem unidade, os campos ficam guardados e não chegam à VM.");
      await h.keys("ARROW_DOWN", "RETURN");
      await h.see("Adicionar unidade em nova (110)");
      for (const part of ["◉ local-lvm", "○ ssd", ...FRAME_OF_FORM]) expect(h.frame()).toContain(part);
      // Only the ones that take disks of VMs.
      expect(h.form("Adicionar unidade em")).not.toMatch(/[○◉] local /);
      await h.click("○ ssd");
      await h.key("RETURN");
      await h.see("Plano · Adicionar unidade");
      await h.see("Tecle , de novo");
      const text = await h.end();
      expect(text).toContain("Unidade ide2");
      expect(text).toContain("Armazenamento ssd");
      expect(text.replaceAll(" ", "")).toContain("proxmoxguestcloudinitdrive110--connectioncasa--storagessd--yes");
      expect(h.server.writes()).toEqual([]);
      await h.key(",");
      await h.see("✓ Adicionar unidade");
      expect(h.server.sent()).toEqual([["POST /nodes/pve1/qemu/110/config", { ide2: "ssd:cloudinit" }]]);
      expect(await h.end()).toContain("ssd:vm-110-cloudinit");
      await h.key("RETURN");
      await h.see("Regenerar imagem");
    });

    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: the image is made again, with the pending fields in the plan`, async () => {
      let free = () => {};
      const h = await fixture({ width, height });
      await h.open();
      await h.keys("ARROW_DOWN", "RETURN");
      await h.see("Plano · Regenerar imagem");
      await h.see("Tecle , de novo");
      const text = await h.end();
      expect(text).toContain("Pendente Usuário");
      expect(text).toContain("PUT /nodes/pve1/qemu/100/cloudinit");
      h.server.hold = new Promise((resolve) => { free = resolve; });
      await h.key(",");
      await h.see("Em andamento · Regenerar");
      free();
      await h.see("✓ Regenerar imagem");
      expect(h.server.sent()).toEqual([IMAGE]);
      expect(await h.end()).toContain("Imagem refeita");
    });

    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: the generated configuration scrolls and goes from one part to the other, with the password masked`, async () => {
      const h = await fixture({ width, height, before: (server) => { server.dumps.network = LONG; } });
      await h.open();
      await h.keys("ARROW_DOWN", "ARROW_DOWN", "RETURN");
      await h.see(HIDDEN);
      expect(h.frame()).toContain("#cloud-config");
      expect(h.frame()).toMatch(/◉ Usuário +○ Rede +○ Metadados/);
      expect(h.frame().split("\n")[height - 1]!).toMatch(/←→ +trocar parte/);
      await h.key("ARROW_RIGHT");
      await h.see("linha-1:");
      expect(h.frame()).toMatch(/◉ Rede/);
      expect(h.frame()).not.toContain("linha-60:");
      for (let i = 0; i < 8; i++) await h.key(PAGE_DOWN);
      expect(h.frame()).toContain("linha-60:");
      await h.key("ARROW_UP");
      await h.key("ARROW_RIGHT");
      await h.see("instance-id: 0f3a");
      await h.key("ARROW_RIGHT");
      await h.see("#cloud-config");
      expect(h.server.writes()).toEqual([]);
      await h.key("ESCAPE");
      await h.see("Regenerar imagem");
    });

    // SPECSFY: AC-026
    test(`AC-026 ${width}×${height}: the removal says which volume is deleted, and the fields stay`, async () => {
      const h = await fixture({ width, height });
      await h.open();
      await h.run("Remover unidade", "Tecle , de novo");
      const text = await h.end();
      expect(text).toContain("! O volume é apagado. Os campos ficam guardados.");
      expect(text.replaceAll(" ", "")).toContain("Volumelocal-lvm:vm-100-cloudinit");
      await h.key(",");
      await h.see("✓ Remover unidade");
      expect(h.server.sent()).toEqual([[CONFIG, { delete: "ide2" }]]);
      expect(await h.end()).toContain("Apagado local-lvm:vm-100-cloudinit");
      await h.key("RETURN");
      await h.see("Adicionar unidade");
      expect(await h.end()).toContain("Usuário deploy");
    });
  }

  // SPECSFY: AC-026
  test("AC-026 the mouse goes from one part to the other, and the notice of the own files is over the text", async () => {
    const h = await fixture({ before: (server) => { server.configs[100]!.cicustom = "user=local:snippets/user.yml"; } });
    await h.open("Usa arquivos próprios");
    await h.run("Ver configuração", HIDDEN);
    expect(h.words()).toContain("! Usa arquivos próprios");
    await h.click("○ Metadados");
    await h.see("instance-id: 0f3a");
    await h.click("[Esc] Voltar");
    await h.see("Regenerar imagem");
  });

  // SPECSFY: AC-026
  test("AC-026 a node without a storage for the drive says so, and reads again on Enter", async () => {
    const h = await fixture({ before: (server) => { server.storages = [["local", "iso"]]; } });
    await h.select(110, "nova");
    await h.open("Adicionar unidade");
    await h.run("Adicionar unidade", "○ Nenhum armazenamento para a unidade");
    expect(h.form("Adicionar unidade em")).toContain("Ative Disk image em um");
    expect(h.frame()).toContain("Ler de novo");
    h.server.storages.push(["ssd", "images"]);
    await h.key("RETURN");
    await h.see("◉ ssd");
    expect(h.server.writes()).toEqual([]);
  });

  // SPECSFY: AC-026
  test("AC-026 with the VM on, the plans say what waits, and the volume may stay", async () => {
    const h = await fixture({ before: (server) => { server.guests[0]!.status = "running"; } });
    await h.open();
    await h.run("Regenerar imagem", "Pendente");
    await h.see("Tecle , de novo");
    expect(h.flat()).toContain("! A VM não está desligada: a mudança vale no próximo início.");
    await h.key("ESCAPE");
    await h.run("Remover unidade", "Tecle , de novo");
    expect(h.flat()).toContain("pode ficar pendente até ela parar");
    await h.key(",");
    await h.see("✓ Remover unidade");
    expect(await h.end()).toContain("pode continuar até a VM parar");
  });

  // SPECSFY: AC-026
  test("AC-026 without a pending field, or when Proxmox does not tell, the image can still be made again", async () => {
    const h = await fixture({ before: (server) => { server.pending = []; } });
    await h.open("nada informado");
    await h.run("Regenerar imagem", "Tecle , de novo");
    expect(h.flat()).toContain("Pendente nada informado");
  });
});

describe("Limits of the cloud-init in the TUI", () => {
  // SPECSFY: AC-027
  test("AC-027 in a container the key says that it has no cloud-init, and the screen does not open", async () => {
    const h = await fixture();
    await h.select(200, "cache");
    expect(h.frame()).not.toContain("[,]");
    const before = h.server.calls.length;
    await h.key(",");
    await h.see("Contêiner não usa cloud-init.");
    expect(h.frame()).not.toContain("Regenerar imagem");
    await h.key("ESCAPE");
    await h.see("Detalhes · cache");
    expect(h.server.calls.slice(before).filter((c) => c.includes("cloudinit"))).toEqual([]);
  });

  // SPECSFY: AC-027
  test("AC-027 a key that the server refuses shows the cause and brings the form back as it was filled", async () => {
    const h = await fixture({ before: (server) => { server.refuse = { status: 400, message: "sshkeys: invalid format" }; } });
    await h.open();
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.click("■ ssh-ed25519 ci@build");
    await h.key("TAB");
    await h.ui.mockInput.pasteBracketedText(KEY_C);
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    await h.key(",");
    await h.see("✗ Editar cloud-init");
    expect(h.flat()).toContain("sshkeys: invalid format");
    await h.key("RETURN");
    await h.see("Chaves SSH · 1/2");
    expect(h.frame()).toContain("□ ssh-ed25519 ci@build");
    // The key that was pasted is still in its field.
    expect(h.form("Cloud-init de")).toMatch(/Chave nova \S*AwMDAwMD/);
  });

  // SPECSFY: AC-027
  test("AC-027 the configuration is saved and the image fails: the form comes back over the new list, without losing a key", async () => {
    const h = await fixture();
    const { reply } = h.server;
    h.server.reply = (method, path, params) => {
      if (method === "PUT") h.server.refuse = undefined;
      const value = reply(method, path, params);
      if (method === "POST") h.server.refuse = { status: 500, message: "no space left" };
      return value;
    };
    await h.open();
    await h.key("RETURN");
    await h.see("Chaves SSH · 2/2");
    await h.click("■ ssh-ed25519 ana@notebook");
    await h.key("TAB");
    await h.ui.mockInput.pasteBracketedText(KEY_C);
    await h.key("RETURN");
    await h.see("Tecle , de novo");
    await h.key(",");
    await h.see("✗ Editar cloud-init");
    expect(h.flat()).toContain("no space left");
    h.server.refuse = undefined;
    await h.key("RETURN");
    await h.see("Chaves SSH · 1/2");
    expect(h.frame()).toContain("■ ssh-ed25519 ci@build");
    // What was asked is already there.
    await h.key("RETURN");
    expect(h.words()).toContain("✗ Nada mudou.");
  });

  // SPECSFY: AC-027
  test("AC-027 what the command does not take keeps the form open on its field, and a private key is not repeated", async () => {
    const h = await fixture({ height: 60 });
    await h.open();
    await h.key("RETURN");
    await h.see("Cloud-init de web-01 (100)");
    const wrong = async (label: string, text: string, message: string, clear = 40) => {
      await h.label(label);
      for (let i = 0; i < clear; i++) await h.key("BACKSPACE");
      await h.ui.mockInput.pasteBracketedText(text);
      await h.key("RETURN");
      expect(h.form("Cloud-init de")).toContain(`✗ ${message}`);
      for (let i = 0; i < text.length; i++) await h.key("BACKSPACE");
    };
    await wrong("Usuário  ", "Ana Maria", "Use até 32 letras minúsculas");
    await h.type("deploy");
    await wrong("Chave nova", "-----BEGIN OPENSSH PRIVATE KEY-----", "Isto não é uma chave pública.");
    await wrong("Chave nova", `${KEY_C}\n${KEY_A}`, "Cole uma chave por vez.");
    await wrong("Chave nova", KEY_A, "Esta chave já está na lista.");
    await wrong("Endereço IPv4 · net0", "10.0.0.5", "Use um IPv4 com a máscara");
    await h.type("192.168.1.10/24");
    await wrong("Gateway IPv4 · net0", "roteador", "Use um IPv4, como");
    await h.type("192.168.1.1");
    await wrong("DNS", "dns.casa", "Use só endereços IP");
    await h.type("1.1.1.1");
    await wrong("Domínio", "casa lan", "Use um domínio, como casa.lan.");
    await h.key("RETURN");
    expect(h.form("Cloud-init de")).toContain("✗ Nada mudou.");
    expect(h.server.writes()).toEqual([]);
    // It erases every field key by key, which takes almost the 5 s of the default limit.
  }, 20_000);

  // SPECSFY: AC-027
  test("AC-027 a token without the permission says which role is missing, in the read of the configuration and in a write", async () => {
    const refusal = { status: 403, message: "Permission check failed (/vms/100, VM.Config.Cloudinit)" };
    const h = await fixture({ before: (server) => { server.refuse = server.broken = refusal; } });
    await h.open();
    await h.run("Ver configuração", "O token não tem permissão para isto.");
    expect(h.words()).toContain("PVEVMUser");
    h.server.broken = undefined;
    await h.key("u");
    await h.see(HIDDEN);
    await h.key("ESCAPE");
    await h.run("Regenerar imagem", "Tecle , de novo");
    await h.key(",");
    await h.see("✗ Regenerar imagem");
    expect(h.flat()).toContain("PVEVMUser");
  });

  // SPECSFY: AC-027
  test("AC-027 the key is in the bar, in the help and in the parity table, without a clash", async () => {
    const actions = withEdition("linux", () => parityRows("linux")).find((row) => row.tui === "proxmox")!.actions;
    const keys = Object.fromEntries(actions.map((action) => [action.label, action.key]));
    const own = ["proxmox guest cloudinit", "proxmox guest cloudinit dump", "update cloud-init", "change cloud-init drive", "regenerate cloud-init image"];
    for (const label of own) expect(keys[label]).toBe(",");
    for (const [label, key] of Object.entries(keys)) if (!own.includes(label)) expect(key).not.toBe(",");
    const h = await fixture({ width: 400, height: 60 });
    expect(h.frame().split("\n")[59]!).toMatch(/, +cloud-init/);
    await h.key("?");
    expect(h.frame()).toMatch(/, +cloud-init/);
    await h.key("?");
    await h.open();
    await h.key("?");
    for (const row of [/Enter +abrir/, /Esc +máquinas/]) expect(h.frame()).toMatch(row);
    await h.key("?");
    expect(h.frame().split("\n")[59]!).toMatch(/\? .*q /);
  });

  // SPECSFY: AC-027
  test("AC-027 the mouse opens the screen and each action, and the keys of the guests do nothing there", async () => {
    const h = await fixture();
    await h.click("[,] Cloud-init");
    await h.see("Regenerar imagem");
    const before = h.frame();
    await h.keys("/", "f", "e", "n", "d", "b", "x");
    expect(h.frame()).toBe(before);
    await h.click("Editar");
    await h.see("Cloud-init de web-01 (100)");
    await h.click("Cancelar");
    await h.click("Ver configuração");
    await h.see(HIDDEN);
    await h.keys("ESCAPE", "g");
    await h.see("Máquinas · 4/4");
  });

  // SPECSFY: AC-027
  test("AC-027 80×24: the disks stay on the first view of the detail, and the button is beside the line of the cloud-init", async () => {
    const h = await fixture({ width: 80, height: 24 });
    expect(h.frame()).toContain("scsi0");
    expect(h.frame()).not.toContain("[,]");
    for (let i = 0; i < 3 && !h.frame().includes("[,] Cloud-init"); i++) await h.key(PAGE_DOWN);
    await h.click("[,] Cloud-init");
    await h.see("Regenerar imagem");
    // The chips of the bar do what the keys do.
    await h.click("Enter");
    await h.see("Cloud-init de web-01 (100)");
  });

  // SPECSFY: AC-027
  test("AC-027 80×24 and 120×40: a click on each action of the list does what Enter does on it", async () => {
    for (const [width, height] of [[80, 24], [120, 40]] as const) {
      for (const [action, text] of [["Editar", "Cloud-init de web-01 (100)"], ["Regenerar imagem", "Tecle , de novo"], ["Ver configuração", "#cloud-config"], ["Remover unidade", "Tecle , de novo"]] as const) {
        const h = await fixture({ width, height });
        await h.open();
        await h.run(action, text);
      }
    }
  });

  // SPECSFY: AC-027
  test("AC-027 a template takes the cloud-init too", async () => {
    const h = await fixture();
    await h.select(120, "modelo");
    await h.click("[,] Cloud-init");
    await h.see("Regenerar imagem");
    expect(await h.end()).toContain("Usuário o padrão da imagem");
  });

  for (const [width, height] of SIZES) {
    for (const [en, theme] of [[false, "night"], [true, "day"], [false, "terminal"]] as const) {
      // SPECSFY: AC-027
      test(`AC-027 ${width}×${height} ${en ? "en" : "pt-BR"} ${theme}: long values keep the panels and the forms whole`, async () => {
        const h = await fixture({ width, height, en, theme, before: (server) => {
          server.configs[100]!.sshkeys = encodeURIComponent(Array.from({ length: 12 }, (_, i) => keyOf(i + 1, `uma-pessoa-com-um-comentario-bem-comprido-${i}@notebook-da-empresa-do-interior`)).join("\n"));
          server.configs[100]!.searchdomain = "um-dominio-de-busca-bem-comprido.empresa.interior.exemplo.lan";
        } });
        /** The box that starts with the title is closed on its four sides. */
        const whole = (start: RegExp) => {
          const lines = h.frame().split("\n");
          const top = lines.findIndex((l) => start.test(l));
          const at = lines[top]!.search(start);
          const right = lines[top]!.indexOf("╮", at);
          const bottom = lines.findIndex((l, i) => i > top && l[at] === "╰" && l[right] === "╯");
          expect(bottom).toBeGreaterThan(top);
          for (let y = top + 1; y < bottom; y++) expect([lines[y]![at], lines[y]![right]]).toEqual(["│", "│"]);
        };
        await h.open(en ? "Regenerate image" : "Regenerar imagem");
        whole(/╭─[^╭]*, · Cloud-init/);
        if (width >= 110) whole(en ? /╭─[^╭]*Details · web-01/ : /╭─[^╭]*Detalhes · web-01/);
        await h.key("RETURN");
        await h.see(en ? "Cloud-init of web-01 (100)" : "Cloud-init de web-01 (100)");
        whole(/╭─ Cloud-init/);
        await h.key("ESCAPE");
        await h.click(en ? "View configuration" : "Ver configuração");
        await h.see(HIDDEN);
        whole(/╭─[^╭]*, · /);
      });
    }
  }

  // SPECSFY: AC-027
  test("AC-027 every text of these screens exists in the two languages, out of the ones the web loads", () => {
    for (const key of ["px.a.cloudSet", "px.a.cloudDrive", "px.a.cloudRemove", "px.a.cloudRegenerate", "px.ci.dump", "px.err.vm-only-cloudinit", "px.ci.noStorage"] as const) {
      expect(hasText(key)).toBe(true);
      expect(TUI_ONLY_KEYS).toContain(key);
      expect(TEXT_KEYS as readonly string[]).not.toContain(key);
    }
    for (const key of TUI_ONLY_KEYS) for (const language of ["pt-BR", "en"] as const) expect(tr(key, {}, language)).not.toBe(key);
  });
});
