/**
 * Tailscale on the managed machines (spec 0118, US-006: AC-022 to AC-026
 * and AC-044). The SSH runner, the Tailscale API client and the clock are
 * fakes; no test runs the real client, and no `tailscale up|down|set|login|
 * logout` runs on this machine.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesCommand } from "../commands/machines.ts";
import { addMachine, editMachine, getMachine, setMachineHostFingerprint } from "../machines/store.ts";
import {
  ENTRY_KEY_HOURS,
  INSTALL_DEADLINE_MS,
  INSTALL_LIMIT,
  INSTALL_PROBE_SCRIPT,
  planTailscaleInstall,
  runTailscaleInstall,
  useTailscaleAddress,
} from "../machines/tailscale.ts";
import type { SshRunResult } from "../machines/ssh.ts";
import {
  apiDevice,
  blockRealProcesses,
  CREDENTIAL_SECRET,
  everything,
  fakeRunner,
  FakeClock,
  fakeTailscale,
  flush,
  HOST_KEY_B64,
  HOST_KEY_FP,
  OTHER_KEY_B64,
  setupFakeHome,
  trustInFile,
  type FakeHome,
  type SshCall,
} from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-ts-");
  unblock = blockRealProcesses();
});

afterEach(() => {
  unblock();
  fake.restore();
});

interface Remote {
  os?: string;
  codename?: string;
  sudo?: "root" | "nopasswd" | "password" | "none";
  installed?: boolean;
  state?: string;
  nodeId?: string;
  ip?: string;
  fileForm?: boolean;
  prefs?: Record<string, unknown> | null;
  /** What the install session does. */
  install?: "ok" | "fail-before-up" | "up-fails" | "drop" | "hang" | "block";
  hostname?: string;
}

const meta = { tailnet: "tail1234.ts.net", tailnetKnown: true };

