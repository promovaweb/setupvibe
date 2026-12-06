import "../../main.ts";
import { output } from "../core/cli/output.ts";
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { editionRefusal, platformEdition, suggestedEdition } from "../commands/edition.ts";
import { dispatch, legacyServerInvocation } from "../core/run.ts";
import { rootRefusal } from "../startup.ts";
import { selectItems } from "../auto/selection.ts";
import { autoPlan } from "../auto/plan.ts";
import { resolveAnswers } from "../auto/answers.ts";
import { edition, selectEdition } from "../core/app/edition.ts";
import type { Inventory } from "../inventory.ts";
import { detectSystem, type DetectedSystem } from "../system/detect.ts";

const fixture: DetectedSystem = { system: "debian", id: "debian", name: "Debian", version: "13", headless: true, variant: "remote-headless", arch: "x64", wsl: false, publicIp: false };

// SPECSFY: SPEC-0016 AC-005 US-002 FR-002
test("Windows e macOS usam a edição nativa quando nenhuma edição foi salva", () => {
  expect(platformEdition("win32")).toBe("windows");
  expect(platformEdition("darwin")).toBe("macos");
  expect(platformEdition("linux")).toBeUndefined();
});

// SPECSFY: SPEC-0001 AC-004 US-002 FR-002 NFR-001
// SPECSFY: SPEC-0016 AC-004 AC-006 AC-008 US-002 US-003 FR-002 FR-003 NFR-001
test("suggestions and platform and root guards", () => {
  expect(suggestedEdition(fixture, "linux")).toBe("remote");
  expect(suggestedEdition({ ...fixture, headless: false }, "linux")).toBe("linux");
  expect(suggestedEdition({ ...fixture, system: "omarchy" }, "linux")).toBe("omarchy");
  expect(editionRefusal("server", fixture, "darwin")).toContain("Linux only");
  expect(editionRefusal("omarchy", fixture, "linux")).toContain("/usr/share/omarchy");
  expect(rootRefusal(["install", "php"], true, "linux", "linux")).toContain("root");
  expect(rootRefusal(["check"], true, "linux", "omarchy")).toContain("root");
  expect(rootRefusal(["auto"], true, "linux", "server")).toBeUndefined();
  expect(legacyServerInvocation("/usr/local/bin/setupvibe-server")).toBe(true);
  expect(legacyServerInvocation("/usr/local/bin/setupvibe")).toBe(false);
});

let state: string;
beforeEach(() => { state = mkdtempSync(join(tmpdir(), "sv-edition-")); });
afterEach(() => {
  selectEdition("linux");
  rmSync(state, { force: true, recursive: true });
});

async function cli(...args: string[]) {
  const previousState = process.env.SETUPVIBE_HOME;
  const previousDisplay = process.env.DISPLAY;
  process.env.SETUPVIBE_HOME = state;
  process.env.DISPLAY = ":99";
  const stdout = spyOn(output, "stdout").mockImplementation(() => true);
  const stderr = spyOn(output, "stderr").mockImplementation(() => true);
  try {
    const code = await dispatch([...args, "--json"]);
    return { code, stdout: JSON.parse(stdout.mock.calls.map(([text]) => text).join("")), stderr: stderr.mock.calls.map(([text]) => text).join("") };
  } finally {
    stdout.mockRestore();
    stderr.mockRestore();
    if (previousState === undefined) delete process.env.SETUPVIBE_HOME;
    else process.env.SETUPVIBE_HOME = previousState;
    if (previousDisplay === undefined) delete process.env.DISPLAY;
    else process.env.DISPLAY = previousDisplay;
  }
}

// SPECSFY: SPEC-0016 AC-001 AC-003 US-001 FR-001
test("uses the saved edition without changing it during explicit runs", async () => {
  // The old field describes what ran init, and must not become the saved default.
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, "config.json"), '{"schemaVersion":1,"edition":"linux"}\n');
  const implicit = await cli("system", "--no-update-check");
  if (process.platform === "win32" && detectSystem(["windows"]).windowsProduct !== "WinNT") {
    expect(implicit).toMatchObject({ code: 11, stdout: { error: { message: expect.stringContaining("Windows client") } } });
  } else if (process.platform === "darwin" || process.platform === "win32") {
    expect(implicit).toMatchObject({ code: 0, stdout: { data: { edition: process.platform === "darwin" ? "macos" : "windows" } } });
  } else {
    expect(implicit).toMatchObject({ code: 15, stdout: { ok: false, error: { name: "EDITION_REQUIRED" } } });
    expect(await cli("skill", "--", "--help")).toMatchObject({ code: 15 });
  }
  expect((await cli("edition")).stdout.data.edition).toBeNull();
  // The Linux edition refuses macOS and Windows, so saving it is checked on Linux.
  if (process.platform !== "linux") return;
  expect(await cli("edition", "set", "linux")).toMatchObject({ code: 0, stdout: { data: { previous: null, edition: "linux" } } });
  expect((await cli("server", "system", "--no-update-check")).stdout.data.edition).toBe("server");
  expect(await cli("system", "--no-update-check")).toMatchObject({
    code: 0, stdout: { data: { edition: "linux" } }, stderr: "Using saved edition: linux.\n",
  });
  expect((await cli("edition")).stdout.data.edition).toBe("linux");
});

