/**
 * The item sheet (spec 0052): the long description and the documentation
 * link of every catalog item, the schema that describes them, and the sheet
 * that adds the relations, the bundles, the install date, the binary and the
 * terminal command to what the Inventory already knew.
 */
import "../../linux/src/edition.ts";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import schema from "../inventory.schema.json";
import development from "../../linux/inventory.json";
import omarchy from "../../omarchy/inventory.json";
import server from "../../server/inventory.json";
import type { Inventory, Item } from "../inventory";
import { HOME_VARIABLE } from "../core/config/paths";
import { itemInfo, itemInfoDeps } from "../item-info";

const inventories: [string, Inventory][] = [
  ["linux", development as unknown as Inventory],
  ["server", server as unknown as Inventory],
  ["omarchy", omarchy as unknown as Inventory],
];
const sentences = (text: string) => text.split(/[.!?](?:\s|$)/).filter((s) => s.trim().length > 3).length;

let home: string;
const saved = { data: process.env[HOME_VARIABLE] };
const which = itemInfoDeps.which;
beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "sv-item-info-"));
  process.env[HOME_VARIABLE] = home;
});
afterEach(() => {
  itemInfoDeps.which = which;
  rmSync(join(home, "logs"), { recursive: true, force: true });
});
afterAll(() => {
  rmSync(home, { recursive: true, force: true });
  if (saved.data === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved.data;
});

const linux = development as unknown as Inventory;
const base = { edition: "linux" as const, inventory: linux, system: "debian" as const, headless: true };

describe("catalog", () => {
  // SPECSFY: SPEC-0052 AC-001 US-001 FR-001 NFR-003
  test("AC-001: every item has a long description in both languages and an optional https documentation link", () => {
    const seen = new Map<string, Item["details"]>();
    for (const [name, inv] of inventories) {
      for (const item of inv.items) {
        const where = `${name}/${item.id}`;
        expect(item.details?.en, where).toBeString();
        expect(item.details?.["pt-BR"], where).toBeString();
        for (const lang of ["en", "pt-BR"] as const) {
          expect(sentences(item.details[lang]), `${where} ${lang}`).toBeGreaterThanOrEqual(2);
          expect(item.details[lang], `${where} ${lang}`).not.toBe(item.description[lang]);
          expect(item.details[lang], `${where} ${lang}`).not.toContain("—");
        }
        if (item.docs !== undefined) {
          expect(item.docs, where).toMatch(/^https:\/\//);
          expect(item.docs, where).not.toBe(item.homepage);
        }
        // One text per id: the same tool reads the same in every edition.
        const first = seen.get(item.id);
        if (first) expect(item.details, where).toEqual(first);
        else seen.set(item.id, item.details);
      }
    }
    expect(seen.size).toBe(100); // spec 0086 adds 15 new items
  });

  // SPECSFY: SPEC-0052 AC-002 FR-001 NFR-002 US-002
  test("AC-002: the schema and the Item type accept details and docs, and details is required", () => {
    const item = schema.$defs.item as { required: string[]; properties: Record<string, { $ref?: string; type?: string; pattern?: string }> };
    expect(item.properties.details?.$ref).toBe("#/$defs/localized");
    expect(item.properties.docs?.type).toBe("string");
    expect(item.properties.docs?.pattern).toBe("^https://");
    expect(item.required).toContain("details");
    expect(item.required).not.toContain("docs");
    const typed: Pick<Item, "details" | "docs"> = { details: { en: "A. B.", "pt-BR": "A. B." }, docs: "https://example.org/docs" };
    expect(typed.docs).toStartWith("https://");
  });
});

describe("sheet", () => {
  // SPECSFY: SPEC-0052 AC-003 US-001 FR-001 FR-005
  test("AC-003: the sheet computes requires, requiredBy and the bundles of the item", () => {
    const composer = itemInfo("composer", { ...base, selection: [] })!;
    expect(composer.requires.map((r) => r.id)).toEqual(["php"]);
    expect(composer.bundles.map((b) => b.id)).toContain("laravel-php");
    const php = itemInfo("php", { ...base, selection: [] })!;
    expect(php.requiredBy.map((r) => r.id)).toContain("composer");
    expect(composer.requires[0]).toHaveProperty("name", "PHP");
    expect(composer.requires[0]).toHaveProperty("status");
    const lone = itemInfo("duf", { ...base, selection: [] })!;
    expect(lone.requires).toEqual([]);
    expect(lone.requiredBy).toEqual([]);
    expect(itemInfo("nada", { ...base, selection: [] })).toBeUndefined();
  });

  // SPECSFY: SPEC-0052 AC-004 US-002 FR-002 FR-005
  test("AC-004: install date from the selection, then the run log, then null; binary from PATH; the command of the main action", () => {
    itemInfoDeps.which = (name) => (name === "node" ? "/home/ana/.local/share/mise/shims/node" : null);
    const node = linux.items.find((i) => i.id === "node")!;
    const fromSelection = itemInfo("node", { ...base, selection: [{ id: "node", version: node.version, status: "ok", at: "2026-12-01T10:00:00.000Z" }] })!;
    expect(fromSelection.installedAt).toBe("2026-12-01T10:00:00.000Z");
    expect(fromSelection.installedAtSource).toBe("selection");
    expect(fromSelection.binary).toBe("/home/ana/.local/share/mise/shims/node");
    expect(fromSelection.command).toBe("setupvibe linux remove node");

    mkdirSync(join(home, "logs"), { recursive: true });
    writeFileSync(join(home, "logs", "2026-12-02T08-00-00-000Z-install.log"), [
      JSON.stringify({ time: "2026-12-02T08:00:01.000Z", item: "node", action: "install", status: "start" }),
      JSON.stringify({ time: "2026-12-02T08:00:09.000Z", item: "node", action: "install", status: "ok" }),
    ].join("\n") + "\n");
    const fromLog = itemInfo("node", { ...base, selection: [{ id: "node", version: node.version, status: "ok" }] })!;
    expect(fromLog.installedAt).toBe("2026-12-02T08:00:09.000Z");
    expect(fromLog.installedAtSource).toBe("log");

    rmSync(join(home, "logs"), { recursive: true, force: true });
    const none = itemInfo("node", { ...base, selection: [] })!;
    expect(none.installedAt).toBeNull();
    expect(none.installedAtSource).toBeNull();
    expect(none.command).toBe("setupvibe linux install node");
    // A check that is not a program (a folder test) has no binary.
    expect(itemInfo("oh-my-zsh", { ...base, selection: [] })!.binary).toBeNull();
    const outdated = itemInfo("node", { ...base, selection: [{ id: "node", version: "1.0.0", status: "ok" }] })!;
    expect(outdated.command).toBe("setupvibe linux update node");
  });
});
