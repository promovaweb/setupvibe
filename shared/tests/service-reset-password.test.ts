/**
 * `service reset-password` (spec 0030, US-006): new hash and no sessions,
 * the refusals with 6, 2, 7 and 3, and the contract of the command and of
 * the route table.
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
import { resetPasswordDeps } from "../commands/service-reset-password";
import { openServiceDb } from "../service/db";
import { Router } from "../service/router";
import { installAuth } from "../service/auth/index";
import { openServiceLog } from "../service/log";
import { hashPassword } from "../service/auth/passwords";
import { TEST_PASSWORD_PARAMS, tempHome } from "./fixtures/service-auth";

let env: ReturnType<typeof tempHome>;
const savedDeps = { ...resetPasswordDeps };

beforeEach(() => {
  env = tempHome("sv-reset-");
  resetPasswordDeps.passwordParams = TEST_PASSWORD_PARAMS;
});
afterEach(() => {
  Object.assign(resetPasswordDeps, savedDeps);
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
  const ctx: Context = { args: [], options, json, path: ["service", "reset-password"], stdout: (t) => out.push(t), stderr: (t) => out.push(t), interactive: resetPasswordDeps.isTTY() };
  try {
    const r = (await withEdition(id, () => find(id, ["service", "reset-password"])!.run!(ctx))) as Result;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as Record<string, any>, text: `${typeof r.text === "function" ? r.text() : r.text ?? ""}\n${out.join("\n")}` };
  } catch (error) {
    if (error instanceof AppError) return { code: error.code, data: {}, text: `${error.message}\n${out.join("\n")}` };
    throw error;
  }
}

/** service.db with the account "luiz", two sessions, an API key, settings and one sample. */
async function seed(): Promise<Database> {
  const db = openServiceDb();
  const hash = await hashPassword("senha-antiga-longa", TEST_PASSWORD_PARAMS);
  const now = Math.floor(Date.now() / 1000);
  db.query("INSERT INTO account (id, username, password_hash, created_at, password_changed_at) VALUES (1, 'luiz', ?, ?, ?)").run(hash, new Date().toISOString(), new Date().toISOString());
  for (let i = 0; i < 2; i++) db.query("INSERT INTO sessions (token_digest, created_at, last_seen_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, '127.0.0.1', 'test')").run(new Uint8Array(32).fill(i + 1), now, now, now + 86_400);
  db.query("UPDATE service_settings SET value = 'true' WHERE key IN ('api.enabled', 'docker.enabled')").run();
  db.query("INSERT INTO credentials (kind, digest, prefix, created_at) VALUES ('api_key', ?, 'svk_abcd', ?)").run(new Uint8Array(32).fill(9), new Date().toISOString());
  db.query("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, 1, 0, 0, 0, 1, 1, 0, 0, 1)").run(now);
  return db;
}

const count = (db: Database, sql: string) => (db.query(sql).get() as { n: number }).n;

