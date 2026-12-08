import "../../linux/src/edition.ts";
/**
 * Update key of the Inventory of the TUI (spec 0034, FR-015, AC-026): `U`
 * shows the plan of `update <ids> --dry-run` on the first press and runs
 * `update <ids>` on the second, the same plan and confirmation as `i` and
 * `r`; the key bar and the help show `U update`.
 *
 * Same scenario as tui-states.test.ts: a fixed Debian for the Linux
 * inventory and a fake CLI in place of `Bun.spawn`, restored after the test.
 */
import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";

// Spies replace module exports for the whole process: restore them so the next
// test file reads the real functions.
afterAll(() => mock.restore());
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import developmentJson from "../../linux/inventory.json";
import type { Inventory } from "../inventory.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";

const inventory = developmentJson as Inventory;
const version = (id: string) => inventory.items.find((i) => i.id === id)!.version;

const DEBIAN: DetectedSystem = {
  system: "debian",
  id: "debian",
  name: "Debian GNU/Linux 13 (trixie)",
  version: "13",
  arch: "x64",
  wsl: false,
  headless: true,
  publicIp: false,
  variant: "remote-headless",
  distro: { distro: "debian", codename: "trixie" },
};

const saved = { home: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG };
const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

/** Replaces `Bun.spawn`: the handler gets the argv built by the screen. */
function fakeCli(handler: (argv: string[]) => { code: number; out: string }) {
  const real = Bun.spawn;
  const calls: string[][] = [];
  const bun = Bun as unknown as { spawn: unknown };
  bun.spawn = (argv: string[]) => {
    calls.push(argv);
    const result = handler(argv);
    return { stdout: new Response(result.out).body, stderr: new Response("").body, exited: Bun.sleep(5).then(() => result.code) };
  };
  cleanup.push(() => {
    bun.spawn = real;
  });
  return calls;
}

async function harness(): Promise<{ setup: TestRendererSetup; frame: () => string; press: (key: string) => Promise<void>; settle: (ms?: number) => Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), "sv-inv-update-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "en";
  resetTuiLanguage();
  // node is selected with an older pinned version: it shows as outdated.
  writeFileSync(join(dir, "selection.json"), JSON.stringify({ schemaVersion: 1, items: [{ id: "node", version: "1.0.0", status: "ok" }, { id: "python", version: version("python"), status: "ok" }] }));
  const setup = await createTestRenderer({ width: 200, height: 44 });
  const closed = mountTui(setup.renderer, { initialTab: "inventory" });
  // Spec 0051: the Inventory opens on the bundles; v shows the tools these tests read.
  await setup.renderOnce();
  setup.mockInput.pressKey("v");
  cleanup.push(async () => {
    setup.renderer.destroy();
    await closed.catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
    for (const [key, value] of [[HOME_VARIABLE, saved.home], ["SETUPVIBE_LANG", saved.lang]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    resetTuiLanguage();
  });
  await setup.renderOnce();
  return {
    setup,
    frame: () => setup.captureCharFrame(),
    press: async (key) => {
      setup.mockInput.pressKey(key);
      await setup.renderOnce();
    },
    settle: async (ms = 40) => {
      await Bun.sleep(ms);
      await setup.renderOnce();
    },
  };
}

describe("inventory: update key", () => {
  // SPECSFY: SPEC-0034 AC-026 US-009 FR-014 FR-015 FR-016 NFR-005
  test("AC-026 U mostra o plano de update node --dry-run e executa no segundo U", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const dry = JSON.stringify({ data: { steps: [{ description: "Update Node.js 1.0.0 → " + version("node") }, { description: "Verify node" }] } });
    const calls = fakeCli((argv) => (argv.includes("--dry-run") ? { code: 0, out: dry } : { code: 0, out: "{}" }));
    const h = await harness();
    await h.press("l");
    expect(h.frame()).toContain("↑ outdated");
    await h.press(" ");
    expect(h.frame()).toMatch(/1 marked/);

    await h.press("U");
    await h.settle();
    const plan = h.frame();
    expect(calls.at(-1)!.slice(-4)).toEqual(["update", "node", "--dry-run", "--json"]);
    expect(plan).toContain("Plan · update node");
    expect(plan).toContain("Press U again to update; any other key cancels.");

    await h.press("U");
    await h.settle(80);
    expect(calls.at(-1)!.slice(-3)).toEqual(["update", "node", "--json"]);
    expect(h.frame()).toContain("✓ update finished: node");
  }, 30_000);

  // SPECSFY: SPEC-0034 AC-026 US-009 FR-015 NFR-005
  test("AC-026 a barra inferior e a ajuda mostram U atualizar", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    fakeCli(() => ({ code: 0, out: "{}" }));
    const h = await harness();
    expect(h.frame()).toMatch(/U\s+update/);
    await h.press("?");
    await h.settle();
    expect(h.frame()).toMatch(/U\s+update/);
  }, 30_000);
});
