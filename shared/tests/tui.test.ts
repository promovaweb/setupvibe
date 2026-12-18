import omarchyJson from "../../omarchy/inventory.json";
/** SetupVibe TUI: inventory model, checklist, doctor and the rendered screens (spec section 10). */
import "../../linux/src/edition.ts";
import { afterAll, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import developmentJson from "../../linux/inventory.json";
import type { Inventory } from "../inventory";
import { setupvibeFindings } from "../ops/maintenance";
import { findingFix, findingText, tailscaleState, tr } from "../tui/i18n";
import { inventoryModel, markable, planFromEnvelope, rowLabel, userChecklist } from "../tui/model";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import * as detection from "../system/detect";
import type { DetectedSystem } from "../system/detect";
import * as otherManager from "../ops/other-manager";

const development = developmentJson as Inventory;

describe("inventory model", () => {
  test("one category per inventory category, with statuses", () => {
    const model = inventoryModel(omarchyJson as Inventory, "omarchy", false, [{ id: "php", version: "8.6.0" }]);
    expect(model.map((c) => c.id)).toEqual(omarchyJson.categories.map((c) => c.id));
    const ai = model.find((c) => c.id === "ai")!;
    expect(ai.title).toBe("Agentes de IA");
    expect(ai.rows.find((r) => r.item.id === "herdr")!.status).toBe("system");
    expect(model.find((c) => c.id === "languages")!.rows.find((r) => r.item.id === "php")!.status).toBe("installed");
  });

  test("rows show the mark, the status and the pinned version", () => {
    const row = inventoryModel(development, "debian", false, [], "pt-BR", () => undefined).find((c) => c.id === "languages")!.rows.find((r) => r.item.id === "node")!;
    expect(rowLabel(row, true)).toStartWith("[x] ○ node");
    expect(rowLabel(row, false)).toContain("24.22.3");
    expect(row.method).toBe("mise node");
  });

  test("an item found outside the mise folders shows other and its path", () => {
    const rows = inventoryModel(development, "debian", false, [], "pt-BR", (i) => (i.id === "node" ? "/usr/bin/node" : undefined)).find((c) => c.id === "languages")!.rows;
    const node = rows.find((r) => r.item.id === "node")!;
    expect(node.status).toBe("other");
    expect(node.elsewhere).toBe("/usr/bin/node");
    expect(rowLabel(node, false)).toContain("◐");
  });

  test("the installed version comes from the selection", () => {
    const rows = inventoryModel(development, "debian", false, [{ id: "node", version: "24.0.0" }], "pt-BR", () => undefined).find((c) => c.id === "languages")!.rows;
    expect(rows.find((r) => r.item.id === "node")!.installed).toBe("24.0.0");
  });

  // SPECSFY: SPEC-0007 AC-005 US-002 FR-002
  test("the plan preview reads the dry-run envelope", () => {
    expect(planFromEnvelope(JSON.stringify({ data: { steps: [{ id: "a", description: "Install Node.js" }, { id: "b" }] } }))).toEqual(["• Install Node.js", "• b"]);
    expect(planFromEnvelope("not json")).toEqual([]);
  });

  test("the user checklist warns about the agent aliases", () => {
    const on = userChecklist({ groups: ["sudo"], sudoNoPassword: true, initDone: true });
    expect(on.at(-1)!.ok).toBe(false);
    expect(userChecklist({ groups: ["sudo"], sudoNoPassword: true, initDone: true, agentAliases: false }).at(-1)!.ok).toBe(true);
  });

  // SPECSFY: SPEC-0007 AC-006 US-002 FR-002 NFR-001
  test("system, init and unavailable items cannot be marked", () => {
    const rows = inventoryModel(development, "windows", false, []).flatMap((c) => c.rows);
    expect(markable(rows.find((r) => r.item.id === "php")!)).toBe(false);
    expect(markable(rows.find((r) => r.item.id === "mise")!)).toBe(false);
    expect(markable(rows.find((r) => r.item.id === "node")!)).toBe(true);
  });
});

describe("user checklist", () => {
  // SPECSFY: SPEC-0007 AC-007 US-003 FR-003
  test("groups, sudo, folders and init", () => {
    const home = mkdtempSync(join(tmpdir(), "sv-user-"));
    mkdirSync(join(home, ".setupvibe"), { mode: 0o700 });
    mkdirSync(join(home, ".local", "bin"), { recursive: true });
    const entries = userChecklist({ groups: ["deploy", "sudo"], sudoNoPassword: false, home, path: `${home}/.local/bin:/usr/bin`, initDone: true });
    const byLabel = Object.fromEntries(entries.map((e) => [e.label, e.ok]));
    expect(byLabel["sudo or wheel group"]).toBe(true);
    expect(byLabel["sudo without password"]).toBe(false);
    expect(byLabel["~/.setupvibe is 700"]).toBe(true);
    expect(byLabel["~/.local/bin in PATH"]).toBe(true);
    expect(byLabel["init completed"]).toBe(true);
    rmSync(home, { recursive: true, force: true });
  });
});

describe("doctor", () => {
  // SPECSFY: SPEC-0007 AC-008 US-003 FR-003
  test("reports pending init, failing and outdated items with the fix", () => {
    const findings = setupvibeFindings({ inventory: development, supported: undefined, init: undefined, selection: [{ id: "go", version: "1.0.0" }, { id: "node", version: "24.22.3", status: "fail" }], rcHasBlock: false, exists: () => true });
    const byId = (id: string) => findings.find((f) => f.id === id)!;
    expect(byId("init").level).toBe("fail");
    expect(byId("init").fix).toBe("setupvibe init");
    expect(byId("items").fix).toBe("setupvibe install node --force");
    expect(byId("outdated").fix).toBe("setupvibe update");
    expect(byId("items").params).toEqual({ list: "node" });
  });

  test("the TUI shows findings in its language and keeps commands as they are", () => {
    const f = { id: "items", level: "warn", text: "items failing their check: node", fix: "setupvibe install node --force", params: { list: "node" } };
    expect(findingText(f)).toContain("node");
    expect(tr("finding.items.warn", { list: "node" }, "pt-BR")).toBe("itens que falham na verificação: node");
    expect(findingFix(f)).toBe("setupvibe install node --force");
    expect(findingText({ id: "other-bat", level: "warn", text: "x", params: { id: "bat", path: "/usr/bin/bat" } })).toContain("/usr/bin/bat");
    expect(findingText({ id: "unknown", level: "warn", text: "plain CLI text" })).toBe("plain CLI text");
    expect(tailscaleState("Running")).not.toBe("");
    expect(tailscaleState("Weird")).toBe("Weird");
  });
});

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

describe("screens", () => {
  let dir: string;
  let setup: TestRendererSetup;
  let closed: Promise<void>;

  beforeAll(async () => {
    // Isolate from host PATH/system probes so mounting the Home bento stays fast and deterministic in CI.
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    spyOn(otherManager, "otherManagerPath").mockReturnValue(undefined);
    dir = mkdtempSync(join(tmpdir(), "sv-tui-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "en";
    mkdirSync(join(dir, "logs"), { recursive: true });
    writeFileSync(join(dir, "logs", "2026-11-12T10-00-00-000Z-auto.log"), `${JSON.stringify({ time: "2026-11-12T10:00:01.000Z", item: "node", action: "install", status: "ok" })}\n`);
    setup = await createTestRenderer({ width: 140, height: 36 });
    closed = mountTui(setup.renderer, {});
    await setup.renderOnce();
  }, 15_000);
  afterAll(async () => {
    setup.renderer.destroy();
    await closed.catch(() => undefined);
    mock.restore();
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
  });

  // SPECSFY: SPEC-0007 AC-001 US-001 FR-001
  test("home: a bento grid with one card per module and the next step", () => {
    const frame = setup.captureCharFrame();
    for (const text of ["1 Inventory", "2 User", "3 Doctor", "4 Logs", "5 Tailscale", "6 System", "7 About", "→"]) expect(frame).toContain(text);
    expect(frame).not.toContain("▬▬▬");
  });

  // SPECSFY: SPEC-0007 AC-002 US-001 FR-001 NFR-001
  test("inventory: opened with 1, categories, columns, marking and details; Esc goes back", async () => {
    setup.mockInput.pressKey("1");
    await setup.renderOnce();
    // Spec 0051: the Inventory opens on the bundles; v shows the tools these tests read.
    setup.mockInput.pressKey("v");
    await setup.renderOnce();
    let frame = setup.captureCharFrame();
    expect(frame).toMatch(/›\s.*Inventory/);
    expect(frame).toContain("Categories");
    expect(frame).toMatch(/c · \S*\s*Categories/);
    setup.mockInput.pressKey("l");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("Node.js");
    setup.mockInput.pressKey(" ");
    await setup.renderOnce();
    frame = setup.captureCharFrame();
    expect(frame).toContain("●");
    expect(frame).toContain("1 marked");
    expect(frame).toContain("24.22.3 (exact)");
    setup.mockInput.pressEscape();
    await Bun.sleep(60);
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("6 System");
  });

  // SPECSFY: SPEC-0007 AC-009 US-003 FR-003
  // SPECSFY: SPEC-0013 AC-006 US-002 FR-002 NFR-001
  test("user, doctor, logs and machine render", async () => {
    setup.mockInput.pressKey("2");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("Permissions");
    setup.mockInput.pressKey("3");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("Problems");
    setup.mockInput.pressKey("4");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("12/11 10:00  auto");
    setup.mockInput.pressKey("6");
    await setup.renderOnce();
    const frame = setup.captureCharFrame();
    expect(frame).toContain("Processes");
    expect(frame).toContain("Disks");
    setup.mockInput.pressEscape();
    await Bun.sleep(60);
    await setup.renderOnce();
  });
});
