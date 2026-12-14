/**
 * Commands run in this process with a simulated context (task 16).
 *
 * The end-to-end runs live in the container tests and the CI runners; these
 * call each command's `run` directly, in dry-run or read-only mode, with HOME
 * and the data directory in a temporary folder, so they count for coverage
 * and never change the machine.
 */
import "../../linux/src/edition.ts";
import { lastEnvelope } from "../core/cli/envelope";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { ExitCode } from "../core/app/exit-codes";
import { edition } from "../core/app/edition";
import { detectSystem } from "../system/detect";
import type { Inventory } from "../inventory";
import { V1_ZSHRC } from "../legacy/v1";

let home: string;
const saved = { HOME: process.env.HOME, data: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG, xdg: process.env.XDG_CONFIG_HOME };

function find(path: string[]): Command {
  let c: Command | undefined = root;
  for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
  if (!c) throw new Error(`no command ${path.join(" ")}`);
  return c;
}

async function run(path: string[], options: Record<string, string | boolean> = {}, args: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const ctx: Context = { args, options, json: false, path, stdout: (t) => out.push(t), stderr: (t) => err.push(t), interactive: false };
  const r = (await find(path).run!(ctx)) as Result;
  const text = typeof r.text === "function" ? r.text() : r.text;
  return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, unknown>, text, stderr: err.join("\n") };
}

