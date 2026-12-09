/**
 * Self-updater driven by the root SEMVER file on the v2 branch (spec 0068).
 */
import "../../linux/src/edition.ts";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { manifest } from "../core/app/manifest.ts";
import { withEdition } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { themes } from "../core/tui/theme.ts";
import { aboutScreen, setAboutUpgradeRunner } from "../core/tui/screens/about.ts";
import { createHomeScreen } from "../tui/home.ts";
import { buildServer } from "../core/mcp/server.ts";
import { type CliRun } from "../mcp/tools.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { RELEASES_BASE, VERSION_MANIFEST_URL } from "../repo.ts";
import * as repo from "../repo.ts";
import { digest } from "../state/checksum.ts";
import { ensureStateDirs, statePath } from "../state/store.ts";
import * as updateMod from "../state/update.ts";
import { upgradeCommand } from "../commands/maintenance.ts";
import { upgradeAsset } from "../ops/maintenance.ts";
import { parityRows, webCommandAllowed } from "../parity.ts";
import { operationCatalog, validateOperation } from "../service/api/operations/catalog.ts";
import { loadUpdate, resetUpdateState, systemData } from "../service/api/routes/system.ts";

const root = join(import.meta.dir, "../..");

describe("SPEC-0068: SEMVER file and repository URL", () => {
  // SPECSFY: SPEC-0068 AC-001 US-001 FR-001 NFR-003
  test("AC-001: root SEMVER matches package.json and version.json beta channel and SEMVER_URL points at v2", () => {
    const semverPath = join(root, "SEMVER");
    expect(existsSync(semverPath)).toBe(true);
    const raw = readFileSync(semverPath, "utf8");
    expect(raw.endsWith("\n")).toBe(true);
    const version = raw.trim();
    expect(raw).toBe(`${version}\n`);
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
    const manifestJson = JSON.parse(readFileSync(join(root, "version.json"), "utf8")) as {
      channels: { beta: { version: string } };
    };
    expect(version).toBe(pkg.version);
    expect(version).toBe(manifestJson.channels.beta.version);
    expect((repo as Record<string, unknown>).SEMVER_URL).toBe("https://raw.githubusercontent.com/promovaweb/setupvibe/v2/SEMVER");
  });
});

