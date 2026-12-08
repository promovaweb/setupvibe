import "../../linux/src/edition.ts";
/**
 * Less covered states of the SetupVibe screens: the row of each inventory
 * item (installed, outdated, failed, marked), the empty filter, the blocked
 * actions, the plan with confirmation and the result of install and remove,
 * the failure by sudo and by exit code, the user checklist, the Doctor fixes
 * and the empty or failed logs.
 *
 * The Linux inventory depends on a Linux system. For the scenario to be the
 * same on any host, only the inventory tests replace `detectSystem` with a
 * fixed Debian and restore the original after each test. The other screens
 * run without simulation, with assertions that hold on Linux, macOS and
 * Windows.
 *
 * The CLI is replaced by a fake executor (`Bun.spawn`, restored at the end of
 * the test): no test installs anything, writes outside the temporary folder
 * or calls the network. The environment variables a test changes are saved at
 * the start and given back at the end, even when the test fails.
 */
import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { tmpdir } from "node:os";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import developmentJson from "../../linux/inventory.json";
import type { Inventory } from "../inventory.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as homeSystem from "../system/home.ts";
import * as accessSystem from "../system/private-access.ts";
import * as model from "../tui/model.ts";
import * as accounts from "../users/accounts.ts";
import { inventoryModel, userChecklist } from "../tui/model.ts";
import type { SelectedItem } from "../ops/inventory-ops.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { checklistText } from "../tui/screens.ts";

const inventory = developmentJson as Inventory;
const version = (id: string) => inventory.items.find((i) => i.id === id)!.version;

/** Fixed Debian for the Linux inventory: the same scenario on any host. */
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

/** Variables the tests change; the previous values come back at the end. */
const ENV_KEYS = [HOME_VARIABLE, "SETUPVIBE_LANG", "PATH"] as const;
const savedEnv: Record<string, string | undefined> = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

/** Gives each variable back the value it had before this test file. */
function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

interface Harness {
  dir: string;
  setup: TestRendererSetup;
  closed: Promise<void>;
  frame: () => string;
  press: (key: string) => Promise<void>;
  escape: () => Promise<void>;
  stop: () => Promise<void>;
}

/** Mounts the TUI on a temporary data folder and returns the test controls. */
async function harness(options: { language: "pt-BR" | "en"; initialTab?: string; prepare?: (dir: string) => void; width?: number; height?: number }): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), "sv-states-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = options.language;
  options.prepare?.(dir);
  const setup = await createTestRenderer({ width: options.width ?? 140, height: options.height ?? 40 });
  const closed = mountTui(setup.renderer, { initialTab: options.initialTab });
  await setup.renderOnce();
  // Spec 0051: the Inventory opens on the bundles; v shows the tools these tests read.
  if (options.initialTab === "inventory") {
    setup.mockInput.pressKey("v");
    await setup.renderOnce();
  }
  return {
    dir,
    setup,
    closed,
    frame: () => setup.captureCharFrame(),
    press: async (key) => {
      setup.mockInput.pressKey(key);
      await setup.renderOnce();
    },
    escape: async () => {
      setup.mockInput.pressEscape();
      await Bun.sleep(60);
      await setup.renderOnce();
    },
    stop: async () => {
      setup.renderer.destroy();
      await closed.catch(() => undefined);
      rmSync(dir, { recursive: true, force: true });
      restoreEnv();
    },
  };
}

/** Writes a state file the screens read on mount. */
function state(dir: string, file: string, data: unknown): void {
  writeFileSync(join(dir, file), JSON.stringify(data));
}

interface FakeResult {
  code: number;
  out: string;
}

/**
 * Replaces `Bun.spawn` while the test drives the screens. The `handler` gets
 * the argv built by the screen and returns the exit code and the stdout of the fake CLI.
 */
function fakeCli(handler: (argv: string[]) => FakeResult) {
  const real = Bun.spawn;
  const calls: string[][] = [];
  const bun = Bun as unknown as { spawn: unknown };
  bun.spawn = (argv: string[]) => {
    calls.push(argv);
    const result = handler(argv);
    return { stdout: new Response(result.out).body, exited: Bun.sleep(5).then(() => result.code) };
  };
  return {
    calls,
    restore: () => {
      bun.spawn = real;
    },
  };
}

/** Waits for the fake CLI promise and the screen update. */
async function settle(h: Harness, ms = 40): Promise<void> {
  await Bun.sleep(ms);
  await h.setup.renderOnce();
}

