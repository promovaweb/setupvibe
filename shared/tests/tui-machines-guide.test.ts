/**
 * Machines screen guide of the TUI (spec 0122, T003 and T008): the next
 * step translated from the `nextStep` the command returns, the paste field
 * of the add form read by `parseSshPaste`, the help of the focused field
 * and the guided start of the empty list.
 *
 * Nothing here opens SSH or reaches the network: HOME and SETUPVIBE_HOME
 * are temporary folders under `tmpdir()`, every command is answered by the
 * fake runner of `machinesTuiDeps.run`, the real `Bun.spawn` refuses `ssh`
 * and friends, and `fetch` refuses anything but 127.0.0.1. Examples use
 * 203.0.113.x, 198.51.100.x, 100.64.0.x and the provider `staycloud`.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { withEdition, type EditionId } from "../core/app/edition";
import { HOME_VARIABLE } from "../core/config/paths";
import type { Result } from "../core/cli/registry";
import { mountTui } from "../core/tui/index";
import { resetTuiLanguage } from "../tui/i18n";
import { readFrame } from "./tui-frame.ts";

type Row = Record<string, any>;
interface Request { path: string[]; args: string[]; options: Record<string, string | boolean> }
type Runner = (request: Request, hooks?: Row) => Promise<Result>;

const data = (await import("../tui/machines-data.ts").catch(() => ({}))) as {
  machinesTuiDeps?: { run: Runner };
};

const LIMIT = 60_000;
const FP = "SHA256:Qm3vJ8kT0pX1yZ2aB4cD5eF6gH7iJ8kL9mN0oP1qR2s";
const SEEN = "2026-12-28T09:30:00.000Z";
const ok = (value: unknown): Result => ({ data: value, text: "" });

const UP = (extra: Row = {}): Row => ({
  status: "up", reason: null, message: null, hint: null, checkedAt: "2026-12-29T12:00:00Z",
  system: { id: "debian", version: "13", name: "Debian GNU/Linux 13 (trixie)", codename: "trixie" },
  cpu: { cores: 4, load: [0.4, 0.3, 0.2] }, memory: { totalKb: 8_388_608, availableKb: 4_194_304 },
  disk: { totalKb: 41_943_040, usedKb: 20_971_520, availableKb: 20_971_520 }, updates: 0,
  docker: { installed: true, version: "29.7.2" }, swarm: "inactive",
  tailscale: { installed: true, version: "1.104.6", state: "Running" }, missing: {}, ...extra,
});

function machine(name: string, stepId: string, level: string, change: Row = {}): Row {
  return {
    name, address: "203.0.113.10", user: "deploy", port: 22, keyPath: null, sshAlias: null,
    tags: [], hostFingerprint: FP, previousAddress: null, lastState: UP(), lastCheckedAt: SEEN,
    createdAt: SEEN, updatedAt: SEEN, origins: [{ machine: name, kind: "manual", ref: "manual", importedAt: SEEN }], links: [],
    nextStep: { id: stepId, level, command: `setupvibe server machines ${stepId === "updates" ? "update" : stepId === "disk-full" ? "ssh" : stepId === "identity-unknown" ? "trust" : "status"} ${name}` },
    ...change,
  };
}

const FULL: Row[] = [
  machine("web-1", "identity-unknown", "warn", { hostFingerprint: null, lastState: null, lastCheckedAt: null, address: "203.0.113.10" }),
  machine("db-1", "updates", "warn", { address: "198.51.100.20", lastState: UP({ updates: 3 }) }),
  machine("cache-1", "ok", "ok", { address: "100.64.0.10" }),
];

interface Options { width?: number; height?: number; lang?: "en" | "pt-BR"; machines?: Row[] }

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function fixture(options: Options = {}) {
  const { width = 130, height = 40, lang = "en", machines = FULL } = options;
  const root = mkdtempSync(join(tmpdir(), "sv-tui-mg-"));
  const home = join(root, "home");
  const svHome = join(root, ".setupvibe");
  mkdirSync(join(home, ".ssh"), { recursive: true, mode: 0o700 });
  mkdirSync(svHome, { recursive: true });
  writeFileSync(join(svHome, "settings.json"), JSON.stringify({ tui: { theme: "night" } }));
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
    if (["ssh", "ssh-keygen", "ssh-keyscan", "ssh-add", "tailscale", "sshpass"].includes(program)) throw new Error(`real ${program} called in a TUI machines guide test`);
    return realSpawn(cmd as never, opts as never);
  }) as never);
  const realFetch = globalThis.fetch;
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: unknown, init?: unknown) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!/^https?:\/\/127\.0\.0\.1[:/]/.test(url)) throw new Error(`real fetch of ${url} in a TUI machines guide test`);
    return realFetch(input as never, init as never);
  }) as never);

  const calls: Request[] = [];
  const deps = data.machinesTuiDeps;
  const original = deps?.run;
  const fake: Runner = async (request) => {
    calls.push(request);
    const [first, second] = request.path;
    if (first === "list") return ok({ machines });
    if (first === "show") return ok({ machine: machines.find((m) => m.name === request.args[0]) ?? machines[0], terminal: "setupvibe server machines ssh web-1" });
    if (first === "keys" && second === "list") return ok({ keys: [] });
    if (first === "add") return ok({ machine: { name: request.args[0] } });
    return ok({});
  };
  if (deps) deps.run = fake;

  const ui = await createTestRenderer({ width, height });
  spyOn(ui.renderer, "suspend").mockImplementation(async () => {});
  spyOn(ui.renderer, "resume").mockImplementation(async () => {});
  process.env.SETUPVIBE_EDITION = "server";
  const closed = withEdition("server" as EditionId, () => mountTui(ui.renderer, { initialTab: "machines" }));
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    if (deps && original) deps.run = original;
    spawn.mockRestore();
    fetchSpy.mockRestore();
    [HOME_VARIABLE, "HOME", "SETUPVIBE_LANG", "SETUPVIBE_EDITION"].forEach((key, i) => {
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
  /** The segment of the add form that starts with `label`, below the title of the form: the panels behind it share the same screen rows. */
  const lineWith = (label: string) => {
    const lines = frame().split("\n");
    const start = lines.findIndex((line) => line.includes("Add a machine") || line.includes("Adicionar"));
    for (const line of lines.slice(Math.max(0, start))) {
      for (const segment of line.split("│")) if (segment.trim().startsWith(label)) return segment;
    }
    return "";
  };
  return { ui, frame, frames, draw, see, key, type, pick, calls, spawned, lineWith };
}