/** The fake SSH side of a set of machines, keyed by address. */
function remotes(machines: Record<string, Remote>, hooks: { onInstall?: (call: SshCall, r: Remote) => void; release?: Array<() => void> } = {}) {
  return (call: SshCall): Promise<SshRunResult> | SshRunResult => {
    const r = machines[call.address];
    if (!r) return { code: 255, stdout: "", stderr: `ssh: connect to host ${call.address} port 22: No route to host` };
    const stdin = call.req.stdin ?? "";
    const status = () =>
      r.state
        ? JSON.stringify({ BackendState: r.state, Self: { ID: r.nodeId ?? "", DNSName: `${r.hostname ?? "host"}.tail1234.ts.net.`, TailscaleIPs: r.ip ? [r.ip] : [] }, CurrentTailnet: { MagicDNSSuffix: "tail1234.ts.net" } })
        : "";
    if (stdin === INSTALL_PROBE_SCRIPT) {
      const lines = [
        `SV:os_id=${r.os ?? "debian"}`,
        `SV:os_codename=${r.codename ?? "trixie"}`,
        `SV:os_name=${r.os ?? "debian"} system`,
        `SV:hostname=${r.hostname ?? "host"}`,
        `SV_SUDO=${r.sudo ?? "nopasswd"}`,
        `SV:ts_installed=${r.installed ? "yes" : "no"}`,
        `SV:ts_version=${r.installed ? "1.104.6" : ""}`,
        `SV:ts_file_form=${r.installed ? (r.fileForm === false ? "no" : "yes") : ""}`,
      ];
      if (r.installed && r.state) lines.push("SV:TS_BEGIN", status(), "SV:TS_END");
      lines.push("SV:END");
      return { code: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
    }
    if (stdin.includes("SV:SUDO_OK")) {
      if (r.sudo === "password" && !stdin.startsWith("right-password\n")) return { code: 1, stdout: "", stderr: "Sorry, try again.\nsudo: 3 incorrect password attempts" };
      const prefs = r.prefs === undefined ? { RouteAll: false, CorpDNS: true, RunSSH: true, ShieldsUp: false, Hostname: "", AdvertiseRoutes: null, OperatorUser: "" } : r.prefs;
      const out = ["SV:SUDO_OK", ...(r.installed && prefs ? ["SV:PREFS_BEGIN", JSON.stringify(prefs), "SV:PREFS_END"] : []), "SV:END"];
      return { code: 0, stdout: `${out.join("\n")}\n`, stderr: "" };
    }
    if (stdin.includes("phase=up")) {
      hooks.onInstall?.(call, r);
      const outcome = r.install ?? "ok";
      if (outcome === "hang") return new Promise((resolve) => call.req.signal?.addEventListener("abort", () => resolve({ code: 255, stdout: "", stderr: "", timedOut: true })));
      const finish = (): SshRunResult => {
        if (outcome === "fail-before-up") return { code: 3, stdout: "SV:phase=packages\nSV:fail=package\n", stderr: "E: Unable to locate package tailscale" };
        if (outcome === "drop") return { code: 255, stdout: "SV:phase=packages\n", stderr: "client_loop: send disconnect: Broken pipe" };
        if (outcome === "up-fails") return { code: 0, stdout: "SV:phase=up\nSV:up_rc=1\nSV:END\n", stderr: "backend error: invalid key: tskey-auth-k1-SECRETVALUE1 unauthorized" };
        r.installed = true;
        r.state = "Running";
        return { code: 0, stdout: `SV:phase=up\nSV:up_rc=0\nSV:TS_BEGIN\n${status()}\nSV:TS_END\nSV:END\n`, stderr: "" };
      };
      if (outcome === "block" && hooks.release) return new Promise((resolve) => hooks.release!.push(() => resolve(finish())));
      return finish();
    }
    if (stdin.includes("SV:TS_STATUS")) {
      return { code: 0, stdout: `SV:TS_BEGIN\n${status()}\nSV:TS_END\nSV:END\n`, stderr: "" };
    }
    if (stdin.includes("SV_LOGIN_OK")) return { code: 0, stdout: "SV_LOGIN_OK\n", stderr: "" };
    return { code: 2, stdout: "", stderr: "unexpected script" };
  };
}

function add(name: string, address: string, extra: { tags?: string[]; user?: string } = {}) {
  addMachine({ name, address, user: extra.user ?? "deploy", tags: extra.tags ?? [] }, { home: fake.home });
  trustInFile(fake, address);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return { args, options, json: true, path: ["machines"], stdout: () => {}, stderr: () => {}, interactive };
}

function sub(command: ReturnType<typeof createMachinesCommand>, ...path: string[]) {
  let node: any = command;
  for (const name of path) node = node.subcommands.find((s: any) => s.name === name);
  return node;
}

describe("machines tailscale install", () => {
  // SPECSFY: SPEC-0118 AC-022 US-006 FR-011 NFR-003
  test("AC-022: the plan shows system, method, sudo, tag and key expiry per machine and asks before anything runs", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const ts = fakeTailscale();
    const { run, sshCalls } = fakeRunner(fake, {
      ssh: remotes({ "203.0.113.10": { sudo: "nopasswd" }, "203.0.113.11": { sudo: "root", os: "ubuntu", codename: "noble" } }),
    });
    const deps = { run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts.client, meta }) };
    const plan = await planTailscaleInstall(["web-1", "web-2"], deps);
    expect(plan.credential.available).toBe(true);
    const [p1, p2] = plan.machines;
    expect(p1).toMatchObject({ machine: "web-1", action: "install", sudo: "nopasswd", tag: "tag:setupvibe", system: { id: "debian", codename: "trixie" } });
    expect(p1!.method).toMatch(/pkgs\.tailscale\.com/);
    expect(p1!.method).toMatch(/2596A99EAAB33821893C0A79458CA832957F5868/);
    expect(p1!.keyExpiry).toMatch(/1 hour/);
    expect(p2).toMatchObject({ machine: "web-2", action: "install", sudo: "root", system: { id: "ubuntu", codename: "noble" } });
    expect(ENTRY_KEY_HOURS).toBe(1);
    // Nothing besides Tailscale: no firewall, port, sshd_config or public SSH.
    const text = everything(plan);
    expect(text).not.toMatch(/ufw|iptables|nft |firewall-cmd|sshd_config|PasswordAuthentication|systemctl (stop|disable) ssh/);
    expect(plan.untouched.join(" ")).toMatch(/firewall/);
    // Planning made no key and ran only the read-only probe.
    expect(ts.created).toHaveLength(0);
    expect(sshCalls.every((c) => c.req.stdin === INSTALL_PROBE_SCRIPT && c.remote.join(" ") === "sh -s")).toBe(true);

    // The command without --yes, outside a terminal, only shows the plan.
    const command = createMachinesCommand(deps as never);
    const shown = await sub(command, "tailscale", "install").run(ctxOf(["web-1", "web-2"]));
    expect((shown.data as any).applied).toBe(false);
    expect((shown.data as any).plan.machines).toHaveLength(2);
    expect(ts.created).toHaveLength(0);

    // Without the credential of spec 0117 the plan says so and nothing runs.
    const none = fakeRunner(fake, { ssh: remotes({}) });
    const noCred = { run: none.run, clock: new FakeClock(), home: fake.home, openTailscale: () => { throw error.credentials("Nenhuma credencial do Tailscale guardada."); } };
    const missing = await planTailscaleInstall(["web-1"], noCred);
    expect(missing.credential.available).toBe(false);
    expect(missing.credential.next).toMatch(/tailscale credential connect/);
    expect(none.sshCalls).toHaveLength(0);
    const refused = await sub(createMachinesCommand(noCred as never), "tailscale", "install").run(ctxOf(["web-1"], { yes: true }));
    expect(refused.code).toBe(ExitCode.CREDENTIALS);
    expect(none.sshCalls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0118 AC-023 US-006 FR-011 NFR-001 NFR-002
  test("AC-023: one single use key per machine, only on the stdin of its own SSH session, and the unused key is deleted", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const ts = fakeTailscale([apiDevice("nWEB1", "web-1", "100.64.0.11"), apiDevice("nWEB2", "web-2", "100.64.0.12")]);
    const machines = { "203.0.113.10": { nodeId: "nWEB1", ip: "100.64.0.11" }, "203.0.113.11": { nodeId: "nWEB2", ip: "100.64.0.12" } };
    const { run, calls, sshCalls } = fakeRunner(fake, { ssh: remotes(machines) });
    const deps = { run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts.client, meta }) };
    const plan = await planTailscaleInstall(["web-1", "web-2"], deps);
    const results = await runTailscaleInstall(plan, deps);

    expect(ts.created.map((k) => k.description)).toEqual(["setupvibe web-1", "setupvibe web-2"]);
    expect(ts.created.every((k) => k.expirySeconds === 3600 && k.tags.join() === "tag:setupvibe")).toBe(true);
    const installs = sshCalls.filter((c) => c.req.stdin?.includes("phase=up"));
    expect(installs).toHaveLength(2);
    for (const call of installs) {
      const mine = call.address === "203.0.113.10" ? ts.created[0]! : ts.created[1]!;
      const other = call.address === "203.0.113.10" ? ts.created[1]! : ts.created[0]!;
      expect(call.req.stdin).toContain(`printf '%s' '${mine.key}' | tailscale up --auth-key=file:/dev/stdin --advertise-tags=tag:setupvibe`);
      expect(call.req.stdin).not.toContain(other.key);
    }
    // The key and the credential never reach argv or env, and the credential not even the stdin.
    for (const c of calls) {
      const visible = everything(c.argv, c.env ?? {});
      for (const k of ts.created) expect(visible).not.toContain(k.key);
      expect(everything(visible, c.stdin ?? "")).not.toContain(CREDENTIAL_SECRET);
    }
    expect(results.map((r) => r.status)).toEqual(["connected", "connected"]);
    expect(everything(plan, results)).not.toMatch(/tskey-auth-k\d-SECRET/);

    // A failure before "tailscale up": the key is deleted and shows nowhere.
    add("web-3", "203.0.113.12");
    const failing = fakeRunner(fake, { ssh: remotes({ "203.0.113.12": { install: "fail-before-up" } }) });
    const ts3 = fakeTailscale();
    const deps3 = { run: failing.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts3.client, meta }) };
    const out = await runTailscaleInstall(await planTailscaleInstall(["web-3"], deps3), deps3);
    expect(out[0]).toMatchObject({ machine: "web-3", status: "failed", keyId: "k1", keyDeleted: true });
    expect(ts3.deleted).toEqual(["k1"]);
    expect(everything(out)).not.toContain(ts3.created[0]!.key);

    // "tailscale up" that fails: the error text is masked and the key deleted.
    add("web-4", "203.0.113.13");
    const upFails = fakeRunner(fake, { ssh: remotes({ "203.0.113.13": { install: "up-fails" } }) });
    const ts4 = fakeTailscale();
    const deps4 = { run: upFails.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts4.client, meta }) };
    const out4 = await runTailscaleInstall(await planTailscaleInstall(["web-4"], deps4), deps4);
    expect(out4[0]!.status).toBe("failed");
    expect(ts4.deleted).toEqual(["k1"]);
    expect(everything(out4)).not.toContain("SECRETVALUE1");

    // The SSH session drops in the middle: the key goes away and the next install resumes.
    add("web-5", "203.0.113.14");
    const r5: Remote = { install: "drop", nodeId: "nWEB5", ip: "100.64.0.15" };
    const drops = fakeRunner(fake, { ssh: remotes({ "203.0.113.14": r5 }) });
    const ts5 = fakeTailscale([apiDevice("nWEB5", "web-5", "100.64.0.15")]);
    const deps5 = { run: drops.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts5.client, meta }) };
    const first = await runTailscaleInstall(await planTailscaleInstall(["web-5"], deps5), deps5);
    expect(first[0]).toMatchObject({ status: "failed", keyDeleted: true });
    r5.install = "ok";
    const again = await runTailscaleInstall(await planTailscaleInstall(["web-5"], deps5), deps5);
    expect(again[0]).toMatchObject({ status: "connected", nodeId: "nWEB5" });
    expect(ts5.deleted).toEqual(["k1"]);
  });

  // SPECSFY: SPEC-0118 AC-024 US-006 FR-011 NFR-004 NFR-005
  test("AC-024: a connected machine is skipped, a new one is confirmed by status and listDevices, four at a time with 10 minutes each", async () => {
    add("on-1", "203.0.113.20");
    add("new-1", "203.0.113.21");
    add("bad-1", "203.0.113.22");
    add("other-1", "203.0.113.23");
    add("stop-1", "203.0.113.24");
    const ts = fakeTailscale([apiDevice("nON1", "on-1", "100.64.0.20"), apiDevice("nNEW1", "new-1", "100.64.0.21")]);
    const machines: Record<string, Remote> = {
      "203.0.113.20": { installed: true, state: "Running", nodeId: "nON1", ip: "100.64.0.20" },
      "203.0.113.21": { nodeId: "nNEW1", ip: "100.64.0.21" },
      "203.0.113.22": { install: "fail-before-up" },
      "203.0.113.23": { installed: true, state: "Running", nodeId: "nELSEWHERE", ip: "100.99.0.1" },
      "203.0.113.24": { installed: true, state: "Stopped", nodeId: "nSTOP", ip: "100.64.0.24" },
    };
    const { run, sshCalls } = fakeRunner(fake, { ssh: remotes(machines) });
    const deps = { run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts.client, meta }) };
    const plan = await planTailscaleInstall(["on-1", "new-1", "bad-1", "other-1", "stop-1"], deps);
    const by = Object.fromEntries(plan.machines.map((m) => [m.machine, m]));
    expect(by["on-1"]).toMatchObject({ action: "skip", reason: "already-connected", nodeId: "nON1" });
    expect(by["other-1"]).toMatchObject({ action: "refuse", reason: "other-tailnet" });
    expect(by["stop-1"]).toMatchObject({ action: "skip", reason: "connected-stopped" });
    const results = await runTailscaleInstall(plan, deps);
    const res = Object.fromEntries(results.map((r) => [r.machine, r]));
    expect(res["on-1"]).toMatchObject({ status: "skipped", nodeId: "nON1" });
    expect(res["new-1"]).toMatchObject({ status: "connected", nodeId: "nNEW1" });
    expect(res["bad-1"]).toMatchObject({ status: "failed" });
    expect(res["other-1"]).toMatchObject({ status: "refused", reason: "other-tailnet" });
    expect(ts.created).toHaveLength(2);
    // No session touched the connected machines beyond the read.
    for (const address of ["203.0.113.20", "203.0.113.23", "203.0.113.24"]) {
      expect(sshCalls.filter((c) => c.address === address).every((c) => c.req.stdin === INSTALL_PROBE_SCRIPT)).toBe(true);
    }
    expect(getMachine("on-1", { home: fake.home })!.links).toContainEqual(expect.objectContaining({ kind: "tailscale", nodeId: "nON1" }));
    expect(getMachine("new-1", { home: fake.home })!.links).toContainEqual(expect.objectContaining({ kind: "tailscale", nodeId: "nNEW1" }));
    // "Running" alone is not enough: a node missing from listDevices is not "connected".
    add("ghost-1", "203.0.113.25");
    const ghost = fakeRunner(fake, { ssh: remotes({ "203.0.113.25": { nodeId: "nGHOST", ip: "100.64.0.25" } }) });
    const tsG = fakeTailscale([]);
    const depsG = { run: ghost.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: tsG.client, meta }) };
    const ghostRun = runTailscaleInstall(await planTailscaleInstall(["ghost-1"], depsG), depsG);
    await flush();
    await depsG.clock.advance(5_000);
    await depsG.clock.advance(5_000);
    expect((await ghostRun)[0]).toMatchObject({ status: "failed" });

    // Limit and deadline: six installs, one hangs.
    const release: Array<() => void> = [];
    const many: Record<string, Remote> = {};
    const names: string[] = [];
    const devices = [];
    for (let i = 1; i <= 6; i++) {
      const address = `198.51.100.${i}`;
      add(`p-${i}`, address);
      names.push(`p-${i}`);
      many[address] = { nodeId: `nP${i}`, ip: `100.64.1.${i}`, install: i === 1 ? "hang" : "block" };
      devices.push(apiDevice(`nP${i}`, `p-${i}`, `100.64.1.${i}`));
    }
    let active = 0;
    let peak = 0;
    const tsP = fakeTailscale(devices);
    const pr = fakeRunner(fake, {
      ssh: (call) => {
        const isInstall = call.req.stdin?.includes("phase=up");
        if (!isInstall) return remotes(many)(call);
        active += 1;
        peak = Math.max(peak, active);
        return Promise.resolve(remotes(many, { release })(call)).then((r) => {
          active -= 1;
          return r;
        });
      },
    });
    const clock = new FakeClock();
    const depsP = { run: pr.run, clock, home: fake.home, openTailscale: () => ({ client: tsP.client, meta }) };
    const planP = await planTailscaleInstall(names, depsP);
    const runP = runTailscaleInstall(planP, depsP);
    await flush();
    expect(INSTALL_LIMIT).toBe(4);
    expect(peak).toBe(4);
    while (release.length) {
      release.shift()!();
      await flush();
    }
    expect(peak).toBe(4);
    expect(INSTALL_DEADLINE_MS).toBe(600_000);
    await clock.advance(600_000);
    const outP = await runP;
    const byP = Object.fromEntries(outP.map((r) => [r.machine, r]));
    expect(byP["p-1"]).toMatchObject({ status: "failed", keyDeleted: true });
    for (let i = 2; i <= 6; i++) expect(byP[`p-${i}`]!.status).toBe("connected");
  });

  // SPECSFY: SPEC-0118 AC-024 US-006 FR-011 NFR-001
  test("AC-024: an installed client logged out keeps its current settings, and a password sudo is asked only on a terminal", async () => {
    add("keep-1", "203.0.113.30");
    add("pw-1", "203.0.113.31");
    const ts = fakeTailscale([apiDevice("nKEEP", "keep-1", "100.64.0.30"), apiDevice("nPW", "pw-1", "100.64.0.31")]);
    const machines: Record<string, Remote> = {
      "203.0.113.30": { installed: true, state: "NeedsLogin", nodeId: "nKEEP", ip: "100.64.0.30", hostname: "keep-1", prefs: { RouteAll: true, CorpDNS: false, RunSSH: true, ShieldsUp: false, Hostname: "custom-name", AdvertiseRoutes: ["10.0.0.0/24"], OperatorUser: "deploy" } },
      "203.0.113.31": { sudo: "password", nodeId: "nPW", ip: "100.64.0.31" },
    };
    const { run, calls, sshCalls } = fakeRunner(fake, { ssh: remotes(machines) });
    const asked: string[] = [];
    const deps = {
      run,
      clock: new FakeClock(),
      home: fake.home,
      openTailscale: () => ({ client: ts.client, meta }),
      interactive: true,
      promptSecret: async (label: string) => {
        asked.push(label);
        return "right-password";
      },
    };
    const command = createMachinesCommand(deps as never);
    const done = await sub(command, "tailscale", "install").run(ctxOf(["keep-1", "pw-1"], { yes: true }, true));
    expect(done.code ?? 0).toBe(0);
    const install = sshCalls.find((c) => c.address === "203.0.113.30" && c.req.stdin?.includes("phase=up"))!;
    expect(install.req.stdin).toContain("--accept-routes");
    expect(install.req.stdin).toContain("--accept-dns=false");
    expect(install.req.stdin).toContain("--ssh");
    expect(install.req.stdin).toContain("--advertise-routes=10.0.0.0/24");
    expect(install.req.stdin).toContain("--hostname=custom-name");
    expect(install.req.stdin).toContain("--operator=deploy");
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/pw-1/);
    const pwSessions = sshCalls.filter((c) => c.address === "203.0.113.31" && c.req.stdin !== INSTALL_PROBE_SCRIPT);
    expect(pwSessions.length).toBeGreaterThan(0);
    for (const c of pwSessions) {
      expect(c.req.stdin!.startsWith("right-password\nSVBEGIN-")).toBe(true);
      expect(c.remote.slice(0, 5)).toEqual(["sudo", "-S", "-k", "-p", "''"]);
    }
    for (const c of calls) expect(everything(c.argv, c.env ?? {})).not.toContain("right-password");
    expect(everything(done.data)).not.toContain("right-password");

    // Outside a terminal the password machine is refused with the CLI command and the other goes on.
    add("pw-2", "203.0.113.32");
    add("ok-2", "203.0.113.33");
    const ts2 = fakeTailscale([apiDevice("nOK2", "ok-2", "100.64.0.33")]);
    const r2 = fakeRunner(fake, { ssh: remotes({ "203.0.113.32": { sudo: "password" }, "203.0.113.33": { nodeId: "nOK2", ip: "100.64.0.33" } }) });
    const deps2 = { run: r2.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts2.client, meta }), interactive: false };
    const out = await sub(createMachinesCommand(deps2 as never), "tailscale", "install").run(ctxOf(["pw-2", "ok-2"], { yes: true }));
    expect(out.code).toBe(ExitCode.PARTIAL);
    const rows = Object.fromEntries((out.data as any).results.map((r: any) => [r.machine, r]));
    expect(rows["pw-2"]).toMatchObject({ status: "refused", reason: "sudo" });
    expect(rows["pw-2"].hint).toMatch(/machines tailscale install pw-2/);
    expect(rows["ok-2"].status).toBe("connected");
    expect(ts2.created).toHaveLength(1);

    // A wrong sudo password: the machine fails with "sudo" and no key is left.
    add("pw-3", "203.0.113.34");
    const ts3 = fakeTailscale();
    const r3 = fakeRunner(fake, { ssh: remotes({ "203.0.113.34": { sudo: "password" } }) });
    const deps3 = { run: r3.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts3.client, meta }), interactive: true, promptSecret: async () => "wrong-password" };
    const out3 = await sub(createMachinesCommand(deps3 as never), "tailscale", "install").run(ctxOf(["pw-3"], { yes: true }, true));
    expect((out3.data as any).results[0]).toMatchObject({ status: "failed", reason: "sudo" });
    expect(ts3.created.length).toBe(ts3.deleted.length);
  });

  // SPECSFY: SPEC-0118 AC-026 US-006 FR-011 FR-012 NFR-005
  test("AC-026: Arch and an unknown codename are refused with the reason and the others go on", async () => {
    add("arch-1", "203.0.113.40");
    add("old-1", "203.0.113.41");
    add("deb-1", "203.0.113.42");
    const ts = fakeTailscale([apiDevice("nDEB", "deb-1", "100.64.0.42")]);
    const { run } = fakeRunner(fake, {
      ssh: remotes({ "203.0.113.40": { os: "arch", codename: "" }, "203.0.113.41": { os: "debian", codename: "potato" }, "203.0.113.42": { nodeId: "nDEB", ip: "100.64.0.42" } }),
    });
    const deps = { run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts.client, meta }) };
    const plan = await planTailscaleInstall(["arch-1", "old-1", "deb-1"], deps);
    const by = Object.fromEntries(plan.machines.map((m) => [m.machine, m]));
    expect(by["arch-1"]).toMatchObject({ action: "refuse", reason: "unsupported-system" });
    expect(by["arch-1"]!.message).toMatch(/Arch/);
    expect(by["old-1"]).toMatchObject({ action: "refuse", reason: "unsupported-system" });
    expect(by["old-1"]!.message).toMatch(/potato/);
    expect(by["old-1"]!.message).toMatch(/https:\/\/pkgs\.tailscale\.com\/stable\//);
    expect(by["deb-1"]!.action).toBe("install");
    const results = await runTailscaleInstall(plan, deps);
    expect(results.find((r) => r.machine === "deb-1")!.status).toBe("connected");
    expect(ts.created).toHaveLength(1);

    // An installed client without the file: form is refused, the key never goes by argument.
    add("oldts-1", "203.0.113.43");
    const ts2 = fakeTailscale();
    const r2 = fakeRunner(fake, { ssh: remotes({ "203.0.113.43": { installed: true, state: "NeedsLogin", fileForm: false } }) });
    const deps2 = { run: r2.run, clock: new FakeClock(), home: fake.home, openTailscale: () => ({ client: ts2.client, meta }) };
    const p2 = await planTailscaleInstall(["oldts-1"], deps2);
    expect(p2.machines[0]).toMatchObject({ action: "refuse", reason: "unsupported-system" });
    expect(p2.machines[0]!.message).toMatch(/1\.104\.6/);
    expect(ts2.created).toHaveLength(0);

    // use-address on a machine without a node refuses and points to the install.
    add("plain-1", "203.0.113.44");
    const r3 = fakeRunner(fake, { ssh: remotes({ "203.0.113.44": {} }) });
    await expect(useTailscaleAddress("plain-1", {}, { run: r3.run, clock: new FakeClock(), home: fake.home })).rejects.toThrow(/machines tailscale install/);
    expect(getMachine("plain-1", { home: fake.home })!.address).toBe("203.0.113.44");
  });
});

