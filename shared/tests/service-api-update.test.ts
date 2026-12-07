/**
 * Update state of `GET /api/v1/system` (spec 0038, FR-001, FR-003 and
 * FR-004): the published version from the cache of the update check, the
 * version of the executable on disk and the restart it asks for, through
 * the real service with the fixture of fixtures/service-api.ts.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { manifest } from "../core/app/manifest";
import { refreshInstalled, resetUpdateState } from "../service/api/routes/system";
import { InstalledProbe } from "../service/installed";
import { statePath } from "../state/store";
import { INSTALL_COMMAND } from "../state/update";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  resetUpdateState();
});

/** Writes the cache of the update check with a stable channel at `version`. */
function writeCache(version: string, fetchedAt = new Date()): void {
  const path = statePath("state", "update-check.json");
  mkdirSync(dirname(path), { recursive: true });
  const entry = { version, minimum: "2.0.0-dev.1", changelog: `https://github.com/promovaweb/setupvibe/releases/tag/v${version}` };
  writeFileSync(path, JSON.stringify({ fetchedAt: fetchedAt.toISOString(), manifest: { schemaVersion: 1, channels: { stable: entry, beta: entry } } }));
}

/** A probe whose answer and calls the test controls. */
function countingProbe(version: string | undefined) {
  const probe = { calls: 0, read: async () => (probe.calls++, version) };
  return probe;
}

describe("GET /api/v1/system update state", () => {
  // SPECSFY: SPEC-0038 AC-001 US-001 FR-001 NFR-003
  test("AC-001 com o cache apontando versão maior, update traz latest, changelog e o instalador", async () => {
    fx = await startApiFixture({ edition: "server" });
    resetUpdateState();
    writeCache("9.9.9");
    const reply = await fx.call("GET", "/api/v1/system");
    expect(reply.status).toBe(200);
    const update = reply.json.data.update;
    expect(update.updateAvailable).toBe(true);
    expect(update.latest).toBe("9.9.9");
    expect(update.source).toBe("cache");
    expect(update.changelog).toBe("https://github.com/promovaweb/setupvibe/releases/tag/v9.9.9");
    expect(update.installCommand).toBe(INSTALL_COMMAND);
  });

  // SPECSFY: SPEC-0038 AC-002 US-001 FR-001 NFR-003
  test("AC-002 com o cache vencido e sem rede, update traz offline, changelog null e nenhuma versão nova", async () => {
    fx = await startApiFixture({ edition: "server" });
    resetUpdateState();
    writeCache("9.9.9", new Date(Date.now() - 7 * 60 * 60 * 1000));
    const update = (await fx.call("GET", "/api/v1/system")).json.data.update;
    expect(update.updateAvailable).toBe(false);
    expect(update.source).toBe("offline");
    expect(update.changelog).toBeNull();
    expect(update.latest).toBeNull();
    expect(update.installed).toBeNull();
  });

  // SPECSFY: SPEC-0038 AC-007 US-002 FR-003 FR-004 NFR-002
  test("AC-007 disco mais novo pede reinício com systemctl na unit e service run sem ela", async () => {
    fx = await startApiFixture({ edition: "linux" });
    await refreshInstalled("linux", { probe: countingProbe("99.0.0"), unitInstalled: true, root: false, executable: "/opt/sv/setupvibe" });
    let installed = (await fx.call("GET", "/api/v1/system")).json.data.update.installed;
    expect(installed).toEqual({ version: "99.0.0", restartRequired: true, restartCommand: "sudo systemctl restart setupvibe", restartMode: "systemd" });

    await refreshInstalled("server", { probe: countingProbe("99.0.0"), unitInstalled: true, root: true, executable: "/opt/sv/setupvibe" });
    installed = (await fx.call("GET", "/api/v1/system")).json.data.update.installed;
    expect(installed.restartCommand).toBe("systemctl restart setupvibe");

    await refreshInstalled("linux", { probe: countingProbe("99.0.0"), unitInstalled: false, root: false, executable: "/opt/sv/setupvibe" });
    installed = (await fx.call("GET", "/api/v1/system")).json.data.update.installed;
    expect(installed).toEqual({ version: "99.0.0", restartRequired: true, restartCommand: "/opt/sv/setupvibe linux service run", restartMode: "manual" });

    await refreshInstalled("linux", { probe: countingProbe(manifest.version), unitInstalled: true, root: false, executable: "/opt/sv/setupvibe" });
    installed = (await fx.call("GET", "/api/v1/system")).json.data.update.installed;
    expect(installed.version).toBe(manifest.version);
    expect(installed.restartRequired).toBe(false);
  });

  // SPECSFY: SPEC-0038 AC-008 US-002 FR-003 NFR-002
  test("AC-008 GET /api/v1/system não chama a sonda e fora de binário compilado installed é null", async () => {
    fx = await startApiFixture({ edition: "server" });
    const probe = countingProbe("99.0.0");
    await refreshInstalled("server", { probe, unitInstalled: true, root: true, executable: "/opt/sv/setupvibe" });
    expect(probe.calls).toBe(1);
    for (let i = 0; i < 10; i++) expect((await fx.call("GET", "/api/v1/system")).status).toBe(200);
    expect(probe.calls).toBe(1);

    const source = new InstalledProbe({ executable: process.execPath, compiled: false, stat: () => ({ ino: 1, size: 1, mtimeMs: 1 }), run: async () => "setupvibe 99.0.0" });
    await refreshInstalled("server", { probe: source, unitInstalled: true, root: true, executable: process.execPath });
    expect((await fx.call("GET", "/api/v1/system")).json.data.update.installed).toBeNull();
    // The OpenAPI document describes the new fields.
    const doc = JSON.stringify((await fx.call("GET", "/api/v1/openapi.json")).json);
    for (const field of ["installCommand", "restartRequired", "restartCommand", "restartMode", "changelog"]) expect(doc).toContain(field);
  });
});
