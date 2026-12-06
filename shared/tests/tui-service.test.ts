import "../../linux/src/edition.ts";
/**
 * Service module of the TUI (spec 0033, US-007): state and URL of the web
 * service, and its actions with plan and confirmation. The module reads and
 * acts only through the registered `service` commands; the tests replace the
 * command runner and look at what was asked and at what the screen shows.
 * The screen is mounted alone: its place among the modules of the edition
 * comes after the Docker module of spec 0034.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import type { ScreenContext } from "../core/tui/screen.ts";
import { currentTheme } from "../core/tui/theme.ts";
import { serviceScreen, setServiceRunner, type ServiceRunner } from "../tui/service.ts";

const KEY = "svk_3f9a1c7e5b2d4f6a8c0e1b3d5f7a9c2e4b6d8f0a";
const PASSWORD = "novasenhaforte99";

interface Run {
  args: string[];
  stdin?: string;
}
/** Answers of the `service` commands, as their `--json` output. */
function fakeService(runs: Run[]): ServiceRunner {
  return async (args, stdin) => {
    runs.push({ args, stdin });
    const command = args.join(" ");
    if (command === "service status --json") return { unit: { installed: true, active: true, enabled: true }, running: { pid: 4242 }, address: { host: "0.0.0.0", port: 7373 }, setupRequired: false };
    if (command === "service url --json") return { address: { host: "0.0.0.0", port: 7373 }, urls: [{ url: "http://100.64.0.1:7373", interface: "tailscale0", tailscale: true }] };
    if (command === "service api-key create --json") return { key: KEY, prefix: KEY.slice(0, 12), createdAt: "2026-12-06T12:00:00.000Z" };
    return {};
  };
}

describe("TUI Service module", () => {
  let dir: string;
  let setup: TestRendererSetup;
  const runs: Run[] = [];
  const frame = () => setup.captureCharFrame();
  const press = async (key: string) => {
    if (key === "return") setup.mockInput.pressEnter();
    else setup.mockInput.pressKey(key);
    await new Promise((resolve) => setTimeout(resolve, 20));
    await setup.renderOnce();
  };
  const type = async (text: string) => {
    for (const char of text) setup.mockInput.pressKey(char);
    await setup.renderOnce();
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-tui-service-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "pt-BR";
    // Another test file of the same process may have read the language already.
    resetTuiLanguage();
    setServiceRunner(fakeService(runs));
    setup = await createTestRenderer({ width: 140, height: 40 });
    const context: ScreenContext = { renderer: setup.renderer, theme: currentTheme(), open: () => {}, goTo: () => {}, back: () => {}, quit: () => {} };
    setup.renderer.root.add(serviceScreen.mount(context));
    serviceScreen.onEnter?.(context);
    // The TUI hands every key to the open screen first.
    setup.renderer.keyInput.on("keypress", (key) => void serviceScreen.onKey?.(key.name, context));
    await new Promise((resolve) => setTimeout(resolve, 50));
    await setup.renderOnce();
  });
  afterAll(async () => {
    setup.renderer.destroy();
    setServiceRunner(undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
    resetTuiLanguage();
  });

  // SPECSFY: SPEC-0033 AC-019 US-007 FR-016 FR-017
  test("AC-019: the Service module shows the state, the URL and the access of the service from the service commands", () => {
    const text = frame();
    expect(text).toContain("● rodando");
    expect(text).toContain("http://100.64.0.1:7373");
    for (const label of ["API", "Docker", "Chave da API", "URL do MCP"]) expect(text).toContain(label);
    const asked = runs.map((run) => run.args.join(" "));
    expect(asked).toContain("service status --json");
    expect(asked).toContain("service url --json");
  });

  // SPECSFY: SPEC-0033 AC-019 US-007 FR-016
  test("AC-019: the Service module is listed among the modules of the service editions, after Docker (spec 0034)", async () => {
    // The file registers only the Linux edition; this case needs the four editions with the service and one without.
    await Promise.all([import("../../platforms/editions.ts"), import("../../server/src/edition.ts"), import("../../omarchy/src/edition.ts")]);
    const { withEdition } = await import("../core/app/edition.ts");
    const { availableScreens } = await import("../core/tui/screens/index.ts");
    const { screenIds } = await import("../core/tui/screens/ids.ts");
    for (const id of ["remote", "server", "linux", "omarchy"] as const) {
      const ids = withEdition(id, () => availableScreens().map((screen) => screen.id));
      expect(ids.slice(-2)).toEqual(["docker", "service"]);
      expect(screenIds(id)).toEqual(ids);
    }
    // Nine modules answer to 1 to 9; the tenth of the Omarchy edition answers to 0.
    expect(withEdition("omarchy", () => availableScreens())).toHaveLength(10);
    for (const id of ["macos", "windows", "wsl"] as const) expect(screenIds(id)).not.toContain("service");
  });

  // SPECSFY: SPEC-0033 AC-020 US-007 FR-016 FR-017 NFR-001
  test("AC-020: k shows the plan, s runs api-key create and the key is shown once", async () => {
    await press("k");
    expect(frame()).toContain("service api-key create");
    expect(runs.map((run) => run.args.join(" "))).not.toContain("service api-key create --json");
    await press("s");
    expect(runs.map((run) => run.args.join(" "))).toContain("service api-key create --json");
    expect(frame()).toContain(KEY);
    expect(frame()).toContain("não aparece de novo");
    await press("return");
    expect(frame()).not.toContain(KEY);
  });

  // SPECSFY: SPEC-0033 AC-020 US-007 FR-016 NFR-001
  test("AC-020: p sends the new password by standard input, never on the command line", async () => {
    await press("p");
    await type(PASSWORD);
    await press("return");
    await type(PASSWORD);
    await press("return");
    await press("s");
    const reset = runs.find((run) => run.args.join(" ") === "service reset-password --password-stdin");
    expect(reset?.stdin).toBe(PASSWORD);
    expect(runs.flatMap((run) => run.args).join(" ")).not.toContain(PASSWORD);
    expect(frame()).not.toContain(PASSWORD);
  });
});
