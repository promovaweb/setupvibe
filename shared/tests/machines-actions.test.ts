/**
 * Machine SSH terminal, batch command run, progress/cancel and test isolation
 * tests (spec 0119, US-001, US-002, US-007, AC-001, AC-002, AC-004..AC-006,
 * AC-022, AC-033).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import { addMachine, setMachineHostFingerprint } from "../machines/store.ts";
import { listMachineRuns } from "../machines/runs.ts";
import { SUDO_PROBE_SCRIPT } from "../machines/sudo.ts";
import {
  cleanAndLimitOutput,
  executeMachineRun,
  openMachineTerminal,
  planMachineRun,
  RUN_DEFAULT_TIMEOUT_SEC,
  RUN_MAX_OUTPUT_BYTES,
} from "../machines/actions.ts";
import {
  blockRealProcesses,
  everything,
  FakeClock,
  fakeRunner,
  flush,
  HOST_KEY_FP,
  OTHER_KEY_B64,
  setupFakeHome,
  trustInFile,
  type FakeHome,
} from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-act-");
  unblock = blockRealProcesses();
});

afterEach(() => {
  unblock();
  fake.restore();
});

function add(name: string, address: string, opts: { tags?: string[]; trusted?: boolean; keyB64?: string } = {}) {
  addMachine({ name, address, user: "deploy", tags: opts.tags ?? [] }, { home: fake.home });
  if (opts.trusted !== false) {
    trustInFile(fake, address, 22, opts.keyB64);
    setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
  }
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return { args, options, json: true, path: ["machines"], stdout: () => {}, stderr: () => {}, interactive };
}

function cmdOf(name: string, deps: Record<string, unknown>) {
  return createMachinesActionCommands(deps as never).find((c) => c.name === name)!;
}

describe("machines ssh (AC-001, AC-002)", () => {
  // SPECSFY: SPEC-0119 US-001 FR-001 NFR-003 AC-001
  test("AC-001: opens interactive ssh with resolveTarget argv and -t, never reading server password", async () => {
    add("web-1", "203.0.113.10");
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: () => ({ code: 0, stdout: "", stderr: "" }),
    });
    const res = await openMachineTerminal("web-1", {}, { run, home: fake.home, interactive: true, clock: new FakeClock() });
    expect(res.code).toBe(0);
    expect(sshCalls).toHaveLength(1);
    const argv = sshCalls[0]!.req.argv;
    expect(argv[0]).toBe("ssh");
    expect(argv).toContain("-t");
    expect(argv).toContain("StrictHostKeyChecking=yes");
    expect(argv).not.toContain("BatchMode=yes");
    expect(argv.indexOf("-t")).toBeLessThan(argv.indexOf("--"));
    expect(sshCalls[0]!.req.interactive).toBe(true);
    expect(sshCalls[0]!.req.stdin).toBeUndefined();
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 NFR-003 AC-001
  test("AC-001: propagates remote exit code and maps 255 to connection message with reasonHint", async () => {
    add("web-1", "203.0.113.10");
    const r1 = fakeRunner(fake, { ssh: () => ({ code: 42, stdout: "", stderr: "" }) });
    const out1 = await openMachineTerminal("web-1", {}, { run: r1.run, home: fake.home, interactive: true, clock: new FakeClock() });
    expect(out1.code).toBe(42);

    const r2 = fakeRunner(fake, { ssh: () => ({ code: 255, stdout: "", stderr: "ssh: connect to host 203.0.113.10 port 22: Connection refused" }) });
    const out2 = await openMachineTerminal("web-1", {}, { run: r2.run, home: fake.home, interactive: true, clock: new FakeClock() });
    expect(out2.code).toBe(255);
    expect(out2.hint).toBeTruthy();
    expect(out2.message).toMatch(/connect|unreachable/i);
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 NFR-005 AC-002
  test("AC-002: refuses unknown host identity with exit 2 and points to machines trust", async () => {
    add("web-1", "203.0.113.10", { trusted: false });
    const { run, sshCalls } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: "", stderr: "" }) });
    let caught: unknown;
    try {
      await openMachineTerminal("web-1", {}, { run, home: fake.home, interactive: true });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect((caught as AppError).message).toContain("machines trust web-1");
    expect(sshCalls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 NFR-005 AC-002
  test("AC-002: refuses changed host identity with reason identity-changed", async () => {
    add("web-1", "203.0.113.10", { keyB64: OTHER_KEY_B64 });
    const { run, sshCalls } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: "", stderr: "" }) });
    let caught: unknown;
    try {
      await openMachineTerminal("web-1", {}, { run, home: fake.home, interactive: true });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect((caught as AppError).details?.reason).toBe("identity-changed");
    expect(sshCalls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 NFR-005 AC-002
  test("AC-002: refuses non-interactive terminal with exit 2 and shows the CLI command", async () => {
    add("web-1", "203.0.113.10");
    const { run, sshCalls } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: "", stderr: "" }) });
    let caught: unknown;
    try {
      await openMachineTerminal("web-1", {}, { run, home: fake.home, interactive: false });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect((caught as AppError).message).toContain("machines ssh web-1");
    expect(sshCalls).toHaveLength(0);
  });
});

describe("machines run (AC-004, AC-005, AC-006, AC-022, AC-033)", () => {
  // SPECSFY: SPEC-0119 US-002 FR-002 FR-008 NFR-003 AC-004
  test("AC-004: requires -- separator, previews plan without --yes, and runs via sh -s stdin with BatchMode=yes when confirmed", async () => {
    add("web-1", "203.0.113.10", { tags: ["web"] });
    add("web-2", "203.0.113.11", { tags: ["web"] });
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: (call) => ({ code: 0, stdout: `ok from ${call.address}\n`, stderr: "" }),
    });
    const deps = { run, home: fake.home, clock: new FakeClock() };
    const runCmd = cmdOf("run", deps);

    // Missing -- separator must fail with USAGE
    let missingSep: unknown;
    try {
      await runCmd.run!(ctxOf(["web-1", "df", "-h"], { yes: true }));
    } catch (e) {
      missingSep = e;
    }
    expect(missingSep).toBeInstanceOf(AppError);
    expect((missingSep as AppError).code).toBe(ExitCode.USAGE);
    expect(sshCalls).toHaveLength(0);

    // Without --yes shows plan and runs nothing
    const preview = await runCmd.run!(ctxOf(["web-1", "web-2", "--", "df", "-h"], {}));
    expect((preview.data as any).applied).toBe(false);
    expect((preview.data as any).plan.command).toBe("df -h");
    expect((preview.data as any).plan.machines.map((m: any) => m.machine)).toEqual(["web-1", "web-2"]);
    expect(sshCalls).toHaveLength(0);

    // With --yes executes via sh -s stdin with BatchMode=yes
    const applied = await runCmd.run!(ctxOf(["--", "df", "-h"], { tag: "web", yes: true }));
    expect(applied.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect((applied.data as any).applied).toBe(true);
    expect(sshCalls).toHaveLength(2);
    for (const call of sshCalls) {
      expect(call.remote).toEqual(["sh", "-s"]);
      expect(call.req.argv).toContain("BatchMode=yes");
      expect(call.req.argv).toContain("StrictHostKeyChecking=yes");
      expect(call.req.stdin).toBe("df -h\n");
    }
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-008 NFR-003 AC-004
  test("AC-004: --sudo uses each machine sudo mode and refuses password sudo outside a terminal", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === SUDO_PROBE_SCRIPT) {
          return { code: 0, stdout: call.address === "203.0.113.10" ? "SV_SUDO=nopasswd\n" : "SV_SUDO=password\n", stderr: "" };
        }
        return { code: 0, stdout: "ran\n", stderr: "" };
      },
    });
    const deps = { run, home: fake.home, clock: new FakeClock(), interactive: false };
    const plan = await planMachineRun(["web-1", "web-2"], "id -u", { sudo: true }, deps);
    expect(plan.machines[0]!.action).toBe("run");
    expect(plan.machines[0]!.sudo).toBe("nopasswd");
    expect(plan.machines[1]!.action).toBe("refuse");
    expect(plan.machines[1]!.reason).toBe("sudo");

    const results = await executeMachineRun(plan, {}, deps);
    expect(results[0]!.state).toBe("ok");
    expect(results[1]!.state).toBe("refused");
    const execCalls = sshCalls.filter((c) => c.req.stdin !== SUDO_PROBE_SCRIPT);
    expect(execCalls).toHaveLength(1);
    expect(execCalls[0]!.remote).toEqual(["sudo", "-n", "sh", "-s"]);
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 NFR-001 NFR-005 AC-005
  test("AC-005: cleans ANSI/control sequences, masks secrets, and truncates output at 64 KiB with truncated byte count", async () => {
    add("web-1", "203.0.113.10");
    const secret = "SuperSecretSudoPass_42";
    const big = `\u001b[32mhello\u001b[0m password=InlinePass99 ${secret} ` + "A".repeat(70_000);
    const cleaned = cleanAndLimitOutput(big, { secrets: [secret] });
    expect(cleaned.text).not.toContain("\u001b[");
    expect(cleaned.text).not.toContain(secret);
    expect(cleaned.text).not.toContain("InlinePass99");
    expect(Buffer.byteLength(cleaned.text, "utf8")).toBeLessThanOrEqual(RUN_MAX_OUTPUT_BYTES);
    expect(cleaned.truncatedBytes).toBeGreaterThan(0);

    const { run } = fakeRunner(fake, {
      ssh: () => ({ code: 0, stdout: big, stderr: `\u001b[31mwarn ${secret}\u001b[0m` }),
    });
    const deps = { run, home: fake.home, clock: new FakeClock() };
    const plan = await planMachineRun(["web-1"], "cat log", {}, deps);
    const results = await executeMachineRun(plan, { secrets: [secret] }, deps);
    expect(results[0]!.stdoutTruncatedBytes).toBeGreaterThan(0);
    expect(results[0]!.stderr).toContain("warn");
    expect(everything(results)).not.toContain(secret);
    expect(everything(results)).not.toContain("InlinePass99");
    expect(everything(results)).not.toContain("\u001b[");
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-008 NFR-002 NFR-004 AC-006
  test("AC-006: enforces default 60s timeout (5s..1h), isolates timeouts and exits 10 on partial failure", async () => {
    expect(RUN_DEFAULT_TIMEOUT_SEC).toBe(60);
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const clock = new FakeClock();
    const { run } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.address === "203.0.113.10") {
          return new Promise((resolve) => {
            call.req.signal?.addEventListener("abort", () => resolve({ code: 255, stdout: "", stderr: "", timedOut: true }));
          });
        }
        return { code: 0, stdout: "fast ok\n", stderr: "" };
      },
    });
    const deps = { run, home: fake.home, clock };

    // Out of range timeout refused
    await expect(planMachineRun(["web-1"], "uptime", { timeoutSeconds: 4 }, deps)).rejects.toThrow(AppError);
    await expect(planMachineRun(["web-1"], "uptime", { timeoutSeconds: 3601 }, deps)).rejects.toThrow(AppError);

    const runCmd = cmdOf("run", deps);
    const pending = runCmd.run!(ctxOf(["web-1", "web-2", "--", "uptime"], { yes: true }));
    await flush();
    await clock.advance(60_000);
    const res = await pending;
    expect(res.code).toBe(ExitCode.PARTIAL);
    const results = (res.data as any).results;
    expect(results[0].state).toBe("timeout");
    expect(results[1].state).toBe("ok");
  });

  // SPECSFY: SPEC-0119 US-007 FR-008 NFR-002 NFR-004 AC-022
  test("AC-022: caps concurrency at 8, tracks states, isolates failures, and cancels queued and running machines", async () => {
    for (let i = 1; i <= 10; i++) {
      add(`node-${i}`, `203.0.113.${10 + i}`);
    }
    const clock = new FakeClock();
    let active = 0;
    let peak = 0;
    const releases: Array<() => void> = [];
    const { run } = fakeRunner(fake, {
      ssh: (call) => {
        active++;
        peak = Math.max(peak, active);
        return new Promise((resolve) => {
          const finish = (code: number) => {
            active--;
            resolve({ code, stdout: code === 0 ? "ok\n" : "", stderr: code === 0 ? "" : "boom" });
          };
          call.req.signal?.addEventListener("abort", () => finish(130), { once: true });
          releases.push(() => finish(call.address === "203.0.113.12" ? 1 : 0));
        });
      },
    });

    const states: Array<{ machine: string; state: string }> = [];
    const ctl = new AbortController();
    const deps = { run, home: fake.home, clock, signal: ctl.signal };
    const plan = await planMachineRun(
      Array.from({ length: 10 }, (_, i) => `node-${i + 1}`),
      "uptime",
      {},
      deps,
    );
    const pending = executeMachineRun(
      plan,
      { onStateChange: (machine, state) => states.push({ machine, state }) },
      deps,
    );
    await flush();
    expect(peak).toBe(8);
    // Finish first two (one ok, one failed), then cancel the rest
    releases[0]!();
    releases[1]!();
    await flush();
    ctl.abort();
    const results = await pending;

    expect(results[0]!.state).toBe("ok");
    expect(results[1]!.state).toBe("failed");
    expect(results.slice(2).every((r) => r.state === "cancelled")).toBe(true);
    expect(states.some((s) => s.state === "queued")).toBe(true);
    expect(states.some((s) => s.state === "running")).toBe(true);

    // Both completed and cancelled machines are recorded in machine_runs
    const recorded = listMachineRuns({}, { home: fake.home });
    expect(recorded.length).toBe(10);
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-003 NFR-002 AC-033
  test("AC-033: real Bun.spawn fails if invoked, fake clock drives deadlines and temp DB isolates state", async () => {
    expect(() => Bun.spawn(["echo", "nope"])).toThrow(/real Bun\.spawn called/);
    const clock = new FakeClock();
    let fired = false;
    const p = clock.sleep(600_000).then(() => {
      fired = true;
    });
    await flush();
    expect(fired).toBe(false);
    await clock.advance(600_000);
    await p;
    expect(fired).toBe(true);
  });
});