describe("SPEC-0068: checkForUpdate reads SEMVER first", () => {
  let dir: string;
  let prevHome: string | undefined;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-semver-check-"));
    prevHome = process.env[HOME_VARIABLE];
    process.env[HOME_VARIABLE] = dir;
    ensureStateDirs();
  });

  afterEach(() => {
    if (prevHome === undefined) delete process.env[HOME_VARIABLE];
    else process.env[HOME_VARIABLE] = prevHome;
    rmSync(dir, { recursive: true, force: true });
  });

  // SPECSFY: SPEC-0068 AC-002 US-001 FR-001 FR-002 NFR-002
  test("AC-002: reads SEMVER first and combines minimum and changelog from version.json", async () => {
    const semverUrl = String((repo as Record<string, unknown>).SEMVER_URL ?? "");
    expect(semverUrl).toContain("/v2/SEMVER");
    const calls: string[] = [];
    const fetcher = (async (input: Parameters<typeof fetch>[0]) => {
      const url = String(input);
      calls.push(url);
      if (url === semverUrl) return new Response("2.0.0-dev.90\n", { status: 200 });
      if (url === VERSION_MANIFEST_URL) {
        return new Response(JSON.stringify({
          schemaVersion: 1,
          channels: {
            stable: { version: "2.0.0-dev.34", minimum: "2.0.0-dev.2", changelog: "https://example.test/changelog" },
            beta: { version: "2.0.0-dev.80", minimum: "2.0.0-dev.2", changelog: "https://example.test/changelog" },
          },
        }), { status: 200 });
      }
      return new Response(null, { status: 404 });
    }) as unknown as typeof fetch;

    const status = await updateMod.checkForUpdate("2.0.0-dev.80", "beta", { fetcher, force: true, now: new Date("2026-12-09T12:00:00Z") });
    expect(calls).toContain(semverUrl);
    expect(status.latest).toBe("2.0.0-dev.90");
    expect(status.updateAvailable).toBe(true);
    expect(status.minimum).toBe("2.0.0-dev.2");
    expect(status.changelog).toBe("https://example.test/changelog");
    expect(status.source).toBe("network");
  });

  // SPECSFY: SPEC-0068 AC-003 US-001 FR-001 FR-002 NFR-001
  test("AC-003: invalid SEMVER text never becomes updateAvailable and falls back to version.json", async () => {
    const parseSemverFile = (updateMod as Record<string, unknown>).parseSemverFile as ((text: string) => string | undefined) | undefined;
    expect(typeof parseSemverFile).toBe("function");
    expect(parseSemverFile!("2.0.0-dev.80\n")).toBe("2.0.0-dev.80");
    expect(parseSemverFile!("<html>404 Not Found</html>")).toBeUndefined();
    expect(parseSemverFile!("latest")).toBeUndefined();
    expect(parseSemverFile!("")).toBeUndefined();

    const semverUrl = String((repo as Record<string, unknown>).SEMVER_URL ?? "");
    const invalidOnly = (async (input: Parameters<typeof fetch>[0]) => {
      if (String(input) === semverUrl) return new Response("not-a-version\n", { status: 200 });
      return new Response(null, { status: 500 });
    }) as unknown as typeof fetch;
    const offline = await updateMod.checkForUpdate("2.0.0-dev.80", "beta", { fetcher: invalidOnly, force: true });
    expect(offline.updateAvailable).toBe(false);
    expect(offline.source).toBe("offline");

    const withFallback = (async (input: Parameters<typeof fetch>[0]) => {
      if (String(input) === semverUrl) return new Response("<html>error</html>", { status: 200 });
      if (String(input) === VERSION_MANIFEST_URL) {
        return new Response(JSON.stringify({
          schemaVersion: 1,
          channels: {
            stable: { version: "2.0.0-dev.34", minimum: "2.0.0-dev.2", changelog: "https://example.test/cl" },
            beta: { version: "2.0.0-dev.91", minimum: "2.0.0-dev.2", changelog: "https://example.test/cl" },
          },
        }), { status: 200 });
      }
      return new Response(null, { status: 404 });
    }) as unknown as typeof fetch;
    const fallback = await updateMod.checkForUpdate("2.0.0-dev.80", "beta", { fetcher: withFallback, force: true });
    expect(fallback.latest).toBe("2.0.0-dev.91");
    expect(fallback.updateAvailable).toBe(true);
    expect(fallback.source).toBe("network");
  });

  // SPECSFY: SPEC-0068 AC-004 US-001 FR-002 NFR-002
  test("AC-004: caches SEMVER result for 6 hours and stays offline without throwing when expired", async () => {
    const semverUrl = String((repo as Record<string, unknown>).SEMVER_URL ?? "");
    const t0 = new Date("2026-12-09T12:00:00Z");
    const semverOnly = (async (input: Parameters<typeof fetch>[0]) => {
      if (String(input) === semverUrl) return new Response("2.0.0-dev.95\n", { status: 200 });
      return new Response(null, { status: 503 });
    }) as unknown as typeof fetch;
    const failing = (async () => {
      throw new Error("no network");
    }) as unknown as typeof fetch;

    const first = await updateMod.checkForUpdate("2.0.0-dev.80", "beta", { fetcher: semverOnly, force: true, now: t0 });
    expect(first.latest).toBe("2.0.0-dev.95");
    expect(first.updateAvailable).toBe(true);
    expect(first.source).toBe("network");

    const cached = await updateMod.checkForUpdate("2.0.0-dev.80", "beta", { fetcher: failing, now: new Date(t0.getTime() + 2 * 60 * 60 * 1000) });
    expect(cached.latest).toBe("2.0.0-dev.95");
    expect(cached.updateAvailable).toBe(true);
    expect(cached.source).toBe("cache");

    const expired = await updateMod.checkForUpdate("2.0.0-dev.80", "beta", { fetcher: failing, now: new Date(t0.getTime() + 7 * 60 * 60 * 1000) });
    expect(expired.updateAvailable).toBe(false);
    expect(expired.source).toBe("offline");
  });
});