const isDryRun = (argv: string[]) => argv.includes("--dry-run");

describe("inventory: row states, selection and details", () => {
  let h: Harness;
  const selection: SelectedItem[] = [
    { id: "node", version: version("node"), status: "ok" },
    { id: "python", version: "1.0.0", status: "ok" },
    { id: "uv", version: version("uv"), status: "fail" },
  ];

  test("installed, failed, outdated and marked show the right sign", async () => {
    const system = spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    h = await harness({
      language: "pt-BR",
      initialTab: "inventory",
      prepare: (dir) => state(dir, "selection.json", { schemaVersion: 1, items: selection }),
    });
    try {
      await h.press("l");
      const frame = h.frame();
      expect(system).toHaveBeenCalled();
      expect(frame).toContain("Linguagens");
      expect(frame).toContain("Node.js");
      // Label of each state: installed, failed and outdated.
      expect(frame).toContain("● instalado");
      expect(frame).toContain("✗ falhou");
      expect(frame).toContain("↑ desatualizado");
      // The installed version differs from the pinned one: the row shows the arrow between them.
      expect(frame).toContain("1.0.0 → 3.14.10");
      // The category summary and the status bar totals count the three states.
      expect(frame).toMatch(/● 1 instalados/);
      expect(frame).toMatch(/↑ 1 desatualizados/);
      expect(frame).toMatch(/✗ 1 falhou/);

      // Detail of the first item: pinned version, method, state and site.
      expect(frame).toContain("24.22.3 (exact)");
      expect(frame).toContain("mise node");
      expect(frame).toContain("https://nodejs.org/");

      // Moving to the outdated item shows its installed version.
      await h.press("j");
      const python = h.frame();
      expect(python).toContain("Python");
      expect(python).toContain("1.0.0");
      expect(python).toContain("desatualizado");

      // Space marks the selected item; the count shows in the title.
      await h.press(" ");
      expect(h.frame()).toMatch(/1 marcados/);

      // Space again unmarks it.
      await h.press(" ");
      expect(h.frame()).not.toMatch(/\d+ marcados/);
    } finally {
      await h.stop();
    }
  }, 30_000);
});

describe("inventory: empty filter and blocked actions", () => {
  let h: Harness;
  // SPECSFY: SPEC-0007 AC-006 US-002 FR-002 NFR-001
  test("a filter without items, an item that cannot be marked and install without a selection run nothing", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const fake = fakeCli(() => ({ code: 0, out: "{}" }));
    h = await harness({ language: "en", initialTab: "inventory" });
    try {
      // System category: the first item (build-deps) belongs to init and cannot be marked.
      await h.press(" ");
      expect(h.frame()).not.toMatch(/\d+ marked/);

      // Install with nothing selected only warns; the CLI is not called.
      await h.press("i");
      expect(h.frame()).toContain("Nothing to do: mark items with space.");
      expect(h.frame()).not.toContain("Plan ·");

      await h.press("r");
      expect(h.frame()).toContain("Nothing to do: mark items with space.");
      expect(fake.calls).toHaveLength(0);

      // Filter cycle (all → to install → installed → with problems):
      // without failures or outdated items, the list is empty.
      await h.press("s");
      await h.press("s");
      await h.press("s");
      const empty = h.frame();
      expect(empty).toContain("with problems");
      expect(empty).toContain("In this list, nothing failed and nothing is outdated. · s changes the filter");
      expect(empty).toMatch(/0\/\d+ · with problems/);

      // s goes back to all and the list shows again.
      await h.press("s");
      expect(h.frame()).toContain("build-deps");

      // a marks everything that can still be installed; again, it clears.
      await h.press("a");
      expect(h.frame()).toMatch(/[1-9]\d* marked/);
      await h.press("a");
      expect(h.frame()).not.toMatch(/[1-9]\d* marked/);

      // j/k and g/end move and clamp the selection inside the list.
      await h.press("j");
      await h.press("k");
      await h.press("end");
      await h.press("g");
      await h.press("tab");
      await h.press("tab");
      await h.press("h");
      await h.press("l");
      expect(h.frame()).toContain("System");
    } finally {
      fake.restore();
      await h.stop();
    }
  }, 30_000);
});

