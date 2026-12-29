/**
 * `service reset-pin` (spec 0039, US-004 and FR-007; it replaced
 * `service reset-password` of spec 0030, US-006): new hash, no sessions,
 * the entry unlocked, the refusals with 6, 2, 7 and 3, the lock in
 * `service status`, and the contract of the command and of the route table.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Database } from "bun:sqlite";
import { EDITIONS, withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { AppError } from "../core/app/errors";
import { root } from "../core/cli/commands";
import { renderHelp } from "../core/cli/help";
import { generateOpenCli } from "../core/cli/opencli";
import { skillText } from "../core/skill/index";
import type { Command, Context, Result } from "../core/cli/registry";
import { resetPinDeps } from "../commands/service-reset-pin";
import { serviceDeps } from "../commands/service";
import { writeServiceRuntime } from "../service/installed";
import { openServiceDb } from "../service/db";
import { Router } from "../service/router";
import { installAuth } from "../service/auth/index";
import { openServiceLog } from "../service/log";
import { hashPin } from "../service/auth/pins";
import { TEST_PASSWORD_PARAMS, tempHome } from "./fixtures/service-auth";

let env: ReturnType<typeof tempHome>;
const savedDeps = { ...resetPinDeps };
const savedServiceDeps = { ...serviceDeps };

beforeEach(() => {
  env = tempHome("sv-reset-");
  resetPinDeps.passwordParams = TEST_PASSWORD_PARAMS;
});
afterEach(() => {
  Object.assign(resetPinDeps, savedDeps);
  Object.assign(serviceDeps, savedServiceDeps);
  env.restore();
});

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function reset(id: EditionId, options: Record<string, string | boolean> = {}, json = false) {
  const out: string[] = [];
  const ctx: Context = { args: [], options, json, path: ["service", "reset-pin"], stdout: (t) => out.push(t), stderr: (t) => out.push(t), interactive: resetPinDeps.isTTY() };
  try {
    const r = (await withEdition(id, () => find(id, ["service", "reset-pin"])!.run!(ctx))) as Result;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, any>, text: `${typeof r.text === "function" ? r.text() : r.text ?? ""}\n${out.join("\n")}` };
  } catch (error) {
    if (error instanceof AppError) return { code: error.code, data: {}, text: `${error.message}\n${out.join("\n")}` };
    throw error;
  }
}

/** service.db with an account (PIN 482915), two sessions, an API key, settings, one sample and, with `locked`, the global lock and 20 wrong PINs. */
async function seed(locked = false): Promise<Database> {
  const db = openServiceDb();
  const hash = await hashPin("482915", TEST_PASSWORD_PARAMS);
  const now = Math.floor(Date.now() / 1000);
  db.query("INSERT INTO account (id, pin_hash, created_at, pin_changed_at) VALUES (1, ?, ?, ?)").run(hash, new Date().toISOString(), new Date().toISOString());
  if (locked) {
    db.query("INSERT INTO service_settings (key, value, updated_at) VALUES ('login.locked_until', ?, 'now')").run(String(now + 900));
    for (let i = 0; i < 20; i++) db.query("INSERT INTO auth_attempts (ip, ts, kind) VALUES (?, ?, 'login')").run(`10.0.${i}.1`, now - i);
  }
  for (let i = 0; i < 2; i++) db.query("INSERT INTO sessions (token_digest, created_at, last_seen_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, '127.0.0.1', 'test')").run(new Uint8Array(32).fill(i + 1), now, now, now + 86_400);
  db.query("UPDATE service_settings SET value = 'true' WHERE key IN ('api.enabled', 'docker.enabled')").run();
  db.query("INSERT INTO credentials (kind, digest, prefix, created_at) VALUES ('api_key', ?, 'svk_abcd', ?)").run(new Uint8Array(32).fill(9), new Date().toISOString());
  db.query("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, 1, 0, 0, 0, 1, 1, 0, 0, 1)").run(now);
  return db;
}

const count = (db: Database, sql: string) => (db.query(sql).get() as { n: number }).n;