// SPECSFY: SPEC-0016 AC-002 AC-003 US-001 FR-001 NFR-001
// SPECSFY: SPEC-0026 AC-004 US-002 FR-002 NFR-001
test("desktop is not an edition: edition set refuses it and a saved desktop counts as no edition", async () => {
  const seven = "remote|macos|windows|wsl|omarchy|linux|server";
  expect(await cli("edition", "set", "desktop")).toMatchObject({ code: 2, stdout: { ok: false, error: { name: "USAGE", details: { value: "desktop", accepted: seven.split("|") } } } });
  expect(existsSync(join(state, "edition.json"))).toBe(false);
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, "edition.json"), '{"schemaVersion":1,"edition":"desktop"}\n');
  expect((await cli("edition")).stdout.data).toEqual({ edition: null });
  if (process.platform === "linux") {
    // No edition is saved, so the first word is not an edition and the run asks for one.
    expect(await cli("desktop", "system", "--no-update-check")).toMatchObject({ code: 15, stdout: { error: { name: "EDITION_REQUIRED", message: expect.stringContaining(seven) } } });
    expect(await cli("system", "--no-update-check")).toMatchObject({ code: 15 });
  }
});

// SPECSFY: SPEC-0033 AC-014 US-005 FR-013
test("edition set --dry-run says what would change and saves nothing", async () => {
  // An edition this host runs: the Server on Linux, macOS on a Mac. Windows runners in CI are Windows Server, where the edition may be refused.
  const own = process.platform === "linux" ? "server" : process.platform === "darwin" ? "macos" : undefined;
  if (own) {
    const preview = await cli("edition", "set", own, "--dry-run");
    expect(preview).toMatchObject({ code: 0, stdout: { ok: true, data: { dryRun: true, previous: null, edition: own } } });
  }
  expect(existsSync(join(state, "edition.json"))).toBe(false);
  // The same refusals as the real run: the preview of an edition this host cannot run fails with the same code.
  const foreign = process.platform === "linux" ? "macos" : "server";
  expect((await cli("edition", "set", foreign, "--dry-run")).code).toBe(11);
  expect(existsSync(join(state, "edition.json"))).toBe(false);
});

// SPECSFY: SPEC-0016 AC-002 US-001 FR-001 NFR-001
// SPECSFY: SPEC-0026 AC-005 US-002 FR-002 NFR-001
test("a saved edition does not turn desktop into a command", async () => {
  if (process.platform !== "linux") return;
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, "edition.json"), '{"schemaVersion":1,"edition":"server"}\n');
  const run = await cli("desktop", "system");
  expect(run.code).toBe(2);
  expect(run.stdout.ok).toBe(false);
});

// SPECSFY: SPEC-0016 AC-008 AC-010 AC-011 US-003 US-004 FR-003 FR-004 NFR-001
test("Omarchy refuses a non-Omarchy system and a graphical Server run seeks confirmation before changes", async () => {
  expect(await cli("omarchy", "check")).toMatchObject({ code: 11, stdout: { error: { message: expect.stringContaining("/usr/share/omarchy") } } });
  if (process.platform === "linux") {
    for (const args of [["security", "apply"], ["auto"]]) {
      expect(await cli("server", ...args)).toMatchObject({ code: 2, stdout: { data: { securityConfirmation: true } } });
      expect((await cli("server", ...args, "--dry-run")).code).toBe(0);
    }
  }
  expect(existsSync(join(state, "logs"))).toBe(false);
});

// SPECSFY: SPEC-0015 AC-002 US-001 FR-001 NFR-001
// SPECSFY: SPEC-0016 AC-007 AC-009 US-003 FR-003
test("Omarchy plans only additive packages, isolated PHP and Bash integration", () => {
  const inventory = edition("omarchy").inventory as Inventory;
  const selection = selectItems({ inventory, system: "omarchy", headless: false });
  const plan = autoPlan({
    edition: "omarchy", inventory, selection, system: "omarchy", arch: "x64", variant: "remote-exposed",
    user: "test", userHasKey: false, createdNopasswd: false, initDone: false, memoryGb: 16, answers: resolveAnswers({}, {}), home: state,
  });
  expect(plan.security).toBe(false);
  const ids = plan.steps.map((step) => step.id);
  for (const id of ["mise", "mise-lock", "docker-daemon", "login-shell", "tmux-block", "starship-preset", "node", "ruby"]) {
    expect(ids).not.toContain(id);
  }
  expect(plan.steps.find((step) => step.id === "php")?.commands[0]).toMatchObject({
    argv: ["mise", "install", "--yes", "php@8.6.0"],
    env: { MISE_DATA_DIR: join(state, ".setupvibe", "omarchy", "mise") },
  });
  expect(plan.steps.find((step) => step.id === "php-build-deps")?.commands[0]?.argv.slice(0, 3)).toEqual(["omarchy", "pkg", "add"]);
});
