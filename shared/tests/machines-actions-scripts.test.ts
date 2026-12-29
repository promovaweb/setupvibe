/**
 * Review of the machine actions (spec 0119): the remote scripts run in a real
 * `sh` with fake `apt-get`, `systemctl` and `curl`, and the answers that used
 * to be read wrong (a refused connection taken for an accepted reboot, a
 * machine still up taken for one that came back).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { parse } from "../core/cli/parser.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { executeMachineRun, isSelfMachine, planMachineRun } from "../machines/actions.ts";
import { buildRebootScript, checkSwarmRebootSafety, executeMachineReboot, planMachineReboot } from "../machines/actions-reboot.ts";
import { buildRemoteInitScript, type RemoteInitPlan } from "../machines/actions-remote-init.ts";
import { UPDATE_SCRIPT } from "../machines/actions-update.ts";
import { addMachine, requireMachine, setMachineHostFingerprint, updateMachineState } from "../machines/store.ts";
import { SUDO_PROBE_SCRIPT } from "../machines/sudo.ts";
import { FakeClock, fakeRunner, flush, HOST_KEY_FP, setupFakeHome, trustInFile, type FakeHome } from "./machines-fakes.ts";

let fake: FakeHome;
let bin: string;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-scr-");
  bin = mkdtempSync(join(tmpdir(), "sv-fake-bin-"));
});
afterEach(() => {
  fake.restore();
  rmSync(bin, { recursive: true, force: true });
});

function tool(name: string, body: string) {
  writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
}
/** Runs a script the way the machine does: `sh -s` reading it from stdin. */
function sh(script: string) {
  const res = Bun.spawnSync(["/bin/sh", "-s"], { stdin: Buffer.from(script), env: { PATH: `${bin}:/usr/bin:/bin` }, stdout: "pipe", stderr: "pipe" });
  return { code: res.exitCode, out: res.stdout.toString(), err: res.stderr.toString() };
}
function add(name: string, address: string) {
  addMachine({ name, address, user: "deploy" }, { home: fake.home });
  trustInFile(fake, address);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
}
const noSwarm = async () => null as never;
const ctxOf = (args: string[], options: Context["options"] = {}, extra: Partial<Context> = {}): Context =>
  ({ args, options, json: true, path: [], stdout: () => {}, stderr: () => {}, interactive: false, ...extra });

