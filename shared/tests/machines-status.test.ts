/**
 * State of the machines (spec 0118, US-005: AC-019, AC-020, AC-021, AC-043).
 * Every test injects the fake SSH runner and the fake clock; the real
 * `Bun.spawn` and `fetch` fail if called.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesCommand } from "../commands/machines.ts";
import { addMachine, getMachine, listMachines } from "../machines/store.ts";
import { readStatuses, readMachineStatus, runOnMachines, STATUS_DEADLINE_MS, STATUS_LIMIT, STATUS_SCRIPT, statusExitCode, parseStatusOutput } from "../machines/status.ts";
import { blockRealProcesses, everything, fakeRunner, FakeClock, flush, setupFakeHome, trustInFile, type FakeHome } from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-status-");
  unblock = blockRealProcesses();
});

afterEach(() => {
  unblock();
  fake.restore();
});

/** The output the fixed script prints on a Debian with Docker and Tailscale. */
export function statusOutput(over: Record<string, string> = {}, tailscaleJson?: Record<string, unknown> | null): string {
  const fields: Record<string, string> = {
    os_id: "debian",
    os_version: "13",
    os_name: "Debian GNU/Linux 13 (trixie)",
    os_codename: "trixie",
    kernel: "6.12.74+deb13+1-amd64",
    uptime: "86400.52",
    cores: "4",
    load: "0.10 0.20 0.30",
    mem_total_kb: "8000000",
    mem_available_kb: "5000000",
    disk_total_kb: "100000000",
    disk_used_kb: "40000000",
    disk_available_kb: "60000000",
    updates: "3",
    docker: "Docker version 29.1.3, build abc",
    swarm: "active",
    tailscale: "1.104.6",
    ...over,
  };
  const lines = Object.entries(fields).map(([k, v]) => `SV:${k}=${v}`);
  const ts = tailscaleJson === undefined
    ? { BackendState: "Running", Self: { ID: "nWEB1", DNSName: "web-1.tail1234.ts.net.", TailscaleIPs: ["100.64.0.11", "fd7a::11"] }, CurrentTailnet: { MagicDNSSuffix: "tail1234.ts.net" } }
    : tailscaleJson;
  if (ts) lines.push("SV:TS_BEGIN", JSON.stringify(ts, null, 2), "SV:TS_END");
  lines.push("SV:END");
  return `${lines.join("\n")}\n`;
}

function addTrusted(name: string, address: string): void {
  addMachine({ name, address, user: "deploy" }, { home: fake.home });
  trustInFile(fake, address);
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}): Context {
  return { args, options, json: true, path: ["machines"], stdout: () => {}, stderr: () => {}, interactive: false };
}

function sub(command: ReturnType<typeof createMachinesCommand>, ...path: string[]) {
  let node: any = command;
  for (const name of path) node = node.subcommands.find((s: any) => s.name === name);
  return node;
}

