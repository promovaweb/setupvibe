/**
 * Editing a server in the Proxmox tab of the TUI (spec 0120, AC-008): the
 * key `i` on the list of servers opens the server form filled in, with the
 * name and the mode fixed and the secret empty; a failed test keeps the form
 * open with the cause and offers to save anyway.
 *
 * The server is a fake `fetch` and the data folder is temporary: no test
 * reaches a network or a Proxmox server.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { getCredential } from "../core/config/credentials";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes } from "../core/tui/theme";
import { addConnection, getConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { resetTuiLanguage } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { createProxmoxScreen } from "../tui/proxmox";
import { proxmoxTuiDeps } from "../tui/proxmox-data";
import { readFrame } from "./tui-frame.ts";

const OLD = "11111111-2222-3333-4444-555555555555";
const NEW = "99999999-8888-7777-6666-555555555555";
const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

async function fixture({ en = false, width = 130, height = 40, local = false } = {}) {
  const dir = mkdtempSync(join(homedir(), ".cache", "tmp", "sv-tui-pve-edit-"));
  const names = [HOME_VARIABLE, "SETUPVIBE_LANG", MASTER_KEY_VARIABLE, "SETUPVIBE_ICONS"];
  const saved = names.map((name) => process.env[name]);
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  delete process.env[MASTER_KEY_VARIABLE];
  resetTuiLanguage();
  resetIcons();
  const db = openServiceDb({ path: join(dir, "service.db") });
  const hosts: string[] = [];
  const fetch = async (url: string) => {
    const at = new URL(url);
    hosts.push(at.hostname);
    if (at.hostname === "fora.casa") throw Object.assign(new Error("refused"), { code: "ConnectionRefused" });
    const path = at.pathname.replace("/api2/json", "");
    if (path === "/version") return Response.json({ data: { version: "8.2.4", release: "8.2" } });
    if (path === "/nodes") return Response.json({ data: [{ node: "pve1", status: "online", cpu: 0.1, maxcpu: 8, mem: 1, maxmem: 2, uptime: 10 }] });
    return Response.json({ data: [] });
  };
  const deps: ProxmoxDeps = { db, fetch: fetch as never, run: async () => ({ code: 0, stdout: "[]", stderr: "" }), isRoot: () => true, which: () => local, now: () => new Date("2026-12-29T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
  if (local) addConnection({ name: "no", local: true }, deps);
  else addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: OLD }, deps);
  Object.assign(proxmoxTuiDeps, deps);
  const own = createProxmoxScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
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
  const key = async (name: string, shift = false) => { ui.mockInput.pressKey(name, shift ? { shift } : undefined); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const clear = async (n: number) => { for (let i = 0; i < n; i++) ui.mockInput.pressKey("BACKSPACE"); await draw(); };
  await draw();
  return { ui, frame, draw, see, key, type, clear, deps, hosts };
}

describe("editing a Proxmox server in the TUI", () => {
  // SPECSFY: SPEC-0120 US-003 FR-007 NFR-003 AC-008
  test("AC-008 i on the list of servers opens the form filled in, with the name fixed and the secret empty, and saves a new token", async () => {
    const h = await fixture();
    await h.see("✓ conectado");
    await h.key("c");
    await h.key("i");
    await h.see("Editar servidor");
    expect(h.frame()).toContain("https://pve.casa:8006");
    expect(h.frame()).toContain("root@pam!setupvibe");
    expect(h.frame()).toContain("Vazio mantém o segredo atual");
    expect(h.frame()).not.toContain("•");
    // Mode and name are fixed: the first field is the address.
    await h.key("TAB");
    await h.key("TAB");
    await h.type(NEW);
    expect(h.frame()).not.toContain(NEW.slice(0, 8));
    await h.key("RETURN");
    await h.see("Servidor casa atualizado");
    expect(getConnection("casa", h.deps)).toMatchObject({ url: "https://pve.casa:8006", tokenId: "root@pam!setupvibe", version: "8.2.4" });
    expect(getCredential("proxmox.casa")).toBe(NEW);
  });

  // SPECSFY: SPEC-0120 US-003 FR-002 FR-007 NFR-002 AC-014
  test("AC-014 a failed test keeps the form with the cause, and Salvar assim mesmo saves without the test", async () => {
    const h = await fixture();
    await h.see("✓ conectado");
    await h.key("c");
    await h.key("i");
    await h.see("Editar servidor");
    await h.clear(30);
    await h.type("https://fora.casa");
    await h.key("RETURN");
    await h.see("Salvar assim mesmo");
    expect(h.frame()).toContain("Editar servidor");
    expect(h.frame()).toContain("O token guardado passa a ser enviado para https://fora.casa:8006");
    expect(getConnection("casa", h.deps)!.url).toBe("https://pve.casa:8006");
    expect(h.hosts).toContain("fora.casa");
    await h.key("RETURN");
    await h.see("Servidor casa atualizado");
    expect(getConnection("casa", h.deps)).toMatchObject({ url: "https://fora.casa:8006", testedAt: null, version: null });
    expect(getCredential("proxmox.casa")).toBe(OLD);
  });

  // SPECSFY: SPEC-0120 US-003 FR-002 FR-007 NFR-002 AC-014
  test("AC-014 a value changed after a failed test is tested again before it is saved", async () => {
    const h = await fixture();
    await h.see("✓ conectado");
    await h.key("c");
    await h.key("i");
    await h.see("Editar servidor");
    await h.clear(40);
    await h.type("https://fora.casa");
    // The review shows while the address is typed, before leaving the field.
    await h.see("https://fora.casa:8006");
    await h.key("RETURN");
    await h.see("Salvar assim mesmo");
    await h.key("TAB", true);
    for (let i = 0; i < 8 && h.frame().includes("Salvar assim mesmo"); i++) {
      await h.type("x");
      if (h.frame().includes("Salvar assim mesmo")) await h.key("TAB", true);
    }
    expect(h.frame()).not.toContain("Salvar assim mesmo");
    await h.key("RETURN");
    await h.see("Salvar assim mesmo");
    // Still the address of before: the changed data was tested and refused.
    expect(getConnection("casa", h.deps)).toMatchObject({ url: "https://pve.casa:8006" });
  });

  // SPECSFY: SPEC-0120 US-003 FR-007 NFR-003 AC-015
  test("AC-015 the key bar and the help show i on the servers, in English too", async () => {
    const h = await fixture({ en: true, width: 260, height: 50 });
    await h.see("✓ connected");
    await h.key("c");
    // After the firewall: the bar of 200 columns keeps the panels of spec 0102.
    await h.see(/\[\s+firewall\s+i\s+edit/i);
    await h.key("?");
    await h.see(/i\s+edit/i);
    await h.key("ESCAPE");
    await h.key("i");
    await h.see("Edit server");
    await h.key("ESCAPE");
    expect(h.frame()).not.toContain("Edit server");
  });

  // SPECSFY: SPEC-0120 US-003 FR-007 NFR-003 AC-008
  test("AC-008 a local server has nothing to edit", async () => {
    const l = await fixture({ local: true, width: 100, height: 30 });
    await l.key("c");
    await l.key("i");
    expect(l.frame()).not.toContain("Editar servidor");
    await l.see("Um servidor local não tem o que editar");
  });
});
