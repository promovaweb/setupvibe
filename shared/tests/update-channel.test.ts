/**
 * Spec 0043, FR-005: the update notice reads the channel of the running
 * version. `version.json` keeps `stable` at an old pre-release
 * (2.0.0-dev.34) and `beta` at the newest; a pre-release build without
 * `channel` in config.json reads `beta`, so `system.update.latest` is never
 * older than the version that runs. A `channel` in config.json still wins.
 * `dev.N` compares as a number.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { manifest } from "../core/app/manifest";
import { resetUpdateState } from "../service/api/routes/system";
import { statePath, writeState } from "../state/store";
import { checkForUpdate, compareSemver, updateChannel } from "../state/update";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
let home: string;
const savedHome = process.env[HOME_VARIABLE];
beforeEach(() => {
  // Never the real ~/.setupvibe: config.json and the update cache are written here.
  home = mkdtempSync(join(tmpdir(), "sv-channel-"));
  process.env[HOME_VARIABLE] = home;
});
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  resetUpdateState();
  if (savedHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedHome;
  rmSync(home, { recursive: true, force: true });
});

/** The cache of the update check with the two channels of version.json. */
function writeCache(stable: string, beta: string): void {
  const path = statePath("state", "update-check.json");
  mkdirSync(dirname(path), { recursive: true });
  const entry = (version: string) => ({ version, minimum: "2.0.0-dev.2", changelog: "https://github.com/promovaweb/setupvibe/blob/v2/CHANGELOG.md" });
  writeFileSync(path, JSON.stringify({ fetchedAt: new Date().toISOString(), manifest: { schemaVersion: 1, channels: { stable: entry(stable), beta: entry(beta) } } }));
}

describe("SPEC-0043 FR-005: channel of the update notice", () => {
  // SPECSFY: SPEC-0043 AC-013 US-001 FR-005
  test("AC-013: a pre-release without a configured channel reads beta, so latest is not older than the running version", async () => {
    expect(updateChannel("2.0.0-dev.63", null)).toBe("beta");
    expect(updateChannel("2.0.0", null)).toBe("stable");
    fx = await startApiFixture({ edition: "server" });
    resetUpdateState();
    // stable stays at dev.34 and beta has a version above the running one.
    const newer = manifest.version.replace(/dev\.(\d+)$/, (_, n: string) => `dev.${Number(n) + 1}`);
    writeCache("2.0.0-dev.34", newer);
    const update = (await fx.call("GET", "/api/v1/system")).json.data.update;
    expect(update.latest).toBe(newer);
    expect(update.updateAvailable).toBe(true);
    expect(compareSemver(update.latest, manifest.version)).toBeGreaterThan(0);
  });

  // SPECSFY: SPEC-0043 AC-014 US-001 FR-005
  test("AC-014: channel in config.json wins; stable on a dev build reports no update", async () => {
    expect(updateChannel("2.0.0-dev.63", "stable")).toBe("stable");
    expect(updateChannel("2.0.0", "beta")).toBe("beta");
    writeCache("2.0.0-dev.34", "2.0.0-dev.99");
    const stable = await checkForUpdate("2.0.0-dev.63", updateChannel("2.0.0-dev.63", "stable"));
    expect(stable).toMatchObject({ latest: "2.0.0-dev.34", updateAvailable: false });
    writeState("config.json", { channel: "stable" });
    expect(updateChannel("2.0.0-dev.63")).toBe("stable");
    writeState("config.json", {});
    expect(updateChannel("2.0.0-dev.63")).toBe("beta");
  });

  // SPECSFY: SPEC-0043 AC-015 US-001 FR-005
  test("AC-015: dev.N compares as a number", () => {
    expect(compareSemver("2.0.0-dev.10", "2.0.0-dev.9")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0-dev.63", "2.0.0-dev.34")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0-dev.100", "2.0.0-dev.63")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0", "2.0.0-dev.999")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0-dev.34", "2.0.0-dev.34")).toBe(0);
  });
});