describe("machines status", () => {
  // SPECSFY: SPEC-0118 AC-019 US-005 FR-010 NFR-005
  test("AC-019: reads every field with one fixed script on the stdin of sh -s, without sudo, and keeps the last state", async () => {
    addTrusted("web-1", "203.0.113.10");
    const clock = new FakeClock();
    const { run, sshCalls } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: statusOutput(), stderr: "" }) });

    const status = await readMachineStatus("web-1", { run, clock, home: fake.home });

    expect(sshCalls).toHaveLength(1);
    const call = sshCalls[0]!;
    expect(call.remote).toEqual(["sh", "-s"]);
    expect(call.req.stdin).toBe(STATUS_SCRIPT);
    expect(call.req.argv).toContain("BatchMode=yes");
    expect(call.req.argv).toContain("StrictHostKeyChecking=yes");
    expect(STATUS_SCRIPT).not.toMatch(/\bsudo\b/);
    expect(call.req.argv.join(" ")).not.toMatch(/sudo/);

    expect(status.status).toBe("up");
    expect(status.system).toEqual({ id: "debian", version: "13", name: "Debian GNU/Linux 13 (trixie)", codename: "trixie" });
    expect(status.kernel).toBe("6.12.74+deb13+1-amd64");
    expect(status.uptimeSeconds).toBe(86400);
    expect(status.cpu).toEqual({ cores: 4, load: [0.1, 0.2, 0.3] });
    expect(status.memory).toEqual({ totalKb: 8000000, availableKb: 5000000 });
    expect(status.disk).toEqual({ totalKb: 100000000, usedKb: 40000000, availableKb: 60000000 });
    expect(status.updates).toBe(3);
    expect(status.docker).toEqual({ installed: true, version: "29.1.3" });
    expect(status.swarm).toBe("active");
    expect(status.tailscale).toMatchObject({ installed: true, state: "Running", nodeId: "nWEB1", version: "1.104.6", ips: ["100.64.0.11", "fd7a::11"], dnsName: "web-1.tail1234.ts.net" });
    expect(status.checkedAt).toBe(clock.now().toISOString());

    // A field the system does not report is null with the reason.
    const partial = parseStatusOutput(statusOutput({ updates: "?apt-busy", docker: "", swarm: "" }, null), clock.now().toISOString());
    expect(partial.updates).toBeNull();
    expect(partial.missing.updates).toMatch(/apt/);
    expect(partial.docker).toEqual({ installed: false, version: null });
    expect(partial.tailscale).toMatchObject({ installed: true, state: null, nodeId: null });
    expect(partial.missing.tailscale).toBeTruthy();
    const noProc = parseStatusOutput(statusOutput({ uptime: "?no-proc", mem_total_kb: "?no-proc", mem_available_kb: "?no-proc" }), clock.now().toISOString());
    expect(noProc.uptimeSeconds).toBeNull();
    expect(noProc.memory).toBeNull();
    expect(noProc.missing.memory).toMatch(/proc/);

    // The last state stays on the machine and machines list shows it.
    const saved = getMachine("web-1", { home: fake.home })!;
    expect(saved.lastCheckedAt).toBe(clock.now().toISOString());
    expect(saved.lastState).toMatchObject({ status: "up", system: { id: "debian" } });
    const listed = await sub(createMachinesCommand({ home: fake.home }), "list").run(ctxOf([]));
    expect(String(typeof listed.text === "function" ? listed.text() : listed.text)).toMatch(/up \(2026-12-29T12:00:00\.000Z\)/);
  });

  // SPECSFY: SPEC-0118 AC-020 US-005 FR-010 NFR-002 NFR-004
  test("AC-020: at most eight reads at the same time, a silent machine is down after 15 s and failures stay on their machine", async () => {
    for (let i = 1; i <= 12; i++) addTrusted(`m-${i}`, `203.0.113.${i}`);
    const clock = new FakeClock();
    let running = 0;
    let peak = 0;
    const release: Array<() => void> = [];
    const { run } = fakeRunner(fake, {
      ssh: (call) =>
        new Promise((resolve) => {
          running += 1;
          peak = Math.max(peak, running);
          const done = (r: { code: number; stdout: string; stderr: string; timedOut?: boolean }) => {
            running -= 1;
            resolve(r);
          };
          const address = call.address;
          if (address === "203.0.113.1") {
            // Never answers; only the abort ends it.
            call.req.signal?.addEventListener("abort", () => done({ code: 255, stdout: "", stderr: "", timedOut: true }));
            return;
          }
          if (address === "203.0.113.2") return release.push(() => done({ code: 255, stdout: "", stderr: "deploy@203.0.113.2: Permission denied (publickey).", }));
          if (address === "203.0.113.3") return release.push(() => done({ code: 255, stdout: "", stderr: "@@@ WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED! @@@" }));
          if (address === "203.0.113.4") return release.push(() => done({ code: 2, stdout: "SV:os_id=debian\n", stderr: "sh: 1: syntax error" }));
          release.push(() => done({ code: 0, stdout: statusOutput(), stderr: "" }));
        }),
    });

    const names = listMachines({ home: fake.home }).map((m) => m.name);
    const pending = readStatuses(names, { run, clock, home: fake.home });
    await flush();
    expect(peak).toBe(STATUS_LIMIT);
    expect(STATUS_LIMIT).toBe(8);
    while (release.length) {
      release.shift()!();
      await flush();
    }
    expect(peak).toBe(8);
    // Everybody else finished; only the silent one waits for the deadline.
    expect(running).toBe(1);
    expect(STATUS_DEADLINE_MS).toBe(15_000);
    await clock.advance(14_999);
    expect(running).toBe(1);
    await clock.advance(1);
    const results = await pending;

    const by = Object.fromEntries(results.map((r) => [r.machine, r]));
    expect(by["m-1"]).toMatchObject({ status: "down", reason: "unreachable" });
    expect(by["m-2"]).toMatchObject({ status: "refused", reason: "access" });
    expect(by["m-3"]).toMatchObject({ status: "refused", reason: "identity-changed" });
    expect(by["m-4"]).toMatchObject({ status: "failed", reason: "failed" });
    for (const name of ["m-5", "m-6", "m-7", "m-8", "m-9", "m-10", "m-11", "m-12"]) expect(by[name]!.status).toBe("up");
    expect(by["m-2"]!.hint).toBeTruthy();
    expect(statusExitCode(results)).toBe(ExitCode.PARTIAL);
    expect(statusExitCode(results.filter((r) => r.status === "up"))).toBe(ExitCode.SUCCESS);
  });

  // SPECSFY: SPEC-0118 AC-021 US-005 FR-015 NFR-001 NFR-005
  test("AC-021: server text loses control sequences, secrets are masked and fields are cut at 512 and errors at 500", async () => {
    const at = "2026-12-29T12:00:00.000Z";
    const dirty = parseStatusOutput(statusOutput({ os_name: "Debian \u001b[31mred\u001b[0m\u0007 bell", kernel: "x".repeat(900) }), at);
    expect(dirty.system!.name).toBe("Debian red bell");
    expect(dirty.kernel!.length).toBe(512);

    addTrusted("web-1", "203.0.113.10");
    const clock = new FakeClock();
    const { run } = fakeRunner(fake, {
      ssh: () => ({ code: 3, stdout: "", stderr: `error: tskey-auth-abc123 rejected; password=hunter2 \u001b]0;title\u0007${"e".repeat(900)}` }),
    });
    const failed = await readMachineStatus("web-1", { run, clock, home: fake.home });
    expect(failed.status).toBe("failed");
    expect(failed.message).not.toContain("tskey-auth-abc123");
    expect(failed.message).toContain("tskey-••••");
    expect(failed.message).not.toContain("hunter2");
    expect(failed.message).toContain("••••");
    expect(failed.message).not.toMatch(/\u001b|\u0007/);
    expect(failed.message!.length).toBeLessThanOrEqual(500);
    const stored = getMachine("web-1", { home: fake.home })!;
    expect(everything(stored)).not.toContain("hunter2");
    expect(everything(stored)).not.toContain("tskey-auth-abc123");
  });

  // SPECSFY: SPEC-0118 AC-043 US-005 FR-010 FR-011 NFR-002 NFR-004
  test("AC-043: the real spawn and fetch fail, deadlines run on the fake clock and cancelling closes the open sessions", async () => {
    expect(() => Bun.spawn(["true"])).toThrow(/real Bun.spawn/);
    expect(() => fetch("https://example.com")).toThrow(/real fetch/);

    const clock = new FakeClock();
    const aborted: number[] = [];
    const controller = new AbortController();
    const started: number[] = [];
    const resolvers = new Map<number, (v: string) => void>();
    const promise = runOnMachines(
      [1, 2, 3, 4, 5],
      (n, signal) =>
        new Promise<string>((resolve, reject) => {
          started.push(n);
          resolvers.set(n, resolve);
          signal.addEventListener("abort", () => {
            aborted.push(n);
            reject(new Error("closed"));
          });
        }),
      { limit: 2, deadlineMs: 10 * 60_000, signal: controller.signal, onTimeout: (n) => `timeout-${n}`, onCancel: (n) => `cancelled-${n}` },
      { clock },
    );
    await flush();
    expect(started).toEqual([1, 2]);
    resolvers.get(1)!("read-1");
    await flush();
    expect(started).toEqual([1, 2, 3]);
    // Ten minutes on the fake clock without waiting.
    await clock.advance(10 * 60_000);
    expect(aborted).toEqual([2, 3]);
    await flush();
    expect(started).toEqual([1, 2, 3, 4, 5]);
    controller.abort();
    const results = await promise;
    expect(results).toEqual(["read-1", "timeout-2", "timeout-3", "cancelled-4", "cancelled-5"]);
    expect(aborted).toEqual([2, 3, 4, 5]);
    expect(clock.pending()).toBe(0);

    // The command: interrupting a batch returns the machines read so far.
    for (let i = 1; i <= 3; i++) addTrusted(`c-${i}`, `198.51.100.${i}`);
    const stop = new AbortController();
    const sessions: string[] = [];
    const { run } = fakeRunner(fake, {
      ssh: (call) =>
        new Promise((resolve) => {
          if (call.address === "198.51.100.1") return resolve({ code: 0, stdout: statusOutput(), stderr: "" });
          sessions.push(call.address);
          call.req.signal?.addEventListener("abort", () => {
            sessions.splice(sessions.indexOf(call.address), 1);
            resolve({ code: 255, stdout: "", stderr: "", timedOut: true });
          });
        }),
    });
    const batch = readStatuses(["c-1", "c-2", "c-3"], { run, clock, home: fake.home, signal: stop.signal });
    await flush();
    expect(sessions).toHaveLength(2);
    stop.abort();
    const read = await batch;
    expect(sessions).toHaveLength(0);
    expect(read.find((r) => r.machine === "c-1")!.status).toBe("up");
    expect(read.filter((r) => r.status === "cancelled").map((r) => r.machine).sort()).toEqual(["c-2", "c-3"]);
    expect(getMachine("c-2", { home: fake.home })!.lastCheckedAt).toBeNull();
  });

  // SPECSFY: SPEC-0118 AC-020 US-005 FR-010
  test("AC-020: machines status --all --json exits 10 with one machine down and selects by --tag", async () => {
    addTrusted("a-1", "203.0.113.21");
    addMachine({ name: "a-2", address: "203.0.113.22", user: "deploy", tags: ["prod"] }, { home: fake.home });
    trustInFile(fake, "203.0.113.22");
    const clock = new FakeClock();
    const { run } = fakeRunner(fake, {
      ssh: (call) => (call.address === "203.0.113.21" ? { code: 255, stdout: "", stderr: "ssh: connect to host 203.0.113.21 port 22: Connection refused" } : { code: 0, stdout: statusOutput(), stderr: "" }),
    });
    const command = createMachinesCommand({ run, clock, home: fake.home } as never);
    const all = await sub(command, "status").run(ctxOf([], { all: true }));
    expect(all.code).toBe(ExitCode.PARTIAL);
    expect((all.data as any).machines).toHaveLength(2);
    const tagged = await sub(command, "status").run(ctxOf([], { tag: "prod" }));
    expect(tagged.code ?? 0).toBe(0);
    expect((tagged.data as any).machines.map((m: any) => m.machine)).toEqual(["a-2"]);
    await expect(sub(command, "status").run(ctxOf([]))).rejects.toThrow(/--all|--tag|name/);
  });
});
