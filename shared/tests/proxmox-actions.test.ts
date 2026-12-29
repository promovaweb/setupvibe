/**
 * Proxmox power actions: plan, rules, task follow-up and the lock of each
 * connection (spec 0090, AC-013 to AC-015 and AC-030).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { runGuestAction } from "../proxmox/actions";
import { addConnection } from "../proxmox/connections";
import { ProxmoxError, type ProxmoxTransport } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated cluster: guests, the calls it received and the end of its tasks. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  const guests: Record<number, { type: string; name: string; status: string; node: string; template?: number; lock?: string }> = {
    100: { type: "qemu", name: "web", status: "running", node: "pve1" },
    101: { type: "qemu", name: "off", status: "stopped", node: "pve1" },
    102: { type: "qemu", name: "held", status: "paused", node: "pve1" },
    110: { type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
    200: { type: "lxc", name: "db", status: "running", node: "pve1" },
    300: { type: "qemu", name: "far", status: "running", node: "pve2" },
  };
  const calls: string[] = [];
  let polls = 0;
  const self = {
    guests, calls, clock: 0, failPoll: undefined as Error | undefined,
    writes: () => calls.filter((c) => c.startsWith("POST")),
    async handle(method: string, path: string): Promise<unknown> {
      calls.push(`${method} ${path}`);
      if (path === "/nodes") return [{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }];
      if (path === "/cluster/resources") return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g }));
      const m = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/status\/(\w+)$/);
      if (m && method === "GET") {
        const g = guests[Number(m[1])]!;
        return { status: g.status === "paused" ? "running" : g.status, qmpstatus: g.status };
      }
      if (m) {
        const end = ({ start: "running", resume: "running", reboot: "running", shutdown: "stopped", stop: "stopped", suspend: "paused" } as Record<string, string>)[m[2]!]!;
        if (!task.exitstatus || task.exitstatus.startsWith("WARN")) guests[Number(m[1])]!.status = end;
        polls = 0;
        return `UPID:pve1:0001:0002:0003:qm${m[2]}:${m[1]}:root@pam:`;
      }
      if (path.includes("/tasks/")) {
        if (self.failPoll) { const e = self.failPoll; self.failPoll = undefined; throw e; }
        return ++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" };
      }
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return { digest: "x" };
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}
const UPID = "UPID:pve1:0001:0002:0003:qmshutdown:100:root@pam:";

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-act-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function act(action: string, vmid: string, options: Record<string, string | boolean> = {}) {
  const server = pve;
  let command: Command = createProxmoxCommand({
    db,
    fetch: async (url, init) => Response.json({ data: await server.handle(init.method!, decodeURIComponent(new URL(url).pathname.replace("/api2/json", ""))) }),
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
  });
  for (const name of ["guest", action]) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args: [vmid], options, json: false, path: ["proxmox", "guest", action], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

describe("proxmox power actions", () => {
  // SPECSFY: AC-013
  test("AC-013 the dry run shows the target and the API path and writes nothing", async () => {
    const plan = await act("shutdown", "100", { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { connection: "casa", vmid: 100, node: "pve1", type: "vm", name: "web", action: "shutdown", status: "running", method: "POST", path: "/nodes/pve1/qemu/100/status/shutdown", noop: false } });
    for (const part of ["casa", "pve1", "vm", "web", "running", "/nodes/pve1/qemu/100/status/shutdown"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
    expect(existsSync(join(home, ".setupvibe", "logs"))).toBe(false);
  });

  // SPECSFY: AC-013
  test("AC-013 a container plan uses the lxc path and stop shows its plan without --confirm", async () => {
    expect((await act("stop", "200", { "dry-run": true })).data.plan).toMatchObject({ type: "lxc", path: "/nodes/pve1/lxc/200/status/stop" });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 without a terminal the action asks for --yes and writes nothing", async () => {
    const refused = await act("shutdown", "100");
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("--yes");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 sends the shutdown, follows the task and reports the new state", async () => {
    pve = cluster({ polls: 2 });
    const done = await act("shutdown", "100", { yes: true });
    expect(done.code).toBe(0);
    expect(done.data).toMatchObject({ upid: UPID, exitStatus: "OK", status: "stopped", changed: true });
    for (const part of [UPID, "OK", "stopped"]) expect(done.text).toContain(part);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/100/status/shutdown"]);
    expect(pve.calls.filter((c) => c === `GET /nodes/pve1/tasks/${UPID}/status`)).toHaveLength(3);
    expect(pve.clock).toBe(2000);
  });

  // SPECSFY: AC-014
  test("AC-014 a failed task fails the command with its message and the UPID", async () => {
    pve = cluster({ exitstatus: "VM is locked (backup)" });
    const failed = await act("shutdown", "100", { yes: true });
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain("VM is locked (backup)");
    expect(failed.text).toContain(UPID);
  });

  // SPECSFY: AC-014
  test("AC-014 at the time limit it says the task goes on in Proxmox, with the UPID", async () => {
    pve = cluster({ polls: 1000 });
    const late = await act("shutdown", "100", { yes: true, timeout: "5" });
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/still running in Proxmox/);
    expect(late.text).toContain(UPID);
    expect(pve.clock).toBe(5000);
    for (const timeout of ["0", "abc", "1.5"]) expect((await act("shutdown", "101", { yes: true, timeout })).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: AC-014
  test("AC-014 a lost poll does not lose the task, and task warnings are a success", async () => {
    pve = cluster({ exitstatus: "WARNINGS: 1" });
    pve.failPoll = new ProxmoxError("unreachable", "Cannot reach the server.");
    const transport: ProxmoxTransport = { update: async () => {}, request: (method, path) => pve.handle(method, path) as never };
    const result = await runGuestAction(transport, { connection: "casa", vmid: 100, action: "shutdown" }, { now: () => pve.clock, sleep: async (ms) => { pve.clock += ms; } });
    expect(result).toMatchObject({ exitStatus: "WARNINGS: 1", status: "stopped", changed: true });
  });

  // SPECSFY: AC-015
  test("AC-015 an action that changes nothing ends without a write", async () => {
    for (const [action, vmid, state] of [["start", "100", "running"], ["shutdown", "101", "stopped"], ["stop", "101", "stopped"], ["suspend", "102", "paused"], ["resume", "100", "running"]] as const) {
      const done = await act(action, vmid);
      expect(done.code, action).toBe(0);
      expect(done.data).toMatchObject({ changed: false, status: state, upid: null });
      expect(done.text).toContain(`already ${state}`);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 stop needs --confirm with the vmid, even with --yes", async () => {
    for (const options of [{}, { yes: true }, { confirm: "101" }] as Array<Record<string, string | boolean>>) {
      const refused = await act("stop", "100", options);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("--confirm 100");
    }
    expect(pve.writes()).toEqual([]);
    expect((await act("stop", "100", { confirm: "100" })).data).toMatchObject({ status: "stopped", changed: true });
  });

  // SPECSFY: AC-015
  test("AC-015 suspend and resume refuse containers, templates refuse everything and an offline node is reported", async () => {
    for (const action of ["suspend", "resume"]) {
      const refused = await act(action, "200", { yes: true });
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("only for VMs");
    }
    for (const action of ["start", "shutdown", "stop", "reboot", "suspend", "resume"]) {
      expect((await act(action, "110", { yes: true, confirm: "110" })).text).toContain("template");
    }
    for (const action of ["reboot", "suspend", "resume"]) expect((await act(action, "101", { yes: true })).code).toBe(ExitCode.USAGE);
    expect((await act("start", "102", { yes: true })).text).toContain("resume");
    expect((await act("start", "300", { yes: true })).text).toContain("pve2");
    expect((await act("start", "999", { yes: true })).code).toBe(ExitCode.NOT_FOUND);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-030
  test("AC-030 the second action of a connection waits for the first", async () => {
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const transport: ProxmoxTransport = { update: async () => {}, request: (method, path) => { if (method === "POST") order.push(path); return pve.handle(method, path) as never; } };
    const first = runGuestAction(transport, { connection: "casa", vmid: 100, action: "shutdown" }, { sleep: () => gate });
    const second = runGuestAction(transport, { connection: "casa", vmid: 200, action: "stop" }, { sleep: async () => {} });
    await Bun.sleep(20);
    expect(order).toEqual(["/nodes/pve1/qemu/100/status/shutdown"]);
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(["/nodes/pve1/qemu/100/status/shutdown", "/nodes/pve1/lxc/200/status/stop"]);
  });

  // SPECSFY: AC-030
  test("AC-030 actions of different connections do not wait for each other", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const other = cluster();
    const on = (server: typeof pve): ProxmoxTransport => ({ update: async () => {}, request: (method, path) => server.handle(method, path) as never });
    const first = runGuestAction(on(pve), { connection: "casa", vmid: 100, action: "shutdown" }, { sleep: () => gate });
    const second = await runGuestAction(on(other), { connection: "escritorio", vmid: 100, action: "shutdown" }, { sleep: async () => {} });
    expect(second.changed).toBe(true);
    release();
    await first;
  });

  // SPECSFY: AC-030
  test("AC-030 a failed action frees the connection", async () => {
    const broken: ProxmoxTransport = { update: async () => {}, request: async () => { throw new ProxmoxError("unreachable", "Cannot reach the server."); } };
    await expect(runGuestAction(broken, { connection: "casa", vmid: 100, action: "shutdown" })).rejects.toThrow("Cannot reach");
    const transport: ProxmoxTransport = { update: async () => {}, request: (method, path) => pve.handle(method, path) as never };
    expect((await runGuestAction(transport, { connection: "casa", vmid: 100, action: "shutdown" }, { sleep: async () => {} })).changed).toBe(true);
  });
});
