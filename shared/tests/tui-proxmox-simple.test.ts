/**
 * The Proxmox tab of the TUI with the state of the web (spec 0121, lote PE2):
 * the server says "sem permissão" with the command of the fix instead of
 * "conectado" with zero VMs, the VM of this machine is marked, its shutdown
 * asks the name typed, and the parts of the server come in the five groups of
 * the web. The server is a fake `fetch`: nothing reaches a network and no
 * power request is sent.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes } from "../core/tui/theme";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { localMachine } from "../proxmox/this-machine";
import { openServiceDb } from "../service/db";
import { resetTuiLanguage } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { proxmoxTuiDeps } from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const MINE = "bc:24:11:aa:bb:01";
const cleanup: Array<() => void | Promise<void>> = [];
const savedMacs = localMachine.macs;
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
  localMachine.macs = savedMacs;
});

async function fixture({ allowed = true } = {}) {
  const dir = mkdtempSync(join(homedir(), ".cache", "tmp", "sv-tui-pve-simple-"));
  const names = [HOME_VARIABLE, "SETUPVIBE_LANG", MASTER_KEY_VARIABLE, "SETUPVIBE_ICONS"];
  const saved = names.map((name) => process.env[name]);
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "pt-BR";
  delete process.env[MASTER_KEY_VARIABLE];
  resetTuiLanguage();
  resetIcons();
  localMachine.macs = () => [MINE];
  const db = openServiceDb({ path: join(dir, "service.db") });
  const sent: string[] = [];
  const guests = [
    { vmid: 100, type: "qemu", node: "pve1", name: "painel", status: "running", maxcpu: 2, maxmem: 4e9, mem: 2e9, cpu: 0.1, maxdisk: 32e9, uptime: 3600 },
    { vmid: 101, type: "qemu", node: "pve1", name: "web", status: "stopped", maxcpu: 2, maxmem: 4e9, maxdisk: 32e9 },
  ];
  const fetch = async (url: string, init: { method?: string }) => {
    const at = new URL(url);
    const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
    if ((init.method ?? "GET") !== "GET") { sent.push(path); return Response.json({ data: null }); }
    const ok = (data: unknown) => Response.json({ data });
    if (path === "/version") return ok({ version: "9.1.2", release: "9.1" });
    if (path === "/access/permissions") return ok(allowed ? { "/": { "VM.Audit": 1, "VM.Allocate": 1, "VM.PowerMgmt": 1, "Sys.Audit": 1, "Datastore.Audit": 1 } } : {});
    if (path.startsWith("/access/users/")) return ok({ privsep: 1 });
    if (path === "/nodes") return ok(allowed ? [{ node: "pve1", status: "online", cpu: 0.1, maxcpu: 12, mem: 1, maxmem: 2, uptime: 10 }] : []);
    if (path === "/cluster/resources") return ok(allowed && at.searchParams.get("type") === "vm" ? guests : []);
    const config = path.match(/^\/nodes\/pve1\/qemu\/(\d+)\/config$/);
    if (config) return ok({ name: guests.find((g) => g.vmid === Number(config[1]))?.name, net0: config[1] === "100" ? `virtio=${MINE.toUpperCase()},bridge=vmbr0` : "virtio=BC:24:11:AA:BB:02,bridge=vmbr0" });
    const current = path.match(/^\/nodes\/pve1\/qemu\/(\d+)\/status\/current$/);
    if (current) return ok({ status: guests.find((g) => g.vmid === Number(current[1]))?.status });
    return ok([]);
  };
  const deps: ProxmoxDeps = { db, fetch: fetch as never, which: () => false, now: () => new Date("2026-12-29T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "painel@pve!setupvibe", secret: "11111111-2222-3333-4444-555555555555" }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width: 150, height: 44 });
  const closed = mountTui(ui.renderer, { initialTab: "proxmox" }, themes.night);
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
  const see = async (text: string | RegExp) => {
    const has = () => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
    for (let i = 0; i < 1500 && !has(); i++) { await Bun.sleep(10); await ui.renderOnce(); }
    if (!has()) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  await draw();
  return { frame, see, key, type, sent };
}

describe("the state and this machine in the TUI", () => {
  // SPECSFY: SPEC-0121 US-002 FR-001 FR-004 FR-008 FR-010 FR-011 NFR-002 AC-004
  test("AC-004 a token without permission says so with the command, not 'conectado' with nothing", async () => {
    const h = await fixture({ allowed: false });
    await h.see("sem permissão");
    expect(h.frame()).not.toContain("✓ conectado");
    await h.key("c");
    await h.see("pveum acl modify / --tokens 'painel@pve!setupvibe' --roles PVEAuditor");
  });

  // SPECSFY: SPEC-0121 US-001 FR-007 NFR-001 AC-014
  test("AC-014 the parts of a server come in the five groups of the web", async () => {
    const h = await fixture();
    await h.see("✓ conectado");
    await h.key("c");
    for (const group of ["Máquinas", "Armazenamento", "Backups", "Rede", "Avançado"]) await h.see(group);
  });

  // SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-005
  test("AC-005 this machine is marked and its shutdown needs its name typed", async () => {
    const h = await fixture();
    await h.see("esta máquina");
    await h.key("s");
    await h.see("Digite painel");
    expect(h.sent).toEqual([]);
    await h.type("painel");
    expect(h.sent).toEqual([]);
  });
});
