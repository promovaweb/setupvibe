/**
 * Machine package update tests (spec 0119, US-003, FR-003, NFR-001, NFR-003,
 * NFR-005, AC-008..AC-010).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import { addMachine, setMachineHostFingerprint, updateMachineState } from "../machines/store.ts";
import { listMachineRuns } from "../machines/runs.ts";
import {
  executeMachineUpdate,
  planMachineUpdate,
  UPDATE_PROBE_SCRIPT,
  UPDATE_SCRIPT,
} from "../machines/actions-update.ts";
import {
  blockRealProcesses,
  everything,
  FakeClock,
  fakeRunner,
  HOST_KEY_FP,
  setupFakeHome,
  trustInFile,
  type FakeHome,
} from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-upd-");
  unblock = blockRealProcesses();
});

afterEach(() => {
  unblock();
  fake.restore();
});

function add(name: string, address: string, opts: { tags?: string[]; updates?: number } = {}) {
  addMachine({ name, address, user: "deploy", tags: opts.tags ?? [] }, { home: fake.home });
  trustInFile(fake, address);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
  if (opts.updates !== undefined) {
    updateMachineState(name, { status: "up", updates: opts.updates }, "2026-12-29T11:00:00.000Z", { home: fake.home });
  }
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return { args, options, json: true, path: ["machines", "update"], stdout: () => {}, stderr: () => {}, interactive };
}

describe("machines update (AC-008, AC-009, AC-010)", () => {
  // SPECSFY: SPEC-0119 US-003 FR-003 NFR-003 AC-008
  test("AC-008: plan shows system, pending updates and sudo, script uses noninteractive upgrade with confold and lock timeout, refuses this machine", async () => {
    add("web-1", "203.0.113.10", { tags: ["prod"], updates: 7 });
    add("local-1", "192.0.2.99", { tags: ["prod"], updates: 2 });
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === UPDATE_PROBE_SCRIPT) {
          return { code: 0, stdout: "SV:os_id=debian\nSV:os_version=13\nSV:os_name=Debian 13\nSV_SUDO=nopasswd\nSV:END\n", stderr: "" };
        }
        return { code: 0, stdout: "SV:upgraded=7\nSV:reboot_required=no\nSV:END\n", stderr: "" };
      },
    });
    const deps = {
      run,
      home: fake.home,
      clock: new FakeClock(),
      localAddresses: () => ["192.0.2.99"],
    };

    const plan = await planMachineUpdate(["web-1", "local-1"], deps);
    expect(plan.machines[0]).toMatchObject({ machine: "web-1", action: "update", pendingUpdates: 7, sudo: "nopasswd" });
    expect(plan.machines[1]).toMatchObject({ machine: "local-1", action: "refuse", reason: "self-machine" });
    expect(plan.machines[1]!.hint).toContain("update");

    // Script contract: noninteractive, force-confold, lock timeout 600, no dist-upgrade or autoremove
    expect(UPDATE_SCRIPT).toContain("DEBIAN_FRONTEND=noninteractive");
    expect(UPDATE_SCRIPT).toContain("Dpkg::Options::=--force-confold");
    expect(UPDATE_SCRIPT).toContain("DPkg::Lock::Timeout=600");
    expect(UPDATE_SCRIPT).toContain("apt-get");
    expect(UPDATE_SCRIPT).not.toMatch(/dist-upgrade|full-upgrade|autoremove|apt-get.*remove/);

    // Command without --yes does not run updates
    const updateCmd = createMachinesActionCommands(deps).find((c) => c.name === "update")!;
    const preview = await updateCmd.run!(ctxOf([], { tag: "prod" }));
    expect((preview.data as any).applied).toBe(false);
    expect(sshCalls.filter((c) => c.req.stdin !== UPDATE_PROBE_SCRIPT)).toHaveLength(0);
  });

  // SPECSFY: SPEC-0119 US-003 FR-003 NFR-001 AC-009
  test("AC-009: uses root or sudo -n, reads sudo password only in hidden terminal prompt, never leaks it", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const sudoPass = "SecretSudo_Update_771";
    const { run, calls } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === UPDATE_PROBE_SCRIPT) {
          return {
            code: 0,
            stdout: `SV:os_id=ubuntu\nSV:os_version=24.04\nSV:os_name=Ubuntu 24.04\nSV_SUDO=${call.address === "203.0.113.10" ? "password" : "root"}\nSV:END\n`,
            stderr: "",
          };
        }
        return { code: 0, stdout: "SV:upgraded=3\nSV:reboot_required=no\nSV:END\n", stderr: "" };
      },
    });
    const deps = {
      run,
      home: fake.home,
      clock: new FakeClock(),
      interactive: true,
      promptSecret: async () => sudoPass,
      localAddresses: () => [],
    };

    const updateCmd = createMachinesActionCommands(deps).find((c) => c.name === "update")!;
    const res = await updateCmd.run!(ctxOf(["web-1", "web-2"], { yes: true }, true));
    expect(res.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);

    for (const c of calls) {
      expect(everything(c.argv, c.env ?? {})).not.toContain(sudoPass);
    }
    const runs = listMachineRuns({}, { home: fake.home });
    expect(everything(res, runs)).not.toContain(sudoPass);
  });

  // SPECSFY: SPEC-0119 US-003 FR-003 NFR-001 AC-009
  test("AC-009: outside a terminal, password-sudo machine is refused with CLI command while others proceed", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const { run } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === UPDATE_PROBE_SCRIPT) {
          return {
            code: 0,
            stdout: `SV:os_id=debian\nSV:os_version=13\nSV:os_name=Debian 13\nSV_SUDO=${call.address === "203.0.113.10" ? "password" : "nopasswd"}\nSV:END\n`,
            stderr: "",
          };
        }
        return { code: 0, stdout: "SV:upgraded=2\nSV:reboot_required=no\nSV:END\n", stderr: "" };
      },
    });
    const deps = { run, home: fake.home, clock: new FakeClock(), interactive: false, localAddresses: () => [] };
    const plan = await planMachineUpdate(["web-1", "web-2"], deps);
    expect(plan.machines[0]!.action).toBe("refuse");
    expect(plan.machines[0]!.reason).toBe("sudo");
    expect(plan.machines[0]!.hint).toContain("machines update web-1");
    expect(plan.machines[1]!.action).toBe("update");

    const results = await executeMachineUpdate(plan, {}, deps);
    expect(results[0]!.state).toBe("refused");
    expect(results[1]!.state).toBe("ok");
  });

  // SPECSFY: SPEC-0119 US-003 FR-003 NFR-005 AC-010
  test("AC-010: refuses Arch with terminal hint, reports reboot-required pointing to machines reboot, and reports apt-busy", async () => {
    add("arch-1", "203.0.113.10");
    add("deb-1", "203.0.113.11");
    add("busy-1", "203.0.113.12");
    const { run } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === UPDATE_PROBE_SCRIPT) {
          if (call.address === "203.0.113.10") {
            return { code: 0, stdout: "SV:os_id=arch\nSV:os_name=Arch Linux\nSV_SUDO=nopasswd\nSV:END\n", stderr: "" };
          }
          return { code: 0, stdout: "SV:os_id=debian\nSV:os_version=13\nSV:os_name=Debian 13\nSV_SUDO=nopasswd\nSV:END\n", stderr: "" };
        }
        if (call.address === "203.0.113.11") {
          return { code: 0, stdout: "SV:upgraded=4\nSV:reboot_required=yes\nSV:END\n", stderr: "" };
        }
        return { code: 100, stdout: "", stderr: "E: Could not get lock /var/lib/dpkg/lock-frontend. Unable to acquire the dpkg frontend lock" };
      },
    });
    const deps = { run, home: fake.home, clock: new FakeClock(), localAddresses: () => [] };
    const plan = await planMachineUpdate(["arch-1", "deb-1", "busy-1"], deps);
    expect(plan.machines[0]!.action).toBe("refuse");
    expect(plan.machines[0]!.reason).toBe("unsupported-system");
    expect(plan.machines[0]!.hint).toContain("machines ssh arch-1");

    const results = await executeMachineUpdate(plan, {}, deps);
    expect(results[0]!.state).toBe("refused");
    expect(results[1]!.state).toBe("ok");
    expect(results[1]!.rebootRequired).toBe(true);
    expect(results[1]!.hint).toContain("machines reboot deb-1");
    expect(results[2]!.state).toBe("failed");
    expect(results[2]!.reason).toBe("apt-busy");
  });
});
