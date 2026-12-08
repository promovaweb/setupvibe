/**
 * Spec 0043, FR-001: the address in use. A service started with --host or
 * --port other than the settings records where it listens in service.lock
 * (PID on the first line, then host and port), and `service status`,
 * `service url` and `service mcp-url --rotate` read it from there. Without a
 * live service, the settings address counts and the output says so.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { serviceDeps } from "../commands/service";
import { serviceLockPath, startService, runningServiceAddress } from "../service/server";
import { freePort } from "./fixtures/service-api";

let home: string;
const saved = { home: process.env[HOME_VARIABLE], deps: { ...serviceDeps } };

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function run(id: EditionId, path: string[], options: Record<string, string | boolean> = {}) {
  const ctx: Context = { args: [], options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false };
  const r = (await withEdition(id, () => find(id, path)!.run!(ctx))) as Result;
  return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, any>, text: typeof r.text === "function" ? r.text() : r.text };
}

const iface = (address: string) => ({ address, netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:01", internal: false, cidr: `${address}/24` });

/** A live owner (this test process) listening on the given address. */
const liveLock = (host: string, port: number, pid = process.pid) => writeFileSync(serviceLockPath(), `${pid}\n${host}\n${port}\n`);

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-addr-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  mkdirSync(join(home, ".setupvibe"), { recursive: true });
  writeFileSync(join(home, ".setupvibe", "settings.json"), JSON.stringify({ service: { host: "0.0.0.0", port: 7373 } }));
  serviceDeps.unitDir = join(home, "units");
  serviceDeps.systemdRoot = home;
  mkdirSync(serviceDeps.unitDir);
  serviceDeps.interfaces = () => ({ eth0: [iface("10.0.0.5")], tailscale0: [iface("100.64.0.9")] });
});
afterEach(() => {
  Object.assign(serviceDeps, saved.deps);
  rmSync(home, { recursive: true, force: true });
  if (saved.home === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved.home;
});

describe("SPEC-0043 FR-001: the address in use", () => {
  // SPECSFY: SPEC-0043 AC-001 US-001 FR-001 NFR-001
  test("AC-001: with the service on another port, status and url show the address it listens on", async () => {
    liveLock("0.0.0.0", 7642);
    const status = await run("linux", ["service", "status"]);
    expect(status.data.address).toEqual({ host: "0.0.0.0", port: 7642 });
    expect(status.data.addressSource).toBe("running");
    expect(status.text).toContain("0.0.0.0:7642");
    expect(status.text).not.toContain("7373");
    const url = await run("linux", ["service", "url"]);
    expect(url.data.addressSource).toBe("running");
    expect(url.data.urls.map((u: { url: string }) => u.url)).toEqual(["http://10.0.0.5:7642", "http://100.64.0.9:7642"]);
  });

  // SPECSFY: SPEC-0043 AC-002 US-001 FR-001 NFR-001
  test("AC-002: without a live service the settings address counts and the output says so", async () => {
    // No lock, then a lock left by a dead process: both mean "not running".
    let status = await run("linux", ["service", "status"]);
    expect(status.data.address).toEqual({ host: "0.0.0.0", port: 7373 });
    expect(status.data.addressSource).toBe("settings");
    expect(status.text).toMatch(/0\.0\.0\.0:7373 .*settings/);
    liveLock("0.0.0.0", 7642, 2 ** 22 + 12345);
    status = await run("linux", ["service", "status"]);
    expect(status.data).toMatchObject({ address: { port: 7373 }, addressSource: "settings", running: null });
    const url = await run("linux", ["service", "url"]);
    expect(url.data.addressSource).toBe("settings");
    expect(url.text).toContain("settings");
    expect(runningServiceAddress()).toBeUndefined();
  });

  // SPECSFY: SPEC-0043 AC-002 US-001 FR-001 NFR-001
  test("AC-002: a live service from an older version, with only the PID in service.lock, is told to restart, not called stopped", async () => {
    writeFileSync(serviceLockPath(), `${process.pid}\n`);
    const status = await run("linux", ["service", "status"]);
    expect(status.data).toMatchObject({ address: { port: 7373 }, addressSource: "settings", running: { pid: process.pid } });
    expect(status.text).toContain("restart the service to record the address in use");
    expect(status.text).not.toContain("the service is not running");
    const url = await run("linux", ["service", "url"]);
    expect(url.text).toContain("restart it to show the one in use");
    expect(url.text).not.toContain("the service is not running");
  });

  // SPECSFY: SPEC-0043 AC-003 US-001 FR-001
  test("AC-003: a real service on --port writes the address to service.lock and mcp-url --rotate builds the URL on it", async () => {
    const handle = await startService({ host: "127.0.0.1", port: freePort(), collector: false, auth: false, api: false, mcp: false, handleSignals: false });
    try {
      const lines = readFileSync(serviceLockPath(), "utf8").trim().split("\n");
      expect(lines).toEqual([String(process.pid), "127.0.0.1", String(handle.port)]);
      expect(runningServiceAddress()).toEqual({ pid: process.pid, host: "127.0.0.1", port: handle.port });
      const rotated = await run("linux", ["service", "mcp-url"], { rotate: true });
      expect(rotated.code).toBe(ExitCode.SUCCESS);
      expect(String(rotated.data.url)).toStartWith(`http://127.0.0.1:${handle.port}/mcp/`);
    } finally {
      await handle.stop();
    }
    expect(runningServiceAddress()).toBeUndefined();
  });
});
