import "../../linux/src/edition.ts";
/**
 * Spec 0043, FR-001, on the Service module of the TUI: the addresses come
 * from `service url --json`, which reads the live service; when no service
 * runs they are the settings ones and a dim line says so.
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

let source: "running" | "settings" = "settings";
const runner: ServiceRunner = async (args) => {
  const command = args.join(" ");
  const port = source === "running" ? 7642 : 7373;
  if (command === "service status --json") return { unit: { installed: false }, running: source === "running" ? { pid: 4242 } : null, address: { host: "0.0.0.0", port }, addressSource: source, setupRequired: false };
  if (command === "service url --json") return { address: { host: "0.0.0.0", port }, addressSource: source, urls: [{ url: `http://10.0.0.5:${port}`, interface: "eth0", tailscale: false }] };
  return {};
};

describe("SPEC-0043 FR-001 on the TUI Service module", () => {
  let dir: string;
  let setup: TestRendererSetup;
  let context: ScreenContext;
  const show = async () => {
    serviceScreen.onEnter?.(context);
    await new Promise((resolve) => setTimeout(resolve, 50));
    await setup.renderOnce();
    return setup.captureCharFrame();
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-tui-addr-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "pt-BR";
    resetTuiLanguage();
    setServiceRunner(runner);
    setup = await createTestRenderer({ width: 140, height: 40 });
    context = { renderer: setup.renderer, theme: currentTheme(), open: () => {}, goTo: () => {}, back: () => {}, quit: () => {} };
    setup.renderer.root.add(serviceScreen.mount(context));
  });
  afterAll(() => {
    setup.renderer.destroy();
    setServiceRunner(undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
    resetTuiLanguage();
  });

  // SPECSFY: SPEC-0043 AC-002 US-001 FR-001 NFR-001
  test("AC-002: without a live service the TUI says the addresses come from the settings", async () => {
    source = "settings";
    const text = await show();
    expect(text).toContain("http://10.0.0.5:7373");
    expect(text).toContain("das configurações: o serviço não está rodando");
  });

  // SPECSFY: SPEC-0043 AC-001 US-001 FR-001 NFR-001
  test("AC-001: with a live service on another port the TUI shows that port and no settings note", async () => {
    source = "running";
    const text = await show();
    expect(text).toContain("http://10.0.0.5:7642");
    expect(text).not.toContain("das configurações");
  });
});
