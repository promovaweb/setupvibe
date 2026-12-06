/**
 * systemd unit of the service (spec 0029): dry-run plan, install, missing
 * systemd, uninstall preserving the data and the idempotent uninstall. The
 * unit goes to a temporary directory; systemctl never runs for real.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import { parse } from "../core/cli/parser";
import type { Command, Context, Result } from "../core/cli/registry";
import { describeCmd, type Cmd, type Runner } from "../exec/runner";
import { serviceDeps } from "../commands/service";
import { renderUnit, UNIT_NAME } from "../service/systemd";

let home: string;
let unitDir: string;
let systemdRoot: string;
const saved = { home: process.env[HOME_VARIABLE], deps: { ...serviceDeps } };

/** Runner that records every command, runs file commands for real (without sudo) and answers systemctl. */
function fsRunner(answers: Record<string, string> = {}): Runner & { calls: Cmd[] } {
  const calls: Cmd[] = [];
  return {
    dryRun: false,
    calls,
    async exec(cmd) {
      calls.push(cmd);
      if (cmd.argv[0] === "systemctl") {
        const stdout = answers[cmd.argv.join(" ")];
        return { code: stdout === undefined || stdout === "inactive" ? (cmd.argv[1] === "is-active" || cmd.argv[1] === "is-enabled" ? 3 : 0) : 0, stdout: stdout ?? "", stderr: "" };
      }
      const proc = Bun.spawnSync(cmd.argv, { stdout: "pipe", stderr: "pipe" });
      return { code: proc.exitCode ?? 1, stdout: proc.stdout.toString(), stderr: proc.stderr.toString() };
    },
  };
}

function find(id: EditionId, path: string[]): Command {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    if (!c) throw new Error(`no command ${path.join(" ")} in ${id}`);
    return c;
  });
}

