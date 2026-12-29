/**
 * Machines screen of the TUI (spec 0118, T039, T040 and T060): the List and
 * Keys views, the detail with the links to the other modules, the forms and
 * the actions with plan, confirmation, progress per machine and result, the
 * hidden field of the sudo password and the terminal handed to `ssh-keygen`
 * and to `ssh`.
 *
 * Nothing here opens SSH, reaches the network, reads `~/.ssh`, the real
 * vault or `~/.setupvibe`: HOME and SETUPVIBE_HOME are temporary folders,
 * the store writes the `service.db` of that folder, every remote command is
 * answered by the fake runner of `machinesTuiDeps.run` and its clock, the
 * real `Bun.spawn` refuses `ssh`, `ssh-keygen`, `ssh-keyscan` and
 * `tailscale`, and `fetch` refuses anything but 127.0.0.1. No
 * `tailscale up|down|set|login|logout` runs.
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
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { HOME_VARIABLE } from "../core/config/paths";
import type { Result } from "../core/cli/registry";
import { mountTui } from "../core/tui/index";
import { availableScreens } from "../core/tui/screens/index";
import { keyedModules } from "../core/tui/screens/ids";
import { addMachine, addMachineOrigin, setMachineHostFingerprint, updateMachineState } from "../machines/store";
import { MACHINES_SURFACES, parityRows } from "../parity";
import { bentoFor } from "../tui/home";
import { resetTuiLanguage } from "../tui/i18n";

type Row = Record<string, any>;
interface Request { path: string[]; args: string[]; options: Record<string, string | boolean> }
interface Hooks { onProgress?: (line: string) => void; sudo?: ReadonlyMap<string, string>; terminal?: boolean }
type Runner = (request: Request, hooks?: Hooks) => Promise<Result>;

const data = (await import("../tui/machines-data.ts").catch(() => ({}))) as {
  machinesTuiDeps?: { run: Runner };
  machinesTuiProbe?: { holdsValue(): boolean };
  MACHINES_KEYS?: Record<string, string>;
};

const LIMIT = 60_000;
const ESC = "\u001b";
const FP = "SHA256:Qm3vJ8kT0pX1yZ2aB4cD5eF6gH7iJ8kL9mN0oP1qR2s";
const SUDO = "S3nh4-do-sudo-Xy9";
/** Fixed time of the last reading, so the reference frames do not change with the clock. */
const SEEN = "2026-12-28T09:30:00.000Z";
const SERVICE: readonly EditionId[] = ["remote", "server", "linux", "omarchy"];

const ok = (value: unknown, code?: ExitCode): Result => ({ data: value, text: "", ...(code ? { code } : {}) });

const UP = (system: string, extra: Row = {}): Row => ({
  status: "up", reason: null, message: null, hint: null, checkedAt: "2026-12-29T12:00:00Z",
  system: { id: "debian", version: "13", name: system, codename: "trixie" }, kernel: "6.12.74", uptimeSeconds: 3 * 86400,
  cpu: { cores: 4, load: [0.4, 0.3, 0.2] }, memory: { totalKb: 8_388_608, availableKb: 4_194_304 },
  disk: { totalKb: 41_943_040, usedKb: 20_971_520, availableKb: 20_971_520 }, updates: 3,
  docker: { installed: true, version: "29.7.2" }, swarm: "active", tailscale: null, missing: {}, ...extra,
});
const DOWN = (reason: string, message: string): Row => ({ ...UP(""), status: reason === "unreachable" ? "down" : "refused", reason, message, hint: null, system: null, cpu: null, memory: null, disk: null, updates: null, docker: null, swarm: null });

interface Options { width?: number; height?: number; theme?: "night" | "day" | "terminal"; lang?: "en" | "pt-BR"; edition?: EditionId; machines?: "full" | "none"; tab?: string; hold?: boolean }

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

