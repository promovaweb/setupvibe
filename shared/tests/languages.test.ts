/**
 * SPEC-0077: version choice of the languages installed by mise (PR #1):
 * choices, mise resolution, the effective inventory, the `languages` command,
 * the parity table, the API route and the MCP tools. mise is replaced by a
 * fake answer, so nothing reaches the network.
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
import { edition, withEdition } from "../core/app/edition";
import type { Inventory, Item } from "../inventory";
import { languageDeps } from "../commands/inventory";
import { typedChoice } from "../commands/languages";
import {
  ChoiceError,
  effectiveInventory,
  effectiveItem,
  formatChoice,
  languageItems,
  languageRows,
  lineDepth,
  parseChoice,
  resolveChoice,
  stableVersions,
  versionLines,
  type MiseQuery,
} from "../languages";
import { webOperations } from "../parity";
import { moduleRoutes } from "../service/api/routes/modules";

const NODE_VERSIONS = ["22.10.0", "22.11.0", "23.0.0-rc.1", "24.21.0", "24.22.3", "24.24.0", "26.15.0", "v26.16.0-nightly"];
const fake: MiseQuery & { asked: string[] } = {
  asked: [],
  async lsRemote(tool) {
    fake.asked.push(tool);
    if (tool === "node") return NODE_VERSIONS;
    if (tool === "python") return ["3.12.6", "3.12.7", "3.13.1", "3.14.10", "3.15.0a2"];
    return ["1.0.0"];
  },
  async latestLts() {
    return "24.24.0";
  },
};

const linux = () => withEdition("linux", () => edition().inventory as Inventory);
const node = () => linux().items.find((i) => i.id === "node") as Item;
let home: string;
const saved = { HOME: process.env.HOME, data: process.env[HOME_VARIABLE] };
const original = languageDeps.query;

function find(path: string[]): Command {
  let c: Command | undefined = root;
  for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
  if (!c) throw new Error(`no command ${path.join(" ")}`);
  return c;
}
async function run(path: string[], args: string[] = []) {
  const ctx: Context = { args, options: {}, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false };
  const r = (await find(path).run!(ctx)) as Result;
  return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text };
}
const settings = () => JSON.parse(readFileSync(join(home, ".setupvibe", "settings.json"), "utf8"));

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "sv-lang-"));
  process.env.HOME = home;
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  languageDeps.query = () => fake;
});
afterEach(() => {
  fake.asked = [];
  rmSync(join(home, ".setupvibe"), { recursive: true, force: true });
});
afterAll(() => {
  languageDeps.query = original;
  process.env.HOME = saved.HOME;
  if (saved.data === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved.data;
  rmSync(home, { recursive: true, force: true });
});

describe("SPEC-0077 choices", () => {
  // SPECSFY: SPEC-0077 AC-001 US-001 FR-001
  test("the four choices are read and written in one text form; anything else counts as recommended", () => {
    expect(parseChoice("latest")).toEqual({ policy: "latest" });
    expect(parseChoice("line:22")).toEqual({ policy: "line", value: "22" });
    expect(parseChoice("exact:v3.12.7")).toEqual({ policy: "exact", value: "3.12.7" });
    expect(parseChoice("whatever")).toEqual({ policy: "recommended" });
    expect(formatChoice({ policy: "line", value: "3.12" })).toBe("line:3.12");
  });

  // SPECSFY: SPEC-0077 AC-001 US-001 FR-001 NFR-001
  test("set accepts only the documented forms", () => {
    expect(typedChoice("recommended")).toEqual({ policy: "recommended" });
    expect(typedChoice("line:24")).toEqual({ policy: "line", value: "24" });
    expect(typedChoice("22")).toBeUndefined();
    expect(typedChoice("exact:")).toBeUndefined();
  });

  // SPECSFY: SPEC-0077 AC-001 US-001 FR-001
  test("the language items are the languages category installed by mise", () => {
    const ids = languageItems(linux(), "debian").map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["node", "python", "go", "ruby", "php", "dotnet"]));
    expect(ids).not.toContain("docker");
  });
});

describe("SPEC-0077 resolution with mise", () => {
  // SPECSFY: SPEC-0077 AC-002 US-001 FR-002
  test("stable versions drop pre-releases and lines group by major for Node.js and .NET, major.minor for the others", () => {
    expect(stableVersions(NODE_VERSIONS)).not.toContain("23.0.0-rc.1");
    expect(lineDepth("node")).toBe(1);
    expect(lineDepth("python")).toBe(2);
    expect(versionLines(NODE_VERSIONS, 1)[0]).toEqual({ line: "26", latest: "26.15.0" });
  });

  // SPECSFY: SPEC-0077 AC-002 US-001 FR-002 NFR-001
  test("recommended never asks mise; latest of Node.js is the newest LTS; a line takes its newest patch", async () => {
    expect((await resolveChoice(node(), "node", { policy: "recommended" }, fake)).pinned).toBe(true);
    expect(fake.asked).toEqual([]);
    expect((await resolveChoice(node(), "node", { policy: "latest" }, fake)).version).toBe("24.24.0");
    const line = await resolveChoice(node(), "node", { policy: "line", value: "22" }, fake);
    expect(line).toMatchObject({ version: "22.11.0", pinned: false });
  });

  // SPECSFY: SPEC-0077 AC-002 US-001 FR-002
  test("an unknown exact version or an empty line is a ChoiceError", async () => {
    await expect(resolveChoice(node(), "node", { policy: "exact", value: "22.99.0" }, fake)).rejects.toBeInstanceOf(ChoiceError);
    await expect(resolveChoice(node(), "node", { policy: "line", value: "19" }, fake)).rejects.toBeInstanceOf(ChoiceError);
    await expect(resolveChoice(node(), "node", { policy: "exact", value: "23.0.0-rc.1" }, fake)).rejects.toBeInstanceOf(ChoiceError);
  });
});

describe("SPEC-0077 effective inventory", () => {
  // SPECSFY: SPEC-0077 AC-003 US-001 FR-003
  test("an exact choice moves the version and the expect of the check together", () => {
    const item = effectiveItem(node(), { policy: "exact", value: "22.11.0" });
    expect(item.version).toBe("22.11.0");
    expect(item.verify.expect ?? "").not.toContain(node().version);
  });

  // SPECSFY: SPEC-0077 AC-003 US-001 FR-003 NFR-001
  test("a line takes the installed version when it is in the line; latest before an install keeps only the command", () => {
    expect(effectiveItem(node(), { policy: "line", value: "22" }, "22.11.0").version).toBe("22.11.0");
    expect(effectiveItem(node(), { policy: "line", value: "22" }).version).toBe("22");
    expect(effectiveItem(node(), { policy: "latest" }).verify.expect).toBeUndefined();
  });

  // SPECSFY: SPEC-0077 AC-003 US-001 FR-003
  test("stored choices apply per edition and the rows say which versions are pinned", () => {
    const stored = { languages: { linux: { node: "line:22" }, server: { node: "latest" } } };
    const inv = effectiveInventory(linux(), "linux", "debian", [{ id: "node", version: "22.11.0" }], stored);
    expect(inv.items.find((i) => i.id === "node")!.version).toBe("22.11.0");
    const rows = languageRows(linux(), "linux", "debian", [], stored);
    expect(rows.find((r) => r.id === "node")).toMatchObject({ choice: "line:22", pinned: false, recommended: node().version });
    expect(rows.find((r) => r.id === "python")).toMatchObject({ choice: "recommended", pinned: true });
  });
});

describe("SPEC-0077 languages command", () => {
  // SPECSFY: SPEC-0077 AC-004 US-001 FR-004
  test("set checks the choice with mise, stores it per edition and names the install that brings it", async () => {
    const r = await withEdition("linux", () => run(["languages", "set"], ["node", "line:22"]));
    expect(r.code).toBe(ExitCode.SUCCESS);
    expect(r.data).toMatchObject({ id: "node", choice: "line:22", version: "22.11.0", pinned: false, next: "setupvibe linux install node" });
    expect(settings().languages.linux.node).toBe("line:22");
  });

  // SPECSFY: SPEC-0077 AC-004 US-001 FR-004 NFR-001
  test("a choice mise cannot satisfy is refused with 2 and nothing is stored; recommended removes the key", async () => {
    const bad = await withEdition("linux", () => run(["languages", "set"], ["node", "exact:22.99.0"]));
    expect(bad.code).toBe(ExitCode.USAGE);
    await withEdition("linux", () => run(["languages", "set"], ["python", "line:3.12"]));
    const back = await withEdition("linux", () => run(["languages", "set"], ["python", "recommended"]));
    expect(back.data).toMatchObject({ choice: "recommended", pinned: true });
    expect(settings().languages?.linux?.python).toBeUndefined();
  });

  // SPECSFY: SPEC-0077 AC-004 US-001 FR-004
  test("list shows every language with its choice; versions lists the lines newest first; an unknown id is 6", async () => {
    const list = await withEdition("linux", () => run(["languages", "list"]));
    expect(list.data.languages.map((l: { id: string }) => l.id)).toContain("dotnet");
    const versions = await withEdition("linux", () => run(["languages", "versions"], ["node"]));
    expect(versions.data.lines[0]).toEqual({ line: "26", latest: "26.15.0" });
    expect((await withEdition("linux", () => run(["languages", "set"], ["docker", "latest"]))).code).toBe(ExitCode.NOT_FOUND);
  });
});

describe("SPEC-0077 parity, API and MCP", () => {
  // SPECSFY: SPEC-0077 AC-005 US-001 FR-005
  test("the web may run languages set through the operations, as the V key of the TUI does", () => {
    for (const id of ["linux", "server", "remote", "omarchy"] as const) {
      expect(webOperations(id).some((op) => op.command?.join(" ") === "languages set"), id).toBe(true);
    }
  });

  // SPECSFY: SPEC-0077 AC-005 US-001 FR-005 NFR-001
  test("the API serves the rows and the lines of one language", () => {
    const paths = moduleRoutes.map((r) => r.path);
    expect(paths).toContain("/api/v1/languages");
    expect(paths).toContain("/api/v1/languages/:id");
  });

  // SPECSFY: SPEC-0077 AC-005 US-001 FR-005
  test("the command exists in every edition that installs languages with mise, not in Windows", () => {
    for (const id of ["linux", "server", "remote", "omarchy", "macos"] as const) {
      expect(withEdition(id, () => root.subcommands?.some((c) => c.name === "languages")), id).toBe(true);
    }
    expect(withEdition("windows", () => root.subcommands?.some((c) => c.name === "languages"))).toBe(false);
  });
});

describe("SPEC-0077 install and the item sheet", () => {
  // SPECSFY: SPEC-0077 AC-003 US-001 FR-003 FR-006
  test("the item sheet carries the language row", async () => {
    mkdirSync(join(home, ".setupvibe"), { recursive: true });
    writeFileSync(join(home, ".setupvibe", "settings.json"), JSON.stringify({ languages: { linux: { node: "exact:22.11.0" } } }));
    const { itemInfo } = await import("../item-info");
    const info = withEdition("linux", () => itemInfo("node", { edition: "linux", inventory: linux(), system: "debian", headless: false, selection: [] }));
    expect(info?.language).toMatchObject({ choice: "exact:22.11.0", effective: "22.11.0", pinned: false });
    expect(info?.version).toBe("22.11.0");
  });

  // SPECSFY: SPEC-0077 AC-006 US-001 FR-006 NFR-001
  test("install --dry-run of a language plans the chosen version and marks the step without a pinned hash", async () => {
    mkdirSync(join(home, ".setupvibe"), { recursive: true });
    writeFileSync(join(home, ".setupvibe", "settings.json"), JSON.stringify({ languages: { linux: { node: "line:22" } } }));
    writeFileSync(join(home, ".setupvibe", "config.json"), JSON.stringify({ schemaVersion: 1, init: { done: true, at: "2026-12-14T00:00:00Z", version: "2", system: "debian", prerequisites: linux().items.filter((i) => i.initOnly).map((i) => i.id) } }));
    const ctx: Context = { args: ["node"], options: { "dry-run": true }, json: true, path: ["install"], stdout: () => {}, stderr: () => {}, interactive: false };
    const r = (await withEdition("linux", () => find(["install"]).run!(ctx))) as Result;
    const text = JSON.stringify(r.data);
    expect(text).toContain("node@22.11.0");
    expect(text).toContain("no pinned hash");
    expect(text).toContain("line:22");
  });

  // SPECSFY: SPEC-0077 AC-006 US-001 FR-006
  test("recommended keeps the pinned version in the install plan", async () => {
    mkdirSync(join(home, ".setupvibe"), { recursive: true });
    writeFileSync(join(home, ".setupvibe", "config.json"), JSON.stringify({ schemaVersion: 1, init: { done: true, at: "2026-12-14T00:00:00Z", version: "2", system: "debian", prerequisites: linux().items.filter((i) => i.initOnly).map((i) => i.id) } }));
    const ctx: Context = { args: ["node"], options: { "dry-run": true }, json: true, path: ["install"], stdout: () => {}, stderr: () => {}, interactive: false };
    const r = (await withEdition("linux", () => find(["install"]).run!(ctx))) as Result;
    expect(JSON.stringify(r.data)).toContain(`node@${node().version}`);
    expect(fake.asked).toEqual([]);
  });
});