const data = (...p: string[]) => join(home, ".setupvibe", ...p);
const initRecord = () => {
  const inventory = edition().inventory as Inventory;
  mkdirSync(data(), { recursive: true });
  writeFileSync(data("config.json"), JSON.stringify({ schemaVersion: 1, init: { done: true, at: "2026-11-12T00:00:00Z", version: "2", system: "debian", prerequisites: inventory.items.filter((i) => i.initOnly).map((i) => i.id) } }));
};

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "sv-cmd-"));
  process.env.HOME = home;
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  process.env.SETUPVIBE_LANG = "en";
  // Git reads ~/.config/git/config too: keep it inside the temporary home.
  process.env.XDG_CONFIG_HOME = join(home, ".config");
});
afterAll(() => {
  rmSync(home, { recursive: true, force: true });
  for (const [k, v] of [["HOME", saved.HOME], [HOME_VARIABLE, saved.data], ["SETUPVIBE_LANG", saved.lang], ["XDG_CONFIG_HOME", saved.xdg]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("read-only commands", () => {
  // SPECSFY: SPEC-0001 AC-001 US-001 FR-001
  test("system describes the machine and SetupVibe 1", async () => {
    const r = await run(["system"], { "no-update-check": true });
    expect(r.data.edition).toBe("linux");
    expect((r.data.setupvibe1 as { found: boolean }).found).toBe(false);
    expect(r.text).toContain("SetupVibe 1");
  });

  // SPECSFY: SPEC-0002 AC-004 US-002 FR-002
  test("list shows every category and filters by one", async () => {
    const all = await run(["list"]);
    expect((all.data.items as unknown[]).length).toBeGreaterThan(30);
    const one = await run(["list"], { category: "ai" });
    expect((one.data.items as Array<{ category: string }>).every((i) => i.category === "ai")).toBe(true);
    expect(one.text).toContain("claude-code");
  });

  // SPECSFY: SPEC-0010 AC-003 US-001 FR-001
  test("doctor reports the missing init as a failure with its fix", async () => {
    const r = await run(["doctor"]);
    expect(r.code).toBe(ExitCode.CONFIG);
    expect(JSON.stringify(r.data)).toContain("setupvibe init");
  });

  // SPECSFY: SPEC-0014 AC-003 US-001 FR-001
  test("docs prints a topic", async () => {
    const r = await run(["docs"], {}, ["inventory"]);
    expect(r.text).toContain("## ");
  });
});

describe("commands that need init", () => {
  // SPECSFY: SPEC-0005 AC-003 US-001 FR-001 NFR-001
  test("install and update refuse before init", async () => {
    for (const path of [["install"], ["update"]]) {
      const r = await run(path, { "dry-run": true }, ["node"]);
      expect(r.code).toBe(ExitCode.CONFIG);
    }
  });

  // SPECSFY: SPEC-0005 AC-001 US-001 FR-001
  test("install --dry-run plans the mise install and warns about unknown items", async () => {
    initRecord();
    const r = await run(["install"], { "dry-run": true }, ["uv"]);
    expect(r.code).toBe(ExitCode.SUCCESS);
    expect(JSON.stringify(r.data)).toContain("uv");
    expect((await run(["install"], { "dry-run": true }, ["no-such-item"])).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: SPEC-0005 AC-006 US-002 FR-002
  test("remove keeps adopted items without --force and plans the rest", async () => {
    writeFileSync(data("selection.json"), JSON.stringify({ schemaVersion: 1, items: [{ id: "uv", version: "0", status: "ok", adopted: true }, { id: "pnpm", version: "0", status: "ok" }] }));
    const kept = await run(["remove"], { "dry-run": true, yes: true }, ["uv"]);
    expect(kept.code).toBe(ExitCode.PARTIAL);
    expect(JSON.stringify(kept.data)).toContain("before SetupVibe");
    const planned = await run(["remove"], { "dry-run": true, yes: true }, ["pnpm"]);
    expect(planned.text).toContain("pnpm");
    expect((await run(["remove"], { external: true, yes: true }, ["nothing"])).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: SPEC-0005 AC-007 US-003 FR-003
  test("update --dry-run lists outdated items", async () => {
    const r = await run(["update"], { "dry-run": true });
    expect([ExitCode.SUCCESS, ExitCode.PARTIAL] as number[]).toContain(r.code);
    expect(r.text.length).toBeGreaterThan(0);
  });

  // SPECSFY: SPEC-0005 AC-008 US-003 FR-003
  test("check reports the selected items", async () => {
    const r = await run(["check"], {}, ["pnpm"]);
    expect(JSON.stringify(r.data)).toContain("pnpm");
  });
});

describe("plans in dry-run", () => {
  // SPECSFY: SPEC-0004 AC-004 US-002 FR-002
  test("auto --dry-run plans init, items, shell and the git skip", async () => {
    const r = await run(["auto"], { "dry-run": true, profile: "essencial", "skip-network-check": true });
    expect([ExitCode.SUCCESS, ExitCode.DISK_SPACE] as number[]).toContain(r.code);
    if (r.code === ExitCode.SUCCESS) {
      expect(JSON.stringify(r.data)).toContain("shell-block");
      expect(r.text).toContain("Skipped");
    }
  });

  // SPECSFY: SPEC-0003 AC-002 US-001 FR-001 NFR-001
  test("init --dry-run checks the requirements", async () => {
    const r = await run(["init"], { "dry-run": true, "skip-network-check": true });
    expect(JSON.stringify(r.data)).toContain("checks");
  });

  // SPECSFY: SPEC-0003 AC-012 US-004 FR-004
  // SPECSFY: SPEC-0009 AC-009 US-003 FR-003
  test("security apply and shell apply plan their steps; security remove needs a record", async () => {
    const sec = await run(["security", "apply"], { "dry-run": true });
    expect(sec.text).toContain("Record the state before the security module");
    expect((await run(["security", "remove"], { "dry-run": true })).code).toBe(ExitCode.CONFIG);
    const shell = await run(["shell", "apply"], { "dry-run": true });
    expect(shell.text).toContain("SetupVibe block");
  });

  // SPECSFY: SPEC-0003 AC-004 US-002 FR-002
  // SPECSFY: SPEC-0018 AC-004 US-002 FR-002
  test("user create --dry-run and its argument check", async () => {
    const ok = await run(["user", "create"], { "dry-run": true }, ["deploy"]);
    if (process.platform !== "linux") {
      expect(ok.code).toBe(ExitCode.UNSUPPORTED_SYSTEM);
      return;
    }
    expect(ok.text).toContain("deploy");
    expect((await run(["user", "create"], { "dry-run": true }, [])).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: SPEC-0018 AC-005 US-002 FR-002 NFR-001
  test.skipIf(process.platform !== "linux")("sem senha a criação falha antes de executar useradd, mesmo com --nopasswd", async () => {
    for (const options of [{}, { sudo: true }, { nopasswd: true }]) {
      const result = await run(["user", "create"], options as Record<string, boolean>, ["sv-no-password"]);
      expect(result.code).toBe(ExitCode.USAGE);
      expect(result.text).toContain("--password-stdin");
    }
  });

  test.skipIf(process.platform !== "linux")("o CLI consulta o NSS em JSON e interrompe a criação antes de obter privilégios", () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-cli-accounts-"));
    const fake = (name: string, script: string) => writeFileSync(join(dir, name), "#!/bin/sh\n" + script, { mode: 0o700 });
    fake("getent", 'printf "svc:private:998:998:Service:/srv/svc:/bin/false\\n"');
    fake("id", 'case "$1" in -gn) echo staff;; -Gnz) printf "staff\\0ops\\0";; *) exit 1;; esac');
    fake("passwd", 'echo "svc L 2026-11-27 0 90 7 -1"');
    fake("chage", 'echo "Password expires: never"');
    fake("sudo", 'case "$2" in -l) echo "User svc is not allowed to run sudo on host." >&2; exit 1;; esac\necho probe >> "$QA_TRACE"; exit "$QA_SUDO_CODE"');
    const trace = join(dir, "trace");
    const host = detectSystem((edition().inventory as Inventory).systems);
    const id = host.system === "omarchy" ? "omarchy" : "linux";
    const invoke = (edition: string, args: string[], input = "", sudoCode = 1) => {
      const p = Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), edition, "user", ...args, "--json"], {
        env: { ...process.env, SETUPVIBE_HOME: dir, PATH: dir + ":" + process.env.PATH, QA_TRACE: trace, QA_SUDO_CODE: String(sudoCode) },
        stdin: Buffer.from(input),
      });
      // With --json a plan prints one NDJSON event per step before the envelope (SPEC-0031 AC-036).
      return { code: p.exitCode, json: lastEnvelope(p.stdout.toString()) as any, raw: p.stdout.toString() + p.stderr.toString() };
    };
    try {
      const editions = process.getuid?.() === 0 ? ["server"] : [id];
      if (process.getuid?.() !== 0 && ["debian", "ubuntu"].includes(host.id)) editions.push("remote");
      for (const ed of editions) {
        expect(invoke(ed, ["list"]).json.data.users[0].name).toBe("svc");
        const details = invoke(ed, ["list", "svc"]);
        expect(details.code).toBe(0);
        expect(details.json.data.account).toMatchObject({ uid: 998, primary: "staff", groups: ["staff", "ops"], rules: [], passwordStatus: "L", expires: "never" });
        expect(details.raw).not.toContain("private");
        expect(invoke(ed, ["list", "missing"]).json.error.code).toBe(6);
        for (const input of ["", "  \n", "first\nsecond\n"]) {
          expect(invoke(ed, ["create", "sv-test", "--nopasswd", "--password-stdin"], input).code).toBe(2);
        }
        expect(existsSync(trace)).toBe(false);
        if (process.getuid?.() !== 0) {
          const denied = invoke(ed, ["create", "sv-test", "--sudo", "--password-stdin"], "pipe-test-secret\n");
          expect(denied.json.error.code).toBe(13);
          expect(denied.raw).not.toContain("pipe-test-secret");
          const config = join(dir, "config.json");
          writeFileSync(config, JSON.stringify({ schemaVersion: 1, user: "operator", nopasswd: false }));
          const granted = invoke(ed, ["create", "sv-test", "--nopasswd", "--password-stdin"], "pipe-test-secret\n", 0);
          expect(granted.code).toBe(0);
          expect(granted.json.data.results.map((r: {id: string}) => r.id)).toEqual(["user", "group", "sudo-nopasswd"]);
          expect(granted.raw + readFileSync(granted.json.data.log, "utf8")).not.toContain("pipe-test-secret");
          expect(JSON.parse(readFileSync(config, "utf8"))).toMatchObject({ user: "operator", nopasswd: false });
          for (const mode of [true, false]) {
            expect(invoke(ed, ["sudo", "operator", ...(mode ? ["--nopasswd"] : [])], "", 0).code).toBe(0);
            expect(JSON.parse(readFileSync(config, "utf8")).nopasswd).toBe(mode);
          }
          rmSync(trace);
        }
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 30_000); // spawns the CLI several times; 5 s timed out on the CI runner (v2.0.0-dev.93)

  // SPECSFY: SPEC-0011 AC-009 US-003 FR-003
  test("self uninstall --dry-run keeps backups; doctor --repair-windows plans DISM and sfc", async () => {
    const un = await run(["self", "uninstall"], { "dry-run": true, yes: true, "keep-data": true });
    expect(un.text).toContain("shell");
    const repair = await run(["doctor"], { "repair-windows": true, "dry-run": true });
    expect(repair.text).toContain("sfc.exe /scannow");
  });

  test("config export writes the answers file and import reads it", async () => {
    const file = join(home, "answers.json");
    await run(["config", "export"], {}, [file]);
    expect(JSON.parse(readFileSync(file, "utf8")).edition).toBe("linux");
    const imported = await run(["config", "import"], { "dry-run": true }, [file]);
    expect([ExitCode.SUCCESS, ExitCode.PARTIAL] as number[]).toContain(imported.code);
  });

  // SPECSFY: SPEC-0010 AC-007 US-003 FR-003 NFR-002
  test("report writes Markdown without secrets", async () => {
    const file = join(home, "report.md");
    await run(["report"], { output: file });
    expect(readFileSync(file, "utf8")).toContain("# SetupVibe report");
  });

  // SPECSFY: SPEC-0010 AC-012 US-004 FR-004
  test("ssh copy-id refuses a bad target", async () => {
    expect((await run(["ssh", "copy-id"], {}, ["bad target!"])).code).toBe(ExitCode.USAGE);
  });
});

describe("migrate", () => {
  // SPECSFY: SPEC-0012 AC-001 US-001 FR-001
  test("nothing to migrate on a clean home", async () => {
    const r = await run(["migrate"], { "dry-run": true });
    // System-wide leftovers (Linuxbrew, NodeSource) may exist on the host; the home itself has nothing.
    expect(r.text).toMatch(/Nothing to (migrate|do)/);
  });

  // SPECSFY: SPEC-0012 AC-004 US-002 FR-002 NFR-001
  test("a SetupVibe 1 home gets a plan with the moved lines", async () => {
    writeFileSync(join(home, ".zshrc"), `${V1_ZSHRC[0]}\nexport API_TOKEN=abc\n`);
    mkdirSync(join(home, ".local", "go"), { recursive: true });
    const r = await run(["migrate"], { "dry-run": true });
    expect(r.text).toContain("export API_TOKEN=****");
    expect(r.text).toContain("legacy-go");
    expect((await run(["migrate"], { "dry-run": true, "remove-legacy": "linuxbrew" })).code).toBe(ExitCode.USAGE);
    const chosen = await run(["migrate"], { "dry-run": true, "remove-legacy": "go" });
    expect(chosen.text).toContain(".local/go");
    expect(existsSync(join(home, ".local", "go"))).toBe(true);
  });
});

describe("execution and prompts", () => {
  const { executePlan, planText } = require("../commands/execute") as typeof import("../commands/execute");
  const { dryRunner } = require("../exec/runner") as typeof import("../exec/runner");
  const { askGitIdentity, adoptExistingItems } = require("../commands/init") as typeof import("../commands/init");
  const { confirm } = require("../core/cli/input") as typeof import("../core/cli/input");
  const ctx = (options: Record<string, string | boolean> = {}): Context => ({ args: [], options, json: false, path: ["x"], stdout: () => {}, stderr: () => {}, interactive: false });

  // SPECSFY: SPEC-0005 AC-003 US-001 FR-001 NFR-001
  test("a real run logs each step and returns PARTIAL when one fails", async () => {
    const runner = { ...dryRunner({ "false-step": { code: 1, stderr: "boom" } }), dryRun: false };
    const steps = [
      { id: "ok", description: "Works", commands: [{ argv: ["true-step"] }] },
      { id: "bad", description: "Fails", commands: [{ argv: ["false-step"] }] },
      { id: "opt", description: "Optional failure", commands: [{ argv: ["false-step"], optional: true }] },
    ];
    const r = await executePlan(ctx(), "unit", steps, { extra: 1 }, runner);
    expect(r.code).toBe(ExitCode.PARTIAL);
    expect((r.results ?? []).map((x) => x.status)).toEqual(["ok", "fail", "ok"]);
    const log = (r.data as { log: string }).log;
    expect(readFileSync(log, "utf8")).toContain('"item":"bad"');
    expect(typeof r.text === "function" ? r.text() : r.text).toContain("1 of 3 steps failed");
    const all = await executePlan(ctx(), "unit", [steps[0]!], {}, runner);
    expect(all.code ?? 0).toBe(ExitCode.SUCCESS);
  });

  test("the dry-run listing shows commands, actions and skip conditions", () => {
    const text = planText([{ id: "a", description: "Step A", commands: [{ argv: ["echo", "hi there"], optional: true }], skipIf: { argv: ["test", "-e", "/x"] }, actionDescription: "write a file" }]);
    expect(text).toContain("1. Step A");
    expect(text).toContain("$ echo 'hi there'  (optional)");
    expect(text).toContain("→ write a file");
    expect(text).toContain("skipped when: test -e /x");
  });

  // SPECSFY: SPEC-0003 AC-002 US-001 FR-001 NFR-001
  test("init asks for the Git identity once and saves it in the temporary home", () => {
    const answers = ["Test User", "test@example.com"];
    const git = askGitIdentity(() => answers.shift() ?? null);
    expect(git).toEqual({ name: "Test User", email: "test@example.com" });
    expect(readFileSync(join(home, ".gitconfig"), "utf8")).toContain("test@example.com");
    expect(askGitIdentity(() => "ignored")).toEqual({ name: "Test User", email: "test@example.com" });
  });

  // SPECSFY: SPEC-0003 AC-002 US-001 FR-001 NFR-001
  test("init adopts items that already pass their check, once", async () => {
    rmSync(data("selection.json"), { force: true });
    const inventory = edition().inventory as Inventory;
    // Every check succeeds with empty output: items without an expected version are adopted.
    const runner = { ...dryRunner(), dryRun: false };
    const adopted = await adoptExistingItems(inventory, "debian", true, runner);
    expect(adopted.length).toBeGreaterThan(0);
    const sel = JSON.parse(readFileSync(data("selection.json"), "utf8")) as { items: Array<{ adopted?: boolean }> };
    expect(sel.items.every((i) => i.adopted)).toBe(true);
    expect(await adoptExistingItems(inventory, "debian", true, runner)).toEqual([]);
  });

  test("confirm without a terminal returns the fallback", async () => {
    expect(await confirm("Proceed?", true)).toBe(true);
    expect(await confirm("Proceed?", false)).toBe(false);
  });
});

describe("core commands in this process", () => {
  const { AppError, classifyFsError, error: errors } = require("../core/app/errors") as typeof import("../core/app/errors");
  /** Runs a command and turns an AppError into its exit code. */
  async function attempt(path: string[], options: Record<string, string | boolean> = {}, args: string[] = []) {
    try {
      return await run(path, options, args);
    } catch (e) {
      if (e instanceof AppError) return { code: e.code, data: {}, text: e.message, stderr: "" };
      throw e;
    }
  }

  test("about shows the binary, the system and the credits", async () => {
    const r = await run(["about"]);
    expect(r.text).toContain("Credits");
    expect(r.text).toContain("System");
  });

  test("config list, set, get and an unknown key", async () => {
    expect((await run(["config", "list"])).text).toContain("tui.language");
    await run(["config", "set"], {}, ["tui.language", "en"]);
    expect((await run(["config", "get"], {}, ["tui.language"])).text).toContain("en");
    expect((await attempt(["config", "get"], {}, ["no.such.key"])).code).not.toBe(ExitCode.SUCCESS);
    expect((await attempt(["config", "set"], {}, ["tui.mouse", "maybe"])).code).not.toBe(ExitCode.SUCCESS);
  });

  test("credentials list, status, get and remove of a missing name, clear", async () => {
    expect((await run(["credentials", "list"])).code).toBe(ExitCode.SUCCESS);
    expect((await run(["credentials", "status"])).text.length).toBeGreaterThan(0);
    expect((await attempt(["credentials", "get"], {}, ["missing.name"])).code).not.toBe(ExitCode.SUCCESS);
    // Removing a missing name is idempotent or an error, depending on the vault state; it never throws past AppError.
    expect(typeof (await attempt(["credentials", "remove"], {}, ["missing.name"])).code).toBe("number");
    expect((await attempt(["credentials", "clear"], { yes: true })).code).toBe(ExitCode.SUCCESS);
  });

  // SPECSFY: SPEC-0008 AC-010 US-004 FR-004
  test("mcp install --dry-run plans for the agents it finds", async () => {
    const r = await run(["mcp", "install"], { "dry-run": true });
    expect([ExitCode.SUCCESS, ExitCode.NOT_FOUND] as number[]).toContain(r.code);
  });

  test("errors carry their exit code and file errors are classified", () => {
    const e = errors.usage("bad");
    expect(e).toBeInstanceOf(AppError);
    expect(e.code).toBe(ExitCode.USAGE);
    const fsError = Object.assign(new Error("nope"), { code: "EACCES" });
    expect(classifyFsError(fsError, ExitCode.CONFIG, "reading x").code).toBe(ExitCode.PERMISSION);
    expect(classifyFsError(new Error("other"), ExitCode.CONFIG, "reading x").code).toBe(ExitCode.CONFIG);
  });
});
