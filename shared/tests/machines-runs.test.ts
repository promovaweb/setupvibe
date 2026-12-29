/**
 * Machine action run history and retention tests (spec 0119, US-007, FR-007,
 * NFR-001, NFR-004, AC-020, AC-021).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { openServiceDb, schemaVersion, serviceDbPath } from "../service/db.ts";
import { addMachine, removeMachine, setMachineHostFingerprint } from "../machines/store.ts";
import {
  cleanRunSummary,
  listMachineRuns,
  recordMachineRun,
  RUN_MAX_ROWS,
  RUN_RETENTION_DAYS,
  RUN_SUMMARY_MAX_BYTES,
} from "../machines/runs.ts";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import type { Context } from "../core/cli/registry.ts";
import { blockRealProcesses, everything, FakeClock, HOST_KEY_FP, setupFakeHome, trustInFile, type FakeHome } from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-runs-");
  unblock = blockRealProcesses();
});

afterEach(() => {
  unblock();
  fake.restore();
});

function add(name: string, address: string) {
  addMachine({ name, address, user: "deploy" }, { home: fake.home });
  trustInFile(fake, address);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return { args, options, json: true, path: ["machines", "runs"], stdout: () => {}, stderr: () => {}, interactive };
}

describe("machine_runs migration and history", () => {
  // SPECSFY: SPEC-0119 US-007 FR-007 NFR-001 AC-020
  test("AC-020: migration 0012 creates machine_runs with expected columns and records one row per machine with <= 4 KiB summary", () => {
    const db = openServiceDb();
    try {
      expect(schemaVersion(db)).toBe(12);
      const cols = (db.query("PRAGMA table_info(machine_runs)").all() as Array<{ name: string }>).map((c) => c.name);
      expect(cols).toEqual(["id", "machine", "action", "origin", "started_at", "finished_at", "code", "state", "summary"]);
    } finally {
      db.close();
    }

    add("web-1", "203.0.113.10");
    const clock = new FakeClock();
    const huge = "x".repeat(8192);
    const { run } = recordMachineRun(
      {
        machine: "web-1",
        action: "update",
        origin: "cli",
        startedAt: clock.now().toISOString(),
        finishedAt: new Date(clock.now().getTime() + 2000).toISOString(),
        code: 0,
        state: "ok",
        summary: huge,
      },
      { home: fake.home, clock },
    );

    expect(run.machine).toBe("web-1");
    expect(run.action).toBe("update");
    expect(run.origin).toBe("cli");
    expect(run.code).toBe(0);
    expect(run.state).toBe("ok");
    expect(Buffer.byteLength(run.summary, "utf8")).toBeLessThanOrEqual(RUN_SUMMARY_MAX_BYTES);
    expect(RUN_SUMMARY_MAX_BYTES).toBe(4096);
  });

  // SPECSFY: SPEC-0119 US-007 FR-007 NFR-001 AC-020
  test("AC-020: summary strips terminal sequences and masks secrets so none reach the database", () => {
    add("web-1", "203.0.113.10");
    const clock = new FakeClock();
    const sudoSecret = "SudoSecret_Value_9911";
    const acctSecret = "AcctSecret_Value_8822";
    const raw = `\u001b[31merr\u001b[0m password=InlineSecret123 token=tok_xyz ${sudoSecret} ${acctSecret} tskey-auth-k1-SECRET99`;

    const cleaned = cleanRunSummary(raw, [sudoSecret, acctSecret]);
    expect(cleaned).not.toContain("\u001b[");
    expect(cleaned).not.toContain(sudoSecret);
    expect(cleaned).not.toContain(acctSecret);
    expect(cleaned).not.toContain("InlineSecret123");
    expect(cleaned).not.toContain("tok_xyz");
    expect(cleaned).not.toContain("SECRET99");

    recordMachineRun(
      {
        machine: "web-1",
        action: "run",
        origin: "tui",
        startedAt: clock.now().toISOString(),
        finishedAt: clock.now().toISOString(),
        code: 0,
        state: "ok",
        summary: raw,
        secrets: [sudoSecret, acctSecret],
      },
      { home: fake.home, clock },
    );

    const dbBytes = readFileSync(serviceDbPath()).toString("latin1");
    expect(dbBytes).not.toContain(sudoSecret);
    expect(dbBytes).not.toContain(acctSecret);
    expect(dbBytes).not.toContain("InlineSecret123");
    expect(dbBytes).not.toContain("SECRET99");
  });

  // SPECSFY: SPEC-0119 US-007 FR-007 NFR-001 AC-020
  test("AC-020: machines runs --machine web-1 --json lists newest first", async () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const clock = new FakeClock();

    recordMachineRun(
      {
        machine: "web-1",
        action: "update",
        origin: "cli",
        startedAt: "2026-12-29T10:00:00.000Z",
        finishedAt: "2026-12-29T10:01:00.000Z",
        code: 0,
        state: "ok",
        summary: "older run",
      },
      { home: fake.home, clock },
    );
    recordMachineRun(
      {
        machine: "web-1",
        action: "reboot",
        origin: "web",
        startedAt: "2026-12-29T11:00:00.000Z",
        finishedAt: "2026-12-29T11:00:05.000Z",
        code: 0,
        state: "ok",
        summary: "newer run",
      },
      { home: fake.home, clock },
    );
    recordMachineRun(
      {
        machine: "web-2",
        action: "update",
        origin: "mcp",
        startedAt: "2026-12-29T11:30:00.000Z",
        finishedAt: "2026-12-29T11:31:00.000Z",
        code: 0,
        state: "ok",
        summary: "other machine",
      },
      { home: fake.home, clock },
    );

    const cmds = createMachinesActionCommands({ home: fake.home, clock });
    const runsCmd = cmds.find((c) => c.name === "runs")!;
    expect(runsCmd).toBeDefined();
    const res = await runsCmd.run!(ctxOf([], { machine: "web-1" }));
    const runs = (res.data as { runs: Array<{ action: string; summary: string; machine: string }> }).runs;
    expect(runs.map((r) => r.summary)).toEqual(["newer run", "older run"]);
    expect(runs.every((r) => r.machine === "web-1")).toBe(true);
  });

  // SPECSFY: SPEC-0119 US-007 FR-007 NFR-004 AC-021
  test("AC-021: rows older than 90 days are pruned on the next write", () => {
    add("web-1", "203.0.113.10");
    const clock = new FakeClock();
    expect(RUN_RETENTION_DAYS).toBe(90);

    const oldDate = new Date(clock.now().getTime() - 91 * 24 * 60 * 60 * 1000).toISOString();
    const recentDate = new Date(clock.now().getTime() - 10 * 24 * 60 * 60 * 1000).toISOString();

    const db = openServiceDb();
    try {
      db.query(
        `INSERT INTO machine_runs (id, machine, action, origin, started_at, finished_at, code, state, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run("old-1", "web-1", "update", "cli", oldDate, oldDate, 0, "ok", "old entry");
      db.query(
        `INSERT INTO machine_runs (id, machine, action, origin, started_at, finished_at, code, state, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run("recent-1", "web-1", "update", "cli", recentDate, recentDate, 0, "ok", "recent entry");
    } finally {
      db.close();
    }

    recordMachineRun(
      {
        machine: "web-1",
        action: "run",
        origin: "cli",
        startedAt: clock.now().toISOString(),
        finishedAt: clock.now().toISOString(),
        code: 0,
        state: "ok",
        summary: "fresh entry",
      },
      { home: fake.home, clock },
    );

    const rows = listMachineRuns({ machine: "web-1" }, { home: fake.home });
    expect(rows.map((r) => r.summary)).toEqual(["fresh entry", "recent entry"]);
    expect(everything(rows)).not.toContain("old entry");
  });

  // SPECSFY: SPEC-0119 US-007 FR-007 NFR-004 AC-021
  test("AC-021: retention caps machine_runs at 5000 rows by deleting the oldest", () => {
    add("web-1", "203.0.113.10");
    const clock = new FakeClock();
    expect(RUN_MAX_ROWS).toBe(5000);

    const base = clock.now().getTime() - 10_000_000;
    const db = openServiceDb();
    try {
      db.transaction(() => {
        const stmt = db.query(
          `INSERT INTO machine_runs (id, machine, action, origin, started_at, finished_at, code, state, summary)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (let i = 0; i < 5005; i++) {
          const ts = new Date(base + i * 1000).toISOString();
          stmt.run(`r-${String(i).padStart(5, "0")}`, "web-1", "run", "cli", ts, ts, 0, "ok", `row ${i}`);
        }
      })();
    } finally {
      db.close();
    }

    recordMachineRun(
      {
        machine: "web-1",
        action: "run",
        origin: "cli",
        startedAt: clock.now().toISOString(),
        finishedAt: clock.now().toISOString(),
        code: 0,
        state: "ok",
        summary: "newest",
      },
      { home: fake.home, clock },
    );

    const db2 = openServiceDb({ readonly: true });
    try {
      const count = (db2.query("SELECT COUNT(*) AS n FROM machine_runs").get() as { n: number }).n;
      expect(count).toBe(5000);
      const oldest = db2.query("SELECT id FROM machine_runs ORDER BY started_at ASC LIMIT 1").get() as { id: string };
      expect(oldest.id).toBe("r-00006");
    } finally {
      db2.close();
    }
  });

  // SPECSFY: SPEC-0119 US-007 FR-007 NFR-004 AC-021
  test("AC-021: removing a machine cascades and deletes its machine_runs rows", () => {
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.11");
    const clock = new FakeClock();
    recordMachineRun(
      {
        machine: "web-1",
        action: "update",
        origin: "cli",
        startedAt: clock.now().toISOString(),
        finishedAt: clock.now().toISOString(),
        code: 0,
        state: "ok",
        summary: "web-1 run",
      },
      { home: fake.home, clock },
    );
    recordMachineRun(
      {
        machine: "web-2",
        action: "update",
        origin: "cli",
        startedAt: clock.now().toISOString(),
        finishedAt: clock.now().toISOString(),
        code: 0,
        state: "ok",
        summary: "web-2 run",
      },
      { home: fake.home, clock },
    );

    removeMachine("web-1", "web-1", { home: fake.home });
    expect(listMachineRuns({ machine: "web-1" }, { home: fake.home })).toHaveLength(0);
    expect(listMachineRuns({ machine: "web-2" }, { home: fake.home })).toHaveLength(1);
  });
});
