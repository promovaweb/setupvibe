/**
 * Machines store, validation, CRUD and secret-free database tests
 * (spec 0118, US-001: AC-001, AC-002, AC-003, AC-004).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { createMachinesCommand } from "../commands/machines.ts";
import { openServiceDb, schemaVersion, serviceDbPath } from "../service/db.ts";
import { addMachine, editMachine, getMachine, listMachines, removeMachine } from "../machines/store.ts";
import type { SshRunRequest, SshRunResult } from "../machines/ssh.ts";
import type { Context } from "../core/cli/registry.ts";

let root: string;
let fakeHome: string;
let savedSetupvibeHome: string | undefined;
let savedHome: string | undefined;
let sshCalls: SshRunRequest[];

function fakeRunner(req: SshRunRequest): Promise<SshRunResult> {
  sshCalls.push(req);
  return Promise.resolve({ code: 0, stdout: "", stderr: "" });
}

function makeCtx(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return {
    args,
    options,
    json: true,
    path: ["machines"],
    stdout: () => {},
    stderr: () => {},
    interactive,
  };
}

function createFakeKeyPair(home: string, name: string): { priv: string; pub: string } {
  const sshDir = join(home, ".ssh");
  mkdirSync(sshDir, { recursive: true, mode: 0o700 });
  const priv = join(sshDir, name);
  const pub = `${priv}.pub`;
  writeFileSync(priv, "-----BEGIN OPENSSH PRIVATE KEY-----\nPRIVATE_MARKER_DO_NOT_LEAK\n-----END OPENSSH PRIVATE KEY-----\n", { mode: 0o600 });
  writeFileSync(pub, "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl test@local\n", { mode: 0o644 });
  return { priv, pub };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "sv-machines-store-"));
  fakeHome = join(root, "home");
  mkdirSync(fakeHome, { recursive: true });
  savedSetupvibeHome = process.env[HOME_VARIABLE];
  savedHome = process.env.HOME;
  process.env[HOME_VARIABLE] = join(root, ".setupvibe");
  process.env.HOME = fakeHome;
  sshCalls = [];
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  if (savedSetupvibeHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedSetupvibeHome;
  if (savedHome === undefined) delete process.env.HOME;
  else process.env.HOME = savedHome;
});

describe("machines store", () => {
  // SPECSFY: SPEC-0118 AC-001 US-001 FR-001 FR-002 NFR-005
  test("AC-001: add machine with minimum fields, full fields, and duplicate name refusal", async () => {
    const fixedNow = () => new Date("2026-12-29T10:00:00.000Z");
    const cmd = createMachinesCommand({ run: fakeRunner, home: fakeHome, now: fixedNow });
    const addCmd = cmd.subcommands!.find((c) => c.name === "add")!;
    const showCmd = cmd.subcommands!.find((c) => c.name === "show")!;
    const listCmd = cmd.subcommands!.find((c) => c.name === "list")!;

    // Minimum fields
    const res1 = await addCmd.run!(makeCtx(["web-1"], { address: "203.0.113.10", user: "deploy" }));
    expect(res1.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    const listRes = await listCmd.run!(makeCtx([]));
    const listed = (listRes.data as { machines: Array<Record<string, unknown>> }).machines;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      name: "web-1",
      address: "203.0.113.10",
      user: "deploy",
      port: 22,
      keyPath: null,
      tags: [],
      lastState: null,
      lastCheckedAt: null,
    });
    expect((listed[0]!.origins as Array<{ kind: string }>)[0]!.kind).toBe("manual");

    // Full fields
    const key = createFakeKeyPair(fakeHome, "id_ed25519");
    await addCmd.run!(
      makeCtx(["web-2"], {
        address: "203.0.113.11",
        user: "admin",
        port: "2222",
        key: "~/.ssh/id_ed25519",
        tag: "prod\nweb",
      }),
    );
    const showRes = await showCmd.run!(makeCtx(["web-2"]));
    const shown = (showRes.data as { machine: Record<string, unknown> }).machine;
    expect(shown).toMatchObject({
      name: "web-2",
      address: "203.0.113.11",
      user: "admin",
      port: 2222,
      keyPath: key.priv,
      tags: ["prod", "web"],
    });

    // Duplicate name refused with exit 2 and machines edit hint
    let caught: unknown;
    try {
      await addCmd.run!(makeCtx(["web-1"], { address: "203.0.113.99", user: "deploy" }));
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect((caught as AppError).message).toContain("machines edit");
    expect(sshCalls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0118 AC-002 US-001 FR-001 FR-015 NFR-005
  test("AC-002: validates name, address, user, port, key, leading hyphen and reserved names", () => {
    const deps = { home: fakeHome };
    const expectUsage = (fn: () => unknown, pattern: RegExp) => {
      let caught: unknown;
      try {
        fn();
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(AppError);
      expect((caught as AppError).code).toBe(ExitCode.USAGE);
      expect((caught as AppError).message).toMatch(pattern);
    };

    // Leading hyphen refused for name, address, user
    expectUsage(() => addMachine({ name: "-bad", address: "10.0.0.1", user: "deploy" }, deps), /name/i);
    expectUsage(() => addMachine({ name: "ok-1", address: "-oProxyCommand=id", user: "deploy" }, deps), /address/i);
    expectUsage(() => addMachine({ name: "ok-1", address: "10.0.0.1", user: "-root" }, deps), /user/i);

    // Format & reserved web path names
    expectUsage(() => addMachine({ name: "UpperCase", address: "10.0.0.1", user: "deploy" }, deps), /name/i);
    expectUsage(() => addMachine({ name: "a".repeat(64), address: "10.0.0.1", user: "deploy" }, deps), /name/i);
    for (const reserved of ["keys", "import", "new", "tailscale"]) {
      expectUsage(() => addMachine({ name: reserved, address: "10.0.0.1", user: "deploy" }, deps), /reserved|name/i);
    }

    // Valid IPv6, IPv4, hostname and Linux user
    const m6 = addMachine({ name: "v6-box", address: "2001:db8::1", user: "deploy_01" }, deps);
    expect(m6.address).toBe("2001:db8::1");
    expectUsage(() => addMachine({ name: "bad-user", address: "10.0.0.2", user: "bad user!" }, deps), /user/i);

    // Port out of range
    expectUsage(() => addMachine({ name: "bad-port-0", address: "10.0.0.2", user: "deploy", port: 0 }, deps), /port/i);
    expectUsage(() => addMachine({ name: "bad-port-hi", address: "10.0.0.2", user: "deploy", port: 70000 }, deps), /port/i);

    // Key outside ~/.ssh or missing .pub pair
    expectUsage(() => addMachine({ name: "no-key", address: "10.0.0.2", user: "deploy", keyPath: "~/.ssh/missing" }, deps), /key/i);
    expectUsage(() => addMachine({ name: "outside-key", address: "10.0.0.2", user: "deploy", keyPath: "/etc/passwd" }, deps), /\.ssh|key/i);

    mkdirSync(join(fakeHome, ".ssh"), { recursive: true, mode: 0o700 });
    writeFileSync(join(fakeHome, ".ssh", "orphan"), "PRIVATE", { mode: 0o600 });
    expectUsage(() => addMachine({ name: "orphan-key", address: "10.0.0.2", user: "deploy", keyPath: "~/.ssh/orphan" }, deps), /\.pub|pair/i);

    // Nothing invalid was persisted
    expect(listMachines(deps).map((m) => m.name)).toEqual(["v6-box"]);
  });

  // SPECSFY: SPEC-0118 AC-003 US-001 FR-001 FR-002 NFR-003
  test("AC-003: edit updates only requested fields and remove requires --confirm-name without touching remote or known_hosts", async () => {
    let tick = 0;
    const times = ["2026-12-29T10:00:00.000Z", "2026-12-29T10:05:00.000Z"];
    const now = () => new Date(times[Math.min(tick++, times.length - 1)]!);

    const sshDir = join(fakeHome, ".ssh");
    mkdirSync(sshDir, { recursive: true, mode: 0o700 });
    const knownHostsPath = join(sshDir, "known_hosts");
    const knownBefore = "203.0.113.10 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl\n";
    writeFileSync(knownHostsPath, knownBefore, { mode: 0o600 });

    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", port: 22, tags: ["prod", "web"] }, { home: fakeHome, now });

    const updated = editMachine("web-1", { port: 2200, removeTags: ["web"] }, { home: fakeHome, now });
    expect(updated.port).toBe(2200);
    expect(updated.tags).toEqual(["prod"]);
    expect(updated.address).toBe("203.0.113.10");
    expect(updated.updatedAt).toBe("2026-12-29T10:05:00.000Z");

    // Remove without confirm-name fails with exit 2 and changes nothing
    const cmd = createMachinesCommand({ run: fakeRunner, home: fakeHome, now });
    const removeCmd = cmd.subcommands!.find((c) => c.name === "remove")!;
    let caught: unknown;
    try {
      await removeCmd.run!(makeCtx(["web-1"], {}));
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect(getMachine("web-1", { home: fakeHome })).toBeDefined();

    // Remove with matching confirm-name deletes machine + origins, touches no SSH or known_hosts
    const removed = await removeCmd.run!(makeCtx(["web-1"], { "confirm-name": "web-1" }));
    expect(removed.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(getMachine("web-1", { home: fakeHome })).toBeUndefined();
    expect(sshCalls).toHaveLength(0);
    expect(readFileSync(knownHostsPath, "utf8")).toBe(knownBefore);
  });

  // SPECSFY: SPEC-0118 AC-004 US-001 FR-002 NFR-001
  test("AC-004: migration 0011 creates secret-free schema and stores only key path, never key content", () => {
    const key = createFakeKeyPair(fakeHome, "id_ed25519");
    const db = openServiceDb();
    try {
      expect(schemaVersion(db)).toBe(12);
      const machineCols = (db.query("PRAGMA table_info(machines)").all() as Array<{ name: string }>).map((c) => c.name);
      const originCols = (db.query("PRAGMA table_info(machine_origins)").all() as Array<{ name: string }>).map((c) => c.name);

      for (const col of [...machineCols, ...originCols]) {
        expect(col).not.toMatch(/password|passphrase|secret|token|private|key_content|auth_key/i);
      }
      expect(machineCols).toContain("key_path");
      expect(originCols).toContain("machine");
      expect(originCols).toContain("kind");
      expect(originCols).toContain("ref");
    } finally {
      db.close();
    }

    const m = addMachine({ name: "sec-1", address: "10.0.0.10", user: "deploy", keyPath: key.priv }, { home: fakeHome });
    expect(m.keyPath).toBe(key.priv);

    const dbBytes = readFileSync(serviceDbPath());
    expect(dbBytes.toString("latin1")).not.toContain("PRIVATE_MARKER_DO_NOT_LEAK");
    expect(JSON.stringify(m)).not.toContain("PRIVATE_MARKER_DO_NOT_LEAK");
  });

  // SPECSFY: SPEC-0118 AC-003 US-001 FR-001
  test("MA1b item 6: editing address or port clears hostFingerprint and records previousAddress", () => {
    const { setMachineHostFingerprint } = require("../machines/store.ts");
    addMachine({ name: "move-1", address: "203.0.113.10", user: "deploy", port: 22 }, { home: fakeHome });
    setMachineHostFingerprint("move-1", "SHA256:OLDFINGERPRINT", { home: fakeHome });

    const moved = editMachine("move-1", { address: "203.0.113.50" }, { home: fakeHome });
    expect(moved.hostFingerprint).toBeNull();
    expect(moved.previousAddress).toBe("203.0.113.10");

    setMachineHostFingerprint("move-1", "SHA256:NEWFINGERPRINT", { home: fakeHome });
    const rePorted = editMachine("move-1", { port: 2222 }, { home: fakeHome });
    expect(rePorted.hostFingerprint).toBeNull();
  });
});
