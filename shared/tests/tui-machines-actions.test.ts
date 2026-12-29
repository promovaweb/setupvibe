/**
 * Actions of the Machines screen of the TUI (spec 0119, T029, T030 and T046):
 * the keys of DEC-010 (`s` terminal, `x` command, `U` update, `B` reboot,
 * `I` SetupVibe remote, `G` Ansible inventory and `h` history), each with its
 * form when there is one, its plan, the same key to confirm, the progress of
 * each machine and the result of each one, the output panel that scrolls, the
 * hidden fields of the sudo password and of the password of the new account,
 * and the terminal handed to `ssh`.
 *
 * Nothing here opens SSH, reaches the network, reads `~/.ssh`, the real vault
 * or `~/.setupvibe`: HOME and SETUPVIBE_HOME are temporary folders, every
 * remote command is answered by the fake runner of `machinesTuiDeps.run`, the
 * one test that runs the real `machines ssh` gets a fake SSH runner and a
 * temporary `known_hosts`, the real `Bun.spawn` refuses `ssh`, `ssh-keygen`,
 * `ssh-keyscan` and `tailscale`, and `fetch` refuses anything but 127.0.0.1.
 * No machine is connected, updated or rebooted.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { HOME_VARIABLE } from "../core/config/paths";
import type { Result } from "../core/cli/registry";
import { mountTui } from "../core/tui/index";
import { listMachineRuns } from "../machines/runs";
import { addMachine, setMachineHostFingerprint, updateMachineState } from "../machines/store";
import { MACHINES_SURFACES } from "../parity";
import { resetTuiLanguage } from "../tui/i18n";
import { fakeRunner, HOST_KEY_B64, HOST_KEY_FP } from "./machines-fakes";
import { readFrame } from "./tui-frame.ts";

type Row = Record<string, any>;
interface Request { path: string[]; args: string[]; options: Record<string, string | boolean> }
interface Hooks { onProgress?: (line: string) => void; sudo?: ReadonlyMap<string, string>; account?: string; terminal?: boolean; prompts?: boolean }
type Runner = (request: Request, hooks?: Hooks) => Promise<Result>;

const data = (await import("../tui/machines-data.ts").catch(() => ({}))) as {
  machinesTuiDeps?: { run: Runner; command: Row };
  machinesTuiProbe?: { holdsValue(): boolean };
  MACHINES_KEYS?: Record<string, string>;
};

const LIMIT = 60_000;
const ESC = "\u001b";
const FP = HOST_KEY_FP;
const SUDO = "S3nh4-do-sudo-Mb4";
const ACCOUNT = "C0nta-Nova-Mb4-Zz";
/** Fixed time of the readings and of the history, so the reference frames do not change with the clock. */
const SEEN = "2026-12-28T09:30:00.000Z";
/** The history is shown in the local time of the machine: the tests run in São Paulo, three hours behind UTC. */
const ZONE = "America/Sao_Paulo";
/** Keys of DEC-010 of spec 0119. */
const DEC_010 = { terminal: "s", command: "x", update: "U", reboot: "B", remoteInit: "I", inventory: "G", history: "h" } as const;
const GLOBAL = ["E", "L", "T", "P", "M", "q", "?", "0", "1", "9"];

const ok = (value: unknown, code?: ExitCode): Result => ({ data: value, text: "", ...(code ? { code } : {}) });

const UP = (system: string): Row => ({
  status: "up", reason: null, message: null, hint: null, checkedAt: SEEN,
  system: { id: "debian", version: "13", name: system, codename: "trixie" }, kernel: "6.12.74", uptimeSeconds: 3 * 86400,
  cpu: { cores: 4, load: [0.4, 0.3, 0.2] }, memory: { totalKb: 8_388_608, availableKb: 4_194_304 },
  disk: { totalKb: 41_943_040, usedKb: 20_971_520, availableKb: 20_971_520 }, updates: 3,
  docker: { installed: true, version: "29.7.2" }, swarm: "active", tailscale: null, missing: {},
});
const DOWN = (reason: string, message: string): Row => ({ ...UP(""), status: reason === "unreachable" ? "down" : "refused", reason, message, system: null, cpu: null, memory: null, disk: null, updates: null, docker: null, swarm: null });

interface Options { width?: number; height?: number; theme?: "night" | "day" | "terminal"; lang?: "en" | "pt-BR"; edition?: EditionId; tab?: string; /** More machines on the list. */ extra?: () => void }

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

/** Five fictitious machines: main-0 is this machine, app-4 changed its identity, db-2 never had one confirmed. */
function seed() {
  addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", tags: ["prod"] });
  setMachineHostFingerprint("web-1", FP);
  updateMachineState("web-1", UP("Debian GNU/Linux 13 (trixie)"), SEEN);
  addMachine({ name: "db-2", address: "203.0.113.20", user: "admin", tags: ["prod"] });
  updateMachineState("db-2", DOWN("unreachable", "No answer in 15 s."), SEEN);
  addMachine({ name: "evil-3", address: "198.51.100.7", user: "ops" });
  setMachineHostFingerprint("evil-3", FP);
  updateMachineState("evil-3", UP(`evil${ESC}[31mRED${ESC}[0m-${"x".repeat(200)}`), SEEN);
  addMachine({ name: "app-4", address: "198.51.100.8", user: "ops" });
  setMachineHostFingerprint("app-4", FP);
  updateMachineState("app-4", DOWN("identity-changed", "The SSH identity of app-4 changed."), SEEN);
  addMachine({ name: "main-0", address: "192.0.2.1", user: "ana" });
  setMachineHostFingerprint("main-0", FP);
  updateMachineState("main-0", UP("Ubuntu 26.04 LTS"), SEEN);
}