describe("remote scripts in a real sh", () => {
  // SPECSFY: SPEC-0119 US-003 FR-003 NFR-003 AC-009
  test("AC-009: a failed upgrade still prints what apt said, so a busy lock is recognized", () => {
    tool("apt-get", 'case "$*" in *upgrade*) echo "E: Could not get lock /var/lib/dpkg/lock-frontend" >&2; exit 100;; esac');
    const res = sh(UPDATE_SCRIPT);
    expect(res.code).toBe(100);
    expect(res.out).toContain("Could not get lock");
  });

  // SPECSFY: SPEC-0119 US-003 FR-003 NFR-003 AC-009
  test("AC-009: a package that reads the stdin does not swallow the rest of the script", () => {
    tool("apt-get", 'cat >/dev/null; case "$*" in *upgrade*) echo "3 upgraded, 0 newly installed";; esac');
    const res = sh(UPDATE_SCRIPT);
    expect(res.code).toBe(0);
    expect(res.out).toContain("SV:upgraded=3");
    expect(res.out).toContain("SV:END");
  });

  // SPECSFY: SPEC-0119 US-005 FR-005 NFR-001 AC-015
  test("AC-015: a failed remote init keeps its answer and its code, and leaves no temporary file", () => {
    const dir = join(bin, "tmp");
    mkdirSync(dir);
    tool("curl", `while [ $# -gt 0 ]; do [ "$1" = -o ] && dest=$2; shift; done; printf '%s\\n' 'echo "{\\"ok\\":false}"; exit 5' > "$dest"`);
    const plan = { user: "dev", publicKey: "ssh-ed25519 AAAA dev", nopasswd: true, passwordStdin: false } as RemoteInitPlan;
    const res = sh(buildRemoteInitScript(plan).replaceAll("/tmp/setupvibe-", `${dir}/setupvibe-`));
    expect(res.code).toBe(5);
    expect(res.out).toContain('{"ok":false}');
    expect(res.out).toContain("SV:JSON_END");
    expect(readdirSync(dir)).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-004 FR-004 NFR-003 AC-011
  test("AC-011: the reboot script refuses to restart the machine SetupVibe runs on", () => {
    tool("systemctl", 'echo "called $*"');
    const boot = sh("cat /proc/sys/kernel/random/boot_id").out.trim();
    const self = sh(buildRebootScript(boot));
    expect(self.out).toContain("SV:FAIL=self");
    expect(self.out).not.toContain("called");
    expect(self.code).not.toBe(0);
    const other = sh(buildRebootScript("another-boot"));
    expect(other.out).toContain(`SV:boot=${boot}`);
    expect(other.out).toContain("called reboot");
  });
});

describe("reboot answers", () => {
  const rebootDeps = (run: ReturnType<typeof fakeRunner>["run"], clock = new FakeClock()) =>
    ({ run, home: fake.home, clock, localAddresses: () => [], localBootId: () => "local-boot", listSwarmNodes: noSwarm });

  // SPECSFY: SPEC-0119 US-004 FR-004 AC-013
  test("AC-013: a connection that never opened is a failure, not a requested reboot", async () => {
    add("web-1", "203.0.113.10");
    const { run } = fakeRunner(fake, {
      ssh: (call) => call.req.stdin === SUDO_PROBE_SCRIPT
        ? { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" }
        : { code: 255, stdout: "", stderr: "ssh: connect to host 203.0.113.10 port 22: Connection refused" },
    });
    const deps = rebootDeps(run);
    const out = await executeMachineReboot(await planMachineReboot(["web-1"], deps), {}, deps);
    expect(out[0]).toMatchObject({ state: "failed", rebootState: "failed", reason: "unreachable" });
  });

  // SPECSFY: SPEC-0119 US-004 FR-004 AC-013
  test("AC-013: a machine that has not gone down yet is not taken for one that came back", async () => {
    add("web-1", "203.0.113.10");
    let polls = 0;
    const { run } = fakeRunner(fake, {
      ssh: (call) => {
        if (call.req.stdin === SUDO_PROBE_SCRIPT) return { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" };
        if (call.req.stdin?.includes("systemctl reboot")) return { code: 0, stdout: "SV:boot=old\n", stderr: "" };
        polls++;
        return { code: 0, stdout: `SV:boot=${polls < 3 ? "old" : "new"}\nSV:BACK\n`, stderr: "" };
      },
    });
    const clock = new FakeClock();
    const deps = rebootDeps(run, clock);
    const pending = executeMachineReboot(await planMachineReboot(["web-1"], deps), { wait: true }, deps);
    await flush();
    for (let i = 0; i < 4; i++) await clock.advance(5_000);
    expect((await pending)[0]).toMatchObject({ state: "ok", rebootState: "back" });
    expect(polls).toBe(3);
  });

  // SPECSFY: SPEC-0119 US-004 FR-004 NFR-003 AC-011
  test("AC-011: this machine is recognized by its name, and by the answer of the machine itself", async () => {
    expect(isSelfMachine({ address: hostname() }, { localAddresses: () => [] })).toBe(true);
    expect(isSelfMachine({ address: `${hostname()}.tail0000.ts.net` }, { localAddresses: () => [] })).toBe(true);
    expect(isSelfMachine({ address: `${hostname()}.example.com` }, { localAddresses: () => [] })).toBe(false);
    add("web-1", "203.0.113.10");
    const { run } = fakeRunner(fake, {
      ssh: (call) => call.req.stdin === SUDO_PROBE_SCRIPT
        ? { code: 0, stdout: "SV_SUDO=nopasswd\n", stderr: "" }
        : { code: 3, stdout: "SV:FAIL=self\n", stderr: "" },
    });
    const deps = rebootDeps(run);
    const out = await executeMachineReboot(await planMachineReboot(["web-1"], deps), {}, deps);
    expect(out[0]).toMatchObject({ state: "refused", reason: "self-machine" });
  });

  // SPECSFY: SPEC-0119 US-004 FR-004 NFR-003 AC-012
  test("AC-012: a manager the node list does not match still counts as a manager", async () => {
    for (const [i, name] of ["a-1", "a-2"].entries()) {
      add(name, `203.0.113.2${i}`);
      updateMachineState(name, { status: "up", swarmRole: "manager" }, "2026-12-29T11:00:00.000Z", { home: fake.home });
    }
    const node = (id: string) => ({ id, hostname: id, addr: `10.0.0.${id.slice(1)}`, role: "manager", reachability: "reachable" });
    const listSwarmNodes = async () => ({ available: true, nodes: ["n1", "n2", "n3"].map(node) }) as never;
    const machines = ["a-1", "a-2"].map((n) => requireMachine(n, { home: fake.home }));
    await expect(checkSwarmRebootSafety(machines, { home: fake.home, listSwarmNodes })).rejects.toMatchObject({ details: { reason: "swarm-quorum" } });
    expect((await checkSwarmRebootSafety(machines.slice(0, 1), { home: fake.home, listSwarmNodes })).managersInTargets).toEqual(["a-1"]);
  });
});

describe("run answers", () => {
  // SPECSFY: SPEC-0119 US-002 FR-002 AC-004
  test("AC-004: a command that prints Permission denied failed; the SSH access did not", async () => {
    add("web-1", "203.0.113.10");
    const { run } = fakeRunner(fake, { ssh: () => ({ code: 1, stdout: "", stderr: "cat: /etc/shadow: Permission denied" }) });
    const deps = { run, home: fake.home, clock: new FakeClock() };
    const out = await executeMachineRun(await planMachineRun(["web-1"], "cat /etc/shadow", {}, deps), {}, deps);
    expect(out[0]).toMatchObject({ state: "failed", code: 1, reason: "failed", hint: null });
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-014 AC-005
  test("AC-005: --yes with every machine refused does not end as a success", async () => {
    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy" }, { home: fake.home });
    const { run } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: "", stderr: "" }) });
    const commands = createMachinesActionCommands({ run, home: fake.home, clock: new FakeClock() });
    for (const [name, args] of [["run", ["web-1", "uptime"]], ["update", ["web-1"]]] as const) {
      const res = await commands.find((c) => c.name === name)!.run!(ctxOf([...args], { yes: true }, { separator: 1 }));
      expect({ name, code: res.code }).toEqual({ name, code: ExitCode.PARTIAL });
    }
  });

  // SPECSFY: SPEC-0119 US-002 FR-002 FR-014 AC-004
  test("AC-004: the parser says where -- was, with and without machine names", () => {
    const root: Command = { name: "setupvibe", description: "", subcommands: createMachinesActionCommands() };
    expect(parse(root, ["run", "web-1", "web-2", "--", "df", "-h"])).toMatchObject({ args: ["web-1", "web-2", "df", "-h"], separator: 2 });
    expect(parse(root, ["run", "--tag", "prod", "--yes", "--", "uptime"])).toMatchObject({ args: ["uptime"], separator: 0 });
    expect(parse(root, ["run", "--tag", "prod", "uptime"]).separator).toBeUndefined();
  });
});
