/**
 * Spec 0043, FR-007: a `config.json` written before spec 0026 says
 * `"edition": "desktop"`. Spec 0026 decided that an `edition.json` with
 * `desktop` counts as no saved edition and is not rewritten; it said nothing
 * about the `edition` of `config.json`, which only records the edition that
 * ran `init`. Reading it, `desktop` becomes the edition that replaced it on
 * this host (Linux: `linux`), with no warning, and the first write keeps the
 * new value.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { startup } from "../startup";
import { legacyDesktopSuccessor, readState, writeState } from "../state/store";
import { savedEdition } from "../commands/edition";

let home: string;
const saved = process.env[HOME_VARIABLE];
const file = (name: string) => join(home, name);
const legacyConfig = () => writeFileSync(file("config.json"), JSON.stringify({ schemaVersion: 1, edition: "desktop", system: "debian", user: "ana", init: { done: true, at: "2026-11-01T10:00:00.000Z", version: "2.0.0-dev.20", system: "debian", prerequisites: [] } }));

/** What startup writes to stderr. */
async function startupWarnings(argv: string[]): Promise<string> {
  const lines: string[] = [];
  const write = process.stderr.write.bind(process.stderr);
  process.stderr.write = ((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  }) as typeof process.stderr.write;
  try {
    await startup(argv, "linux", { common: true });
  } finally {
    process.stderr.write = write;
  }
  return lines.join("");
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-desktop-"));
  process.env[HOME_VARIABLE] = home;
  mkdirSync(home, { recursive: true });
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
  if (saved === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved;
});

describe("SPEC-0043 FR-007: config.json from before spec 0026", () => {
  // SPECSFY: SPEC-0043 AC-019 US-003 FR-007
  test("AC-019: a command with config.json edition desktop prints no warning", async () => {
    legacyConfig();
    expect(await startupWarnings(["system", "--json"])).toBe("");
    // Twice: no warning on the next run either.
    expect(await startupWarnings(["system", "--json"])).toBe("");
  });

  // SPECSFY: SPEC-0043 AC-020 US-003 FR-007
  test("AC-020: reading gives the successor and the first write keeps it", () => {
    legacyConfig();
    expect(legacyDesktopSuccessor("linux")).toBe("linux");
    expect(legacyDesktopSuccessor("darwin")).toBe("macos");
    expect(legacyDesktopSuccessor("win32")).toBe("windows");
    const config = readState<Record<string, unknown>>("config.json", {});
    expect(config.edition).toBe(legacyDesktopSuccessor());
    // A read alone does not touch the file; the first write carries the new value.
    expect(JSON.parse(readFileSync(file("config.json"), "utf8")).edition).toBe("desktop");
    writeState("config.json", { ...config, channel: "beta" });
    const written = JSON.parse(readFileSync(file("config.json"), "utf8"));
    expect(written).toMatchObject({ edition: legacyDesktopSuccessor(), channel: "beta", user: "ana" });
  });

  // SPECSFY: SPEC-0043 AC-021 US-003 FR-007
  test("AC-021: edition.json with desktop still counts as no saved edition and is not rewritten (spec 0026)", () => {
    writeFileSync(file("edition.json"), JSON.stringify({ schemaVersion: 1, edition: "desktop" }));
    expect(savedEdition()).toBeUndefined();
    expect(JSON.parse(readFileSync(file("edition.json"), "utf8")).edition).toBe("desktop");
  });
});