describe("AC-010 next step in the TUI", () => {
  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 FR-011 AC-010
  test("the line of each machine shows the short next step with symbol and word", async () => {
    const h = await fixture();
    await h.see("web-1");
    const f = h.frame();
    expect(f).toContain("confirm identity");
    expect(f).toContain("update");
    expect(f).toContain("up to date");
    expect(f).toMatch(/[!✓→✗] /);
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 FR-011 AC-010
  test("the detail shows the same step in full, with the key and the command that resolve it", async () => {
    const h = await fixture();
    await h.see("db-1");
    await h.pick("db-1");
    await h.key("RETURN");
    await h.see("updates pending");
    const f = h.frame();
    expect(f).toContain("Press U");
    expect(f).toContain("machines update db-1");
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 FR-011 AC-010
  test("the TUI translates the received nextStep and does not compute another one", async () => {
    const odd = [
      machine("fine-1", "disk-full", "error", { address: "203.0.113.30" }),
      machine("down-1", "ok", "ok", { address: "198.51.100.30", lastState: { status: "down", reason: "unreachable", system: null, memory: null, disk: null, updates: null } }),
    ];
    const h = await fixture({ machines: odd });
    await h.see("fine-1");
    expect(h.frame()).toContain("free disk space");
    expect(h.frame()).toContain("up to date");
    await h.pick("fine-1");
    await h.key("RETURN");
    await h.see("disk is at 90%");
    expect(h.frame()).toContain("Press s");
  }, LIMIT);
});

describe("AC-011 paste of an ssh command in the TUI form", () => {
  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("pasting ssh deploy@203.0.113.10 -p 2222 fills user, address and port and says what it understood", async () => {
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    await h.type("ssh deploy@203.0.113.10 -p 2222");
    await h.key("TAB");
    const f = h.frame();
    expect(f).toContain("Understood");
    expect(f).toContain("deploy@203.0.113.10");
    expect(h.lineWith("Address")).toContain("203.0.113.10");
    expect(h.lineWith("User")).toContain("deploy");
    expect(h.lineWith("Port")).toContain("2222");
    expect(h.spawned).toEqual([]);
    expect(h.calls.filter((c) => !["list", "show", "keys"].includes(c.path[0] ?? ""))).toEqual([]);
    // Saving uses the filled fields.
    await h.type("lab-9");
    for (let i = 0; i < 6 && !/Press n again/.test(h.frame()); i++) await h.key("RETURN");
    await h.see(/Press n again/);
    await h.key("n");
    const add = h.calls.find((c) => c.path[0] === "add")!;
    expect(add.args).toEqual(["lab-9"]);
    expect(add.options).toMatchObject({ address: "203.0.113.10", user: "deploy", port: "2222" });
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("an address corrected by hand after the paste is the one that is saved", async () => {
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    await h.type("ssh deploy@203.0.113.10 -p 2222");
    await h.key("TAB");
    await h.type("lab-9");
    await h.key("TAB");
    await h.key("END");
    await h.key("BACKSPACE");
    await h.key("BACKSPACE");
    await h.type("99");
    expect(h.lineWith("Address")).toContain("203.0.113.99");
    for (let i = 0; i < 6 && !/Press n again/.test(h.frame()); i++) await h.key("RETURN");
    await h.see(/Press n again/);
    await h.key("n");
    const add = h.calls.find((c) => c.path[0] === "add")!;
    expect(add.options).toMatchObject({ address: "203.0.113.99", user: "deploy", port: "2222" });
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("an unknown option and a remote command are listed as ignored and fill nothing else", async () => {
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    await h.type("ssh -v -o StrictHostKeyChecking=no ops@198.51.100.20 uptime");
    await h.key("TAB");
    const f = h.frame();
    expect(f).toContain("Ignored");
    expect(f).toContain("-v");
    expect(f).toContain("uptime");
    expect(h.lineWith("Address")).toContain("198.51.100.20");
    expect(h.lineWith("User")).toContain("ops");
    expect(h.spawned).toEqual([]);
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("text with a shell sign or an invalid port fills no field and runs nothing", async () => {
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    await h.type("ssh deploy@203.0.113.10; rm -rf");
    await h.key("TAB");
    expect(h.frame()).toMatch(/did not understand|not understood/i);
    expect(h.lineWith("Address")).not.toContain("203.0.113.10");
    expect(h.calls.filter((c) => !["list", "show", "keys"].includes(c.path[0] ?? ""))).toEqual([]);
    expect(h.spawned).toEqual([]);
    await h.key("ESCAPE");
    await h.key("n");
    await h.see("Add a machine");
    await h.type("ssh deploy@203.0.113.10 -p 70000");
    await h.key("TAB");
    expect(h.frame()).toMatch(/did not understand|not understood/i);
    expect(h.lineWith("Port")).not.toContain("70000");
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("user@host:port and a key path fill the fields too", async () => {
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    await h.type("ssh -i ~/.ssh/staycloud deploy@203.0.113.11:2022");
    await h.key("TAB");
    expect(h.lineWith("Address")).toContain("203.0.113.11");
    expect(h.lineWith("User")).toContain("deploy");
    expect(h.lineWith("Port")).toContain("2022");
    expect(h.lineWith("Key")).toContain("staycloud");
  }, LIMIT);
});

describe("AC-009 guided start of the empty list", () => {
  // SPECSFY: SPEC-0122 US-003 FR-003 FR-004 FR-009 FR-010 NFR-001 AC-009
  test("without machines the list says what it is for, what to have at hand and the add and import keys (en)", async () => {
    const h = await fixture({ machines: [] });
    await h.see("No machines yet");
    const f = h.frame();
    expect(f).toMatch(/administer.*SSH|servers you administer/i);
    expect(f).toMatch(/Have at hand|What to have/i);
    expect(f).toContain("203.0.113.10");
    expect(f).toMatch(/\bn\b.*[Aa]dd/);
    expect(f).toMatch(/\bi\b.*[Ii]mport/);
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-003 FR-003 FR-004 FR-009 FR-010 NFR-001 AC-009
  test("without machines the guided start is complete in Portuguese", async () => {
    const h = await fixture({ machines: [], lang: "pt-BR" });
    await h.see("Nenhuma máquina");
    const f = h.frame();
    expect(f).toMatch(/servidores.*SSH|administra.*SSH/i);
    expect(f).toMatch(/Tenha em mãos|em mãos/i);
    expect(f).toContain("deploy@203.0.113.10");
    expect(f).toMatch(/\bn\b.*adicionar/i);
    expect(f).toMatch(/\bi\b.*importar/i);
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-003 FR-003 FR-004 FR-009 FR-010 NFR-001 AC-009
  test("the guided start fits 80x24 without a line wider than the terminal", async () => {
    const h = await fixture({ machines: [], width: 80, height: 24 });
    await h.see("No machines yet");
    for (const line of h.frame().split("\n")) expect([...line].length).toBeLessThanOrEqual(80);
    expect(h.frame()).toMatch(/\bn\b.*[Aa]dd/);
    expect(h.frame()).toMatch(/\bi\b.*[Ii]mport/);
  }, LIMIT);
});

describe("AC-013 help of the focused field, by keyboard, in both languages", () => {
  // SPECSFY: SPEC-0122 US-002 US-003 FR-010 FR-011 NFR-003 AC-013
  test("Tab moves the help with the focus in English: what it is, where to find it and an example", async () => {
    const h = await fixture();
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    expect(h.frame()).toContain("deploy@203.0.113.10");
    await h.key("TAB");
    expect(h.frame()).toMatch(/web-1/);
    await h.key("TAB");
    expect(h.frame()).toMatch(/the IP or name of the server/);
    await h.key("TAB");
    expect(h.frame()).toMatch(/deploy/);
    expect(h.frame()).not.toContain("SHA256:");
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-002 US-003 FR-010 FR-011 NFR-003 AC-013
  test("Tab moves the help with the focus in Portuguese, with no English field help left", async () => {
    const h = await fixture({ lang: "pt-BR" });
    await h.see("web-1");
    await h.key("n");
    await h.see("Adicionar");
    expect(h.frame()).toContain("deploy@203.0.113.10");
    await h.key("TAB");
    expect(h.frame()).toContain("web-1");
    await h.key("TAB");
    expect(h.frame()).toMatch(/painel do provedor/);
    expect(h.frame()).not.toMatch(/Paste the ssh|Where to find/);
  }, LIMIT);

  // SPECSFY: SPEC-0122 US-002 US-003 FR-010 FR-011 NFR-003 AC-013
  test("at 80x24 the help of the focused field stays on screen and no line overflows", async () => {
    const h = await fixture({ width: 80, height: 24 });
    await h.see("web-1");
    await h.key("n");
    await h.see("Add a machine");
    await h.key("TAB");
    await h.key("TAB");
    const f = h.frame();
    for (const line of f.split("\n")) expect([...line].length).toBeLessThanOrEqual(80);
    expect(f).toMatch(/staycloud|203\.0\.113/i);
  }, LIMIT);
});