function seed() {
  addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", tags: ["prod"] });
  setMachineHostFingerprint("web-1", FP);
  addMachineOrigin("web-1", "swarm", "nodeAbc123");
  addMachineOrigin("web-1", "ansible", "infra/production/web-1");
  addMachineOrigin("web-1", "proxmox", "pve-lab/pve1/101");
  addMachineOrigin("web-1", "tailscale", "nTail01");
  updateMachineState("web-1", UP("Debian GNU/Linux 13 (trixie)", { tailscale: { installed: true, version: "1.104.6", state: "Running" } }), SEEN);
  addMachine({ name: "db-2", address: "203.0.113.20", user: "admin", tags: ["prod"] });
  updateMachineState("db-2", DOWN("unreachable", "No answer in 15 s."), SEEN);
  addMachine({ name: "evil-3", address: "198.51.100.7", user: "ops" });
  setMachineHostFingerprint("evil-3", FP);
  updateMachineState("evil-3", UP(`evil${ESC}[31mRED${ESC}[0m-${"x".repeat(200)}`), SEEN);
  addMachine({ name: "app-4", address: "198.51.100.8", user: "ops" });
  setMachineHostFingerprint("app-4", FP);
  updateMachineState("app-4", DOWN("identity-changed", "The SSH identity of app-4 changed."), SEEN);
}