describe("inventory: plan, confirmation and result", () => {
  let h: Harness;
  // SPECSFY: SPEC-0007 AC-005 US-002 FR-002
  test("the first i shows the plan, the second runs it; sudo and failure come back as a message", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const dry = JSON.stringify({ data: { steps: [{ description: "Install Node.js" }, { description: "Verify node" }, { id: "link" }] } });
    const codes = [0, 13, 7];
    let exec = 0;
    const fake = fakeCli((argv) => (isDryRun(argv) ? { code: 0, out: dry } : { code: codes[exec++]!, out: "{}" }));
    h = await harness({ language: "en", initialTab: "inventory" });
    try {
      await h.press("l");
      await h.press(" ");
      expect(h.frame()).toMatch(/1 marked/);

      // First key: only the plan, with the steps and the confirmation hint.
      await h.press("i");
      await settle(h);
      const plan = h.frame();
      expect(plan).toContain("Plan · install node");
      expect(plan).toContain("3 step(s)");
      expect(plan).toContain("• Install Node.js");
      expect(plan).toContain("Press i again to install; any other key cancels.");
      expect(fake.calls[0]!.slice(-4)).toEqual(["install", "node", "--dry-run", "--json"]);

      // Any other key cancels the plan.
      await h.press("x");
      expect(h.frame()).toContain("Cancelled.");
      expect(h.frame()).toContain("Details");

      // The plan again and, on the same key, the run: live progress and result.
      await h.press("i");
      await settle(h);
      await h.press("i");
      const running = h.frame();
      expect(running).toMatch(/install node · running/);
      expect(running).toContain("Each step shows up here as the CLI writes the run log.");
      await settle(h, 80);
      const done = h.frame();
      expect(done).toContain("✓ install finished: node");
      expect(done).toMatch(/install node · done/);
      expect(done).not.toMatch(/\d+ marked/);
      expect(fake.calls[2]!.slice(-3)).toEqual(["install", "node", "--json"]);

      // Any key closes the progress and goes back to the details.
      await h.press("k");
      expect(h.frame()).toContain("Details");

      // Removing an installed item: same plan and confirmation, with --yes.
      await h.press(" ");
      await h.press("r");
      await settle(h);
      expect(h.frame()).toContain("Plan · remove node");
      await h.press("r");
      await settle(h, 80);
      expect(h.frame()).toContain("sudo asks for a password");
      expect(h.frame()).toContain("remove node --yes");
      expect(fake.calls[3]!.slice(-5)).toEqual(["remove", "node", "--yes", "--dry-run", "--json"]);
      expect(fake.calls[4]!.slice(-4)).toEqual(["remove", "node", "--yes", "--json"]);

      // An exit code other than 13: the failure message points at the logs.
      await h.press("r");
      await settle(h);
      await h.press("r");
      await settle(h, 80);
      expect(h.frame()).toContain("remove exited with 7. See the Logs tab.");
      expect(fake.calls).toHaveLength(7);
    } finally {
      fake.restore();
      await h.stop();
    }
  }, 40_000);
});

describe("inventory: completed category in English", () => {
  let h: Harness;
  test("all items installed show the full count and the English texts", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const languages = inventory.items.filter((i) => i.category === "languages");
    const selection: SelectedItem[] = languages.map((i) => ({ id: i.id, version: i.version, status: "ok" }));
    const rows = inventoryModel(inventory, DEBIAN.system!, DEBIAN.headless, selection).find((c) => c.id === "languages")!.rows;
    const done = rows.filter((r) => ["installed", "outdated", "failed"].includes(r.status)).length;
    const total = rows.filter((r) => !["unavailable", "system", "init"].includes(r.status)).length;

    h = await harness({
      language: "en",
      initialTab: "inventory",
      prepare: (dir) => state(dir, "selection.json", { schemaVersion: 1, items: selection }),
    });
    try {
      await h.press("l");
      const frame = h.frame();
      expect(frame).toContain("Languages");
      expect(frame).toContain("Node.js");
      expect(frame).toContain(`${done}/${total}`);
      expect(frame).toContain("● installed");
      expect(frame).toContain("Pinned");
      expect(frame).toContain("mise node");
    } finally {
      await h.stop();
    }
  }, 30_000);
});