describe("SPEC-0068: upgrade command", () => {
  const latest = "99.1.0";
  const published = "compiled-binary-99.1.0\n";
  const asset = upgradeAsset("setupvibe", process.platform, process.arch)!;
  const base = `${RELEASES_BASE}/v${latest}`;
  let dir: string;
  let state: string;
  let target: string;
  let saved: Record<string, string | undefined>;
  let argv: string[];
  let execPath: string;
  let restoreWhich: () => void;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-semver-upgrade-"));
    state = join(dir, ".setupvibe");
    saved = {};
    for (const [k, v] of Object.entries({ HOME: dir, USERPROFILE: dir, SETUPVIBE_HOME: state, XDG_CONFIG_HOME: join(dir, ".config") })) {
      saved[k] = process.env[k];
      process.env[k] = v;
    }
    mkdirSync(state, { mode: 0o700 });
    target = join(dir, "setupvibe");
    writeFileSync(target, "old-binary");
    argv = process.argv;
    execPath = process.execPath;
    process.argv = ["bun", "setupvibe"];
    process.execPath = target;
    const which = spyOn(Bun, "which").mockImplementation(() => null);
    restoreWhich = () => which.mockRestore();
  });

  afterEach(() => {
    restoreWhich();
    process.argv = argv;
    process.execPath = execPath;
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(dir, { recursive: true, force: true });
  });

  function run(command: Command, options: Context["options"] = {}) {
    return withEdition("linux", () => command.run!({
      path: [command.name], args: [], options, interactive: false, json: false,
      stdout: () => {}, stderr: () => {},
    }));
  }

  function mockFetch(replies: Map<string, string>) {
    const respond = async (input: Parameters<typeof fetch>[0]) => {
      const body = replies.get(String(input));
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
    };
    return spyOn(globalThis, "fetch").mockImplementation(Object.assign(respond, { preconnect: () => {} }));
  }

  // SPECSFY: SPEC-0068 AC-005 US-002 FR-003 NFR-001
  test("AC-005: --check and --dry-run report versions and plan without modifying the binary", async () => {
    expect(upgradeCommand.options?.some((o) => o.name === "--dry-run")).toBe(true);
    const semverUrl = String((repo as Record<string, unknown>).SEMVER_URL ?? "");
    using _net = mockFetch(new Map([[semverUrl, `${latest}\n`]]));
    const check = await run(upgradeCommand, { check: true });
    expect(check.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(check.data).toMatchObject({ current: manifest.version, latest, updateAvailable: true });
    expect(readFileSync(target, "utf8")).toBe("old-binary");

    const plan = await run(upgradeCommand, { "dry-run": true });
    expect(plan.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect((plan.data as { dryRun?: boolean; steps?: unknown[] }).dryRun).toBe(true);
    expect(Array.isArray((plan.data as { steps?: unknown[] }).steps)).toBe(true);
    expect(((plan.data as { steps?: unknown[] }).steps ?? []).length).toBeGreaterThan(0);
    expect(readFileSync(target, "utf8")).toBe("old-binary");
  });

  // SPECSFY: SPEC-0068 AC-006 US-002 FR-003 NFR-001
  test("AC-006: downloads v<SEMVER> asset, verifies SHA256SUMS and atomically replaces the binary", async () => {
    const semverUrl = String((repo as Record<string, unknown>).SEMVER_URL ?? "");
    using _net = mockFetch(new Map([
      [semverUrl, `${latest}\n`],
      [`${base}/${asset}`, published],
      [`${base}/SHA256SUMS`, `${digest(published)}  ${asset}\n`],
    ]));
    const result = await run(upgradeCommand);
    expect(result.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(readFileSync(target, "utf8")).toBe(published);
    expect(readdirSync(dir).some((f) => f.includes(".upgrade-"))).toBe(false);
  });

  // SPECSFY: SPEC-0068 AC-007 US-002 FR-003 NFR-001
  test("AC-007: rejects mismatched SHA256SUMS without touching binary and refuses running from source", async () => {
    const semverUrl = String((repo as Record<string, unknown>).SEMVER_URL ?? "");
    using _net = mockFetch(new Map([
      [semverUrl, `${latest}\n`],
      [`${base}/${asset}`, published],
      [`${base}/SHA256SUMS`, `${"0".repeat(64)}  ${asset}\n`],
    ]));
    await expect(run(upgradeCommand)).rejects.toThrow(/checksum|sha256/i);
    expect(readFileSync(target, "utf8")).toBe("old-binary");

    process.argv = ["bun", "/repo/main.ts"];
    const source = await run(upgradeCommand);
    expect(source.code).toBe(ExitCode.USAGE);
    expect(readFileSync(target, "utf8")).toBe("old-binary");
  });
});

describe("SPEC-0068: service recovery, parity, TUI and MCP", () => {
  let dir: string;
  let prevHome: string | undefined;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-semver-svc-"));
    prevHome = process.env[HOME_VARIABLE];
    process.env[HOME_VARIABLE] = dir;
    ensureStateDirs();
    resetUpdateState();
  });

  afterEach(() => {
    resetUpdateState();
    if (prevHome === undefined) delete process.env[HOME_VARIABLE];
    else process.env[HOME_VARIABLE] = prevHome;
    rmSync(dir, { recursive: true, force: true });
  });

  // SPECSFY: SPEC-0068 AC-008 US-003 FR-005 NFR-002
  test("AC-008: service recovers from offline when a fresh cache appears without blocking GET /system", async () => {
    await loadUpdate();
    const first = systemData("linux");
    expect(first.update.source).toBe("offline");

    // Simulate another process or background refresh writing a fresh cache.
    writeFileSync(statePath("state", "update-check.json"), JSON.stringify({
      fetchedAt: new Date().toISOString(),
      semver: "99.2.0",
    }));

    await loadUpdate();
    const second = systemData("linux");
    expect(second.update.source).toBe("cache");
    expect(second.update.latest).toBe("99.2.0");
    expect(second.update.updateAvailable).toBe(true);
  });

  // SPECSFY: SPEC-0068 AC-009 US-003 FR-004 FR-005 NFR-003
  test("AC-009: parity table and operation catalog allow upgrade with dry-run plan", () => {
    const aboutRow = parityRows("linux").find((r) => r.tui === "about");
    expect(aboutRow?.actions.some((a) => a.operation && a.command?.join(" ") === "upgrade")).toBe(true);
    expect(webCommandAllowed("linux", ["upgrade"])).toBe(true);
    const entry = operationCatalog("linux").find((e) => e.path.join(" ") === "upgrade");
    expect(entry).toBeDefined();
    expect(entry?.dryRun).toBe(true);
    const valid = validateOperation("linux", { command: ["upgrade"] });
    expect(valid.argv(true)).toEqual(["linux", "upgrade", "--dry-run", "--json"]);
  });

  // SPECSFY: SPEC-0068 AC-011 US-003 FR-004 NFR-003
  test("AC-011: TUI About screen exposes U action to plan and confirm upgrade", async () => {
    expect(aboutScreen.keys?.some((k) => k.key === "U")).toBe(true);
    expect(typeof aboutScreen.onKey).toBe("function");
    const home = createHomeScreen(() => [aboutScreen]);
    expect(home.id).toBe("overview");

    const { renderer, renderOnce, captureCharFrame } = await createTestRenderer({ width: 100, height: 30 });
    const calls: string[][] = [];
    setAboutUpgradeRunner(async (args) => {
      calls.push(args);
      if (args.includes("--dry-run")) return { latest: "99.1.0", steps: [{ id: "download", description: "Download v99.1.0" }] };
      return { latest: "99.1.0", upgraded: true };
    });
    try {
      const rootNode = aboutScreen.mount({
        renderer,
        theme: themes.night,
        open: () => {},
        refreshKeys: () => {},
      } as never);
      renderer.root.add(rootNode);
      await renderOnce();
      const frame = captureCharFrame();
      expect(frame).toContain(manifest.version);

      expect(aboutScreen.onKey!("U", {} as never)).toBe(true);
      await Bun.sleep(10);
      await renderOnce();
      expect(calls[0]).toEqual(["upgrade", "--dry-run", "--json"]);
      expect(captureCharFrame()).toContain("99.1.0");

      expect(aboutScreen.onKey!("s", {} as never)).toBe(true);
      await Bun.sleep(10);
      await renderOnce();
      expect(calls[1]).toEqual(["upgrade", "--json"]);
    } finally {
      setAboutUpgradeRunner(undefined);
      aboutScreen.onLeave?.({} as never);
      renderer.destroy();
    }
  });

  // SPECSFY: SPEC-0068 AC-012 US-003 FR-004 NFR-002 NFR-003
  test("AC-012: MCP upgrade tool defaults to dry-run and requires confirm for real upgrade", async () => {
    const calls: string[][] = [];
    const fakeCli = async (args: string[]): Promise<CliRun> => {
      calls.push(args);
      return { exitCode: 0, envelope: { ok: true, data: { current: manifest.version, latest: "99.1.0", dryRun: args.includes("--dry-run") } } };
    };
    const { server } = buildServer({ defaultEdition: "linux", runCli: fakeCli });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: "test", version: "1.0.0" });
    await client.connect(clientTransport);
    try {
      const listed = await client.listTools();
      expect(listed.tools.some((t) => t.name === "upgrade")).toBe(true);

      const preview = await client.callTool({ name: "upgrade", arguments: {} });
      expect(preview.isError).toBeFalsy();
      expect(calls[0]).toContain("upgrade");
      expect(calls[0]).toContain("--dry-run");

      const refused = await client.callTool({ name: "upgrade", arguments: { dry_run: false } });
      expect(refused.isError).toBe(true);

      const confirmed = await client.callTool({ name: "upgrade", arguments: { dry_run: false, confirm: true } });
      expect(confirmed.isError).toBeFalsy();
      expect(calls[1]).toContain("upgrade");
      expect(calls[1]).not.toContain("--dry-run");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
