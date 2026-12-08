/**
 * Migration screen of the TUI (spec 0048): the `M` key opens it only while
 * the migration is possible, the Home leads to it, the screen shows what
 * SetupVibe 1 left, what changes and the plan of `migrate --dry-run`, and
 * `m` plans, confirms, follows the run log and shows the result. After a
 * successful run the screen leaves the navigation without a restart.
 *
 * The command never runs: `migrateTuiDeps.run` answers the plan and the
 * run, and a successful run writes `migratedFromV1` and a run log into the
 * temporary SetupVibe 1 home of fixtures/v1-home.ts.
 */
import "../../linux/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { resetTuiLanguage } from "../tui/i18n";
import { insideHome, v1Home } from "./fixtures/v1-home";

// Loaded at run time so a missing module fails an assertion, not the import.
const screen = (await import("../tui/migrate.ts").catch(() => ({}))) as {
  migrateTuiDeps?: { run: (args: string[]) => Promise<{ code: number; out: string }> };
};
const core = (await import("../legacy/migration.ts").catch(() => ({}))) as {
  migrationDeps?: { home: () => string; exists: (p: string) => boolean };
  resetMigrationCache?: () => void;
};

/** The envelope of `migrate --dry-run --json` for the fixture. */
const PLAN = {
  ok: true,
  data: {
    dryRun: true,
    steps: [
      { id: "migrate-zshrc", description: "Move ~/.zshrc from SetupVibe 1 to the SetupVibe 2 block, keeping your lines in ~/.zshrc.local" },
      { id: "migrate-tmux", description: "Move ~/.tmux.conf from SetupVibe 1 to the SetupVibe 2 block, keeping your lines in ~/.tmux.conf.local" },
      { id: "migrate-ssh-copy-id", description: "Keep ssh_copy_id as a shortcut to setupvibe ssh copy-id, with the same options" },
      { id: "shell-zsh", description: "Write the SetupVibe block to ~/.zshrc" },
    ],
    moved: { zshrc: ["export GITHUB_TOKEN=****", "alias ll='ls -la --color'"], tmux: [] },
    keptLegacy: ["legacy-go", "legacy-rbenv"],
  },
};
const LOG = "2026-12-08T11-00-00-000Z-migrate.log";

type Outcome = "ok" | "fail";
interface Options {
  width?: number;
  height?: number;
  initialTab?: string;
  migrated?: boolean;
  outcome?: Outcome;
  /** Holds the plan (the "found" state) or the run (the "running" state) until released. */
  hold?: "plan" | "run";
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function fixture(options: Options = {}) {
  const { width = 140, height = 40 } = options;
  const v1 = v1Home();
  if (options.migrated) v1.markMigrated();
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = v1.data;
  process.env.SETUPVIBE_LANG = "en";
  resetTuiLanguage();
  const deps = screen.migrateTuiDeps!;
  const saved = { run: deps.run, ...(core.migrationDeps ?? {}) };
  core.migrationDeps!.home = () => v1.home;
  core.migrationDeps!.exists = insideHome(v1.home, existsSync);
  core.resetMigrationCache?.();
  const calls: string[][] = [];
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  deps.run = async (args) => {
    calls.push(args);
    if (args.includes("--dry-run")) {
      if (options.hold === "plan") await held;
      return { code: 0, out: JSON.stringify(PLAN) };
    }
    // The command writes its run log step by step; the screen follows that file.
    const logs = join(v1.data, "logs");
    mkdirSync(logs, { recursive: true });
    const event = (item: string, status: string) => JSON.stringify({ time: "2026-12-08T11:00:00.000Z", item, action: "migrate", status, durationMs: 12 });
    writeFileSync(join(logs, LOG), `${event("migrate-zshrc", "ok")}\n${event("migrate-tmux", "ok")}\n`);
    if (options.hold === "run") await held;
    const failed = options.outcome === "fail";
    writeFileSync(join(logs, LOG), [event("migrate-zshrc", "ok"), event("migrate-tmux", "ok"), event("migrate-ssh-copy-id", failed ? "fail" : "ok"), event("shell-zsh", "ok")].join("\n") + "\n");
    if (!failed) v1.markMigrated("2026-12-08T11:00:01.000Z");
    return { code: failed ? 1 : 0, out: JSON.stringify({ ok: !failed, data: { log: join(logs, LOG) } }) };
  };
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: options.initialTab ?? "overview" });
  cleanup.push(async () => {
    release();
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    Object.assign(deps, { run: saved.run });
    Object.assign(core.migrationDeps!, { home: saved.home, exists: saved.exists });
    core.resetMigrationCache?.();
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    v1.remove();
  });
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  const key = async (name: string) => {
    // Esc goes through pressEscape, which waits out the escape-sequence ambiguity.
    if (name === "escape") {
      ui.mockInput.pressEscape();
      await Bun.sleep(60);
    } else ui.mockInput.pressKey(name);
    await draw();
  };
  const find = (text: string) => {
    const lines = ui.captureCharFrame().split("\n");
    const y = lines.findIndex((l) => l.includes(text));
    if (y < 0) throw new Error(`not on screen: ${text}`);
    return { x: lines[y]!.indexOf(text), y };
  };
  const click = async (text: string) => {
    const p = find(text);
    await ui.mockMouse.click(p.x + 1, p.y);
    await draw();
  };
  await draw();
  return { frame: () => ui.captureCharFrame(), key, draw, click, calls, release, v1 };
}