describe("machines tailscale use-address", () => {
  // SPECSFY: SPEC-0118 AC-025 US-006 FR-012 NFR-003
  test("AC-025: the same host key and a real login on the new address come before the change, the old address is kept", async () => {
    add("web-1", "203.0.113.10");
    const before = readFileSync(fake.knownHosts, "utf8");
    let tempKnownHosts = "";
    const { run, sshCalls, calls } = fakeRunner(fake, {
      keyscan: (address) => ({ code: 0, stdout: `${address} ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" }),
      ssh: (call) => {
        if (call.address === "100.64.0.11") {
          const opt = call.req.argv.find((a) => a.startsWith("UserKnownHostsFile="))!;
          tempKnownHosts = readFileSync(opt.slice("UserKnownHostsFile=".length), "utf8");
          expect(readFileSync(fake.knownHosts, "utf8")).toBe(before);
        }
        return remotes({ "203.0.113.10": { installed: true, state: "Running", nodeId: "nWEB1", ip: "100.64.0.11", hostname: "web-1" }, "100.64.0.11": {} })(call);
      },
    });
    const deps = { run, clock: new FakeClock(), home: fake.home };
    const command = createMachinesCommand(deps as never);
    const out = await sub(command, "tailscale", "use-address").run(ctxOf(["web-1"], { yes: true }));
    expect((out.data as any)).toMatchObject({ machine: "web-1", previousAddress: "203.0.113.10", address: "100.64.0.11" });
    const login = sshCalls.find((c) => c.address === "100.64.0.11")!;
    expect(login.req.argv).toContain("BatchMode=yes");
    expect(login.req.argv).toContain("StrictHostKeyChecking=yes");
    expect(tempKnownHosts).toContain(HOST_KEY_B64);
    expect(calls.some((c) => c.argv[0] === "ssh-keyscan" && c.argv.at(-1) === "100.64.0.11")).toBe(true);
    const saved = getMachine("web-1", { home: fake.home })!;
    expect(saved.address).toBe("100.64.0.11");
    expect(saved.previousAddress).toBe("203.0.113.10");
    expect(saved.hostFingerprint).toBe(HOST_KEY_FP);
    expect(readFileSync(fake.knownHosts, "utf8")).toContain(`100.64.0.11 ssh-ed25519 ${HOST_KEY_B64}`);
    expect(readFileSync(fake.knownHosts, "utf8").startsWith(before)).toBe(true);
    // Going back is a plain edit, with nothing sent to the machine.
    const sent = sshCalls.length;
    editMachine("web-1", { address: "203.0.113.10" }, { home: fake.home });
    expect(getMachine("web-1", { home: fake.home })!.address).toBe("203.0.113.10");
    expect(sshCalls.length).toBe(sent);

    // --dns uses the MagicDNS name.
    add("web-2", "203.0.113.12");
    const dns = fakeRunner(fake, {
      keyscan: (address) => ({ code: 0, stdout: `${address} ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" }),
      ssh: remotes({ "203.0.113.12": { installed: true, state: "Running", nodeId: "nWEB2", ip: "100.64.0.12", hostname: "web-2" }, "web-2.tail1234.ts.net": {} }),
    });
    const changed = await useTailscaleAddress("web-2", { dns: true }, { run: dns.run, clock: new FakeClock(), home: fake.home });
    expect(changed.address).toBe("web-2.tail1234.ts.net");
  });

  // SPECSFY: SPEC-0118 AC-044 US-006 FR-012 NFR-003 NFR-004
  test("AC-044: another host key, a failed login or a silent login keep the old address", async () => {
    add("web-1", "203.0.113.10");
    const before = readFileSync(fake.knownHosts, "utf8");
    const base = { "203.0.113.10": { installed: true, state: "Running", nodeId: "nWEB1", ip: "100.64.0.11", hostname: "web-1" } };

    const other = fakeRunner(fake, { keyscan: (a) => ({ code: 0, stdout: `${a} ssh-ed25519 ${OTHER_KEY_B64}\n`, stderr: "" }), ssh: remotes(base) });
    let changedKey: unknown;
    try {
      await useTailscaleAddress("web-1", {}, { run: other.run, clock: new FakeClock(), home: fake.home });
    } catch (e) {
      changedKey = e;
    }
    expect((changedKey as AppError).details).toMatchObject({ reason: "identity-changed" });
    expect(other.sshCalls.some((c) => c.address === "100.64.0.11")).toBe(false);

    const denied = fakeRunner(fake, {
      keyscan: (a) => ({ code: 0, stdout: `${a} ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" }),
      ssh: (call) => (call.address === "100.64.0.11" ? { code: 255, stdout: "", stderr: "deploy@100.64.0.11: Permission denied (publickey)." } : remotes(base)(call)),
    });
    let loginFailed: unknown;
    try {
      await useTailscaleAddress("web-1", {}, { run: denied.run, clock: new FakeClock(), home: fake.home });
    } catch (e) {
      loginFailed = e;
    }
    expect((loginFailed as AppError).details).toMatchObject({ reason: "access" });
    expect((loginFailed as AppError).message).toMatch(/203\.0\.113\.10|Permission denied|access/i);

    const clock = new FakeClock();
    const silent = fakeRunner(fake, {
      keyscan: (a) => ({ code: 0, stdout: `${a} ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" }),
      ssh: (call) => (call.address === "100.64.0.11" ? new Promise((resolve) => call.req.signal?.addEventListener("abort", () => resolve({ code: 255, stdout: "", stderr: "", timedOut: true }))) : remotes(base)(call)),
    });
    const pending = useTailscaleAddress("web-1", {}, { run: silent.run, clock, home: fake.home }).then(() => null, (e: unknown) => e);
    await flush();
    await clock.advance(15_000);
    const slow = await pending;
    expect((slow as AppError).details).toMatchObject({ reason: "unreachable" });
    expect((slow as AppError).message).toMatch(/15 s/);

    const saved = getMachine("web-1", { home: fake.home })!;
    expect(saved.address).toBe("203.0.113.10");
    expect(saved.previousAddress).toBeNull();
    expect(readFileSync(fake.knownHosts, "utf8")).toBe(before);
  });
});

describe("machines import tailscale", () => {
  // SPECSFY: SPEC-0118 AC-006 US-002 FR-003 FR-004
  test("AC-006: the import reads the network through listDevices of spec 0117 when the credential exists", async () => {
    const ts = fakeTailscale([apiDevice("nSELF", "principal", "100.64.0.1"), apiDevice("nA", "db-1", "100.64.0.50")]);
    const command = createMachinesCommand({ home: fake.home, openTailscale: () => ({ client: ts.client, meta }), tailscaleLocal: { id: "nSELF" } } as never);
    const preview = await sub(command, "import").run(ctxOf(["tailscale"]));
    const names = (preview.data as any).candidates.map((c: any) => c.name);
    expect(names).toEqual(["db-1"]);
    expect((preview.data as any).warnings.join(" ")).not.toMatch(/local client peers/);
    expect(ts.requests).toContain("GET /api/v2/tailnet/-/devices");
  });
});
