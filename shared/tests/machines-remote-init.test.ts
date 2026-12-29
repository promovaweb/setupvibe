/**
 * Remote SetupVibe init tests (spec 0119, US-005, FR-005, NFR-001, NFR-003,
 * NFR-005, AC-014..AC-016).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import { INSTALL_SH_URL } from "../repo.ts";
import { addMachine, setMachineHostFingerprint } from "../machines/store.ts";
import { listMachineRuns } from "../machines/runs.ts";
import {
  executeMachineRemoteInit,
  planMachineRemoteInit,
  REMOTE_INIT_PROBE_SCRIPT,
} from "../machines/actions-remote-init.ts";
import {
  blockRealProcesses,
  everything,
  FakeClock,
  fakeRunner,
  HOST_KEY_B64,
  HOST_KEY_FP,
  setupFakeHome,
  trustInFile,
  type FakeHome,
} from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;
let pubKeyFile: string;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-ri-");
  unblock = blockRealProcesses();
  pubKeyFile = join(fake.home, ".ssh", "id_ed25519.pub");
  writeFileSync(pubKeyFile, `ssh-ed25519 ${HOST_KEY_B64} dev@staycloud\n`, { mode: 0o644 });
});

afterEach(() => {
  unblock();
  fake.restore();
});

function add(name: string, address: string) {
  addMachine({ name, address, user: "root" }, { home: fake.home });
  trustInFile(fake, address);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return { args, options, json: true, path: ["machines", "remote-init"], stdout: () => {}, stderr: () => {}, interactive };
}

describe("machines remote-init (AC-014, AC-015, AC-016)", () => {
  // SPECSFY: SPEC-0119 US-005 FR-005 NFR-003 AC-014
  test("AC-014: plan previews system, sudo, user and key; execution downloads v2 install.sh, uses 0600 temp key file cleaned on trap, returns clean data and records run", async () => {
    add("web-1", "203.0.113.10");
    const remoteJson = JSON.stringify({
      ok: true,
      command: "setupvibe remote init",
      data: { user: "dev", home: "/home/dev", system: "debian", ssh: { state: "active" } },
    });
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === REMOTE_INIT_PROBE_SCRIPT) {
          return { code: 0, stdout: "SV:os_id=debian\nSV:os_version=13\nSV:os_name=Debian 13\nSV_SUDO=root\nSV:curl=yes\nSV:setupvibe_version=\nSV:END\n", stderr: "" };
        }
        return { code: 0, stdout: `SV:JSON_BEGIN\n${remoteJson}\nSV:JSON_END\nSV:END\n`, stderr: "" };
      },
    });
    const deps = { run, home: fake.home, clock: new FakeClock() };
    const plan = await planMachineRemoteInit("web-1", { user: "dev", sshKeyPath: pubKeyFile, nopasswd: true }, deps);
    expect(plan.action).toBe("install");
    expect(plan.user).toBe("dev");
    expect(plan.sudo).toBe("root");
    expect(plan.steps.length).toBeGreaterThan(0);

    const result = await executeMachineRemoteInit(plan, {}, deps);
    expect(result.state).toBe("ok");
    expect((result.remoteData as any)?.user).toBe("dev");
    expect(result.next).toContain("machines tailscale install web-1");

    const execCall = sshCalls.find((c) => c.req.stdin !== REMOTE_INIT_PROBE_SCRIPT)!;
    expect(execCall.req.stdin).toContain(INSTALL_SH_URL);
    expect(execCall.req.stdin).toContain("chmod 600");
    expect(execCall.req.stdin).toContain("trap 'rm -f");
    expect(execCall.req.stdin).toContain("remote init");
    expect(execCall.req.stdin).toContain("--nopasswd");
    expect(execCall.req.stdin).toContain("--yes");
    expect(execCall.req.stdin).toContain("--non-interactive");
    expect(execCall.req.argv.join(" ")).not.toContain(HOST_KEY_B64);

    const runs = listMachineRuns({ machine: "web-1" }, { home: fake.home });
    expect(runs).toHaveLength(1);
    expect(runs[0]!.action).toBe("remote-init");
  });

  // SPECSFY: SPEC-0119 US-005 FR-005 NFR-001 AC-015
  test("AC-015: --password-stdin reads account password in hidden prompt, sends only on stdin after sudo password, and never leaks either secret", async () => {
    add("web-1", "203.0.113.10");
    const sudoPass = "SudoSecret_RI_551";
    const acctPass = "AcctSecret_RI_662";
    const prompts: string[] = [];
    const { run, calls } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === REMOTE_INIT_PROBE_SCRIPT) {
          return { code: 0, stdout: "SV:os_id=ubuntu\nSV:os_version=24.04\nSV:os_name=Ubuntu 24.04\nSV_SUDO=password\nSV:curl=yes\nSV:setupvibe_version=\nSV:END\n", stderr: "" };
        }
        return { code: 0, stdout: `SV:JSON_BEGIN\n{"ok":true,"data":{"user":"dev"}}\nSV:JSON_END\nSV:END\n`, stderr: "" };
      },
    });
    const deps = {
      run,
      home: fake.home,
      clock: new FakeClock(),
      interactive: true,
      promptSecret: async (label: string) => {
        prompts.push(label);
        return /sudo/i.test(label) ? sudoPass : acctPass;
      },
    };
    const riCmd = createMachinesActionCommands(deps).find((c) => c.name === "remote-init")!;
    const res = await riCmd.run!(ctxOf(["web-1"], { user: "dev", "ssh-key": pubKeyFile, "password-stdin": true, yes: true }, true));
    expect(res.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(prompts.length).toBe(2);

    const execCall = calls.find((c) => c.stdin && c.stdin !== REMOTE_INIT_PROBE_SCRIPT)!;
    expect(execCall.stdin!.indexOf(sudoPass)).toBeLessThan(execCall.stdin!.indexOf(acctPass));
    for (const c of calls) {
      expect(everything(c.argv, c.env ?? {})).not.toContain(sudoPass);
      expect(everything(c.argv, c.env ?? {})).not.toContain(acctPass);
    }
    const runs = listMachineRuns({ machine: "web-1" }, { home: fake.home });
    expect(everything(res, runs)).not.toContain(sudoPass);
    expect(everything(res, runs)).not.toContain(acctPass);
  });

  // SPECSFY: SPEC-0119 US-005 FR-005 NFR-005 AC-016
  test("AC-016: refuses non-Debian/Ubuntu, refuses already installed without --reinstall, and has no Tailscale authkey option", async () => {
    add("arch-1", "203.0.113.10");
    add("deb-1", "203.0.113.11");
    const { run } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.address === "203.0.113.10") {
          return { code: 0, stdout: "SV:os_id=arch\nSV:os_name=Arch Linux\nSV_SUDO=root\nSV:curl=yes\nSV:setupvibe_version=\nSV:END\n", stderr: "" };
        }
        return { code: 0, stdout: "SV:os_id=debian\nSV:os_version=13\nSV:os_name=Debian 13\nSV_SUDO=root\nSV:curl=yes\nSV:setupvibe_version=setupvibe 2.0.0-dev.40\nSV:END\n", stderr: "" };
      },
    });
    const deps = { run, home: fake.home, clock: new FakeClock() };

    const archPlan = await planMachineRemoteInit("arch-1", { user: "dev", sshKeyPath: pubKeyFile, nopasswd: true }, deps);
    expect(archPlan.action).toBe("refuse");
    expect(archPlan.reason).toBe("unsupported-system");

    const installedPlan = await planMachineRemoteInit("deb-1", { user: "dev", sshKeyPath: pubKeyFile, nopasswd: true }, deps);
    expect(installedPlan.action).toBe("refuse");
    expect(installedPlan.reason).toBe("already-installed");
    expect(installedPlan.installedVersion).toContain("2.0.0-dev.40");
    expect(installedPlan.hint).toContain("--reinstall");

    const reinstallPlan = await planMachineRemoteInit("deb-1", { user: "dev", sshKeyPath: pubKeyFile, nopasswd: true, reinstall: true }, deps);
    expect(reinstallPlan.action).toBe("install");

    // Command definition must NOT have any tailscale authkey option
    const riCmd = createMachinesActionCommands(deps).find((c) => c.name === "remote-init")!;
    const optNames = (riCmd.options ?? []).map((o) => o.name);
    expect(optNames.some((n) => /tailscale|authkey/i.test(n))).toBe(false);

    // --password-stdin outside a terminal is refused
    let nonTtyErr: unknown;
    try {
      await riCmd.run!(ctxOf(["deb-1"], { user: "dev", "password-stdin": true, yes: true }, false));
    } catch (e) {
      nonTtyErr = e;
    }
    expect(nonTtyErr).toBeInstanceOf(AppError);
    expect((nonTtyErr as AppError).code).toBe(ExitCode.USAGE);
  });
});