async function run(id: EditionId, path: string[], options: Record<string, string | boolean> = {}, json = false) {
  const out: string[] = [];
  const err: string[] = [];
  const ctx: Context = { args: [], options, json, path, stdout: (t) => out.push(t), stderr: (t) => err.push(t), interactive: false };
  const r = (await withEdition(id, () => find(id, path).run!(ctx))) as Result;
  return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, any>, text: typeof r.text === "function" ? r.text() : r.text };
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-sd-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  unitDir = join(home, "units");
  systemdRoot = join(home, "run-systemd-system");
  mkdirSync(unitDir);
  mkdirSync(systemdRoot);
  Object.assign(serviceDeps, { unitDir, systemdRoot, binary: () => "/usr/local/bin/setupvibe", user: () => "dev", sudoCheck: () => undefined,
    interfaces: () => ({ eth0: [{ address: "10.0.0.5", netmask: "255.255.255.0", family: "IPv4", mac: "00:00:00:00:00:01", internal: false, cidr: "10.0.0.5/24" }] }) });
});
afterEach(() => {
  Object.assign(serviceDeps, saved.deps);
  rmSync(home, { recursive: true, force: true });
  if (saved.home === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved.home;
});

describe("service unit", () => {
  // SPECSFY: SPEC-0029 AC-005 US-002 FR-003 NFR-004
  test("install --dry-run mostra a unit sem gravar", async () => {
    const runner = fsRunner();
    serviceDeps.runner = runner;
    const unit = renderUnit({ user: "dev", execStart: "/usr/local/bin/setupvibe linux service run" });
    for (const line of ["User=dev", "ExecStart=/usr/local/bin/setupvibe linux service run", "Restart=always", "RestartSec=5", "WantedBy=multi-user.target"]) expect(unit).toContain(line);

    const result = await run("linux", ["service", "install"], { "dry-run": true });
    expect(result.code).toBe(ExitCode.SUCCESS);
    expect(result.text).toContain(join(unitDir, UNIT_NAME));
    expect(result.text).toContain("User=dev");
    expect(result.text).toContain("ExecStart=/usr/local/bin/setupvibe linux service run");
    expect(result.text).toContain("sudo systemctl daemon-reload");
    expect(result.text).toContain("sudo systemctl enable --now setupvibe.service");
    expect(result.data.dryRun).toBe(true);
    expect(result.data.unit.path).toBe(join(unitDir, UNIT_NAME));
    expect(result.data.unit.content).toContain("RestartSec=5");
    expect((result.data.steps as Array<{ commands: string[] }>).flatMap((s) => s.commands).some((c) => c.startsWith("sudo "))).toBe(true);
    expect(readdirSync(unitDir)).toEqual([]);
    expect(runner.calls).toEqual([]);
    expect(JSON.parse(JSON.stringify({ ok: true, command: "setupvibe service install", data: result.data })).data.unit.content).toContain("User=dev");
  });

  // SPECSFY: SPEC-0029 AC-006 US-002 FR-003 NFR-003
  test("install --yes grava a unit e habilita", async () => {
    const runner = fsRunner();
    serviceDeps.runner = runner;
    serviceDeps.user = () => "ignored-on-server";
    const result = await run("server", ["service", "install"], { yes: true });
    expect(result.code).toBe(ExitCode.SUCCESS);
    const path = join(unitDir, UNIT_NAME);
    expect(statSync(path).mode & 0o777).toBe(0o644);
    const unit = readFileSync(path, "utf8");
    expect(unit).toContain("User=root");
    expect(unit).toContain("ExecStart=/usr/local/bin/setupvibe server service run");
    const described = runner.calls.map(describeCmd);
    expect(described).toContain("systemctl daemon-reload");
    expect(described).toContain("systemctl enable --now setupvibe.service");
    expect(described.indexOf("systemctl daemon-reload")).toBeLessThan(described.indexOf("systemctl enable --now setupvibe.service"));
    expect(result.text).toMatch(/http:\/\/[\d.]+:7373/);
    expect(readdirSync(unitDir)).toEqual([UNIT_NAME]);

    // Linux edition whose sudo asks for a password without a terminal.
    rmSync(path);
    serviceDeps.runner = undefined;
    serviceDeps.sudoCheck = () => "sudo asks for a password and there is no terminal to type it.";
    const blocked = await run("linux", ["service", "install"], { yes: true });
    expect(blocked.code).toBe(ExitCode.SUDO_PASSWORD);
    expect(readdirSync(unitDir)).toEqual([]);
  });

  // SPECSFY: SPEC-0029 AC-007 US-002 FR-003 FR-004
  test("sem systemd sai com 11 e macos não tem service", async () => {
    serviceDeps.runner = fsRunner();
    serviceDeps.systemdRoot = join(home, "absent");
    for (const sub of ["install", "uninstall"]) {
      const failed = await run("remote", ["service", sub], { yes: true }).then(() => undefined, (e: unknown) => e);
      expect(failed).toBeInstanceOf(AppError);
      expect((failed as AppError).code).toBe(ExitCode.UNSUPPORTED_SYSTEM);
      expect((failed as AppError).message).toContain("setupvibe remote service run");
    }
    const usage = withEdition("macos", () => {
      try {
        parse(root, ["service", "install"]);
        return undefined;
      } catch (e) {
        return e;
      }
    });
    expect(usage).toBeInstanceOf(AppError);
    expect((usage as AppError).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: SPEC-0029 AC-008 US-002 FR-004 NFR-003
  test("uninstall para, remove a unit e preserva service.db", async () => {
    const path = join(unitDir, UNIT_NAME);
    writeFileSync(path, renderUnit({ user: "root", execStart: "/usr/local/bin/setupvibe server service run" }));
    const data = join(home, ".setupvibe");
    mkdirSync(data, { recursive: true });
    writeFileSync(join(data, "service.db"), "samples");
    writeFileSync(join(data, "credentials.json"), "{}");
    const runner = fsRunner();
    serviceDeps.runner = runner;
    const result = await run("server", ["service", "uninstall"], { yes: true });
    expect(result.code).toBe(ExitCode.SUCCESS);
    const described = runner.calls.map(describeCmd);
    expect(described[0]).toBe("systemctl disable --now setupvibe.service");
    expect(described.at(-1)).toBe("systemctl daemon-reload");
    expect(existsSync(path)).toBe(false);
    expect(readFileSync(join(data, "service.db"), "utf8")).toBe("samples");
    expect(existsSync(join(data, "credentials.json"))).toBe(true);
    expect(result.text).toContain(join(data, "service.db"));
  });

  // SPECSFY: SPEC-0029 AC-022 US-002 FR-004 FR-005 NFR-003
  test("uninstall sem unit sai com 0 sem mudar nada", async () => {
    const runner = fsRunner();
    serviceDeps.runner = runner;
    const result = await run("linux", ["service", "uninstall"], { yes: true });
    expect(result.code).toBe(ExitCode.SUCCESS);
    expect(result.text.toLowerCase()).toContain("no unit");
    const changing = runner.calls.map(describeCmd).filter((c) => /disable|enable|daemon-reload|rm |mv /.test(c));
    expect(changing).toEqual([]);
    const status = await run("linux", ["service", "status"], {}, true);
    expect(status.data.unit.installed).toBe(false);
  });
});
