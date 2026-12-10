/**
 * Visão Painel do módulo Tailscale da TUI (spec 0054): estado, endereço,
 * destino e impedimentos, e a ação de ligar e desligar pelo command
 * registrado, com plano, confirmação, progresso e resultado. As leituras vêm
 * do cliente falso de fake-tailscale.ts; o command nunca roda:
 * `tailscaleTuiDeps.run` responde o plano e a execução.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { resetTuiLanguage } from "../tui/i18n";
import { HOST, installFakeTailscale, prefsFixture } from "./fake-tailscale";

const screen = (await import("../tui/tailscale.ts")) as { tailscaleTuiDeps?: { run: (args: string[]) => Promise<{ code: number; out: string }> } };
const panel = (await import("../tailscale/panel.ts").catch(() => ({}))) as { panelDeps?: { address: () => { host: string; port: number }; running: () => boolean } };

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

const PLAN = (line: string) => JSON.stringify({ ok: true, data: { dryRun: true, steps: [{ id: "tailscale-panel-on", description: `Publicar o painel em https://${HOST}`, commands: [line] }], sudoRequired: false } });

async function fixture(options: { width?: number; height?: number; serve?: Record<string, unknown> } = {}) {
  const { width = 140, height = 40, serve = {} } = options;
  const fake = installFakeTailscale({ serve, prefs: prefsFixture({ OperatorUser: "ana" }) });
  const home = mkdtempSync(join(tmpdir(), "sv-tui-panel-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = home;
  process.env.SETUPVIBE_LANG = "pt-BR";
  resetTuiLanguage();
  const savedPanel = { ...(panel.panelDeps ?? {}) };
  if (panel.panelDeps) {
    panel.panelDeps.address = () => ({ host: "0.0.0.0", port: 7650 });
    panel.panelDeps.running = () => true;
  }
  const deps = screen.tailscaleTuiDeps!;
  const saved = deps.run;
  const calls: string[][] = [];
  deps.run = async (args) => {
    calls.push(args);
    if (args.includes("--dry-run")) return { code: 0, out: PLAN("tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:7650") };
    return { code: 0, out: JSON.stringify({ ok: true, data: { enabled: true, url: `https://${HOST}` } }) };
  };
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "tailscale" });
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    deps.run = saved;
    if (panel.panelDeps) Object.assign(panel.panelDeps, savedPanel);
    fake.restore();
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(home, { recursive: true, force: true });
  });
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  const key = async (name: string) => {
    ui.mockInput.pressKey(name);
    await draw();
  };
  await draw();
  return { frame: () => ui.captureCharFrame(), key, draw, calls };
}

async function until(h: Awaited<ReturnType<typeof fixture>>, text: string, tries = 80) {
  for (let i = 0; i < tries && !h.frame().includes(text); i++) await h.draw();
  return h.frame();
}

const PANEL_CHIP = /\[[^\]]*Painel[^\]]*\]/;

/** Tab até a visão Painel. */
async function toPanel(h: Awaited<ReturnType<typeof fixture>>) {
  for (let i = 0; i < 8 && !PANEL_CHIP.test(h.frame()); i++) await h.key("TAB");
  for (let i = 0; i < 80 && !PANEL_CHIP.test(h.frame()); i++) await h.draw();
  return h.frame();
}

describe("visão Painel da TUI", () => {
  // SPECSFY: SPEC-0054 AC-012 US-001 FR-003 FR-005 FR-006 NFR-002
  test("AC-012 a TUI tem a visão Painel com plano, confirmação e resultado", async () => {
    expect(panel.panelDeps).toBeDefined();
    using _now = spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 11, 8));
    for (const [width, height] of [[80, 24], [100, 30], [130, 40]] as const) {
      const h = await fixture({ width, height });
      const frame = await toPanel(h);
      expect(frame, `${width}x${height}`).toMatch(PANEL_CHIP);
      await until(h, "127.0.0.1:7650");
      const ready = h.frame();
      expect(ready).toContain(`https://${HOST}`);
      expect(ready).toMatch(/Desligado|desligado/);
      expect(ready).not.toMatch(/\{[a-z]+\}|undefined|\[object Object\]/);
      const lines = ready.split("\n");
      const panels = lines.slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/tailscale-panel-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_TAILSCALE_FRAMES === "1") await Bun.write(file, panels);
      expect(panels, `${width}x${height}`).toBe(await file.text());
      await cleanup.pop()!();
    }

    const h = await fixture();
    await toPanel(h);
    await until(h, "127.0.0.1:7650");
    await h.key(" ");
    await until(h, "Confirm");
    expect(h.calls[0]).toEqual(["tailscale", "panel", "on", "--dry-run", "--json"]);
    expect(h.frame()).toContain("tailscale serve --bg --https=443");
    await h.key(" ");
    const done = await until(h, "✓");
    expect(done).toContain("✓");
    expect(h.calls[1]).toEqual(["tailscale", "panel", "on", "--json"]);
  }, 120_000);

  // SPECSFY: SPEC-0054 AC-012 US-001 FR-003 FR-005
  test("AC-012 com o Painel ligado, espaço desliga e o conflito pede a substituição", async () => {
    expect(panel.panelDeps).toBeDefined();
    const on = await fixture({ serve: { TCP: { "443": { HTTPS: true } }, Web: { [`${HOST}:443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:7650" } } } } } });
    await toPanel(on);
    await until(on, "Ligado");
    await on.key(" ");
    await until(on, "Confirm");
    expect(on.calls[0]).toEqual(["tailscale", "panel", "off", "--dry-run", "--json"]);
    await cleanup.pop()!();

    const busy = await fixture({ serve: { TCP: { "443": { HTTPS: true } }, Web: { [`${HOST}:443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:3000" } } } } } });
    await toPanel(busy);
    const frame = await until(busy, "127.0.0.1:3000");
    expect(frame).toMatch(/outro destino|Substituir/);
    await busy.key(" ");
    await until(busy, "Confirm");
    expect(busy.calls[0]).toEqual(["tailscale", "panel", "on", "--replace", "--dry-run", "--json"]);
  }, 60_000);
});