/** What `machines runs` answers in the tests: two rows, one with a control sequence in its summary. */
const RUNS: Row[] = [
  { id: "0f1e2d3c-aaaa-4bbb-8ccc-000000000001", machine: "web-1", action: "update", origin: "tui", startedAt: "2026-12-29T12:30:00.000Z", finishedAt: "2026-12-29T12:31:10.000Z", code: 0, state: "ok", summary: "3 packages upgraded; reboot required." },
  { id: "0f1e2d3c-aaaa-4bbb-8ccc-000000000002", machine: "db-2", action: "run", origin: "cli", startedAt: "2026-12-29T11:05:00.000Z", finishedAt: "2026-12-29T11:05:15.000Z", code: 255, state: "failed", summary: `ssh: connect to host 203.0.113.20 ${ESC}[2Jport 22: timed out` },
];

async function fixture(options: Options = {}) {
  const { width = 130, height = 40, theme = "night", lang = "en", edition = "server", tab = "machines" } = options;
  const root = mkdtempSync(join(tmpdir(), "sv-tui-mx-"));
  const home = join(root, "home");
  const svHome = join(root, ".setupvibe");
  mkdirSync(join(home, ".ssh"), { recursive: true, mode: 0o700 });
  mkdirSync(svHome, { recursive: true });
  const knownHosts = join(home, ".ssh", "known_hosts");
  writeFileSync(knownHosts, `203.0.113.10 ssh-ed25519 ${HOST_KEY_B64}\n`, { mode: 0o600 });
  writeFileSync(join(home, ".ssh", "deploy.pub"), "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl ana@principal\n");
  writeFileSync(join(svHome, "settings.json"), JSON.stringify({ tui: { theme } }));
  const before = [process.env[HOME_VARIABLE], process.env.HOME, process.env.SETUPVIBE_LANG, process.env.SETUPVIBE_EDITION, process.env.TZ];
  process.env[HOME_VARIABLE] = svHome;
  process.env.HOME = home;
  process.env.SETUPVIBE_LANG = lang;
  process.env.TZ = ZONE;
  resetTuiLanguage();
  const realSpawn = Bun.spawn;
  const spawn = spyOn(Bun, "spawn").mockImplementation(((cmd: unknown, opts?: unknown) => {
    const argv = Array.isArray(cmd) ? cmd : (cmd as { cmd: string[] }).cmd;
    const program = String(argv[0] ?? "").split("/").at(-1)!;
    if (["ssh", "ssh-keygen", "ssh-keyscan", "ssh-add", "tailscale", "sshpass"].includes(program)) throw new Error(`real ${program} called in a TUI machines actions test`);
    return realSpawn(cmd as never, opts as never);
  }) as never);
  const realFetch = globalThis.fetch;
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: unknown, init?: unknown) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!/^https?:\/\/127\.0\.0\.1[:/]/.test(url)) throw new Error(`real fetch of ${url} in a TUI machines actions test`);
    return realFetch(input as never, init as never);
  }) as never);
  withEdition(edition, () => { seed(); options.extra?.(); });

  const calls: Request[] = [];
  const hooksSeen: Array<Hooks | undefined> = [];
  const state = {
    failStart: false, sshCode: 0, realSsh: false, runs: "full" as "full" | "empty" | "fail" | "hold",
    gate: undefined as Promise<void> | undefined, release: () => {}, releaseRuns: () => {},
  };
  // The real `machines ssh` of one test: a fake SSH runner that answers from the temporary known_hosts.
  const ssh = fakeRunner({ root, home, knownHosts, restore: () => {} }, { ssh: () => ({ code: 0, stdout: "", stderr: "" }) });
  const deps = data.machinesTuiDeps;
  const original = deps?.run;
  const originalCommand = deps?.command;
  if (deps) deps.command = { run: ssh.run, localAddresses: () => ["192.0.2.1"] };
  const fake: Runner = async (request, hooks) => {
    calls.push(request);
    hooksSeen.push(hooks ? { ...hooks, sudo: hooks.sudo ? new Map(hooks.sudo) : undefined } : undefined);
    const [first] = request.path;
    const a = request.args;
    const o = request.options;
    const dry = o["dry-run"] === true;
    const progress = async (mark: string, name: string, word: string) => {
      hooks?.onProgress?.(`${mark} ${name} ${word}`);
      if (state.gate) await state.gate;
    };
    if (state.failStart && first !== "list" && first !== "show" && !(first === "keys" && request.path[1] === "list") && first !== "runs") throw new Error("spawn ENOENT");
    if (first === "ssh") {
      if (state.realSsh) return original!(request, hooks);
      return state.sshCode ? { code: ExitCode.NETWORK_OR_API, data: { machine: a[0], code: 255, message: "ssh: connect to host 203.0.113.10 port 22: Connection refused", hint: null }, text: "ssh: connect to host 203.0.113.10 port 22: Connection refused" } : ok({ machine: a[0], code: 0, message: null, hint: null });
    }
    if (first === "run") {
      const sep = a.indexOf("--");
      const names = a.slice(0, sep);
      const command = a.slice(sep + 1).join(" ");
      const machines = names.map((name) => ({
        machine: name, address: name === "db-2" ? "203.0.113.20" : "203.0.113.10", user: "deploy", port: 22,
        sudo: o.sudo ? (name === "evil-3" ? "password" : "nopasswd") : "none-needed",
        action: name === "app-4" ? "refuse" : "run", reason: name === "app-4" ? "identity-changed" : null,
        message: name === "app-4" ? "The SSH identity of app-4 changed." : `Run on ${name}.`, hint: null,
      }));
      const plan = { command, sudo: o.sudo === true, timeoutSeconds: Number(o.timeout ?? 60), machines };
      if (dry) return ok({ applied: false, plan });
      const results: Row[] = [];
      for (const m of machines.filter((x) => x.action === "run")) {
        if (m.sudo === "password" && hooks?.sudo?.get(m.machine) !== SUDO) {
          results.push({ machine: m.machine, state: "refused", code: ExitCode.SUDO_PASSWORD, durationMs: 1, stdout: "", stderr: "", stdoutTruncatedBytes: 0, stderrTruncatedBytes: 0, binaryReplaced: false, reason: "sudo", message: "The sudo password was not accepted.", hint: null });
          continue;
        }
        const failed = m.machine === "db-2";
        const stdout = failed ? "" : [`${ESC}[31mred${ESC}[0m line of ${m.machine}`, ...Array.from({ length: 40 }, (_, i) => `out ${m.machine} ${String(i + 1).padStart(2, "0")} ${"y".repeat(i === 3 ? 300 : 4)}`), `END-OF-${m.machine}`].join("\n");
        await progress(failed ? "✗" : "✓", m.machine, failed ? "failed" : "ok");
        results.push({ machine: m.machine, state: failed ? "failed" : "ok", code: failed ? 255 : 0, durationMs: 120, stdout, stderr: failed ? "ssh: connect to host 203.0.113.20 port 22: timed out" : "", stdoutTruncatedBytes: m.machine === "web-1" ? 2048 : 0, stderrTruncatedBytes: 0, binaryReplaced: false, reason: failed ? "unreachable" : null, message: failed ? "No answer." : null, hint: null });
      }
      return ok({ applied: true, plan, results }, results.some((r) => r.state !== "ok") ? ExitCode.PARTIAL : undefined);
    }
    if (first === "update") {
      const machines = a.map((name) => ({
        machine: name, address: "203.0.113.10", user: "deploy", system: { id: "debian", version: "13", name: "Debian GNU/Linux 13" },
        pendingUpdates: name === "web-1" ? 3 : name === "evil-3" ? 12 : null, sudo: name === "evil-3" ? "password" : "nopasswd",
        action: ["web-1", "evil-3", "db-2"].includes(name) ? "update" : "refuse",
        reason: name === "main-0" ? "self-machine" : name === "app-4" ? "identity-changed" : null,
        message: name === "main-0" ? "main-0 is this machine: use setupvibe update here." : name === "app-4" ? "The SSH identity of app-4 changed." : `Update ${name}.`, hint: null,
      }));
      const plan = { machines };
      if (dry) return ok({ applied: false, plan });
      const results: Row[] = [];
      for (const m of machines.filter((x) => x.action === "update")) {
        if (m.sudo === "password" && hooks?.sudo?.get(m.machine) !== SUDO) {
          results.push({ machine: m.machine, state: "refused", code: ExitCode.SUDO_PASSWORD, upgraded: null, rebootRequired: false, reason: "sudo", message: "The sudo password was not accepted.", hint: null });
          continue;
        }
        const failed = m.machine === "db-2";
        await progress(failed ? "✗" : "✓", m.machine, failed ? "failed" : "ok");
        results.push({ machine: m.machine, state: failed ? "failed" : "ok", code: failed ? 255 : 0, upgraded: failed ? null : m.pendingUpdates, rebootRequired: m.machine === "web-1", reason: failed ? "unreachable" : null, message: failed ? "No answer in 15 s." : `Upgraded ${m.pendingUpdates} packages.`, hint: null });
      }
      return ok({ applied: true, plan, results }, results.some((r) => r.state !== "ok") ? ExitCode.PARTIAL : undefined);
    }
    if (first === "reboot") {
      const machines = a.map((name) => ({
        machine: name, address: "203.0.113.10", user: "deploy", sudo: name === "evil-3" ? "password" : "nopasswd", isSwarmManager: name === "web-1" || name === "db-2",
        action: ["web-1", "evil-3", "wait"].includes(name) ? "reboot" : "refuse",
        reason: name === "main-0" ? "self-machine" : name === "db-2" ? "swarm-quorum" : name === "app-4" ? "identity-changed" : null,
        message: name === "main-0" ? "main-0 is this machine." : name === "db-2" ? "Rebooting db-2 with web-1 would take every Swarm manager down." : name === "app-4" ? "The SSH identity of app-4 changed." : `Reboot ${name}.`, hint: null,
      }));
      const plan = { swarmReadable: true, machines };
      if (dry) return ok({ applied: false, dryRun: true, plan });
      const results: Row[] = [];
      for (const m of machines.filter((x) => x.action === "reboot")) {
        if (m.sudo === "password" && hooks?.sudo?.get(m.machine) !== SUDO) {
          results.push({ machine: m.machine, state: "refused", rebootState: "refused", code: ExitCode.SUDO_PASSWORD, reason: "sudo", message: "The sudo password was not accepted.", hint: null });
          continue;
        }
        const back = o.wait === true;
        await progress("✓", m.machine, back ? "back" : "reboot-requested");
        results.push({ machine: m.machine, state: "ok", rebootState: back ? "back" : "reboot-requested", code: 0, reason: null, message: back ? `${m.machine} is back with the same identity.` : `Reboot requested on ${m.machine}.`, hint: null });
      }
      return ok({ applied: true, plan, results }, results.some((r) => r.state !== "ok") ? ExitCode.PARTIAL : undefined);
    }
    if (first === "remote-init") {
      const plan = {
        machine: a[0], address: "203.0.113.10", sshUser: "deploy", user: o.user, sshKeyPath: o["ssh-key"] ?? null, publicKey: null,
        nopasswd: o.nopasswd === true, passwordStdin: o["password-stdin"] === true, reinstall: false,
        system: { id: "debian", version: "13", name: "Debian GNU/Linux 13" }, sudo: "nopasswd", installedVersion: null,
        action: "install", reason: null, message: `Install SetupVibe remote on ${a[0]} for working user ${o.user}.`, hint: null,
        steps: ["Download install.sh from https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh", `Run setupvibe remote init --user ${o.user} --yes --non-interactive --json`],
      };
      if (dry) return ok({ applied: false, plan });
      if (o["password-stdin"] === true && hooks?.account !== ACCOUNT) return { code: ExitCode.PARTIAL, data: { applied: true, plan, result: { machine: a[0], state: "failed", message: "The account password did not arrive.", next: "Try again." } }, text: "The account password did not arrive." };
      await progress("✓", String(a[0]), "ok");
      return ok({ applied: true, plan, result: { machine: a[0], state: "ok", code: 0, remoteData: null, reason: null, message: `SetupVibe remote installed on ${a[0]}.`, hint: null, next: `Connect as ${o.user}: setupvibe server machines ssh ${a[0]}` } });
    }
    if (first === "ansible-inventory") {
      const entries = a.map((name) => ({ machine: name, address: "203.0.113.10", user: "deploy", port: 22, keyPath: null, status: "add", linkedHost: name, message: `Add ${name} to ${o.group}.` }));
      const plan = { project: o.project, environment: o.environment, group: o.group, groupMissing: false, createGroup: o["create-group"] === true, updateExisting: false, withKeyPath: false, entries, changes: [], warnings: [], diff: ["--- inventory/hosts.yml", "+++ inventory/hosts.yml", `@@ ${o.group} @@`, ...a.flatMap((n) => [`+    ${n}:`, "+      ansible_host: 203.0.113.10"])].join("\n") };
      if (dry) return ok({ applied: false, plan });
      return ok({ applied: true, plan, result: { project: o.project, environment: o.environment, group: o.group, applied: true, linked: a.length, warning: null, entries } });
    }
    if (first === "runs") {
      if (state.runs === "hold") await new Promise<void>((resolve) => (state.releaseRuns = () => { state.runs = "full"; resolve(); }));
      if (state.runs === "fail") throw new Error("database is locked");
      return ok({ runs: state.runs === "empty" ? [] : RUNS });
    }
    if (first === "keys" && request.path[1] === "list") {
      return ok({ keys: [
        { name: "deploy", privatePath: join(home, ".ssh/deploy"), publicPath: join(home, ".ssh/deploy.pub"), type: "ED25519", fingerprint: "SHA256:deployKeyFingerprint0000000000000000000000", comment: "ana@principal", hasPassphrase: true, inAgent: true, publicOnly: false, machines: ["web-1"] },
      ] });
    }
    // list and show run the real command on the temporary store.
    return original!(request, hooks);
  };
  if (deps) deps.run = fake;

  const ui = await createTestRenderer({ width, height });
  const events: string[] = [];
  spyOn(ui.renderer, "suspend").mockImplementation(async () => { events.push("suspend"); });
  spyOn(ui.renderer, "resume").mockImplementation(async () => { events.push("resume"); });
  process.env.SETUPVIBE_EDITION = edition;
  const closed = withEdition(edition, () => mountTui(ui.renderer, { initialTab: tab }));
  cleanup.push(async () => {
    state.release();
    state.releaseRuns();
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    if (deps && original) deps.run = original;
    if (deps && originalCommand) deps.command = originalCommand;
    spawn.mockRestore();
    fetchSpy.mockRestore();
    const keys = [HOME_VARIABLE, "HOME", "SETUPVIBE_LANG", "SETUPVIBE_EDITION", "TZ"];
    keys.forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(root, { recursive: true, force: true });
  });
  const frames: string[] = [];
  const frame = () => {
    const f = readFrame(ui);
    frames.push(f);
    return f;
  };
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  const see = async (text: string | RegExp, what = String(text)) => {
    for (let i = 0; i < 150; i++) {
      await draw();
      const now = frame();
      if (typeof text === "string" ? now.includes(text) : text.test(now)) return now;
    }
    throw new Error(`The screen never showed ${what}:\n${frame()}`);
  };
  const key = async (name: string) => {
    ui.mockInput.pressKey(name);
    await draw();
  };
  const type = async (text: string) => {
    for (const ch of text) ui.mockInput.pressKey(ch);
    await draw();
  };
  const pick = async (name: string) => {
    const chosen = new RegExp(`▌ [■□] ${name}\\b`);
    for (let i = 0; i < 6 && !chosen.test(frame()); i++) await key("ARROW_UP");
    for (let i = 0; i < 8; i++) {
      if (chosen.test(frame())) return;
      await key("ARROW_DOWN");
    }
    throw new Error(`${name} never got selected:\n${frame()}`);
  };
  /** Marks the machines named, one by one. */
  const mark = async (...names: string[]) => {
    for (const name of names) {
      await pick(name);
      await key(" ");
    }
    await see(new RegExp(`${names.length} marked`));
  };
  const panels = () => frame().split("\n").slice(2, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
  const whole = () => frame().split("\n").map((line) => line.trimEnd()).join("\n");
  const leak = (...values: string[]) => frames.some((f) => values.some((v) => f.includes(v)) || f.includes(ESC));
  /** Calls of one action, by the words after `machines`. */
  const of = (path: string) => calls.filter((c) => c.path.join(" ") === path);
  const hooksOf = (c: Request) => hooksSeen[calls.indexOf(c)];
  return { ui, frame, frames, draw, see, key, type, pick, mark, panels, whole, calls, of, hooksOf, hooksSeen, state, events, leak, ssh, home };
}

