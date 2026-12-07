import "../../linux/src/edition.ts";
/**
 * Restart notice of the TUI Service module (spec 0038, FR-004): the pair of
 * the restart banner of the web. The service writes
 * `state/service-runtime.json` when it starts; the module compares that
 * version with the executable on disk and shows the same text and command.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import type { ScreenContext } from "../core/tui/screen.ts";
import { currentTheme } from "../core/tui/theme.ts";
import { serviceRestartNotice, serviceRuntimePath, type RestartNotice } from "../service/installed.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import { serviceScreen, setServiceRunner, setServiceUpdateSource } from "../tui/service.ts";

describe("TUI Service restart notice", () => {
  let dir: string;
  let setup: TestRendererSetup;
  let notice: RestartNotice | undefined;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-tui-update-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "pt-BR";
    resetTuiLanguage();
    setServiceRunner(async (args) => {
      const command = args.join(" ");
      if (command === "service status --json") return { unit: { installed: true, active: true, enabled: true }, running: { pid: 4242 }, address: { host: "0.0.0.0", port: 7373 }, setupRequired: false };
      if (command === "service url --json") return { urls: [] };
      return {};
    });
    setServiceUpdateSource(async () => notice);
    setup = await createTestRenderer({ width: 140, height: 40 });
    const context: ScreenContext = { renderer: setup.renderer, theme: currentTheme(), open: () => {}, goTo: () => {}, back: () => {}, quit: () => {} };
    setup.renderer.root.add(serviceScreen.mount(context));
  });
  afterAll(() => {
    setup.renderer.destroy();
    setServiceRunner(undefined);
    setServiceUpdateSource(undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
    resetTuiLanguage();
  });

  const open = async () => {
    serviceScreen.onLeave?.({} as ScreenContext);
    serviceScreen.onEnter?.({} as ScreenContext);
    await new Promise((resolve) => setTimeout(resolve, 50));
    await setup.renderOnce();
    return setup.captureCharFrame();
  };

  // SPECSFY: SPEC-0038 AC-010 US-002 FR-004
  test("AC-010 o módulo Serviço mostra o aviso de reinício com o command e some sem diferença de versão", async () => {
    notice = { version: "2.0.1", command: "sudo systemctl restart setupvibe", mode: "systemd" };
    let frame = await open();
    expect(frame).toContain("SetupVibe 2.0.1 instalado; reinicie o serviço para usar a versão nova");
    expect(frame).toContain("sudo systemctl restart setupvibe");

    notice = undefined;
    frame = await open();
    expect(frame).not.toContain("instalado; reinicie");

    // The default source: the registry the service wrote, a live PID and the version on disk.
    const path = serviceRuntimePath();
    expect(path).toBe(join(dir, "state", "service-runtime.json"));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify({ pid: process.pid, version: "2.0.0", executable: "/opt/sv/setupvibe", edition: "linux", startedAt: "2026-12-06T12:00:00.000Z" }));
    const probe = (version: string | undefined) => ({ read: async () => version });
    expect(await serviceRestartNotice({ probe: probe("2.0.1"), unitInstalled: false, root: false })).toEqual({ version: "2.0.1", command: "/opt/sv/setupvibe linux service run", mode: "manual" });
    expect(await serviceRestartNotice({ probe: probe("2.0.0"), unitInstalled: true, root: false })).toBeUndefined();
    expect(await serviceRestartNotice({ probe: probe(undefined), unitInstalled: true, root: false })).toBeUndefined();
    // A registry of a process that is gone never raises the notice.
    writeFileSync(path, JSON.stringify({ pid: 2 ** 22 + 7, version: "2.0.0", executable: "/opt/sv/setupvibe", edition: "linux", startedAt: "2026-12-06T12:00:00.000Z" }));
    expect(await serviceRestartNotice({ probe: probe("2.0.1"), unitInstalled: true, root: false })).toBeUndefined();
  });
});