async function fixture(options: Options = {}) {
  const { width = 130, height = 40, theme = "night", lang = "en", edition = "server", tab = "machines" } = options;
  const root = mkdtempSync(join(tmpdir(), "sv-tui-mc-"));
  const home = join(root, "home");
  const svHome = join(root, ".setupvibe");
  mkdirSync(join(home, ".ssh"), { recursive: true, mode: 0o700 });
  mkdirSync(svHome, { recursive: true });
  writeFileSync(join(svHome, "settings.json"), JSON.stringify({ tui: { theme } }));
  const before = [process.env[HOME_VARIABLE], process.env.HOME, process.env.SETUPVIBE_LANG, process.env.SETUPVIBE_EDITION];
  process.env[HOME_VARIABLE] = svHome;
  process.env.HOME = home;
  process.env.SETUPVIBE_LANG = lang;
  resetTuiLanguage();
  const realSpawn = Bun.spawn;
  const spawned: string[] = [];
  const spawn = spyOn(Bun, "spawn").mockImplementation(((cmd: unknown, opts?: unknown) => {
    const argv = Array.isArray(cmd) ? cmd : (cmd as { cmd: string[] }).cmd;
    const program = String(argv[0] ?? "").split("/").at(-1)!;
    spawned.push(program);
    if (["ssh", "ssh-keygen", "ssh-keyscan", "ssh-add", "tailscale", "sshpass"].includes(program)) throw new Error(`real ${program} called in a TUI machines test`);
    return realSpawn(cmd as never, opts as never);
  }) as never);
  const realFetch = globalThis.fetch;
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: unknown, init?: unknown) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!/^https?:\/\/127\.0\.0\.1[:/]/.test(url)) throw new Error(`real fetch of ${url} in a TUI machines test`);
    return realFetch(input as never, init as never);
  }) as never);
  if (options.machines !== "none") withEdition(edition, seed);

  const calls: Request[] = [];
  const hooksSeen: Array<Hooks | undefined> = [];
  const state = { failStart: false, gate: undefined as Promise<void> | undefined, release: () => {}, keyFails: false, holdList: options.hold === true, releaseList: () => {} };
  const deps = data.machinesTuiDeps;
  const original = deps?.run;
  const fake: Runner = async (request, hooks) => {
    calls.push(request);
    hooksSeen.push(hooks ? { ...hooks, sudo: hooks.sudo ? new Map(hooks.sudo) : undefined } : undefined);
    if (state.failStart) throw new Error("spawn ENOENT");
    const [first, second] = request.path;
    const a = request.args;
    const o = request.options;
    const dry = o["dry-run"] === true;
    if (first === "list" && state.holdList) await new Promise<void>((resolve) => (state.releaseList = () => { state.holdList = false; resolve(); }));
    if (first === "status") {
      const out: Row[] = [];
      for (const name of a) {
        const s = name === "db-2" ? DOWN("unreachable", "No answer in 15 s.") : name === "app-4" ? DOWN("identity-changed", "The SSH identity of app-4 changed.") : UP("Debian GNU/Linux 13 (trixie)");
        withEdition(edition, () => updateMachineState(name, s));
        hooks?.onProgress?.(`${s.status === "up" ? "✓" : s.status === "down" ? "✗" : "!"} ${name} ${s.status}${s.reason ? ` (${s.reason})` : ""}`);
        out.push({ machine: name, ...s });
        if (state.gate) await state.gate;
      }
      return ok({ machines: out }, out.some((s) => s.status !== "up") ? ExitCode.PARTIAL : undefined);
    }
    if (first === "trust") {
      const name = a[0]!;
      if (name === "app-4") throw new AppError(ExitCode.NETWORK_OR_API, "The SSH identity of app-4 changed. Someone may be in the middle.", { reason: "identity-changed", machine: name });
      if (o.fingerprint) {
        withEdition(edition, () => setMachineHostFingerprint(name, String(o.fingerprint)));
        return ok({ machine: name, trusted: true, alreadyTrusted: false, fingerprint: o.fingerprint, keys: [{ type: "ssh-ed25519", fingerprint: FP }] });
      }
      return ok({ machine: name, trusted: false, alreadyTrusted: false, fingerprint: null, keys: [{ type: "ssh-ed25519", fingerprint: FP }, { type: "ecdsa-sha2-nistp256", fingerprint: "SHA256:zZ9yY8xX7wW6vV5uU4tT3sS2rR1qQ0pP9oO8nN7mM6l" }] });
    }
    if (first === "tailscale" && second === "install") {
      const machines = a.map((name) => ({
        machine: name, address: "x", action: name === "web-1" ? "skip" : name === "db-2" ? "refuse" : "install",
        reason: name === "web-1" ? "already-connected" : name === "db-2" ? "unreachable" : null,
        message: name === "web-1" ? "Already in this tailnet." : name === "db-2" ? "No answer in 15 s." : "Install from pkgs.tailscale.com.",
        hint: null, system: { id: "debian", name: "Debian GNU/Linux 13", codename: "trixie" }, method: "apt pkgs.tailscale.com", sudo: name === "evil-3" ? "password" : "nopasswd",
        tag: "tag:setupvibe", keyExpiry: "1 h", nodeId: null, steps: [], probe: null,
      }));
      const plan = { credential: { available: true, tailnet: "example.com", reason: null, next: null }, machines, untouched: ["No port, firewall or sshd_config changes."] };
      if (dry) return ok({ applied: false, plan });
      const results: Row[] = [];
      for (const m of machines) {
        const status = m.action === "skip" ? "skipped" : m.action === "refuse" ? "refused" : m.machine === "app-4" ? "failed" : "connected";
        if (m.sudo === "password" && hooks?.sudo?.get(m.machine) !== SUDO) {
          results.push({ machine: m.machine, status: "refused", reason: "sudo", message: "The sudo password was not accepted.", hint: null });
          continue;
        }
        hooks?.onProgress?.(`${status === "connected" ? "✓" : status === "failed" ? "✗" : "-"} ${m.machine} ${status}`);
        results.push({ machine: m.machine, status, reason: status === "failed" ? "failed" : null, message: status === "failed" ? `apt-get failed ${ESC}[2Jon app-4` : "Done.", hint: null });
        if (state.gate) await state.gate;
      }
      return ok({ applied: true, plan, results }, ExitCode.PARTIAL);
    }
    if (first === "tailscale" && second === "use-address") return dry ? ok({ dryRun: true, machine: a[0], dns: false }) : ok({ machine: a[0], address: "100.64.0.9", previousAddress: "203.0.113.10", fingerprint: FP });
    if (first === "keys" && second === "list") {
      return ok({ keys: [
        { name: "deploy", privatePath: join(home, ".ssh/deploy"), publicPath: join(home, ".ssh/deploy.pub"), type: "ED25519", fingerprint: "SHA256:deployKeyFingerprint0000000000000000000000", comment: "ana@principal", hasPassphrase: true, inAgent: true, publicOnly: false, machines: ["web-1"] },
        { name: "old", privatePath: join(home, ".ssh/old"), publicPath: join(home, ".ssh/old.pub"), type: "RSA", fingerprint: "SHA256:oldKeyFingerprint00000000000000000000000000", comment: `old${ESC}]0;pwned${ESC}\\-key`, hasPassphrase: false, inAgent: false, publicOnly: false, machines: [] },
      ] });
    }
    if (first === "keys" && second === "install") {
      if (dry) return ok({ dryRun: true, machine: a[0], key: o.key });
      if (a[0] === "db-2" && !hooks?.terminal) throw new AppError(ExitCode.NETWORK_OR_API, "db-2 accepts only a password: install a key from a terminal.", { reason: "needs-key", machine: "db-2" });
      return ok({ machine: a[0], keyPath: o.key, status: "installed" });
    }
    if (first === "keys" && second === "remove") return dry ? ok({ dryRun: true, machine: a[0], key: o.key }) : ok({ machine: a[0], status: "removed", activeKey: "deploy" });
    if (first === "keys" && second === "create") {
      if (state.keyFails) throw new AppError(ExitCode.INTERRUPTED, "ssh-keygen was interrupted.");
      return ok({ key: { publicPath: join(home, `.ssh/${a[0]}.pub`) } });
    }
    if (first === "import") {
      const preview = { source: a[0], available: true, reason: null, warnings: [], candidates: [
        { name: "cache-5", originalName: "cache-5", address: "192.0.2.5", user: "ops", port: 22, keyPath: null, sshAlias: "cache-5", originKind: "ssh-config", originRef: "cache-5", status: "new" },
        { name: "web-1", originalName: "web-1", address: "203.0.113.10", user: "deploy", port: 22, keyPath: null, sshAlias: null, originKind: "ssh-config", originRef: "web-1", status: "existing", matchedMachine: "web-1" },
      ] };
      if (o.yes !== true) return ok({ ...preview, applied: false });
      withEdition(edition, () => addMachine({ name: "cache-5", address: "192.0.2.5", user: "ops" }));
      return ok({ source: a[0], applied: true, added: ["cache-5"], existing: ["web-1"], linked: 0, skipped: [] });
    }
    // list, show, add, edit and remove run the real command on the temporary store.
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
    state.releaseList();
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    if (deps && original) deps.run = original;
    spawn.mockRestore();
    fetchSpy.mockRestore();
    const keys = [HOME_VARIABLE, "HOME", "SETUPVIBE_LANG", "SETUPVIBE_EDITION"];
    keys.forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(root, { recursive: true, force: true });
  });
  const frames: string[] = [];
  const frame = () => {
    const f = ui.captureCharFrame();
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
  const open = async (label: string) => {
    const active = new RegExp(`\\[ ?\\S* ?${label} ?\\]`);
    for (let i = 0; i < 6 && !active.test(frame()); i++) await key("TAB");
    return see(active, `the ${label} view`);
  };
  /** Rows of the list: the selected one moves with the arrows. */
  const pick = async (name: string) => {
    const chosen = new RegExp(`▌ [■□] ${name}\\b`);
    for (let i = 0; i < 6 && !chosen.test(frame()); i++) await key("ARROW_UP");
    for (let i = 0; i < 8; i++) {
      if (chosen.test(frame())) return;
      await key("ARROW_DOWN");
    }
    throw new Error(`${name} never got selected:\n${frame()}`);
  };
  const panels = () => frame().split("\n").slice(2, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
  const leak = () => frames.some((f) => f.includes(SUDO)) || frames.some((f) => f.includes(ESC));
  /** The last call that is not a reading of the lists. */
  const action = () => calls.findLast((c) => !["list", "show"].includes(c.path.join(" ")) && c.path.join(" ") !== "keys list");
  return { ui, frame, frames, draw, see, key, type, open, pick, panels, calls, action, hooksSeen, state, events, spawned, leak, home };
}

const hasModule = () => {
  expect(data.machinesTuiDeps, "shared/tui/machines-data.ts exports machinesTuiDeps").toBeDefined();
  expect(data.MACHINES_KEYS, "shared/tui/machines-data.ts exports MACHINES_KEYS").toBeDefined();
};

describe("Machines screen of the TUI", () => {
  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 the screen exists in the four editions without a digit, after Ansible, and the Home draws its card", () => {
    hasModule();
    for (const id of SERVICE) {
      withEdition(id, () => {
        const ids = availableScreens().map((s) => s.id);
        expect(ids, id).toContain("machines");
        expect(ids.indexOf("machines"), id).toBe(ids.indexOf("ansible") + 1);
        expect(keyedModules(availableScreens()).map((s) => s.id), id).not.toContain("machines");
        expect(keyedModules(availableScreens()), id).toHaveLength(10);
        expect(bentoFor(availableScreens()).flat().map((cell) => cell.id), id).toContain("machines");
      });
    }
    for (const id of ["macos", "windows", "wsl"] as EditionId[]) expect(withEdition(id, () => availableScreens().map((s) => s.id)), id).not.toContain("machines");
  });

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 the Home opens Machines from its card, and the digits keep their modules", async () => {
    hasModule();
    const h = await fixture({ tab: "overview", width: 130, height: 40 });
    await h.see("Machines");
    const home = h.frame();
    expect(home).toMatch(/Machines/);
    expect(home).toMatch(/2\/4/);
    for (let i = 0; i < 6; i++) await h.key("ARROW_DOWN");
    for (let i = 0; i < 6 && !h.frame().includes("Machines you administer"); i++) {
      await h.key("ARROW_RIGHT");
      await h.key("RETURN");
      if (!h.frame().includes("Machines you administer")) await h.key("ESCAPE");
    }
    await h.see("Machines you administer");
    await h.key("ESCAPE");
    await h.key("9");
    await h.see(/Docker/);
    expect(h.frame()).not.toContain("Machines you administer");
    // The Home is one instance for the whole run: its selection goes back to the first card for the next test file.
    await h.key("ESCAPE");
    await h.see(/Inventory|Inventário/);
    for (let i = 0; i < 6; i++) await h.key("ARROW_UP");
    for (let i = 0; i < 6; i++) await h.key("ARROW_LEFT");
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 List and Keys views with summary cards, meters and the three-signal selection", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    const list = h.frame();
    expect(list).toMatch(/\[ ?\S* ?List ?\]/);
    expect(list).toContain("Keys");
    expect(list).toMatch(/Answer\S*.*2\/4/);
    expect(list).toMatch(/━/);
    expect(list).toContain("No answer");
    expect(list).toContain("No identity");
    expect(list).toContain("With Tailscale");
    await h.pick("db-2");
    expect(h.frame()).toMatch(/▌ [■□] db-2/);
    await h.open("Keys");
    await h.see("deploy");
    expect(h.frame()).toContain("ED25519");
    expect(h.frame()).toContain("web-1");
    expect(h.leak()).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 the keys of DEC-010 are the ones of the parity table, and none of them is a global key", () => {
    hasModule();
    const keys = data.MACHINES_KEYS!;
    for (const row of MACHINES_SURFACES) if (row.key) expect(Object.values(keys), row.command).toContain(row.key);
    for (const global of ["E", "L", "T", "P", "M", "q", "?", "0", "1", "9"]) expect(Object.values(keys)).not.toContain(global);
    for (const id of SERVICE) {
      const row = parityRows(id).find((r) => r.tui === "machines")!;
      expect(row.actions.filter((a) => a.key).map((a) => a.key).sort(), id).toEqual(MACHINES_SURFACES.filter((s) => s.key).map((s) => s.key!).sort());
    }
  });

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 u reads the marked machines with progress per machine and keeps the partial result", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    let release = () => {};
    h.state.gate = new Promise<void>((resolve) => (release = resolve));
    h.state.release = release;
    await h.key("a");
    await h.see(/4 marked/);
    await h.key("u");
    // The list is in name order: app-4 answers first, with its changed identity.
    await h.see(/[!✗] app-4/);
    expect(h.frame()).toMatch(/1\/4/);
    expect(h.frame()).toMatch(/… db-2|… app-4|… evil-3/);
    h.state.gate = undefined;
    release();
    await h.see(/✗ db-2/);
    await h.see(/2 of 4 answered|2\/4/);
    expect(h.calls.find((c) => c.path[0] === "status")!.args.sort()).toEqual(["app-4", "db-2", "evil-3", "web-1"]);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 t shows the plan with every marked machine, the same key confirms and the result comes per machine, partial too", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("app-4");
    await h.key(" ");
    await h.pick("web-1");
    await h.key(" ");
    await h.see(/2 marked/);
    await h.key("t");
    await h.see("Install Tailscale");
    const plan = h.frame();
    expect(plan).toContain("web-1");
    expect(plan).toContain("app-4");
    expect(plan).toMatch(/skip|already/i);
    expect(plan).toMatch(/Press t again/);
    expect(h.action()!.options["dry-run"]).toBe(true);
    await h.key("t");
    await h.see(/✗ app-4/);
    const result = h.frame();
    expect(result).toMatch(/- web-1|↷ web-1/);
    expect(result).toMatch(/partial|1 failed/i);
    expect(result).not.toContain(`${ESC}[2J`);
    expect(h.action()!.options.yes).toBe(true);
    // Any other key leaves the plan without running.
    await h.key("t");
    await h.see("Install Tailscale");
    const runs = h.calls.filter((c) => c.path.join(" ") === "tailscale install" && c.options.yes === true).length;
    await h.key("x");
    await h.see(/Cancelled|cancel/i);
    expect(h.calls.filter((c) => c.path.join(" ") === "tailscale install" && c.options.yes === true).length).toBe(runs);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 R removes only after the name is typed, c shows the whole fingerprint and a changed identity has no way around", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("db-2");
    await h.key("c");
    await h.see(FP);
    expect(h.frame()).toContain("SHA256:zZ9yY8xX7wW6vV5uU4tT3sS2rR1qQ0pP9oO8nN7mM6l");
    await h.key("c");
    await h.see(/Trusted|✓/);
    expect(h.action()!.options.fingerprint).toBe(FP);

    await h.pick("app-4");
    await h.key("c");
    await h.see(/identity of app-4 changed/i);
    expect(h.frame()).not.toMatch(/Press c again/);
    await h.key("c");
    expect(h.calls.filter((c) => c.path[0] === "trust" && c.args[0] === "app-4" && c.options.fingerprint)).toHaveLength(0);

    await h.key("ESCAPE");
    await h.pick("evil-3");
    await h.key("R");
    await h.see(/Type evil-3/);
    await h.type("evil-");
    await h.key("RETURN");
    await h.see(/does not match|não confere/);
    expect(h.calls.filter((c) => c.path[0] === "remove")).toHaveLength(0);
    await h.type("3");
    await h.key("RETURN");
    await h.see(/Removed evil-3|evil-3 left/);
    expect(h.calls.find((c) => c.path[0] === "remove")!.options["confirm-name"]).toBe("evil-3");
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 n adds in a form, e edits, i imports with the preview, w switches the address and k installs a key, each with its plan", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    // The first field is now the paste field (spec 0122): Tab goes to the name.
    await h.key("TAB");
    await h.type("lab-6");
    await h.key("TAB");
    await h.type("192.0.2.66");
    await h.key("TAB");
    await h.type("ops");
    for (let i = 0; i < 6 && !/Press n again/.test(h.frame()); i++) await h.key("RETURN");
    await h.see(/Press n again/);
    await h.key("n");
    await h.see("lab-6");
    expect(h.calls.find((c) => c.path[0] === "add")!.options.address).toBe("192.0.2.66");

    await h.pick("web-1");
    await h.key("e");
    await h.see("Edit web-1");
    await h.key("ESCAPE");

    await h.key("i");
    await h.see("Import machines");
    for (let i = 0; i < 6 && !/cache-5/.test(h.frame()); i++) await h.key("RETURN");
    await h.see("cache-5");
    expect(h.frame()).toMatch(/new/);
    await h.key("i");
    await h.see(/1 added|cache-5/);

    await h.pick("web-1");
    await h.key("w");
    await h.see(/Press w again/);
    await h.key("w");
    await h.see("100.64.0.9");

    await h.key("k");
    await h.see("Install a key");
    for (let i = 0; i < 6 && !/Press k again/.test(h.frame()); i++) await h.key("RETURN");
    await h.see(/Press k again/);
    await h.key("k");
    await h.see(/installed/i);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 the states: loading, empty with the way to add or import, nothing selected, no answer, changed identity and error", async () => {
    hasModule();
    const empty = await fixture({ machines: "none", hold: true });
    await empty.see(/Reading the machines/);
    empty.state.releaseList();
    await empty.see("No machines yet");
    expect(empty.frame()).toMatch(/n.*add.*i.*import/i);
    await empty.key("u");
    await empty.see(/Choose a machine|No machines/);
    await empty.key("R");
    await empty.see(/Choose a machine/);
    expect(empty.calls.filter((c) => c.path[0] === "remove")).toHaveLength(0);

    const h = await fixture();
    await h.see("web-1");
    expect(h.frame()).toMatch(/✗ no answer|✗ sem resposta/);
    expect(h.frame()).toMatch(/! identity changed/);
    expect(h.frame()).toMatch(/never confirmed|not confirmed|to confirm/);
    h.state.failStart = true;
    await h.key("u");
    await h.see(/✗/);
    await h.see(/could not start|spawn ENOENT/i);
    expect(h.frame()).not.toMatch(/… Reading/);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 names, addresses and remote text come without control sequences and are cut without breaking the table", async () => {
    hasModule();
    const h = await fixture({ width: 80, height: 24 });
    await h.see("web-1");
    await h.pick("evil-3");
    await h.key("RETURN");
    await h.see(/evil.*RED/);
    const f = h.frame();
    expect(f).not.toContain(ESC);
    expect(f).not.toContain("[31m");
    for (const line of f.split("\n")) expect([...line].length).toBeLessThanOrEqual(80);
    expect(f).toContain("…");
    await h.key("ESCAPE");
    await h.open("Keys");
    await h.see("old");
    expect(h.frame()).not.toContain("pwned\u001b");
    expect(h.frame()).not.toContain("]0;");
  }, LIMIT);

  // Reference frames: four sizes in the night theme, the same text in terminal and day, and one in Portuguese.
  // SETUPVIBE_UPDATE_MACHINES_FRAMES=1 writes them again.
  for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
    // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
    test(`AC-039 reference frames of the List, the Keys and a batch plan at ${width}x${height}`, async () => {
      hasModule();
      const shots: Record<string, string> = {};
      for (const theme of ["night", "terminal", "day"] as const) {
        const h = await fixture({ width, height, theme });
        await h.see("web-1");
        const list = h.panels();
        await h.key("a");
        await h.key("t");
        await h.see("Install Tailscale");
        const plan = h.panels();
        await h.key("ESCAPE");
        await h.open("Keys");
        await h.see("deploy");
        const keys = h.panels();
        if (theme === "night") Object.assign(shots, { list, plan, keys });
        else expect({ list, plan, keys }, theme).toEqual({ list: shots.list!, plan: shots.plan!, keys: shots.keys! });
        await cleanup.pop()!();
      }
      for (const [name, text] of Object.entries(shots)) {
        const file = Bun.file(new URL(`./tui-frames/machines-${name}-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_MACHINES_FRAMES === "1") await Bun.write(file, text);
        expect(text, name).toBe(await file.text());
      }
    }, LIMIT);
  }

  // SPECSFY: SPEC-0118 US-009 FR-019 NFR-006 AC-039
  test("AC-039 reference frame of the List in Portuguese", async () => {
    hasModule();
    const h = await fixture({ lang: "pt-BR", width: 130, height: 40 });
    await h.see("web-1");
    await h.see("Lista");
    const text = h.panels();
    expect(text).toContain("Respondem");
    expect(text).toContain("Container".length ? "Chaves" : "");
    expect(text).not.toMatch(/o que falta|what is missing/i);
    const file = Bun.file(new URL("./tui-frames/machines-list-pt-BR-130x40.txt", import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_MACHINES_FRAMES === "1") await Bun.write(file, text);
    expect(text).toBe(await file.text());
  }, LIMIT);
});

describe("Machines screen: keys and terminal", () => {
  // SPECSFY: SPEC-0118 US-009 FR-006 FR-009 FR-019 NFR-001 AC-040
  test("AC-040 n in the Keys view suspends the screen, runs ssh-keygen with the terminal and comes back, also when it fails", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.open("Keys");
    await h.see("deploy");
    await h.key("n");
    await h.see("New SSH key");
    await h.type("lab");
    for (let i = 0; i < 6 && !h.events.includes("resume"); i++) await h.key("RETURN");
    await h.see(/lab\.pub|Created/);
    expect(h.events.slice(0, 2)).toEqual(["suspend", "resume"]);
    const created = h.calls.find((c) => c.path.join(" ") === "keys create")!;
    expect(created.args).toEqual(["lab"]);
    expect(h.hooksSeen[h.calls.indexOf(created)]?.terminal).toBe(true);

    h.state.keyFails = true;
    await h.key("n");
    await h.see("New SSH key");
    await h.type("lab2");
    for (let i = 0; i < 6 && h.events.length < 4; i++) await h.key("RETURN");
    await h.see(/interrupted/);
    expect(h.events).toEqual(["suspend", "resume", "suspend", "resume"]);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-009 FR-019 NFR-001 AC-040
  test("AC-040 installing a key on a machine that takes only a password hands the terminal to ssh, and batch runs never do", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("db-2");
    await h.key("k");
    await h.see("Install a key");
    for (let i = 0; i < 6 && !/Press k again/.test(h.frame()); i++) await h.key("RETURN");
    await h.see(/Press k again/);
    await h.key("k");
    await h.see(/only a password/);
    await h.see(/terminal/);
    expect(h.events).toEqual([]);
    const batch = h.calls.filter((c) => c.path.join(" ") === "keys install" && c.options.yes === true);
    expect(h.hooksSeen[h.calls.indexOf(batch[0]!)]?.terminal).toBeFalsy();
    await h.key("k");
    await h.see(/installed/i);
    expect(h.events).toEqual(["suspend", "resume"]);
    const tty = h.calls.filter((c) => c.path.join(" ") === "keys install" && c.options.yes === true).at(-1)!;
    expect(h.hooksSeen[h.calls.indexOf(tty)]?.terminal).toBe(true);
    // Status and the Tailscale install never get the terminal.
    for (const [i, c] of h.calls.entries()) if (c.path[0] === "status" || c.path[0] === "tailscale") expect(h.hooksSeen[i]?.terminal, c.path.join(" ")).toBeFalsy();
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-009 FR-019 NFR-001 AC-040
  test("AC-040 the sudo password is a hidden field, goes only to the run and leaves memory when sent", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("evil-3");
    await h.key("t");
    await h.see("Install Tailscale");
    await h.key("t");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    expect(h.frame()).toContain("•••");
    expect(h.frame()).not.toContain(SUDO);
    expect(data.machinesTuiProbe!.holdsValue()).toBe(true);
    await h.key("RETURN");
    await h.see(/✓ evil-3/);
    expect(data.machinesTuiProbe!.holdsValue()).toBe(false);
    const run = h.calls.findIndex((c) => c.path.join(" ") === "tailscale install" && c.options.yes === true);
    expect(h.hooksSeen[run]?.sudo?.get("evil-3")).toBe(SUDO);
    for (const c of h.calls) expect(JSON.stringify(c)).not.toContain(SUDO);
    expect(h.leak()).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-009 FR-019 NFR-001 AC-040
  test("AC-040 the sudo password leaves memory on cancel, when the run cannot start and when the TUI closes", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("evil-3");
    // Cancel.
    await h.key("t");
    await h.see("Install Tailscale");
    await h.key("t");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    expect(data.machinesTuiProbe!.holdsValue()).toBe(true);
    await h.key("ESCAPE");
    await h.draw();
    expect(data.machinesTuiProbe!.holdsValue()).toBe(false);
    // The run that cannot start ends as a failure and drops the value.
    await h.key("t");
    await h.see("Install Tailscale");
    await h.key("t");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    h.state.failStart = true;
    await h.key("RETURN");
    await h.see(/could not start|spawn ENOENT/i);
    expect(data.machinesTuiProbe!.holdsValue()).toBe(false);
    expect(h.frame()).not.toMatch(/… Installing|… Running/);
    expect(h.leak()).toBe(false);
    // Closing the TUI with the field open drops the value too.
    h.state.failStart = false;
    await h.key("t");
    await h.see("Install Tailscale");
    await h.key("t");
    await h.see(/sudo password/i);
    await h.type(SUDO);
    expect(data.machinesTuiProbe!.holdsValue()).toBe(true);
    h.ui.renderer.destroy();
    expect(data.machinesTuiProbe!.holdsValue()).toBe(false);
  }, LIMIT);
});

describe("Machines screen: links", () => {
  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030 the detail lists the links to Swarm, Ansible, Proxmox and Tailscale with their destination", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("web-1");
    await h.key("RETURN");
    await h.see("nodeAbc123");
    const f = h.frame();
    expect(f).toContain("infra / production / web-1");
    expect(f).toContain("pve-lab / pve1 / 101");
    expect(f).toContain("nTail01");
    expect(f).toMatch(/g opens/);
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030 g opens the module of the chosen link", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("web-1");
    await h.key("RETURN");
    await h.see("nodeAbc123");
    await h.key("g");
    await h.see(/Docker/);
    expect(h.frame()).not.toContain("Machines you administer");
    await h.key("ESCAPE");
    await h.see("Home");
  }, LIMIT);

  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030 j walks the links in the detail and a machine without links says so", async () => {
    hasModule();
    const h = await fixture();
    await h.see("web-1");
    await h.pick("web-1");
    await h.key("RETURN");
    await h.see("nodeAbc123");
    await h.key("j");
    await h.key("j");
    await h.see(/▸ .*pve-lab/);
    await h.key("ESCAPE");
    await h.pick("db-2");
    await h.key("RETURN");
    await h.see(/No links|Sem vínculos/);
    await h.key("g");
    await h.see(/No links|Sem vínculos/);
    expect(h.frame()).toContain("Machines you administer");
  }, LIMIT);
});

// The test leaves no temporary folder behind.
test("cleanup", () => {
  expect(readdirSync(tmpdir()).filter((name) => name.startsWith("sv-tui-mc-"))).toEqual([]);
});
