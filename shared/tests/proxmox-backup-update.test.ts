/**
 * Notes and protection of a Proxmox backup, and the `update` operation of both
 * transports (spec 0093, AC-013 to AC-016).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { apiTransport, localTransport, type ProxmoxFetch } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const VOLUME = "local:backup/vzdump-qemu-100-2026_12_20-02_00_00.vma.zst";
const LOCKED = "local:backup/vzdump-lxc-101-2026_12_19-02_00_00.tar.zst";
const PATH = "/nodes/pve1/storage/local/content";
const SECRET = "test-secret-0000";
const JOB_PATH = "/cluster/backup/backup-1a2b3c4d-5e6f";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof server>;

/** Simulated node with one free and one protected backup. */
function server() {
  const self = {
    backups: [
      { volid: VOLUME, vmid: 100, ctime: 1766196000, size: 2048, format: "vma.zst", notes: "semanal", protected: 0 },
      { volid: LOCKED, vmid: 101, ctime: 1766109600, size: 1024, format: "tar.zst", protected: 1 },
    ] as Array<Record<string, unknown>>,
    calls: [] as Array<{ method: string; path: string; params: Record<string, string> }>,
    writes: () => self.calls.filter((c) => c.method !== "GET"),
    handle(method: string, path: string, params: Record<string, string>): unknown {
      self.calls.push({ method, path, params });
      if (path === "/nodes") return [{ node: "pve1", status: "online" }];
      if (path === "/cluster/resources") return [{ node: "pve1", storage: "local", plugintype: "dir", content: "backup", shared: 0, status: "available" }];
      if (path === PATH) return self.backups;
      const found = self.backups.find((b) => path === `${PATH}/${b.volid}`);
      if (method !== "PUT" || !found) throw new Error(`no route ${method} ${path}`);
      Object.assign(found, params);
      return null;
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-bkupd-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: SECRET }, { db });
  pve = server();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** `setupvibe proxmox backup update <argv>`, from the parser to the result. */
async function update(...argv: string[]) {
  const fetch: ProxmoxFetch = async (url, init) => {
    const { pathname, search } = new URL(url);
    return Response.json({ data: pve.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search))) });
  };
  try {
    const { command, args, options, path } = parse(createProxmoxCommand({ db, fetch }), ["backup", "update", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

describe("proxmox backup update", () => {
  // SPECSFY: AC-013
  test("AC-013 the plan shows the present and the new notes, and writes nothing", async () => {
    const plan = await update(VOLUME, "--notes", "antes da troca de disco", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan.changes).toEqual([{ field: "notes", current: "semanal", next: "antes da troca de disco" }]);
    expect(plan.text).toContain("semanal → antes da troca de disco");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 sends only the notes and returns the backup with them", async () => {
    const done = await update(VOLUME, "--notes", "antes da troca de disco", "--yes");
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual([{ method: "PUT", path: `${PATH}/${VOLUME}`, params: { notes: "antes da troca de disco" } }]);
    expect(done.data).toMatchObject({ changed: true, backup: { volid: VOLUME, notes: "antes da troca de disco", protected: false } });
    expect(done.data).not.toHaveProperty("upid");
  });

  // SPECSFY: AC-013
  test("AC-013 empty notes erase the present ones", async () => {
    const done = await update(VOLUME, "--notes", "", "--yes");
    expect(pve.writes()[0]!.params).toEqual({ notes: "" });
    expect(done.data.backup.notes).toBeNull();
  });

  // SPECSFY: AC-013
  test("AC-013 without a terminal it asks for --yes", async () => {
    expect((await update(VOLUME, "--notes", "x")).text).toContain("--yes");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 protects with the common confirmation", async () => {
    const done = await update(VOLUME, "--protected", "true", "--yes");
    expect(pve.writes()).toEqual([{ method: "PUT", path: `${PATH}/${VOLUME}`, params: { protected: "1" } }]);
    expect(done.data).toMatchObject({ plan: { warning: null }, backup: { protected: true } });
  });

  // SPECSFY: AC-014
  test("AC-014 taking the protection off needs the volume typed, whatever --yes and --json say", async () => {
    for (const extra of [["--yes"], ["--yes", "--json"], ["--confirm", VOLUME], ["--notes", "x", "--yes"]]) {
      const refused = await update(LOCKED, "--protected", "false", ...extra);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain(`--confirm ${LOCKED}`);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 with the volume typed it sends 0, and the plan warns about the retention", async () => {
    const done = await update(LOCKED, "--protected", "false", "--confirm", LOCKED);
    expect(done.code).toBe(0);
    expect(pve.writes()[0]!.params).toEqual({ protected: "0" });
    expect(done.data.plan.warning).toMatch(/can be deleted.*retention of a backup job/);
    expect(done.data.backup.protected).toBe(false);
  });

  // SPECSFY: AC-014
  test("AC-014 a backup protected while the change waited is not freed without the volume typed", async () => {
    const { runBackupUpdate } = await import("../proxmox/backups");
    const transport = { request: async (method: string, path: string, params = {}) => pve.handle(method, path, params as Record<string, string>) as never, update: async (path: string, params = {}) => { pve.handle("PUT", path, params as Record<string, string>); } };
    const failure = await runBackupUpdate(transport, { connection: "casa", volume: LOCKED, protected: false }).catch((e: any) => e) as any;
    expect(failure).toBeInstanceOf(AppError);
    expect(failure.message).toContain(`--confirm ${LOCKED}`);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 refuses a backup that does not exist", async () => {
    const missing = await update("local:backup/nao-existe.vma.zst", "--notes", "x", "--yes");
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toContain("There is no backup");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 refuses an update without options and a protection that is not true or false", async () => {
    const nothing = await update(VOLUME, "--yes");
    expect(nothing.code).toBe(ExitCode.USAGE);
    expect(nothing.text).toMatch(/--notes or --protected/);
    const wrong = await update(VOLUME, "--protected", "talvez", "--yes");
    expect(wrong.code).toBe(ExitCode.USAGE);
    expect(wrong.text).toContain("true, false");
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 in the state asked it writes nothing and says so", async () => {
    const locked = await update(LOCKED, "--protected", "true", "--yes");
    expect(locked).toMatchObject({ code: 0, data: { changed: false } });
    expect(locked.text).toMatch(/already protected/);
    expect((await update(VOLUME, "--protected", "false", "--yes")).text).toMatch(/already not protected/);
    expect((await update(VOLUME, "--notes", "semanal", "--dry-run")).text).toMatch(/already has these notes/);
    expect(pve.writes()).toEqual([]);
  });
});

describe("proxmox transport update", () => {
  // SPECSFY: AC-016
  test("AC-016 over the API it is a PUT with the form and the token", async () => {
    const calls: Array<{ url: string; init: any }> = [];
    const api = apiTransport({ url: "https://pve.casa:8006", tokenId: "root@pam!setupvibe", secret: SECRET, tlsVerify: true, fetch: async (url, init) => { calls.push({ url, init }); return Response.json({ data: null }); } });
    await api.update(JOB_PATH, { schedule: "daily", enabled: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`https://pve.casa:8006/api2/json${JOB_PATH}`);
    expect(calls[0]!.init).toMatchObject({ method: "PUT", body: "schedule=daily&enabled=1" });
    expect(calls[0]!.init.headers).toMatchObject({ "Content-Type": "application/x-www-form-urlencoded", Authorization: `PVEAPIToken=root@pam!setupvibe=${SECRET}` });
  });

  // SPECSFY: AC-016
  test("AC-016 on the node it runs pvesh set, which may answer nothing", async () => {
    const calls: string[][] = [];
    const local = localTransport({ isRoot: () => true, run: async (argv) => { calls.push(argv); return { code: 0, stdout: calls.length === 1 ? "" : "null\n", stderr: "" }; } });
    await local.update(JOB_PATH, { schedule: "daily" });
    await local.update(JOB_PATH, { schedule: "daily" });
    expect(calls[0]).toEqual(["pvesh", "set", JOB_PATH, "--schedule", "daily", "--output-format", "json"]);
    expect(calls).toHaveLength(2);
  });

  // SPECSFY: AC-016
  test("AC-016 the refusal of the server comes whole, in both ways", async () => {
    const api = apiTransport({ url: "https://pve.casa:8006", tokenId: "root@pam!setupvibe", secret: SECRET, tlsVerify: true, fetch: async () => Response.json({ data: null, message: "invalid calendar event" }, { status: 500 }) });
    const local = localTransport({ isRoot: () => true, run: async () => ({ code: 255, stdout: "", stderr: "invalid calendar event" }) });
    for (const transport of [api, local]) {
      const failure = await transport.update(JOB_PATH, { schedule: "x" }).catch((e: any) => e) as any;
      expect(failure).toMatchObject({ name: "ProxmoxError", kind: "unexpected-response" });
      expect(failure.message).toContain("invalid calendar event");
    }
  });
});
