/**
 * Machine reboot, typed confirmation, Swarm quorum guard and wait-for-return
 * tests (spec 0119, US-004, FR-004, FR-008, NFR-002..NFR-004, AC-011..AC-013).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import type { NodesListResult, SwarmNodeSummary } from "../docker/nodes.ts";
import { addMachine, addMachineOrigin, setMachineHostFingerprint } from "../machines/store.ts";
import { SUDO_PROBE_SCRIPT } from "../machines/sudo.ts";
import {
  checkRebootConfirmNames,
  executeMachineReboot,
  planMachineReboot,
  REBOOT_WAIT_DEADLINE_MS,
} from "../machines/actions-reboot.ts";
import {
  blockRealProcesses,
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
  fake = setupFakeHome("sv-machines-reb-");
  unblock = blockRealProcesses();
});

afterEach(() => {
  unblock();
  fake.restore();
});

function add(name: string, address: string, opts: { swarmNodeId?: string } = {}) {
  addMachine({ name, address, user: "deploy" }, { home: fake.home });
  trustInFile(fake, address);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
  if (opts.swarmNodeId) {
    addMachineOrigin(name, "swarm", opts.swarmNodeId, { home: fake.home });
  }
}

function swarmNode(id: string, hostname: string, addr: string, role: "manager" | "worker", reachability = "reachable"): SwarmNodeSummary {
  return {
    id,
    short_id: id.slice(0, 12),
    hostname,
    role,
    availability: "active",
    state: "ready",
    engine_version: "27.0.0",
    addr,
    leader: role === "manager" && id.endsWith("1"),
    reachability: role === "manager" ? reachability : null,
    local: false,
    version: 1,
    labels: {},
    created_at: null,
    updated_at: null,
  };
}

function swarmResult(nodes: SwarmNodeSummary[]): NodesListResult {
  const managers = nodes.filter((n) => n.role === "manager").length;
  const reachable = nodes.filter((n) => n.role === "manager" && n.reachability === "reachable").length;
  const needed = managers > 0 ? Math.floor(managers / 2) + 1 : 0;
  return {
    available: true,
    swarm_state: "manager",
    reason: null,
    managers: nodes.filter((n) => n.role === "manager").map((n) => `${n.addr}:2377`),
    nodes,
    summary: {
      total_nodes: nodes.length,
      active_nodes: nodes.length,
      managers,
      reachable_managers: reachable,
      quorum_needed: needed,
      has_quorum: managers > 0 && reachable >= needed,
    },
  };
}

function unavailableSwarm(): NodesListResult {
  return {
    available: false,
    swarm_state: "worker",
    reason: "This machine is a Swarm worker.",
    managers: [],
    nodes: [],
    summary: { total_nodes: 0, active_nodes: 0, managers: 0, reachable_managers: 0, quorum_needed: 0, has_quorum: false },
  };
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return { args, options, json: true, path: ["machines", "reboot"], stdout: () => {}, stderr: () => {}, interactive };
}

describe("machines reboot (AC-011, AC-012, AC-013)", () => {
  // SPECSFY: SPEC-0119 US-004 FR-004 NFR-003 AC-011
  test("AC-011: requires --confirm-name with every target name in any order, refuses missing name and this machine", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    add("self-1", "192.0.2.50");
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === SUDO_PROBE_SCRIPT) return { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" };
        return { code: 255, stdout: "", stderr: "closed by remote host" };
      },
    });
    const deps = {
      run,
      home: fake.home,
      clock: new FakeClock(),
      localAddresses: () => ["192.0.2.50"],
      listSwarmNodes: async () => unavailableSwarm(),
    };
    const rebootCmd = createMachinesActionCommands(deps).find((c) => c.name === "reboot")!;

    // Missing --confirm-name exits with 2 and sends nothing
    let missingErr: unknown;
    try {
      await rebootCmd.run!(ctxOf(["web-1"], {}));
    } catch (e) {
      missingErr = e;
    }
    expect(missingErr).toBeInstanceOf(AppError);
    expect((missingErr as AppError).code).toBe(ExitCode.USAGE);
    expect(sshCalls).toHaveLength(0);

    // Missing one of two names refuses whole request
    expect(() => checkRebootConfirmNames(["web-1", "web-2"], "web-1")).toThrow(AppError);
    // Reverse order is accepted
    expect(() => checkRebootConfirmNames(["web-1", "web-2"], "web-2,web-1")).not.toThrow();

    // This machine is always refused
    let selfErr: unknown;
    try {
      await planMachineReboot(["self-1"], deps);
    } catch (e) {
      selfErr = e;
    }
    expect(selfErr).toBeInstanceOf(AppError);
    expect((selfErr as AppError).code).toBe(ExitCode.USAGE);
    expect(sshCalls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0119 US-004 FR-004 NFR-003 AC-012
  test("AC-012: refuses rebooting all Swarm managers, refuses losing quorum, and limits to one manager when Swarm nodes are unreadable", async () => {
    add("m1", "203.0.113.1", { swarmNodeId: "node-m1" });
    add("m2", "203.0.113.2", { swarmNodeId: "node-m2" });
    add("m3", "203.0.113.3", { swarmNodeId: "node-m3" });
    const nodes = [
      swarmNode("node-m1", "m1", "203.0.113.1", "manager"),
      swarmNode("node-m2", "m2", "203.0.113.2", "manager"),
      swarmNode("node-m3", "m3", "203.0.113.3", "manager"),
    ];
    const { run } = fakeRunner(fake, {
      ssh: () => ({ code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" }),
    });

    // All 3 managers refused
    const depsReadable = {
      run,
      home: fake.home,
      clock: new FakeClock(),
      localAddresses: () => [],
      listSwarmNodes: async () => swarmResult(nodes),
    };
    await expect(planMachineReboot(["m1", "m2", "m3"], depsReadable)).rejects.toMatchObject({
      details: { reason: "swarm-quorum" },
    });

    // 2 of 3 managers would leave 1 < quorum (2) -> refused
    await expect(planMachineReboot(["m1", "m2"], depsReadable)).rejects.toMatchObject({
      details: { reason: "swarm-quorum" },
    });

    // 1 of 3 managers keeps quorum (2 >= 2) -> allowed
    const singlePlan = await planMachineReboot(["m1"], depsReadable);
    expect(singlePlan.machines[0]!.action).toBe("reboot");

    // Swarm unreadable: two targets with manager links refused, one allowed
    const depsUnreadable = {
      run,
      home: fake.home,
      clock: new FakeClock(),
      localAddresses: () => [],
      listSwarmNodes: async () => unavailableSwarm(),
    };
    await expect(planMachineReboot(["m1", "m2"], depsUnreadable)).rejects.toMatchObject({
      details: { reason: "swarm-quorum" },
    });
    const oneUnreadable = await planMachineReboot(["m1"], depsUnreadable);
    expect(oneUnreadable.machines[0]!.action).toBe("reboot");
  });

  // SPECSFY: SPEC-0119 US-004 FR-004 FR-008 NFR-002 NFR-004 AC-013
  test("AC-013: without --wait returns reboot-requested; with --wait waits on fake clock with same identity or reports not-back after 10 min", async () => {
    expect(REBOOT_WAIT_DEADLINE_MS).toBe(600_000);
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    add("web-3", "203.0.113.12");

    // 1. Without --wait
    const rNoWait = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === SUDO_PROBE_SCRIPT) return { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" };
        return { code: 255, stdout: "", stderr: "Connection closed by remote host" };
      },
    });
    const deps1 = { run: rNoWait.run, home: fake.home, clock: new FakeClock(), localAddresses: () => [], listSwarmNodes: async () => unavailableSwarm() };
    const plan1 = await planMachineReboot(["web-1"], deps1);
    const out1 = await executeMachineReboot(plan1, { wait: false }, deps1);
    expect(out1[0]!.state).toBe("ok");
    expect(out1[0]!.rebootState).toBe("reboot-requested");

    // 2. With --wait: web-1 comes back after 2 polls, web-2 never comes back (10 min timeout)
    const clock = new FakeClock();
    let polls1 = 0;
    const rWait = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === SUDO_PROBE_SCRIPT) return { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" };
        if (call.req.stdin?.includes("systemctl reboot")) return { code: 255, stdout: "", stderr: "Connection closed" };
        if (call.address === "203.0.113.10") {
          polls1++;
          if (polls1 >= 2) return { code: 0, stdout: "SV:BACK\n", stderr: "" };
          return { code: 255, stdout: "", stderr: "Connection refused" };
        }
        return { code: 255, stdout: "", stderr: "Connection refused" };
      },
    });
    const deps2 = { run: rWait.run, home: fake.home, clock, localAddresses: () => [], listSwarmNodes: async () => unavailableSwarm() };
    const plan2 = await planMachineReboot(["web-1", "web-2"], deps2);
    const pending = executeMachineReboot(plan2, { wait: true }, deps2);
    await flush();
    await clock.advance(15_000);
    await clock.advance(600_000);
    const out2 = await pending;
    expect(out2[0]!.state).toBe("ok");
    expect(out2[0]!.rebootState).toBe("back");
    expect(out2[1]!.state).toBe("timeout");
    expect(out2[1]!.reason).toBe("not-back");

    // 3. Identity changed after reboot is refused
    const clock3 = new FakeClock();
    let rebootSent = false;
    const rChanged = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === SUDO_PROBE_SCRIPT) return { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" };
        if (call.req.stdin?.includes("systemctl reboot")) {
          rebootSent = true;
          return { code: 255, stdout: "", stderr: "Connection closed" };
        }
        if (rebootSent) {
          return { code: 255, stdout: "", stderr: "REMOTE HOST IDENTIFICATION HAS CHANGED!" };
        }
        return { code: 0, stdout: "", stderr: "" };
      },
    });
    const deps3 = { run: rChanged.run, home: fake.home, clock: clock3, localAddresses: () => [], listSwarmNodes: async () => unavailableSwarm() };
    const plan3 = await planMachineReboot(["web-3"], deps3);
    const p3 = executeMachineReboot(plan3, { wait: true }, deps3);
    await flush();
    await clock3.advance(10_000);
    const out3 = await p3;
    expect(out3[0]!.state).toBe("refused");
    expect(out3[0]!.reason).toBe("identity-changed");
    void OTHER_KEY_B64;
  });
});
