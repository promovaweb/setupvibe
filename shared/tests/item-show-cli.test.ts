/**
 * The item sheet in the terminal (spec 0052): the date install and update
 * record in selection.json, the new `show <id>` command in text and JSON, and
 * the new fields of `list --json`. Runs in this process with HOME in a
 * temporary folder; nothing is installed.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { stateProblems } from "../state/schemas";
import { recordInstalled } from "../ops/inventory-ops";

let home: string;
const saved = { HOME: process.env.HOME, data: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG };

function find(path: string[]): Command {
  let c: Command | undefined = root;
  for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
  if (!c) throw new Error(`no command ${path.join(" ")}`);
  return c;
}

async function run(path: string[], options: Record<string, string | boolean> = {}, args: string[] = []) {
  const ctx: Context = { args, options, json: Boolean(options.json ?? true), path, stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const r = (await find(path).run!(ctx)) as Result;
    const text = typeof r.text === "function" ? r.text() : r.text;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text: String(text ?? "") };
  } catch (error) {
    const e = error as { code?: number; message: string; details?: unknown };
    return { code: e.code ?? 1, data: e.details as any, text: e.message };
  }
}

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "sv-item-show-"));
  process.env.HOME = home;
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  process.env.SETUPVIBE_LANG = "en";
});
afterEach(() => rmSync(join(home, ".setupvibe"), { recursive: true, force: true }));
afterAll(() => {
  rmSync(home, { recursive: true, force: true });
  for (const [k, v] of [["HOME", saved.HOME], [HOME_VARIABLE, saved.data], ["SETUPVIBE_LANG", saved.lang]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("install date", () => {
  // SPECSFY: SPEC-0052 AC-005 US-002 FR-002 NFR-002
  test("AC-005: install and update stamp the item with the time of the run, and the state schema accepts it", () => {
    const merged = recordInstalled([{ id: "jq", version: "1.7.1", status: "ok", at: "2026-11-01T00:00:00.000Z" }], [{ id: "node", version: "24.11.1", status: "ok" }], "2026-12-08T12:00:00.000Z");
    expect(merged).toEqual([
      { id: "jq", version: "1.7.1", status: "ok", at: "2026-11-01T00:00:00.000Z" },
      { id: "node", version: "24.11.1", status: "ok", at: "2026-12-08T12:00:00.000Z" },
    ]);
    // An update of node replaces the date.
    expect(recordInstalled(merged, [{ id: "node", version: "24.12.0", status: "ok" }], "2026-12-09T09:00:00.000Z").find((i) => i.id === "node")!.at).toBe("2026-12-09T09:00:00.000Z");
    expect(stateProblems("selection.json", { items: merged })).toEqual([]);
    expect(stateProblems("selection.json", { items: [{ id: "jq", version: "1", at: 5 }] })).not.toEqual([]);
    // install and update record the selection through recordInstalled.
    const source = readFileSync(join(import.meta.dir, "../commands/inventory.ts"), "utf8");
    expect(source).toMatch(/writeState\("selection\.json", \{ items: recordInstalled\(/);
    const schema = JSON.parse(readFileSync(join(import.meta.dir, "../schemas/selection.schema.json"), "utf8"));
    expect(schema.properties.items.items.properties.at).toBeDefined();
  });
});

describe("show", () => {
  // SPECSFY: SPEC-0052 AC-006 US-002 FR-003 FR-002
  test("AC-006: show prints the sheet of an item in text and JSON, and an unknown id exits with 6", async () => {
    await withEdition("linux", async () => {
      const json = await run(["show"], {}, ["composer"]);
      expect(json.code, json.text).toBe(ExitCode.SUCCESS);
      const item = json.data.item;
      for (const field of ["id", "name", "category", "description", "details", "homepage", "status", "method", "version", "versionPolicy", "installedAt", "binary", "requires", "requiredBy", "bundles", "command", "actions"]) expect(item, field).toHaveProperty(field);
      expect(item.requires.map((r: { id: string }) => r.id)).toEqual(["php"]);
      const text = await run(["show"], { json: false }, ["composer"]);
      for (const part of ["Composer", "composer", "Requires", "Required by", "Bundles", "Command", "setupvibe linux install composer", "https://getcomposer.org/"]) expect(text.text, part).toContain(part);
      const unknown = await run(["show"], {}, ["nada"]);
      expect(unknown.code).toBe(ExitCode.NOT_FOUND);
      expect(unknown.text).toContain("list");
    });
    // Every edition with an inventory has the command, with examples and the exit codes.
    for (const id of ["linux", "server", "omarchy", "remote", "macos"] as const) {
      await withEdition(id, async () => {
        const show = find(["show"]);
        expect(show.examples?.length, id).toBeGreaterThanOrEqual(2);
        expect(show.exitCodes, id).toContain(ExitCode.NOT_FOUND);
      });
    }
  });

  // SPECSFY: SPEC-0052 AC-007 US-003 FR-003 FR-004 NFR-002
  test("AC-007: list --json adds details, docs, requires, requiredBy and bundles to each item and keeps the old fields", async () => {
    await withEdition("linux", async () => {
      const r = await run(["list"]);
      expect(r.code, r.text).toBe(ExitCode.SUCCESS);
      const composer = r.data.items.find((i: { id: string }) => i.id === "composer");
      for (const field of ["id", "name", "category", "version", "default", "status"]) expect(composer, field).toHaveProperty(field);
      expect(composer.details.en.length).toBeGreaterThan(40);
      expect(composer.requires).toEqual(["php"]);
      expect(composer.bundles).toContain("laravel-php");
      const php = r.data.items.find((i: { id: string }) => i.id === "php");
      expect(php.requiredBy).toContain("composer");
      const withDocs = r.data.items.filter((i: { docs?: string }) => i.docs);
      expect(withDocs.length).toBeGreaterThan(10);
    });
    mkdirSync(join(home, ".setupvibe"), { recursive: true });
    writeFileSync(join(home, ".setupvibe", "selection.json"), JSON.stringify({ items: [] }));
  });
});