describe("user: checklist, PATH and sudo", () => {
  let h: Harness;
  // SPECSFY: SPEC-0007 AC-007 US-003 FR-003
  test("the checklist reads PATH and sudo from the probes, without asking the host", () => {
    spyOn(accessSystem, "privateAccess").mockReturnValue({ ok: true, missing: false, detail: "mock" });
    const home = mkdtempSync(join(tmpdir(), "sv-checklist-"));
    try {
      const localBin = join(home, ".local", "bin");
      mkdirSync(localBin, { recursive: true });
      const entries = (probes: Parameters<typeof userChecklist>[0]) => Object.fromEntries(userChecklist(probes).map((e) => [e.label, e]));
      const ok = entries({ groups: ["sudo"], sudoNoPassword: true, home, path: [localBin, join(home, "other")].join(delimiter), initDone: true, agentAliases: false });
      expect(ok["sudo or wheel group"]!.ok).toBe(true);
      expect(ok["sudo without password"]!.ok).toBe(true);
      expect(ok["~/.local/bin in PATH"]!.ok).toBe(true);
      expect(ok["init completed"]!.ok).toBe(true);
      expect(ok["agent aliases off"]!.ok).toBe(true);

      const bad = entries({ groups: [], sudoNoPassword: false, home, path: join(home, "other"), initDone: false, agentAliases: true });
      expect(bad["sudo or wheel group"]!.ok).toBe(false);
      expect(bad["sudo or wheel group"]!.detail).toBe("none");
      expect(bad["sudo without password"]!.ok).toBe(false);
      expect(bad["sudo without password"]!.detail).toBe("unavailable without a password");
      expect(bad["~/.local/bin in PATH"]!.ok).toBe(false);
      expect(bad["~/.local/bin in PATH"]!.detail).toBe("not in PATH");
      expect(bad["init completed"]!.ok).toBe(false);
      expect(bad["init completed"]!.detail).toBe("run setupvibe init");
      expect(bad["agent aliases skip permissions"]!.ok).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  // SPECSFY: SPEC-0007 AC-007 US-003 FR-003
  test("the screen shows all good with the full checklist and the pending items with sudo and empty groups", async () => {
    const groups = spyOn(model, "currentGroups").mockReturnValue(["sudo"]);
    const sudo = spyOn(model, "sudoWithoutPassword").mockReturnValue(true);
    // The accounts panel reads a fixed list instead of the host accounts.
    spyOn(accounts, "listAccounts").mockResolvedValue(accounts.parseAccounts("ana:x:1000:1000::/home/ana:/bin/bash\n"));
    spyOn(accessSystem, "privateAccess").mockReturnValue({ ok: true, missing: false, detail: "mock" });
    const home = spyOn(homeSystem, "homedir");
    h = await harness({
      language: "pt-BR",
      initialTab: "user",
      prepare: (dir) => {
        home.mockReturnValue(dir);
        mkdirSync(join(dir, ".local", "bin"), { recursive: true });
        process.env.PATH = [join(dir, ".local", "bin"), process.env.PATH].filter(Boolean).join(delimiter);
        state(dir, "config.json", {
          schemaVersion: 1,
          user: "ana",
          init: { done: true, at: "2026-01-01T00:00:00.000Z", version: "2.0.0", system: DEBIAN.system, prerequisites: inventory.items.filter((i) => i.initOnly).map((i) => i.id) },
          shell: { agentAliases: false },
        });
      },
    });
    try {
      const frame = h.frame();
      expect(frame).toContain("Contas Linux");
      expect(frame).toContain("ana");
      expect(frame).toContain("init concluído");
      expect(frame).toContain("grupo sudo ou wheel");
      expect(frame).toContain("aliases dos agentes desligados");
      expect(frame).toContain("cco, cxo e oco não são criados");
      expect(frame).toContain("✓ Tudo certo com este usuário.");

      // Known labels are translated; unknown ones pass as they are.
      expect(checklistText("init completed")).toBe("init concluído");
      expect(checklistText("label outside the map")).toBe("label outside the map");

      // Without the sudo group and with a password prompt, the screen lists the pending items.
      groups.mockReturnValue([]);
      sudo.mockReturnValue(false);
      await h.escape();
      await h.press("2");
      const pending = h.frame();
      expect(pending).toMatch(/Checklist · \d+ pendência\(s\)/);
      expect(pending).toContain("nenhum");
      expect(pending).toContain("indisponível sem senha");
    } finally {
      await h.stop();
    }
  }, 30_000);
});

describe("doctor: applying the fixes", () => {
  let h: Harness;
  // SPECSFY: SPEC-0007 AC-008 US-003 FR-003
  test("f applies the fixes, u clears the notice and a failure shows the code", async () => {
    const codes = [10, 5];
    let exec = 0;
    const fake = fakeCli(() => ({ code: codes[exec++]!, out: "{}" }));
    h = await harness({ language: "pt-BR", initialTab: "doctor" });
    try {
      expect(h.frame()).toContain("problema(s)");
      expect(h.frame()).toContain("em ordem");

      await h.press("f");
      await settle(h);
      expect(h.frame()).toContain("Correções seguras aplicadas.");
      expect(fake.calls[0]!.slice(-3)).toEqual(["doctor", "--fix", "--json"]);

      await h.press("u");
      expect(h.frame()).not.toContain("Correções seguras aplicadas.");

      await h.press("f");
      await settle(h);
      expect(h.frame()).toContain("doctor --fix saiu com 5.");

      await h.press("u");
      expect(h.frame()).not.toContain("saiu com 5");
    } finally {
      fake.restore();
      await h.stop();
    }
  }, 30_000);
});

describe("logs: empty and with a failure", () => {
  // SPECSFY: SPEC-0007 AC-009 US-003 FR-003
  test("without runs it explains what will show; with a failure it shows the event and the error", async () => {
    const empty = await harness({ language: "en", initialTab: "logs" });
    try {
      const frame = empty.frame();
      expect(frame).toContain("No runs yet.");
      expect(frame).toContain("Run setupvibe auto, or install");
      expect(frame).toMatch(/items on the Inventory tab\./);
      expect(frame).toContain("Every run that changes the machine");
      expect(frame).toContain("Events");
    } finally {
      await empty.stop();
    }

    const withRuns = await harness({
      language: "en",
      initialTab: "logs",
      prepare: (dir) => {
        mkdirSync(join(dir, "logs"), { recursive: true });
        writeFileSync(
          join(dir, "logs", "2026-11-12T10-00-00-000Z-install.log"),
          [
            { time: "2026-11-12T10:00:01.000Z", item: "node", action: "install", status: "ok" },
            { time: "2026-11-12T10:00:02.000Z", item: "go", action: "install", status: "fail", message: "checksum mismatch" },
          ].map((e) => JSON.stringify(e)).join("\n"),
        );
        writeFileSync(join(dir, "logs", "2026-11-13T09-00-00-000Z-auto.log"), JSON.stringify({ time: "2026-11-13T09:00:01.000Z", item: "php", action: "install", status: "skip" }));
      },
    });
    try {
      const newest = withRuns.frame();
      expect(newest).toContain("13/11 09:00  auto");
      expect(newest).toContain("12/11 10:00  install");
      expect(newest).toMatch(/auto · 1/);

      // j opens the oldest run, with the failed event and the message.
      await withRuns.press("j");
      const failed = withRuns.frame();
      expect(failed).toMatch(/install · 2 · ✗ 1/);
      expect(failed).toContain("checksum mismatch");

      // k goes back; j twice stops at the last one, inside the bounds.
      await withRuns.press("k");
      await withRuns.press("j");
      await withRuns.press("j");
      expect(withRuns.frame()).toMatch(/install · 2 · ✗ 1/);
    } finally {
      await withRuns.stop();
    }
  }, 30_000);
});

describe("portability: simulation and environment restored", () => {
  // SPECSFY: SPEC-0006 AC-002 US-001 FR-001 NFR-001
  test("the system spy is local and the host is detected again after the test", () => {
    const sentinel: DetectedSystem = { ...DEBIAN, id: "simulated", system: undefined };
    const spy = spyOn(detection, "detectSystem").mockReturnValue(sentinel);
    expect(detection.detectSystem(inventory.systems).id).toBe("simulated");
    spy.mockRestore();
    expect(detection.detectSystem(inventory.systems).id).not.toBe("simulated");
  });

  // SPECSFY: SPEC-0006 AC-002 US-001 FR-001 NFR-001
  test("the snapshot gives back the previous HOME_VARIABLE, SETUPVIBE_LANG and PATH", () => {
    process.env[HOME_VARIABLE] = join(tmpdir(), "sv-other");
    process.env.SETUPVIBE_LANG = "en";
    process.env.PATH = "/changed/path";
    restoreEnv();
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) expect(key in process.env).toBe(false);
      else expect(process.env[key]).toBe(savedEnv[key]);
    }
  });
});

afterEach(() => {
  mock.restore();
  restoreEnv();
});

afterAll(() => {
  mock.restore();
  restoreEnv();
});
