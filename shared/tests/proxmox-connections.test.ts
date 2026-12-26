/**
 * Proxmox connections: add, list and remove over the service database and
 * the vault (spec 0090, AC-001 to AC-004 and AC-007).
 */
import "../../main.ts";
import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { EDITIONS, withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { root } from "../core/cli/commands";
import type { Command, Result } from "../core/cli/registry";
import { getCredential, listCredentials, setCredential } from "../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { getConnection, listConnections, type ProxmoxDeps } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const SECRET = "test-secret-0000";
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-conn-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const refuse = () => { throw new Error("no request expected"); };

/** Runs one `proxmox` command in process, as the CLI does. */
async function run(path: string, args: string[] = [], options: Record<string, string | boolean> = {}, deps: ProxmoxDeps = {}) {
  let command: Command = createProxmoxCommand({ fetch: refuse as never, run: refuse as never, which: () => false, env: {}, readStdin: async () => "", ...deps });
  for (const name of path.split(" ")) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args, options, json: false, path: ["proxmox", ...path.split(" ")], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = typeof r.text === "function" ? r.text() : r.text;
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: undefined as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}

const API = { url: "https://pve.casa:8006", "token-id": "root@pam!setupvibe", "token-env": "PVE_TOKEN" };
const env = { PVE_TOKEN: SECRET };

/** Every file of the data folder except the encrypted vault, as text. */
function filesText(dir: string): string {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
}

describe("proxmox connections", () => {
  // SPECSFY: AC-001
  test("AC-001 adds an API connection with the secret only in the vault", async () => {
    const added = await run("connection add", ["casa"], API, { env });
    expect(added.code).toBe(0);
    expect(getConnection("casa")).toMatchObject({ name: "casa", mode: "api", url: "https://pve.casa:8006", tokenId: "root@pam!setupvibe", tlsVerify: true, testedAt: null, version: null });
    expect(getCredential("proxmox.casa")).toBe(SECRET);
    const listed = await run("connection list");
    expect(listed.data.connections).toHaveLength(1);
    expect(added.all + listed.all).not.toContain(SECRET);
    expect(readdirSync(join(home, ".setupvibe", "logs"))).toHaveLength(1);
    expect(filesText(join(home, ".setupvibe"))).not.toContain(SECRET);
  });

  // SPECSFY: AC-001
  test("AC-001 takes the secret from stdin or from a credential already saved, and defaults the port to 8006", async () => {
    const stdin = await run("connection add", ["casa"], { url: "https://pve.casa/", "token-id": API["token-id"], "token-stdin": true }, { readStdin: async () => `${SECRET}\n` });
    expect(stdin.code).toBe(0);
    expect(getConnection("casa")?.url).toBe("https://pve.casa:8006");
    expect(getCredential("proxmox.casa")).toBe(SECRET);

    setCredential("proxmox.escritorio", "test-secret-1111");
    const vault = await run("connection add", ["escritorio"], { url: "https://pve.office:443", "token-id": API["token-id"] });
    expect(vault.code).toBe(0);
    expect(getConnection("escritorio")?.url).toBe("https://pve.office:443");
    expect(getCredential("proxmox.escritorio")).toBe("test-secret-1111");
  });

  // SPECSFY: AC-001
  test("AC-001 --dry-run shows the plan and writes neither the row nor the secret", async () => {
    const plan = await run("connection add", ["casa"], { ...API, "dry-run": true }, { env });
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, connection: { name: "casa", mode: "api" } });
    expect(plan.all).not.toContain(SECRET);
    expect(existsSync(join(home, ".setupvibe"))).toBe(false);
  });

  // SPECSFY: AC-001
  test("AC-001 the commands exist only in remote, omarchy, linux and server, and no option takes the secret", () => {
    for (const id of EDITIONS) {
      const command = withEdition(id, () => root.subcommands!.find((c) => c.name === "proxmox"));
      expect(Boolean(command), id).toBe(["remote", "omarchy", "linux", "server"].includes(id));
    }
    const add = createProxmoxCommand().subcommands!.find((c) => c.name === "connection")!.subcommands!.find((c) => c.name === "add")!;
    expect(add.options!.map((o) => o.name)).toEqual(["--url", "--token-id", "--token-env", "--token-stdin", "--insecure", "--local", "--dry-run"]);
  });

  // SPECSFY: AC-001
  test("AC-001 migration 0007 creates the table and keeps it across runs", () => {
    const path = join(home, "service.db");
    openServiceDb({ path }).close();
    const db: Database = openServiceDb({ path });
    try {
      expect((db.query("PRAGMA table_info(proxmox_connections)").all() as Array<{ name: string }>).map((c) => c.name)).toEqual(["name", "mode", "url", "token_id", "tls_verify", "created_at", "tested_at", "version"]);
      expect(db.query("SELECT name FROM schema_migrations WHERE version = 7").get()).toEqual({ name: "proxmox_connections" });
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-002
  test("AC-002 adds a local connection on a node with pvesh, without url and token", async () => {
    const db = openServiceDb({ path: join(home, "other.db") });
    try {
      const added = await run("connection add", ["local"], { local: true }, { db, which: (name) => name === "pvesh" });
      expect(added.code).toBe(0);
      expect(getConnection("local", { db })).toMatchObject({ mode: "local", url: null, tokenId: null });
      expect(listCredentials()).toEqual([]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-003
  test("AC-003 refuses a local connection on a machine without pvesh", async () => {
    const added = await run("connection add", ["local"], { local: true });
    expect(added.code).not.toBe(0);
    expect(added.text).toContain("not a Proxmox node");
    expect(listConnections()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses invalid fields as usage errors and writes nothing", async () => {
    const cases: Array<[string, string, Record<string, string | boolean>]> = [
      ["name", "Casa Nova", API],
      ["name", "-casa", API],
      ["url", "casa", { ...API, url: "http://pve.casa" }],
      ["url", "casa", { ...API, url: "https://user:pass@pve.casa" }],
      ["url", "casa", { ...API, url: "https://pve.casa/api2/json" }],
      ["url", "casa", { "token-id": API["token-id"], "token-env": "PVE_TOKEN" }],
      ["token-id", "casa", { ...API, "token-id": "root" }],
      ["token-id", "casa", { ...API, "token-id": `root@pam!setupvibe=${SECRET}` }],
      ["token-env", "casa", { ...API, "token-env": "MISSING" }],
      ["token-env", "casa", { ...API, "token-stdin": true }],
      ["--local", "casa", { ...API, local: true }],
    ];
    for (const [field, name, options] of cases) {
      const added = await run("connection add", [name], options, { env, which: () => true });
      expect(added.code, `${field} ${name}`).toBe(ExitCode.USAGE);
      expect(added.text).toContain(field);
      expect(added.all).not.toContain(SECRET);
    }
    expect(listConnections()).toEqual([]);
    expect(listCredentials()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses a name in use and keeps the saved secret", async () => {
    await run("connection add", ["casa"], API, { env });
    const again = await run("connection add", ["casa"], API, { env: { PVE_TOKEN: "test-secret-2222" } });
    expect(again.code).toBe(ExitCode.USAGE);
    expect(again.text).toMatch(/name.*casa.*already exists/);
    expect(getCredential("proxmox.casa")).toBe(SECRET);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses a secret with characters a header cannot carry, without printing it", async () => {
    const bad = await run("connection add", ["casa"], API, { env: { PVE_TOKEN: `${SECRET}\nX: 1` } });
    expect(bad.code).toBe(ExitCode.USAGE);
    expect(bad.all).not.toContain(SECRET);
    expect(listConnections()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 removes the row and the secret after --confirm", async () => {
    await run("connection add", ["casa"], API, { env });
    const plan = await run("connection remove", ["casa"], { "dry-run": true });
    expect(plan.data).toMatchObject({ dryRun: true, name: "casa" });
    expect(getConnection("casa")).toBeDefined();
    const removed = await run("connection remove", ["casa"], { confirm: "casa" });
    expect(removed.code).toBe(0);
    expect(getConnection("casa")).toBeUndefined();
    expect(listCredentials()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses the removal without the exact confirmation or of an unknown connection", async () => {
    await run("connection add", ["casa"], API, { env });
    for (const options of [{}, { confirm: "outra" }] as Array<Record<string, string>>) {
      const refused = await run("connection remove", ["casa"], options);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("--confirm casa");
    }
    expect(getConnection("casa")).toBeDefined();
    expect(getCredential("proxmox.casa")).toBe(SECRET);
    expect((await run("connection remove", ["nada"], { confirm: "nada" })).code).toBe(ExitCode.NOT_FOUND);
  });
});
