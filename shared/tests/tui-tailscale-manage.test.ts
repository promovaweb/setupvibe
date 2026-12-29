/**
 * Tailscale module of the TUI as a manager (spec 0049): seven views (the Panel since spec 0054) switched
 * by Tab, the publish form, the Funnel, the settings and the session, each
 * action through the registered command with plan, confirmation, progress
 * and result. The reads come from the fake client of fake-tailscale.ts; the
 * command never runs: `tailscaleTuiDeps.run` answers the plan and the run.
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
import { HOST, installFakeTailscale, prefsFixture, serveFixture } from "./fake-tailscale";

const screen = (await import("../tui/tailscale.ts")) as {
  tailscaleTuiDeps?: { run: (args: string[]) => Promise<{ code: number; out: string }> };
};

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

const PLAN = (lines: string[]) => JSON.stringify({ ok: true, data: { dryRun: true, steps: [{ id: "tailscale", description: lines[0], commands: lines }], sudoRequired: false } });

async function fixture(options: { width?: number; height?: number } = {}) {
  const { width = 140, height = 40 } = options;
  const fake = installFakeTailscale({ serve: serveFixture(), prefs: prefsFixture({ OperatorUser: "ana" }) });
  const home = mkdtempSync(join(tmpdir(), "sv-tui-ts-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = home;
  process.env.SETUPVIBE_LANG = "en";
  resetTuiLanguage();
  const deps = screen.tailscaleTuiDeps!;
  const saved = deps.run;
  const calls: string[][] = [];
  deps.run = async (args) => {
    calls.push(args);
    if (args.includes("--dry-run")) return { code: 0, out: PLAN([`tailscale ${args.slice(1, 3).join(" ")}`]) };
    return { code: 0, out: JSON.stringify({ ok: true, data: { url: `https://${HOST}/app` } }) };
  };
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "tailscale" });
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    deps.run = saved;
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
  const key = async (name: string, mods: { shift?: boolean } = {}) => {
    ui.mockInput.pressKey(name, mods);
    await draw();
  };
  const type = async (text: string) => {
    await ui.mockInput.typeText(text);
    await draw();
  };
  await draw();
  return { frame: () => ui.captureCharFrame(), key, type, draw, calls };
}

async function until(h: Awaited<ReturnType<typeof fixture>>, text: string, tries = 60) {
  for (let i = 0; i < tries && !h.frame().includes(text); i++) await h.draw();
  return h.frame();
}

// Spec 0054 added the Panel view after Funnel; its frames belong to tui-tailscale-panel.test.ts.
const VIEWS = ["This machine", "Services", "Funnel", "Panel", "Settings", "Machines", "Diagnosis"];
/** Text each view shows once its data is read, so the frame is not taken while loading. */
const READY = [HOST, "127.0.0.1:3000", "Accepted ports", "Local port", "Accept routes", "relay-01", "netcheck"];

describe("Tailscale module of the TUI", () => {
  // SPECSFY: SPEC-0049 AC-020 US-005 FR-011 NFR-003
  test("AC-020 a TUI troca de visão com Tab nas visões do Tailscale", async () => {
    expect(screen.tailscaleTuiDeps).toBeDefined();
    // Key expiry is shown in days: a fixed clock keeps the frames stable.
    using _now = spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 11, 8));
    for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
      const h = await fixture({ width, height });
      await until(h, "Funnel enabled");
      for (let i = 0; i < VIEWS.length; i++) {
        await until(h, VIEWS[i]!);
        const frame = await until(h, READY[i]!);
        expect(frame, `${width}x${height} ${VIEWS[i]}`).toMatch(new RegExp(`\\[[^\\]]*${VIEWS[i]}[^\\]]*\\]`));
        const lines = frame.split("\n");
        expect(lines[0]).toContain("SetupVibe");
        expect(frame).not.toMatch(/\{[a-z]+\}|undefined|\[object Object\]/);
        const panels = lines.slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
        const name = VIEWS[i]!.toLowerCase().replace(/ /g, "-");
        if (name === "panel") {
          await h.key("TAB");
          continue;
        }
        const file = Bun.file(new URL(`./tui-frames/tailscale-${name}-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_TAILSCALE_FRAMES === "1") await Bun.write(file, panels);
        expect(panels, `${name} ${width}x${height}`).toBe(await file.text());
        await h.key("TAB");
      }
      await cleanup.pop()!();
    }
  }, 120_000);

  // SPECSFY: SPEC-0049 AC-021 US-001 US-002 FR-011
  test("AC-021 publicar, remover e ligar o Funnel pela TUI passam por plano, confirmação, progresso e resultado", async () => {
    expect(screen.tailscaleTuiDeps).toBeDefined();
    const h = await fixture();
    await h.key("TAB");
    await until(h, "[Services]");
    await h.key("a");
    expect(await until(h, "Publish service")).toContain("Local port");
    await h.type("3000");
    await h.key("TAB");
    await h.type("/app");
    await h.key("RETURN");
    await until(h, "Confirm");
    expect(h.calls[0]).toEqual(["tailscale", "serve", "add", "--port", "3000", "--path", "/app", "--dry-run", "--json"]);
    await h.key("a");
    const done = await until(h, "✓");
    expect(h.calls[1]).toEqual(["tailscale", "serve", "add", "--port", "3000", "--path", "/app", "--json"]);
    expect(done).toContain("Published");
    await h.key("TAB");
    await until(h, "[Funnel]");
    await h.key("f");
    const warn = await until(h, "internet");
    expect(warn).toContain(`https://${HOST}`);
    await h.key("f");
    await until(h, "✓");
    expect(h.calls.at(-1)).toEqual(expect.arrayContaining(["tailscale", "funnel", "--confirm-public", "--json"]));
  }, 30_000);

  // SPECSFY: SPEC-0049 AC-022 US-003 US-004 FR-011 FR-006 NFR-004
  test("AC-022 configurações e sessão pela TUI usam o mesmo command e avisam da queda", async () => {
    expect(screen.tailscaleTuiDeps).toBeDefined();
    const h = await fixture();
    for (let i = 0; i < 4; i++) await h.key("TAB");
    const settingsFrame = await until(h, "Accept routes");
    expect(settingsFrame).toContain("Accept routes");
    await h.key(" ");
    await until(h, "Confirm");
    expect(h.calls[0]).toEqual(["tailscale", "set", "--accept-routes", "on", "--dry-run", "--json"]);
    await h.key(" ");
    await until(h, "✓");
    expect(h.calls[1]).toEqual(["tailscale", "set", "--accept-routes", "on", "--json"]);
    // Spec 0117 added Credential and Network after Diagnosis: five Tabs from Settings back to This machine.
    for (let i = 0; i < 5; i++) await h.key("TAB");
    await until(h, "[This machine]");
    await h.key("d");
    const warn = await until(h, "tailnet access");
    expect(warn.toLowerCase()).toContain("drops");
    await h.key("d");
    await until(h, "✓");
    expect(h.calls.at(-1)).toEqual(["tailscale", "down", "--confirm-disconnect", "--json"]);
  }, 30_000);
});