describe("service reset-pin", () => {
  // SPECSFY: SPEC-0030 AC-020 US-006 FR-010
  // SPECSFY: SPEC-0039 AC-011 US-004 FR-007 FR-008 NFR-001
  test("AC-011: reset-pin asks twice without echo, writes the new hash, ends the sessions and unlocks the entry", async () => {
    const db = await seed(true);
    const before = (db.query("SELECT pin_hash AS h FROM account").get() as { h: string }).h;
    db.close();
    const typed: string[] = ["205817", "205817"];
    const prompts: string[] = [];
    resetPinDeps.isTTY = () => true;
    resetPinDeps.readSecret = async (prompt: string) => {
      prompts.push(prompt);
      return typed.shift()!;
    };
    const interactive = await reset("server");
    expect(interactive.code).toBe(ExitCode.SUCCESS);
    expect(prompts).toEqual(["New PIN (6 digits)", "Repeat the new PIN"]);
    expect(interactive.text).not.toContain("205817");
    expect(interactive.data).toEqual({ sessionsRevoked: 2, unlocked: true });
    const after = openServiceDb();
    const hash = (after.query("SELECT pin_hash AS h FROM account").get() as { h: string }).h;
    expect(hash).not.toBe(before);
    expect(await Bun.password.verify("205817", hash)).toBe(true);
    expect(count(after, "SELECT COUNT(*) AS n FROM sessions")).toBe(0);
    expect(count(after, "SELECT COUNT(*) AS n FROM service_settings WHERE key = 'login.locked_until'")).toBe(0);
    expect(count(after, "SELECT COUNT(*) AS n FROM auth_attempts WHERE kind IN ('login', 'current_pin')")).toBe(0);
    expect(count(after, "SELECT COUNT(*) AS n FROM auth_events WHERE event = 'pin_reset_cli'")).toBe(1);
    expect(count(after, "SELECT COUNT(*) AS n FROM samples")).toBe(1);
    expect(count(after, "SELECT COUNT(*) AS n FROM credentials WHERE kind = 'api_key'")).toBe(1);
    expect(count(after, "SELECT COUNT(*) AS n FROM service_settings WHERE key IN ('api.enabled', 'docker.enabled') AND value = 'true'")).toBe(2);
    after.close();
    const log = readFileSync(join(env.home, ".setupvibe", "logs", "service.log"), "utf8");
    expect(log).toContain("pin_reset_cli");
    expect(log).not.toContain("205817");
  });

  // SPECSFY: SPEC-0030 AC-021 US-006 FR-010
  // SPECSFY: SPEC-0039 AC-021 US-004 FR-007 FR-002
  test("AC-021: --pin-stdin reads one line; empty, malformed, weak or different PINs are refused with 2", async () => {
    (await seed()).close();
    resetPinDeps.isTTY = () => false;
    resetPinDeps.readStdin = async () => "730418\n";
    const piped = await reset("linux", { "pin-stdin": true }, true);
    expect(piped.code).toBe(ExitCode.SUCCESS);
    expect(piped.data).toEqual({ sessionsRevoked: 2, unlocked: false });
    expect(piped.text).not.toContain("730418");
    for (const [line, message] of [["", "empty"], ["12345", "exactly 6 digits"], ["12a456", "exactly 6 digits"], ["123456", "too easy"], ["000000", "too easy"], ["121212", "too easy"]] as const) {
      resetPinDeps.readStdin = async () => `${line}\n`;
      const refused = await reset("linux", { "pin-stdin": true });
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain(message);
    }
    expect((await reset("linux")).code).toBe(ExitCode.USAGE);
    resetPinDeps.isTTY = () => true;
    const typed = ["730418", "205817"];
    resetPinDeps.readSecret = async () => typed.shift()!;
    const different = await reset("linux");
    expect(different.code).toBe(ExitCode.USAGE);
    expect(different.text).toContain("different");
  });

  // SPECSFY: SPEC-0030 AC-022 US-006 FR-010 FR-002
  // SPECSFY: SPEC-0039 AC-022 US-004 FR-007 NFR-003
  test("AC-022: reset-pin refuses with 6 without an account, 7 without write access and 3 for a newer schema", async () => {
    resetPinDeps.isTTY = () => false;
    resetPinDeps.readStdin = async () => "730418\n";
    expect((await reset("linux", { "pin-stdin": true })).code).toBe(ExitCode.NOT_FOUND);
    openServiceDb().close();
    expect((await reset("linux", { "pin-stdin": true })).code).toBe(ExitCode.NOT_FOUND);

    (await seed()).close();
    const path = join(env.home, ".setupvibe", "service.db");
    if (process.getuid?.() !== 0) {
      chmodSync(path, 0o400);
      expect((await reset("linux", { "pin-stdin": true })).code).toBe(ExitCode.PERMISSION);
      chmodSync(path, 0o600);
    }
    const db = new Database(path);
    db.query("INSERT INTO schema_migrations (version, name, applied_at) VALUES (9999, 'future', 'now')").run();
    db.close();
    expect((await reset("linux", { "pin-stdin": true })).code).toBe(ExitCode.CONFIG);
    expect(existsSync(path)).toBe(true);
  });

  // SPECSFY: SPEC-0039 AC-009 US-003 FR-008 FR-006
  test("AC-009: service status shows the lock with its end and how to unlock, and the open entry otherwise", async () => {
    (await seed(true)).close();
    const status = async () => {
      const out: string[] = [];
      const ctx: Context = { args: [], options: {}, json: true, path: ["service", "status"], stdout: (t) => out.push(t), stderr: (t) => out.push(t), interactive: false };
      const r = (await withEdition("server", () => find("server", ["service", "status"])!.run!(ctx))) as Result;
      return { data: r.data as Record<string, any>, text: typeof r.text === "function" ? r.text() : String(r.text ?? "") };
    };
    const locked = await status();
    expect(locked.data.loginLock.locked).toBe(true);
    expect(Number(locked.data.loginLock.retryAfter)).toBeGreaterThan(800);
    expect(locked.text).toContain("locked until");
    expect(locked.text).toContain("service reset-pin");
    resetPinDeps.isTTY = () => false;
    resetPinDeps.readStdin = async () => "730418\n";
    expect((await reset("server", { "pin-stdin": true })).data.unlocked).toBe(true);
    const open = await status();
    expect(open.data.loginLock).toEqual({ locked: false });
  });

  // SPECSFY: SPEC-0039 AC-029 FR-008 NFR-003
  test("AC-029: service status --json exposes update.installed from the probe of the executable on disk", async () => {
    (await seed()).close();
    serviceDeps.unitDir = join(env.home, "no-units");
    const probed: string[] = [];
    let onDisk: string | undefined = "2.0.0-dev.60";
    serviceDeps.installedProbe = (executable: string) => ({ read: async () => (probed.push(executable), onDisk) });
    const status = async () => {
      const ctx: Context = { args: [], options: {}, json: true, path: ["service", "status"], stdout: () => {}, stderr: () => {}, interactive: false };
      const r = (await withEdition("server", () => find("server", ["service", "status"])!.run!(ctx))) as Result;
      return { data: r.data as Record<string, any>, text: typeof r.text === "function" ? r.text() : String(r.text ?? "") };
    };
    // A live service (this process) running an older version than the file on disk.
    writeServiceRuntime({ pid: process.pid, version: "2.0.0-dev.51", executable: "/opt/sv/setupvibe", edition: "server", startedAt: new Date().toISOString() });
    const stale = await status();
    expect(probed.at(-1)).toBe("/opt/sv/setupvibe");
    expect(stale.data.update.installed).toEqual({ version: "2.0.0-dev.60", restartRequired: true, restartCommand: "/opt/sv/setupvibe server service run", restartMode: "manual" });
    expect(stale.text).toContain("restart with /opt/sv/setupvibe server service run");
    // Same version on disk: nothing to restart.
    onDisk = "2.0.0-dev.51";
    expect((await status()).data.update.installed.restartRequired).toBe(false);
    // Unknown version on disk (running from source): null, never a false notice.
    onDisk = undefined;
    expect((await status()).data.update).toEqual({ installed: null });
  });

  // SPECSFY: SPEC-0039 AC-011 US-004 FR-007 FR-004
  test("AC-011: reset-pin exists in the four service editions, reset-password is gone and the routes keep their auth", async () => {
    for (const id of EDITIONS) {
      expect(find(id, ["service", "reset-password"])).toBeUndefined();
      const command = find(id, ["service", "reset-pin"]);
      if (!["remote", "server", "linux", "omarchy"].includes(id)) {
        expect(command).toBeUndefined();
        continue;
      }
      expect(command).toBeDefined();
      expect(command!.options?.map((o) => o.name)).toEqual(["--pin-stdin"]);
      expect(command!.exitCodes).toEqual(expect.arrayContaining([ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION]));
      const help = withEdition(id, () => renderHelp(root, ["service", "reset-pin"], command!));
      expect(help).toContain("--pin-stdin");
      for (const code of ["2", "3", "6", "7"]) expect(help).toMatch(new RegExp(`\\b${code}\\s+[A-Z_]+`));
      const opencli = JSON.stringify(withEdition(id, () => generateOpenCli(root)));
      expect(opencli).toContain("reset-pin");
      expect(opencli).not.toContain("reset-password");
      const skill = withEdition(id, () => skillText(root, "cli"));
      expect(skill).toContain("reset-pin");
      expect(skill).toContain("--pin-stdin");
    }

    const router = new Router();
    const db = openServiceDb();
    const auth = installAuth({ router, db, log: openServiceLog({ stdout: false }), announce: () => {} });
    try {
      const rules = Object.fromEntries(router.routes().map((r) => [`${r.method} ${r.path}`, r.auth]));
      expect(rules["POST /api/v1/setup"]).toBe("first-run");
      expect(rules["GET /api/v1/setup"]).toBe("none");
      expect(rules["POST /api/v1/auth/login"]).toBe("none");
      expect(rules["GET /api/v1/auth/session"]).toBe("none");
      expect(rules["POST /api/v1/auth/logout"]).toBe("session");
      expect(rules["POST /api/v1/settings/pin"]).toBe("session");
      expect(rules["POST /api/v1/settings/password"]).toBeUndefined();
      const settings = Object.entries(rules).filter(([k]) => k.includes("/api/v1/settings"));
      expect(settings.length).toBe(8); // settings ×2, pin, api-key ×2, mcp-url ×3
      for (const [, rule] of settings) expect(rule).toBe("session");
      for (const rule of Object.values(rules)) expect(["none", "first-run", "session", "session-or-key"]).toContain(rule);
    } finally {
      auth.dispose();
      db.close();
    }
  });
});
