/**
 * `service` commands (spec 0029): address from options and settings,
 * `--service`, status in JSON, access URLs and the command contract of each
 * edition.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { EDITIONS, withEdition, type EditionId } from "../core/app/edition";
import { convertValue } from "../core/config/settings";
import { root } from "../core/cli/commands";
import { renderHelp } from "../core/cli/help";
import { generateOpenCli } from "../core/cli/opencli";
import { skillText } from "../core/skill/index";
import type { Command, Context, Result } from "../core/cli/registry";
import { dryRunner } from "../exec/runner";
import { rewriteServiceOption } from "../core/run";
import { SERVICE_EDITIONS, serviceDeps } from "../commands/service";
import { openServiceDb } from "../service/db";
import { latestServiceSchema } from "../../migrations/service/index";
import { renderUnit, UNIT_NAME } from "../service/systemd";
import type { ServiceOptions } from "../service/server";

let home: string;
const saved = { home: process.env[HOME_VARIABLE], deps: { ...serviceDeps } };

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function run(id: EditionId, path: string[], options: Record<string, string | boolean> = {}, json = false) {
  const ctx: Context = { args: [], options, json, path, stdout: () => {}, stderr: () => {}, interactive: false };
  const r = (await withEdition(id, () => find(id, path)!.run!(ctx))) as Result;
  return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, any>, text: typeof r.text === "function" ? r.text() : r.text };
}

const settings = (values: Record<string, unknown>) => {
  mkdirSync(join(home, ".setupvibe"), { recursive: true });
  writeFileSync(join(home, ".setupvibe", "settings.json"), JSON.stringify(values));
};

const iface = (address: string, internal = false) => ({ address, netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:01", internal, cidr: `${address}/24` });

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-cmd-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  serviceDeps.unitDir = join(home, "units");
  serviceDeps.systemdRoot = home;
  mkdirSync(serviceDeps.unitDir);
});
afterEach(() => {
  Object.assign(serviceDeps, saved.deps);
  rmSync(home, { recursive: true, force: true });
  if (saved.home === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved.home;
});

describe("service commands", () => {
  // SPECSFY: SPEC-0029 AC-002 US-001 FR-001 FR-002 NFR-004
  test("--port vence service.port e --service equivale a service run", async () => {
    settings({ service: { host: "127.0.0.1", port: 8181 } });
    const started: ServiceOptions[] = [];
    serviceDeps.startService = async (options: ServiceOptions = {}) => {
      started.push(options);
      return { host: options.host!, port: options.port!, url: "", stop: async () => {}, done: Promise.resolve() } as never;
    };
    await run("linux", ["service", "run"], { port: "8282" });
    expect(started[0]).toMatchObject({ host: "127.0.0.1", port: 8282 });

    expect(rewriteServiceOption(["--service"], "linux")).toEqual(["service", "run"]);
    expect(rewriteServiceOption(["--service", "--json"], "server")).toEqual(["service", "run", "--json"]);
    expect(rewriteServiceOption(["--service"], "macos")).toEqual(["--service"]);
    const argv = rewriteServiceOption(["--service"], "linux");
    await run("linux", argv, {});
    expect(started[1]).toMatchObject({ host: "127.0.0.1", port: 8181 });

    const invalid = (() => {
      try {
        convertValue("service.port", "70000");
      } catch (e) {
        return e;
      }
    })();
    expect(invalid).toBeInstanceOf(AppError);
    expect((invalid as AppError).code).toBe(ExitCode.CONFIG);
    expect((invalid as AppError).message).toMatch(/1 to 65535/);
    expect(() => convertValue("service.directories", "srv/app")).toThrow(/absolute/);
    expect(convertValue("service.directories", "/srv/app,/var/www")).toBe("/srv/app,/var/www");

    settings({ service: { port: 0 } });
    const bad = await run("linux", ["service", "run"]).then(() => undefined, (e: unknown) => e);
    expect((bad as AppError).code).toBe(ExitCode.CONFIG);
  });

  // SPECSFY: SPEC-0029 AC-009 US-002 FR-005 FR-011
  test("status --json reúne unit, endereço, fontes e banco", async () => {
    writeFileSync(join(serviceDeps.unitDir, UNIT_NAME), renderUnit({ user: "root", execStart: "/usr/local/bin/setupvibe server service run" }));
    const db = openServiceDb();
    const now = Math.floor(Date.now() / 1000);
    db.query("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, 1, 0, 0, 0, 1, 1, 0, 0, 1)").run(now - 20);
    db.query("INSERT INTO collector_events (ts, source, status, message) VALUES (?, 'system', 'ok', 'System readings are available.')").run(now - 600);
    db.query("INSERT INTO collector_events (ts, source, status, message) VALUES (?, 'docker', 'unavailable', 'connect ENOENT /var/run/docker.sock')").run(now - 600);
    db.close();
    serviceDeps.runner = dryRunner({
      "systemctl is-active setupvibe.service": { stdout: "active\n" },
      "systemctl is-enabled setupvibe.service": { stdout: "enabled\n" },
      "systemctl show -p MainPID --value setupvibe.service": { stdout: "4242\n" },
    });
    const result = await run("server", ["service", "status"], {}, true);
    expect(result.code).toBe(ExitCode.SUCCESS);
    expect(result.data.unit).toMatchObject({ installed: true, active: true, enabled: true, pid: 4242 });
    expect(result.data.address).toEqual({ host: "0.0.0.0", port: 7373 });
    expect(Date.parse(result.data.lastCollectionAt)).toBe((now - 20) * 1000);
    expect(result.data.schemaVersion).toBe(latestServiceSchema());
    expect(result.data.sources.system.status).toBe("ok");
    expect(result.data.sources.docker).toMatchObject({ status: "unavailable" });
    expect(result.data.sources.docker.message).toContain("docker.sock");
    expect(result.data.database.path).toBe(join(home, ".setupvibe", "service.db"));
    expect(result.data.database.sizeBytes).toBeGreaterThan(0);
    expect(result.data.database.tables.samples).toBe(1);
    expect(result.text).toContain("active");
  });

  // SPECSFY: SPEC-0029 AC-010 US-002 FR-005 NFR-002
  test("url lista uma URL por interface útil", async () => {
    serviceDeps.interfaces = () => ({
      eth0: [iface("10.0.0.5")],
      tailscale0: [iface("100.64.0.9")],
      lo: [iface("127.0.0.1", true)],
      docker0: [iface("172.17.0.1")],
      "br-1a2b": [iface("172.18.0.1")],
      veth9: [iface("169.254.1.1")],
    });
    const result = await run("server", ["service", "url"]);
    expect(result.text).toContain("http://10.0.0.5:7373");
    expect(result.text).toMatch(/http:\/\/100\.64\.0\.9:7373.*Tailscale/);
    for (const hidden of ["0.0.0.0", "127.0.0.1", "172.17.0.1", "172.18.0.1", "169.254.1.1"]) expect(result.text).not.toContain(hidden);
    expect(result.data.urls).toEqual([
      { url: "http://10.0.0.5:7373", interface: "eth0", tailscale: false },
      { url: "http://100.64.0.9:7373", interface: "tailscale0", tailscale: true },
    ]);
    expect(JSON.stringify(result.data)).not.toMatch(/key|hash|password/i);

    settings({ service: { host: "127.0.0.1", port: 9000 } });
    expect((await run("server", ["service", "url"])).data.urls).toEqual([{ url: "http://127.0.0.1:9000", interface: "lo", tailscale: false }]);
  });

  // SPECSFY: SPEC-0029 AC-021 US-002 FR-003 FR-005 NFR-004
  // SPECSFY: SPEC-0039 AC-011 FR-007
  test("service existe só em remote, server, linux e omarchy", async () => {
    expect([...SERVICE_EDITIONS].sort()).toEqual(["linux", "omarchy", "remote", "server"]);
    for (const id of EDITIONS) {
      const service = find(id, ["service"]);
      const rootOptions = withEdition(id, () => (root.options ?? []).map((o) => o.name));
      if (SERVICE_EDITIONS.includes(id)) {
        expect(service?.subcommands?.map((s) => s.name)).toEqual(["run", "install", "uninstall", "status", "url", "openapi", "reset-pin", "mcp-url", "api-key", "settings"]);
        expect(rootOptions).toContain("--service");
        const help = withEdition(id, () => renderHelp(root, ["service", "install"], find(id, ["service", "install"])!));
        expect(help).toContain("--dry-run");
        expect(help).toContain("--yes");
        expect(help).toContain("UNSUPPORTED_SYSTEM");
        expect(help).toContain("SUDO_PASSWORD");
        const runHelp = withEdition(id, () => renderHelp(root, ["service", "run"], find(id, ["service", "run"])!));
        for (const word of ["--host", "--port", "LOCKED", "NETWORK_OR_API", "CONFIG"]) expect(runHelp).toContain(word);
        const opencli = JSON.stringify(withEdition(id, () => generateOpenCli(root)));
        expect(opencli).toContain("\"service\"");
        expect(opencli).toContain("--service");
        const skill = withEdition(id, () => skillText(root, "cli"));
        for (const sub of ["service run", "service install", "service uninstall", "service status", "service url"]) expect(skill).toContain(sub);
      } else {
        expect(service).toBeUndefined();
        expect(rootOptions).not.toContain("--service");
      }
    }
    const list = await run("linux", ["config", "list"], {}, true);
    expect(list.data.values["service.host"]).toBe("0.0.0.0");
    expect(list.data.values["service.port"]).toBe(7373);
    expect(list.data.values["service.directories"]).toBe("");
  });
});