/** Waits until the frame has the text (the plan and the run answer asynchronously). */
async function until(h: Awaited<ReturnType<typeof fixture>>, text: string, tries = 40) {
  for (let i = 0; i < tries && !h.frame().includes(text); i++) await h.draw();
  return h.frame();
}

describe("Migration screen of the TUI", () => {
  // SPECSFY: SPEC-0048 AC-007 US-001 FR-004 NFR-003
  test("AC-007 a tecla M abre a Migração só quando ela é possível e as teclas 1 a 9 não mudam", async () => {
    expect(screen.migrateTuiDeps).toBeDefined();
    const h = await fixture();
    await h.key("M");
    expect(await until(h, "Found")).toContain("Migration");
    await h.key("escape");
    // The numbered modules keep their keys: 1 Inventory, 3 Doctor, 4 Logs.
    await h.key("4");
    expect(h.frame()).toContain("Logs");
    await h.key("escape");
    await h.key("1");
    expect(h.frame()).toContain("Inventory");

    const done = await fixture({ migrated: true });
    const home = done.frame();
    await done.key("M");
    expect(done.frame()).not.toContain("Found");
    expect(done.frame().split("\n").slice(3).join("\n")).toBe(home.split("\n").slice(3).join("\n"));
  }, 30_000);

  // SPECSFY: SPEC-0048 AC-008 US-001 FR-004 FR-007
  test("AC-008 a Home leva à Migração pela faixa de próximo passo, pela barra e pela ajuda", async () => {
    expect(screen.migrateTuiDeps).toBeDefined();
    const h = await fixture();
    const home = h.frame();
    expect(home).toContain("Press M to open the Migration screen");
    expect(home).toMatch(/ M\s+● Migration/);
    await h.key("?");
    expect(h.frame()).toMatch(/M\s+open the Migration screen/);
    await h.key("?");
    await h.click("Press M to open the Migration screen");
    expect(await until(h, "Found")).toContain("What changes");
  }, 30_000);

  // SPECSFY: SPEC-0048 AC-009 US-002 FR-005 NFR-002
  test("AC-009 a tela mostra o encontrado, o que faz e preserva e o plano do dry run", async () => {
    expect(screen.migrateTuiDeps).toBeDefined();
    const h = await fixture({ initialTab: "migrate" });
    const frame = await until(h, "Keep ssh_copy_id as a shortcut");
    expect(h.calls[0]).toEqual(["migrate", "--dry-run", "--json"]);
    for (const text of ["Found", "~/.zshrc", "~/.tmux.conf", "~/.setupvibe/bin/ssh_copy_id", "desktop", "linux"]) expect(frame).toContain(text);
    for (const text of ["What changes", "backs up", "keeps"]) expect(frame.toLowerCase()).toContain(text.toLowerCase());
    for (const text of ["Plan", "Move ~/.zshrc from SetupVibe 1", "export GITHUB_TOKEN=****", "go", "rbenv"]) expect(frame).toContain(text);
    expect(frame).not.toContain("abc123secretvalue");
  }, 30_000);

  // SPECSFY: SPEC-0048 AC-010 US-003 FR-005 NFR-001
  test("AC-010 m planeja, confirma, mostra o progresso e o resultado; uma falha mostra o código e o log", async () => {
    expect(screen.migrateTuiDeps).toBeDefined();
    const h = await fixture({ initialTab: "migrate", hold: "run" });
    await until(h, "Keep ssh_copy_id as a shortcut");
    // Space marks the first duplicate (go) for removal.
    await h.key(" ");
    await h.key("m");
    expect(h.frame()).toContain("Press m again to migrate");
    expect(h.calls.filter((c) => !c.includes("--dry-run"))).toEqual([]);
    await h.key("m");
    const run = h.calls.find((c) => !c.includes("--dry-run"))!;
    expect(run.filter((a) => a !== "--allow-elevation")).toEqual(["migrate", "--remove-legacy", "go", "--json"]);
    expect(await until(h, "2 of 4")).toContain("Migrating");
    h.release();
    const done = await until(h, "Migration finished");
    expect(done).toContain("✓");
    expect(done).toContain(LOG);

    const failed = await fixture({ initialTab: "migrate", outcome: "fail" });
    await until(failed, "Keep ssh_copy_id as a shortcut");
    await failed.key("m");
    await failed.key("m");
    const frame = await until(failed, "Migration failed");
    expect(frame).toContain("exit 1");
    expect(frame).toContain(LOG);
  }, 30_000);

  // SPECSFY: SPEC-0048 AC-011 US-004 FR-004 FR-007 NFR-002
  test("AC-011 depois de migrar a Home muda, M não abre a tela e Logs lista a execução", async () => {
    expect(screen.migrateTuiDeps).toBeDefined();
    const h = await fixture({ initialTab: "migrate" });
    await until(h, "Keep ssh_copy_id as a shortcut");
    await h.key("m");
    await h.key("m");
    await until(h, "Migration finished");
    await h.key("escape");
    const home = h.frame();
    expect(home).not.toContain("Press M to open the Migration screen");
    expect(home).not.toMatch(/● Migration/);
    await h.key("M");
    expect(h.frame()).not.toContain("What changes");
    await h.key("4");
    expect(await until(h, "migrate")).toContain("migrate");
  }, 30_000);

  // Reference frames: six states at the four reference sizes; SETUPVIBE_UPDATE_MIGRATION_FRAMES=1 writes them again.
  const STATES: Array<[string, Options, (h: Awaited<ReturnType<typeof fixture>>) => Promise<void>]> = [
    ["found", { hold: "plan" }, async (h) => void (await until(h, "Found"))],
    ["plan", {}, async (h) => void (await until(h, "Keep ssh_copy_id as a shortcut"))],
    ["running", { hold: "run" }, async (h) => {
      await until(h, "Keep ssh_copy_id as a shortcut");
      await h.key("m");
      await h.key("m");
      await until(h, "2 of 4");
    }],
    ["done", {}, async (h) => {
      await until(h, "Keep ssh_copy_id as a shortcut");
      await h.key("m");
      await h.key("m");
      await until(h, "Migration finished");
    }],
    ["failed", { outcome: "fail" }, async (h) => {
      await until(h, "Keep ssh_copy_id as a shortcut");
      await h.key("m");
      await h.key("m");
      await until(h, "Migration failed");
    }],
    ["nothing", { migrated: true }, async (h) => void (await until(h, "Nothing to migrate"))],
  ];
  // SPECSFY: SPEC-0048 AC-012 US-002 FR-005 NFR-003
  test("AC-012 a tela cabe nos quatro tamanhos de referência nos seis estados", async () => {
    expect(screen.migrateTuiDeps).toBeDefined();
    for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
      for (const [state, options, reach] of STATES) {
        const h = await fixture({ ...options, width, height, initialTab: "migrate" });
        await reach(h);
        const frame = h.frame();
        const lines = frame.split("\n");
        expect(lines[0], `${state} ${width}x${height}`).toContain("SetupVibe");
        expect(lines.at(-2) ?? "", `${state} ${width}x${height}`).toMatch(/\?\s/);
        expect(frame).not.toMatch(/\{[a-z]+\}|undefined|\[object Object\]/);
        // Header and status carry the clock and the real system; the frame pins the panels.
        const panels = lines.slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
        const file = Bun.file(new URL(`./tui-frames/migration-${state}-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_MIGRATION_FRAMES === "1") await Bun.write(file, panels);
        expect(panels, `${state} ${width}x${height}`).toBe(await file.text());
        h.release();
        await cleanup.pop()!();
      }
    }
  }, 120_000);
});