describe("service reset-password", () => {
  // SPECSFY: SPEC-0030 AC-020 US-006 FR-010 FR-011 NFR-003
  test("reset-password troca o hash e apaga as sessões", async () => {
    const db = await seed();
    const before = (db.query("SELECT password_hash AS h FROM account").get() as { h: string }).h;
    db.close();
    const typed: string[] = ["senha-nova-e-longa", "senha-nova-e-longa"];
    resetPasswordDeps.isTTY = () => true;
    resetPasswordDeps.readSecret = async () => typed.shift()!;
    const interactive = await reset("server");
    expect(interactive.code).toBe(ExitCode.SUCCESS);
    expect(interactive.text).not.toContain("senha-nova-e-longa");
    expect(interactive.data.sessionsRevoked).toBe(2);
    const after = openServiceDb();
    expect((after.query("SELECT password_hash AS h FROM account").get() as { h: string }).h).not.toBe(before);
    expect(count(after, "SELECT COUNT(*) AS n FROM sessions")).toBe(0);
    expect(count(after, "SELECT COUNT(*) AS n FROM auth_events WHERE event = 'password_reset_cli'")).toBe(1);
    expect(count(after, "SELECT COUNT(*) AS n FROM samples")).toBe(1);
    expect(count(after, "SELECT COUNT(*) AS n FROM credentials WHERE kind = 'api_key'")).toBe(1);
    expect(count(after, "SELECT COUNT(*) AS n FROM service_settings WHERE key IN ('api.enabled', 'docker.enabled') AND value = 'true'")).toBe(2);
    after.close();
    const log = readFileSync(join(env.home, ".setupvibe", "logs", "service.log"), "utf8");
    expect(log).toContain("password_reset_cli");
    expect(log).not.toContain("senha-nova-e-longa");

    resetPasswordDeps.isTTY = () => false;
    resetPasswordDeps.readStdin = async () => "senha-nova-e-longa\n";
    const piped = await reset("server", { "password-stdin": true }, true);
    expect(piped.code).toBe(ExitCode.SUCCESS);
    expect(piped.data).toEqual({ sessionsRevoked: 0 });
    expect(piped.text).not.toContain("senha-nova-e-longa");
  });

  // SPECSFY: SPEC-0030 AC-021 US-006 FR-010 NFR-003
  test("reset-password recusa com 6, 2, 7 e 3", async () => {
    resetPasswordDeps.isTTY = () => false;
    resetPasswordDeps.readStdin = async () => "senha-nova-e-longa\n";
    expect((await reset("linux", { "password-stdin": true })).code).toBe(ExitCode.NOT_FOUND);
    openServiceDb().close();
    expect((await reset("linux", { "password-stdin": true })).code).toBe(ExitCode.NOT_FOUND);

    (await seed()).close();
    expect((await reset("linux")).code).toBe(ExitCode.USAGE);
    resetPasswordDeps.readStdin = async () => "curta\n";
    expect((await reset("linux", { "password-stdin": true })).code).toBe(ExitCode.USAGE);
    resetPasswordDeps.isTTY = () => true;
    const typed = ["senha-nova-e-longa", "senha-diferente-longa"];
    resetPasswordDeps.readSecret = async () => typed.shift()!;
    expect((await reset("linux")).code).toBe(ExitCode.USAGE);

    resetPasswordDeps.isTTY = () => false;
    resetPasswordDeps.readStdin = async () => "senha-nova-e-longa\n";
    const path = join(env.home, ".setupvibe", "service.db");
    if (process.getuid?.() !== 0) {
      chmodSync(path, 0o400);
      expect((await reset("linux", { "password-stdin": true })).code).toBe(ExitCode.PERMISSION);
      chmodSync(path, 0o600);
    }

    const db = new Database(path);
    db.query("INSERT INTO schema_migrations (version, name, applied_at) VALUES (9, 'future', 'now')").run();
    db.close();
    expect((await reset("linux", { "password-stdin": true })).code).toBe(ExitCode.CONFIG);
    expect(existsSync(path)).toBe(true);
  });

  // SPECSFY: SPEC-0030 AC-022 US-006 FR-010 FR-002 NFR-003
  test("reset-password só nas quatro edições e rotas com auth declarado", async () => {
    for (const id of EDITIONS) {
      const command = find(id, ["service", "reset-password"]);
      if (!["remote", "server", "linux", "omarchy"].includes(id)) {
        expect(command).toBeUndefined();
        continue;
      }
      expect(command).toBeDefined();
      expect(command!.options?.some((o) => o.name === "--password-stdin")).toBe(true);
      expect(command!.exitCodes).toEqual(expect.arrayContaining([ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION]));
      const help = withEdition(id, () => renderHelp(root, ["service", "reset-password"], command!));
      expect(help).toContain("--password-stdin");
      for (const code of ["2", "3", "6", "7"]) expect(help).toMatch(new RegExp(`\\b${code}\\s+[A-Z_]+`));
      const opencli = JSON.stringify(withEdition(id, () => generateOpenCli(root)));
      expect(opencli).toContain("reset-password");
      expect(opencli).toContain("--password-stdin");
      const skill = withEdition(id, () => skillText(root, "cli"));
      expect(skill).toContain("reset-password");
      expect(skill).toContain("--password-stdin");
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
      const settings = Object.entries(rules).filter(([k]) => k.includes("/api/v1/settings"));
      expect(settings.length).toBe(8); // settings, password, api-key ×2, mcp-url ×3 (SPEC-0030 FR-013)
      for (const [, rule] of settings) expect(rule).toBe("session");
      for (const rule of Object.values(rules)) expect(["none", "first-run", "session", "session-or-key"]).toContain(rule);
    } finally {
      auth.dispose();
      db.close();
    }
  });
});