const hasModule = () => {
  expect(data.machinesTuiDeps, "shared/tui/machines-data.ts exports machinesTuiDeps").toBeDefined();
  for (const [what, key] of Object.entries(DEC_010)) expect(data.MACHINES_KEYS?.[what], `MACHINES_KEYS.${what} is ${key}`).toBe(key);
};
const probe = () => data.machinesTuiProbe!.holdsValue();
/** Submits the open form: Enter walks the fields until the plan or the next step shows. */
async function submit(h: Awaited<ReturnType<typeof fixture>>, until: RegExp, max = 8) {
  for (let i = 0; i < max && !until.test(h.frame()); i++) await h.key("RETURN");
  return h.see(until);
}

describe("Machines actions in the TUI (spec 0119)", () => {
  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 the keys of DEC-010 are in the list keys, in the parity table and on the key bar, and none is global or of spec 0118", async () => {
    hasModule();
    const keys = data.MACHINES_KEYS!;
    const mine = Object.values(DEC_010);
    for (const row of MACHINES_SURFACES) if (row.key) expect(Object.values(keys), row.command).toContain(row.key);
    for (const value of mine) expect(GLOBAL).not.toContain(value);
    // The keys of spec 0118 keep their actions: none of the new keys takes one of them.
    for (const [name, value] of Object.entries(keys)) if (!(name in DEC_010)) expect(mine, name).not.toContain(value);
    for (const [command, key] of [["ssh", "s"], ["run", "x"], ["update", "U"], ["reboot", "B"], ["remote-init", "I"], ["ansible-inventory", "G"], ["runs", "h"]]) {
      expect(MACHINES_SURFACES.find((s) => s.command === command)?.key, command).toBe(key);
    }
    const h = await fixture({ width: 200, height: 60 });
    await h.see("web-1");
    const bar = h.frame().trimEnd().split("\n").at(-1) ?? "";
    for (const k of mine) expect(bar, `key ${k} on the bar`).toMatch(new RegExp(`(^|\\s)${k}\\s`));
    expect(bar).toContain("?");
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 U shows the plan of each machine with the refusals explained, the same key confirms and the result comes per machine, partial too", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.mark("web-1", "db-2", "main-0");
    await h.key("U");
    await h.see("Update the packages");
    const plan = h.frame();
    expect(plan).toMatch(/• web-1.*3 updates/);
    expect(plan).toMatch(/! main-0.*this machine/);
    expect(plan).toMatch(/Press U again/);
    expect(h.of("update").at(-1)!.options["dry-run"]).toBe(true);
    expect(h.of("update").filter((c) => c.options.yes === true)).toHaveLength(0);
    let release = () => {};
    h.state.gate = new Promise<void>((resolve) => (release = resolve));
    h.state.release = release;
    await h.key("U");
    // The plan is in name order: db-2 answers first, and fails.
    await h.see(/✗ db-2/);
    expect(h.frame()).toMatch(/1\/2/);
    expect(h.frame()).toMatch(/… web-1/);
    h.state.gate = undefined;
    release();
    await h.see(/✓ web-1/);
    const result = h.frame();
    expect(result).toMatch(/1 updated, 1 failed/);
    expect(result).toMatch(/web-1.*3 packages.*reboot/i);
    expect(result).toContain("No answer in 15 s.");
    const run = h.of("update").find((c) => c.options.yes === true)!;
    expect(run.args.sort()).toEqual(["db-2", "web-1"]);
    // Any other key leaves the plan without running.
    await h.key("ESCAPE");
    await h.key("U");
    await h.see("Update the packages");
    await h.key("x");
    await h.see(/Cancelled/);
    expect(h.of("update").filter((c) => c.options.yes === true)).toHaveLength(1);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 B shows the refusals of the Swarm and of this machine, then a form with the name of each machine typed, and a requested reboot is not a machine back", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.mark("web-1", "db-2", "evil-3", "main-0");
    await h.key("B");
    await h.see("Reboot");
    const plan = h.frame();
    expect(plan).toMatch(/! db-2.*Swarm/);
    expect(plan).toMatch(/every Swarm/);
    expect(plan).toMatch(/! main-0.*this machine/);
    expect(plan).toMatch(/• web-1/);
    expect(plan).toMatch(/• evil-3/);
    expect(plan).toMatch(/Press B again/);
    expect(h.of("reboot").every((c) => c.options["dry-run"] === true)).toBe(true);
    await h.key("B");
    await h.see(/Type the name of each machine/);
    expect(h.frame()).toMatch(/evil-3/);
    // A wrong name keeps the form and runs nothing; the fields follow the order of the plan.
    await h.type("evil-3");
    await h.key("TAB");
    await h.type("web-x");
    await submit(h, /does not match/, 4);
    expect(h.of("reboot").filter((c) => !c.options["dry-run"])).toHaveLength(0);
    await h.key("ESCAPE");
    await h.see(/Cancelled/);
    expect(h.of("reboot").filter((c) => !c.options["dry-run"])).toHaveLength(0);
    // The names typed right reboot only the machines the plan accepted.
    await h.key("B");
    await h.see("Reboot");
    await h.key("B");
    await h.see(/Type the name of each machine/);
    await h.type("evil-3");
    await h.key("TAB");
    await h.type("web-1");
    await h.key("TAB");
    await submit(h, /sudo password/i);
    await h.type(SUDO);
    await h.key("RETURN");
    await h.see(/✓ evil-3/);
    const run = h.of("reboot").find((c) => !c.options["dry-run"])!;
    expect(run.args.sort()).toEqual(["evil-3", "web-1"]);
    expect(String(run.options["confirm-name"]).split(",").sort()).toEqual(["evil-3", "web-1"]);
    const result = h.frame();
    expect(result).toMatch(/reboot requested/i);
    // A requested reboot never reads as a machine that came back.
    for (const line of result.split("\n").filter((l) => /[✓✗!] (evil-3|web-1)/.test(l))) expect(line).not.toMatch(/\bback\b|came back/);
    expect(h.leak(SUDO)).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 a machine named wait has its own name field, apart from the option to wait for the return", async () => {
    const h = await fixture({ extra: () => { addMachine({ name: "wait", address: "203.0.113.40", user: "deploy" }); setMachineHostFingerprint("wait", FP); } });
    await h.see("web-1");
    await h.pick("wait");
    await h.key("B");
    await h.see(/• wait/);
    await h.key("B");
    await h.see(/Type the name of each machine/);
    await h.type("wait");
    await h.key("TAB");
    await submit(h, /✓ wait/);
    const run = h.of("reboot").find((c) => !c.options["dry-run"])!;
    expect(run.options).toEqual({ "confirm-name": "wait" });
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 G asks the project, the environment and the group, shows the difference of the file before writing and writes only with the same key", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.mark("web-1", "evil-3");
    await h.key("G");
    await h.see("Ansible inventory");
    await h.type("infra");
    await h.key("TAB");
    await h.type("prod");
    await h.key("TAB");
    await h.type("web");
    await submit(h, /Press G again/);
    const plan = h.frame();
    expect(plan).toContain("+++ inventory/hosts.yml");
    expect(plan).toMatch(/\+\s+web-1:/);
    expect(plan).toMatch(/\+\s+ansible_host: 203\.0\.113\.10/);
    expect(plan).toMatch(/infra \/ prod/);
    const dry = h.of("ansible-inventory").at(-1)!;
    expect(dry.options).toMatchObject({ project: "infra", environment: "prod", group: "web", "dry-run": true });
    expect(h.of("ansible-inventory").filter((c) => c.options.yes === true)).toHaveLength(0);
    await h.key("G");
    await h.see(/2 machines in infra \/ prod/);
    expect(h.of("ansible-inventory").find((c) => c.options.yes === true)!.args.sort()).toEqual(["evil-3", "web-1"]);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 h opens the history with the local time, the origin and a clean summary, and draws loading, empty and error", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    h.state.runs = "hold";
    await h.key("h");
    await h.see(/Reading the history/);
    h.state.releaseRuns();
    await h.see("3 packages upgraded");
    const f = h.frame();
    // 12:30 UTC is 09:30 in São Paulo.
    expect(f).toContain("2026-12-29 09:30");
    expect(f).not.toContain("12:30");
    expect(f).toMatch(/✓ ok/);
    expect(f).toMatch(/✗ failed/);
    expect(f).toMatch(/tui/);
    expect(f).not.toContain(ESC);
    expect(f).not.toContain("[2J");
    expect(h.of("runs")).toHaveLength(1);
    await h.key("ESCAPE");
    await h.see(/▌ [■□] /);
    expect(h.frame()).not.toContain("3 packages upgraded");

    h.state.runs = "empty";
    await h.key("h");
    await h.see(/No action recorded yet/);
    expect(h.frame()).toMatch(/U updates|appear here/);
    await h.key("ESCAPE");
    h.state.runs = "fail";
    await h.key("h");
    await h.see(/database is locked/);
    expect(h.frame()).toMatch(/✗/);
    expect(h.frame()).toMatch(/h again|try again/i);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 the record of an action from the TUI has origin tui, and a run that cannot start ends in a failure", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    h.state.realSsh = true;
    await h.pick("web-1");
    await h.key("s");
    await h.see(/closed|back from the terminal/i);
    const rows = withEdition("server", () => listMachineRuns({ machine: "web-1" }));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ action: "ssh", origin: "tui", state: "ok" });
    expect(h.ssh.sshCalls.at(-1)!.req.argv).toContain("-t");
    expect(h.ssh.sshCalls.at(-1)!.req.argv).toContain("StrictHostKeyChecking=yes");
    h.state.realSsh = false;
    h.state.failStart = true;
    await h.key("ESCAPE");
    await h.key("U");
    await h.see(/could not start|spawn ENOENT/i);
    expect(h.frame()).not.toMatch(/… Running/);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 I installs SetupVibe remote with a key-only account: form, plan with the steps, the same key confirms and the result says how to connect", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("web-1");
    await h.key("I");
    await h.see("Install SetupVibe remote");
    await h.type("dev");
    await submit(h, /Press I again/);
    const plan = h.frame();
    expect(plan).toContain("install.sh");
    expect(plan).toMatch(/dev/);
    const dry = h.of("remote-init").at(-1)!;
    expect(dry.args).toEqual(["web-1"]);
    expect(dry.options).toMatchObject({ user: "dev", nopasswd: true, "dry-run": true });
    expect(String(dry.options["ssh-key"])).toMatch(/deploy\.pub$/);
    await h.key("I");
    await h.see(/SetupVibe remote installed on web-1/);
    expect(h.frame()).toMatch(/Connect as dev/);
    expect(h.of("remote-init").find((c) => c.options.yes === true)).toBeDefined();
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 names, addresses and remote output come without control sequences and are cut without breaking the panel", async () => {
    hasModule();
    const h = await fixture({ width: 80, height: 24 });
    await h.see("web-1");
    await h.pick("evil-3");
    await h.key("x");
    await h.see("Run a command");
    await h.type("uptime");
    await submit(h, /Press x again/);
    await h.key("x");
    await h.see(/red line of evil-3/);
    for (const f of h.frames) {
      expect(f).not.toContain(ESC);
      expect(f).not.toContain("[31m");
      for (const line of f.split("\n")) expect([...line].length).toBeLessThanOrEqual(80);
    }
    expect(h.frame()).toContain("…");
  }, LIMIT);

  // Reference frames: the List with the actions, the plan of a reboot and the History, in the four sizes and the three themes.
  // SETUPVIBE_UPDATE_MACHINES_FRAMES=1 writes them again.
  for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
    // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
    test(`AC-029 reference frames of the actions at ${width}x${height}`, async () => {
      hasModule();
      const shots: Record<string, string> = {};
      for (const theme of ["night", "terminal", "day"] as const) {
        const h = await fixture({ width, height, theme });
        await h.see("web-1");
        // The List with its key bar, which lists the actions.
        const list = h.panels() + (h.frame().trimEnd().split("\n").at(-1) ?? "").trimEnd() + "\n";
        await h.mark("web-1", "db-2", "evil-3", "main-0");
        await h.key("B");
        await h.see(/Press B again/);
        const reboot = h.panels();
        await h.key("ESCAPE");
        await h.see(/▌ [■□] /);
        await h.key("h");
        await h.see("2026-12-29 09:30");
        const history = h.panels();
        if (theme === "night") Object.assign(shots, { list, reboot, history });
        else expect({ list, reboot, history }, theme).toEqual({ list: shots.list!, reboot: shots.reboot!, history: shots.history! });
        await cleanup.pop()!();
      }
      for (const [name, text] of Object.entries(shots)) {
        const file = Bun.file(new URL(`./tui-frames/machines-actions-${name}-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_MACHINES_FRAMES === "1") await Bun.write(file, text.endsWith("\n") ? text : `${text}\n`);
        expect(text.endsWith("\n") ? text : `${text}\n`, name).toBe(await file.text());
      }
    }, LIMIT);
  }

  // SPECSFY: SPEC-0119 US-008 FR-012 NFR-006 AC-029
  test("AC-029 reference frame of the History in Portuguese", async () => {
    hasModule();
    const h = await fixture({ lang: "pt-BR", width: 130, height: 40 });
    await h.see("web-1");
    await h.key("h");
    await h.see("2026-12-29 09:30");
    const text = h.panels();
    expect(text).toContain("Histórico");
    expect(text).toContain("2026-12-29 09:30");
    expect(text).not.toMatch(/o que falta|what is missing/i);
    const file = Bun.file(new URL("./tui-frames/machines-actions-history-pt-BR-130x40.txt", import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_MACHINES_FRAMES === "1") await Bun.write(file, text);
    expect(text).toBe(await file.text());
  }, LIMIT);
});

describe("Machines actions in the TUI: terminal and passwords (spec 0119)", () => {
  // SPECSFY: SPEC-0119 US-008 FR-001 FR-012 NFR-001 AC-030
  test("AC-030 s suspends the screen, hands the terminal to ssh and comes back to the same machine, also when ssh fails", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("web-1");
    await h.key("s");
    await h.see(/closed|back from the terminal/i);
    expect(h.events).toEqual(["suspend", "resume"]);
    const first = h.of("ssh")[0]!;
    expect(first.args).toEqual(["web-1"]);
    expect(h.hooksOf(first)?.terminal).toBe(true);
    await h.key("ESCAPE");
    await h.see(/▌ [■□] web-1/);
    h.state.sshCode = 255;
    await h.key("s");
    await h.see(/connect to host 203\.0\.113\.10/);
    expect(h.events).toEqual(["suspend", "resume", "suspend", "resume"]);
    await h.key("ESCAPE");
    await h.see(/▌ [■□] web-1/);
    // Status and the commands in many machines never get the terminal.
    for (const c of h.calls) if (c.path[0] !== "ssh") expect(h.hooksOf(c)?.terminal, c.path.join(" ")).toBeFalsy();
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-001 FR-012 NFR-001 AC-030
  test("AC-030 an unknown or changed identity is refused before the screen leaves", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("app-4");
    await h.key("s");
    await h.see(/identity of app-4 changed/i);
    await h.key("ESCAPE");
    await h.pick("db-2");
    await h.key("s");
    await h.see(/not confirmed|confirm the identity/i);
    expect(h.frame()).toMatch(/c confirms|press c/i);
    expect(h.events).toEqual([]);
    expect(h.of("ssh")).toHaveLength(0);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-001 FR-012 NFR-001 AC-030
  test("AC-030 x opens the field of the command, the plan shows every machine and the whole command, and the output of each scrolls in its panel", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.mark("web-1", "db-2", "app-4");
    await h.key("x");
    await h.see("Run a command");
    const command = "df -h / && uptime --pretty | tee /tmp/uptime-of-the-machine.txt";
    await h.type(command);
    await submit(h, /Press x again/);
    const plan = h.frame();
    // The text of the right panel, line after line, without its borders.
    const right = plan.split("\n").map((line) => line.split("│")[3] ?? "").join("").replace(/\s+/g, "");
    expect(right).toContain(command.replace(/\s+/g, ""));
    expect(plan).toMatch(/• web-1/);
    expect(plan).toMatch(/• db-2/);
    expect(plan).toMatch(/! app-4.*identity/);
    expect(plan).toMatch(/60 s/);
    const dry = h.of("run").at(-1)!;
    expect(dry.options["dry-run"]).toBe(true);
    expect(dry.args).toEqual(["app-4", "db-2", "web-1", "--", command]);
    await h.key("x");
    await h.see(/✗ db-2/);
    await h.see("out web-1 01");
    const top = h.frame();
    expect(top).toMatch(/1 ok, 1 failed/);
    expect(top).not.toContain("END-OF-web-1");
    expect(top).toMatch(/timed out|No answer/);
    for (let i = 0; i < 12; i++) await h.key("ARROW_DOWN");
    await h.see(/out web-1 (1[3-9]|2\d)/);
    await h.key("END");
    await h.see("END-OF-web-1");
    // The cut of the output comes right after its last line.
    expect(h.frame()).toMatch(/2048 bytes/);
    await h.key("ESCAPE");
    await h.see(/▌ [■□] /);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-001 FR-012 NFR-001 AC-030
  test("AC-030 the sudo password of a command is a hidden field, goes only to the run and leaves memory when sent", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("evil-3");
    await h.key("x");
    await h.see("Run a command");
    await h.type("apt-get check");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await submit(h, /Press x again/);
    expect(h.of("run").at(-1)!.options.sudo).toBe(true);
    await h.key("x");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    expect(h.frame()).toContain("•••");
    expect(h.frame()).not.toContain(SUDO);
    expect(probe()).toBe(true);
    await h.key("RETURN");
    await h.see(/✓ evil-3/);
    expect(probe()).toBe(false);
    const run = h.of("run").find((c) => c.options.yes === true)!;
    expect(h.hooksOf(run)?.sudo?.get("evil-3")).toBe(SUDO);
    for (const c of h.calls) expect(JSON.stringify(c)).not.toContain(SUDO);
    expect(h.leak(SUDO)).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-001 FR-012 NFR-001 AC-030
  test("AC-030 the password of the new account of remote init is a hidden field, goes only to the run and is never in the plan, a call or a frame", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("web-1");
    await h.key("I");
    await h.see("Install SetupVibe remote");
    await h.type("dev");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.see(/account password/i);
    await h.key("TAB");
    await h.type(ACCOUNT);
    expect(h.frame()).toMatch(/•••/);
    expect(h.frame()).not.toContain(ACCOUNT);
    expect(probe()).toBe(true);
    await submit(h, /Press I again/);
    const dry = h.of("remote-init").at(-1)!;
    expect(dry.options["password-stdin"]).toBe(true);
    expect(dry.options.nopasswd).toBeUndefined();
    expect(probe()).toBe(true);
    await h.key("I");
    await h.see(/SetupVibe remote installed on web-1/);
    expect(probe()).toBe(false);
    const run = h.of("remote-init").find((c) => c.options.yes === true)!;
    expect(h.hooksOf(run)?.account).toBe(ACCOUNT);
    for (const c of h.calls) expect(JSON.stringify(c)).not.toContain(ACCOUNT);
    expect(h.leak(ACCOUNT)).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0119 US-008 FR-001 FR-012 NFR-001 AC-030
  test("AC-030 the typed values leave memory on cancel, when the view changes, when the run cannot start and when the TUI closes", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("evil-3");
    // Cancel in the sudo field.
    await h.key("U");
    await h.see(/Press U again/);
    await h.key("U");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    expect(probe()).toBe(true);
    await h.key("ESCAPE");
    await h.draw();
    expect(probe()).toBe(false);
    await h.see(/Cancelled/);
    // The account password in a plan, and the view changes.
    await h.key("I");
    await h.see("Install SetupVibe remote");
    await h.type("dev");
    await h.key("TAB");
    await h.key("ARROW_RIGHT");
    await h.key("TAB");
    await h.type(ACCOUNT);
    await submit(h, /Press I again/);
    expect(probe()).toBe(true);
    await h.key("TAB");
    await h.draw();
    expect(probe()).toBe(false);
    // The run that cannot start ends as a failure and drops the value.
    await h.see(/Cancelled|Keys/);
    for (let i = 0; i < 3 && !/\[ ?\S* ?List ?\]/.test(h.frame()); i++) await h.key("TAB");
    await h.pick("evil-3");
    await h.key("U");
    await h.see(/Press U again/);
    await h.key("U");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    h.state.failStart = true;
    await h.key("RETURN");
    await h.see(/could not start|spawn ENOENT/i);
    expect(probe()).toBe(false);
    expect(h.frame()).not.toMatch(/… Running/);
    // Closing the TUI with the field open drops the value too.
    h.state.failStart = false;
    await h.key("ESCAPE");
    await h.key("U");
    await h.see(/Press U again/);
    await h.key("U");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    expect(probe()).toBe(true);
    h.ui.renderer.destroy();
    expect(probe()).toBe(false);
    expect(h.leak(SUDO, ACCOUNT)).toBe(false);
  }, LIMIT);
});

// The test leaves no temporary folder behind.
test("cleanup", () => {
  expect(readdirSync(tmpdir()).filter((name) => name.startsWith("sv-tui-mx-"))).toEqual([]);
});
