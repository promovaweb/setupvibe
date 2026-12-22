/**
 * The bundle command (spec 0051): list, show and install, run in this process
 * with a simulated context, HOME in a temporary folder and the inventory
 * install replaced by a recorder, so nothing is installed.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { ExitCode } from "../core/app/exit-codes";
import { EDITIONS, edition, withEdition } from "../core/app/edition";
import type { Inventory } from "../inventory";
import { bundleDeps } from "../commands/bundle";

let home: string;
const saved = { HOME: process.env.HOME, data: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG };
const original = bundleDeps.install;
let calls: Array<{ ids: string[]; options: Record<string, unknown> }> = [];

function find(path: string[]): Command {
  let c: Command | undefined = root;
  for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
  if (!c) throw new Error(`no command ${path.join(" ")}`);
  return c;
}

async function run(path: string[], options: Record<string, string | boolean> = {}, args: string[] = []) {
  const ctx: Context = { args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const r = (await find(path).run!(ctx)) as Result;
    const text = typeof r.text === "function" ? r.text() : r.text;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text };
  } catch (error) {
    const e = error as { code?: number; message: string; details?: unknown };
    return { code: e.code ?? 1, data: e.details as any, text: e.message };
  }
}

const data = (...p: string[]) => join(home, ".setupvibe", ...p);
const inventory = () => edition().inventory as Inventory;
/** Marks items as installed by SetupVibe at their pinned versions. */
function installed(...ids: string[]) {
  mkdirSync(data(), { recursive: true });
  writeFileSync(data("selection.json"), JSON.stringify({ schemaVersion: 1, items: ids.map((id) => ({ id, version: inventory().items.find((i) => i.id === id)!.version, status: "ok" })) }));
}
function initDone() {
  mkdirSync(data(), { recursive: true });
  writeFileSync(data("config.json"), JSON.stringify({ schemaVersion: 1, init: { done: true, at: "2026-12-08T00:00:00Z", version: "2", system: "debian", prerequisites: inventory().items.filter((i) => i.initOnly).map((i) => i.id) } }));
}

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "sv-bundle-"));
  process.env.HOME = home;
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  process.env.SETUPVIBE_LANG = "en";
});
afterEach(() => {
  bundleDeps.install = original;
  calls = [];
  rmSync(data(), { recursive: true, force: true });
});
afterAll(() => {
  rmSync(home, { recursive: true, force: true });
  for (const [k, v] of [["HOME", saved.HOME], [HOME_VARIABLE, saved.data], ["SETUPVIBE_LANG", saved.lang]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const record = () => {
  bundleDeps.install = async (ctx, ids) => {
    calls.push({ ids, options: { ...ctx.options } });
    return { data: { dryRun: Boolean(ctx.options["dry-run"]), steps: ids.map((id) => ({ id })) }, text: "planned" };
  };
};

describe("bundle list and show", () => {
  // SPECSFY: SPEC-0051 AC-004 US-003 FR-003 FR-002
  test("AC-004: list shows every bundle of the edition with progress and state", async () => {
    installed("node", "pnpm");
    const r = await run(["bundle", "list"]);
    expect(r.code).toBe(0);
    const bundles = r.data.bundles as Array<Record<string, unknown>>;
    expect(bundles.map((b) => b.id)).toContain("laravel-php");
    for (const field of ["id", "name", "description", "icon", "total", "done", "missing", "outdated", "failed", "state"]) expect(bundles[0]).toHaveProperty(field);
    const js = bundles.find((b) => b.id === "javascript")!;
    expect([js.done, js.total, js.state]).toEqual([2, 5, "partial"]);
    expect(r.text).toMatch(/2\/5/);
    expect(r.text).toContain("Node and JavaScript");
  });

  // SPECSFY: SPEC-0051 AC-005 US-003 FR-003
  test("AC-005: show lists the items in catalog order and refuses an unknown id", async () => {
    const r = await run(["bundle", "show"], {}, ["laravel"]);
    expect(r.code).toBe(0);
    const items = r.data.bundle.items as Array<Record<string, unknown>>;
    expect(items.map((i) => i.id)).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm", "carbon"]);
    for (const field of ["status", "version", "method"]) expect(items[1]).toHaveProperty(field);
    const missing = await run(["bundle", "show"], {}, ["nada"]);
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toContain("laravel");
  });
});

describe("bundle install", () => {
  // SPECSFY: SPEC-0051 AC-006 US-002 FR-003 NFR-001
  test("AC-006: --dry-run hands only the missing items to the inventory install", async () => {
    initDone();
    installed("php", "node");
    record();
    const r = await run(["bundle", "install"], { "dry-run": true }, ["laravel"]);
    expect(r.code).toBe(0);
    expect(calls).toEqual([{ ids: ["php-build-deps", "composer", "laravel-installer", "pnpm", "carbon"], options: { "dry-run": true } }]);
    expect(r.data.bundle.targets).toEqual(["php-build-deps", "composer", "laravel-installer", "pnpm", "carbon"]);
    expect(r.data.steps).toHaveLength(5);
  });

  // SPECSFY: SPEC-0051 AC-006 US-002 NFR-001
  test("AC-006: the real install command plans the bundle in a dry run", async () => {
    initDone();
    const r = await run(["bundle", "install"], { "dry-run": true }, ["python"]);
    expect([0, ExitCode.UNSUPPORTED_SYSTEM]).toContain(r.code);
    if (r.code === 0) expect(r.data.bundle.targets).toEqual(["python", "uv", "pipx"]);
  });

  // SPECSFY: SPEC-0051 AC-007 US-002 FR-003
  test("AC-007: --exclude keeps items out and refuses an item outside the bundle", async () => {
    initDone();
    record();
    const r = await run(["bundle", "install"], { "dry-run": true, exclude: "kimi,hermes" }, ["ai"]);
    expect(r.code).toBe(0);
    expect(calls[0]!.ids).not.toContain("kimi");
    expect(calls[0]!.ids).not.toContain("hermes");
    expect(calls[0]!.ids).toContain("claude-code");
    expect(calls[0]!.options).not.toHaveProperty("exclude");
    expect(r.data.bundle.excluded).toEqual(["kimi", "hermes"]);
    const wrong = await run(["bundle", "install"], { "dry-run": true, exclude: "docker" }, ["ai"]);
    expect(wrong.code).toBe(ExitCode.USAGE);
    expect(wrong.text).toContain("docker");
  });

  // SPECSFY: SPEC-0051 AC-008 US-002 FR-003 NFR-001
  test("AC-008: a complete bundle installs nothing and exits 0", async () => {
    initDone();
    installed("python", "uv", "pipx");
    record();
    const r = await run(["bundle", "install"], {}, ["python"]);
    expect(r.code).toBe(0);
    expect(calls).toEqual([]);
    expect(r.data.bundle.targets).toEqual([]);
    expect(r.text.toLowerCase()).toContain("complete");
  });
});

describe("command tree", () => {
  // SPECSFY: SPEC-0051 AC-009 US-003 FR-003
  test("AC-009: bundle exists where the inventory installs and keeps pack apart", () => {
    const tree = (id: string) => withEdition(id as never, () => root.subcommands ?? []);
    for (const id of EDITIONS) {
      const bundle = tree(id).find((c) => c.name === "bundle");
      if (["linux", "remote", "macos", "omarchy", "server"].includes(id)) {
        expect(bundle?.subcommands?.map((c) => c.name)).toEqual(["list", "show", "install"]);
        const install = bundle!.subcommands!.find((c) => c.name === "install")!;
        for (const option of ["--exclude", "--force", "--dry-run"]) expect(install.options?.some((o) => o.name === option)).toBe(true);
      } else expect(bundle).toBeUndefined();
    }
    const pack = tree("omarchy").find((c) => c.name === "pack");
    expect(pack?.subcommands?.map((c) => c.name)).toEqual(["list", "show", "install", "update", "remove"]);
  });
});
