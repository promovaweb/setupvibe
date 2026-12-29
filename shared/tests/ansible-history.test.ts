/**
 * Ansible execution history and migration 0009 (spec 0110, AC-011 and AC-012).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceDb, schemaVersion } from "../service/db";
import type { AnsibleEvent } from "../ansible/callback";
import {
  capEvents,
  countProjectRuns,
  createRun,
  deleteProjectRuns,
  finishRun,
  getRun,
  isRunProcessAlive,
  listRuns,
  MAX_EVENT_TEXT_LENGTH,
  MAX_RUN_EVENTS,
  MAX_RUNS_PER_PROJECT,
  processStartStamp,
  updateRun,
} from "../ansible/history";

let home: string;
const savedHome = process.env[HOME_VARIABLE];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-ansible-hist-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
  if (savedHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedHome;
});

const sampleEvent = (n: number, message = `msg-${n}`): AnsibleEvent => ({
  type: "host_result",
  host: "web-01",
  task: `Task ${n}`,
  action: "ansible.builtin.debug",
  status: "ok",
  changed: false,
  ignored: false,
  message,
  stdout: null,
  stderr: null,
  rc: null,
  diff: null,
  durationMs: 12,
  items: null,
  noLog: false,
});

describe("migration 0009 and ansible_runs schema", () => {
  // SPECSFY: AC-011
  test("AC-011 applies migration 9 with json_valid checks and project/started_at index", () => {
    const db = openServiceDb();
    try {
      expect(schemaVersion(db)).toBeGreaterThanOrEqual(9);
      expect(db.query("SELECT name FROM schema_migrations WHERE version = 9").get()).toEqual({ name: "ansible_runs" });

      const plan = db
        .query("EXPLAIN QUERY PLAN SELECT * FROM ansible_runs WHERE project = ? ORDER BY started_at DESC, id DESC LIMIT 20")
        .all("infra") as Array<{ detail: string }>;
      expect(plan.map((p) => p.detail).join(" ")).toContain("idx_ansible_runs_project_started");

      // Invalid JSON in options_json, hosts_json or events_json must be rejected by CHECK(json_valid(...)).
      expect(() =>
        db
          .query(
            `INSERT INTO ansible_runs (id, project, environment, kind, target, options_json, actor, status, started_at)
             VALUES ('bad-1', 'infra', 'prod', 'run', 'site.yml', '{not-json', 'cli', 'running', '2026-12-28T10:00:00.000Z')`,
          )
          .run(),
      ).toThrow();
    } finally {
      db.close();
    }
  });
});

describe("ansible run history", () => {
  // SPECSFY: AC-011
  test("AC-011 creates, updates, finishes, lists and reads runs with project, status and limit filters", () => {
    const db = openServiceDb();
    try {
      let tick = Date.parse("2026-12-28T10:00:00.000Z");
      const deps = { db, now: () => new Date((tick += 1000)), processAlive: () => true };

      const run1 = createRun(
        {
          project: "infra",
          environment: "producao",
          kind: "run",
          target: "playbooks/site.yml",
          playbookHash: "abc123",
          options: { limit: "web", tags: ["deploy"] },
          actor: "cli",
          pid: 4242,
          processStartedAt: "linux-ticks:100",
        },
        deps,
      );
      expect(run1.status).toBe("running");
      expect(run1.project).toBe("infra");
      expect(run1.environment).toBe("producao");
      expect(run1.kind).toBe("run");
      expect(run1.target).toBe("playbooks/site.yml");
      expect(run1.playbookHash).toBe("abc123");
      expect(run1.options).toEqual({ limit: "web", tags: ["deploy"] });
      expect(run1.actor).toBe("cli");
      expect(run1.pid).toBe(4242);
      expect(run1.processStartedAt).toBe("linux-ticks:100");

      const updated = updateRun(
        run1.id,
        {
          appendEvents: [sampleEvent(1)],
          hosts: { "web-01": { ok: 1, changed: 0, failed: 0, unreachable: 0, skipped: 0, status: "ok" } },
        },
        deps,
      );
      expect(updated?.events).toHaveLength(1);

      const finished = finishRun(
        run1.id,
        {
          status: "failed",
          exitCode: 2,
          hosts: {
            "web-01": { ok: 1, changed: 0, failed: 1, unreachable: 0, skipped: 0, status: "failed", failedTask: "Verify health", message: "503" },
          },
          appendEvents: [sampleEvent(2)],
        },
        deps,
      );
      expect(finished?.status).toBe("failed");
      expect(finished?.exitCode).toBe(2);
      expect(finished?.finishedAt).not.toBeNull();
      expect(finished?.events).toHaveLength(2);

      // Once finished, a run cannot transition again.
      const ignored = finishRun(run1.id, { status: "succeeded", exitCode: 0 }, deps);
      expect(ignored?.status).toBe("failed");

      const sim = createRun(
        { project: "infra", environment: "producao", kind: "simulate", target: "playbooks/site.yml", options: {}, actor: "session" },
        deps,
      );
      finishRun(sim.id, { status: "succeeded", exitCode: 0 }, deps);

      const adhoc = createRun(
        { project: "other", environment: "default", kind: "adhoc", target: "command", options: { pattern: "all", args: "uptime" }, actor: "mcp", parentRunId: run1.id },
        deps,
      );
      finishRun(adhoc.id, { status: "succeeded", exitCode: 0 }, deps);

      const all = listRuns({}, deps);
      expect(all.map((r) => r.id)).toEqual([adhoc.id, sim.id, run1.id]);

      const infraOnly = listRuns({ project: "infra" }, deps);
      expect(infraOnly.map((r) => r.id)).toEqual([sim.id, run1.id]);

      const failedOnly = listRuns({ project: "infra", status: "failed" }, deps);
      expect(failedOnly.map((r) => r.id)).toEqual([run1.id]);

      const limited = listRuns({ limit: 1 }, deps);
      expect(limited).toHaveLength(1);
      expect(limited[0]!.id).toBe(adhoc.id);

      const loaded = getRun(run1.id, deps);
      expect(loaded?.events).toHaveLength(2);
      expect(loaded?.hosts["web-01"]?.failedTask).toBe("Verify health");
      expect(getRun(adhoc.id, deps)?.parentRunId).toBe(run1.id);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-012
  test("AC-012 keeps the 200 newest runs per project and caps events and text length with truncation flag", () => {
    const db = openServiceDb();
    try {
      let tick = Date.parse("2026-12-28T12:00:00.000Z");
      const deps = { db, now: () => new Date((tick += 1000)), processAlive: () => true };

      const other = createRun({ project: "other", environment: "default", kind: "run", target: "site.yml", options: {}, actor: "cli" }, deps);
      finishRun(other.id, { status: "succeeded", exitCode: 0 }, deps);

      const ids: string[] = [];
      for (let i = 0; i < MAX_RUNS_PER_PROJECT + 5; i++) {
        const r = createRun({ project: "infra", environment: "prod", kind: "run", target: `p-${i}.yml`, options: {}, actor: "cli" }, deps);
        finishRun(r.id, { status: "succeeded", exitCode: 0 }, deps);
        ids.push(r.id);
      }

      expect(countProjectRuns("infra", deps)).toBe(MAX_RUNS_PER_PROJECT);
      expect(countProjectRuns("other", deps)).toBe(1);
      expect(getRun(ids[0]!, deps)).toBeUndefined();
      expect(getRun(ids[4]!, deps)).toBeUndefined();
      expect(getRun(ids[5]!, deps)).toBeDefined();
      expect(getRun(ids.at(-1)!, deps)).toBeDefined();

      // Event count cap and text length cap.
      const huge = "x".repeat(MAX_EVENT_TEXT_LENGTH + 500);
      const many = Array.from({ length: MAX_RUN_EVENTS + 10 }, (_, i) => sampleEvent(i, i === 0 ? huge : `ok-${i}`));
      const capped = capEvents(many);
      expect(capped.truncated).toBe(true);
      expect(capped.events).toHaveLength(MAX_RUN_EVENTS);
      const first = capped.events[0]!;
      expect(first.type).toBe("host_result");
      if (first.type === "host_result") {
        expect(first.message!.length).toBeLessThanOrEqual(MAX_EVENT_TEXT_LENGTH + 32);
        expect(first.message).toContain("(truncated)");
      }

      const run = createRun({ project: "infra", environment: "prod", kind: "run", target: "big.yml", options: {}, actor: "cli" }, deps);
      updateRun(run.id, { events: many }, deps);
      const read = getRun(run.id, deps)!;
      expect(read.eventsTruncated).toBe(true);
      expect(read.events).toHaveLength(MAX_RUN_EVENTS);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-012
  test("AC-012 the cut of events keeps the failures and the recap of the end", () => {
    const result = (host: string, status: "ok" | "failed") => ({ type: "host_result", host, task: "t", action: "ping", status, changed: false, ignored: false, message: null, stdout: null, stderr: null, rc: null, diff: null, durationMs: 1, items: null, noLog: false }) as const;
    const all = [...Array.from({ length: 20 }, (_, i) => result(`h${i}`, "ok")), result("bad", "failed"), { type: "recap", hosts: {} } as const];
    const { events, truncated } = capEvents(all, 5);
    expect(truncated).toBe(true);
    expect(events.map((e) => (e.type === "host_result" ? e.host : e.type))).toEqual(["h0", "h1", "h2", "bad", "recap"]);
  });

  // SPECSFY: AC-012
  test("AC-012 marks a running execution as interrupted when its process is gone or its PID was reused", () => {
    const db = openServiceDb();
    try {
      const now = new Date("2026-12-28T14:00:00.000Z");
      const currentStamp = processStartStamp(process.pid);
      expect(currentStamp).not.toBeNull();
      expect(isRunProcessAlive(process.pid, currentStamp)).toBe(true);
      expect(isRunProcessAlive(process.pid, "linux-ticks:0-reused-mismatch")).toBe(false);
      expect(isRunProcessAlive(999_999_999, "linux-ticks:1")).toBe(false);

      // Still alive: current process with matching start stamp stays running.
      const alive = createRun(
        { project: "infra", environment: "prod", kind: "run", target: "alive.yml", options: {}, actor: "cli", pid: process.pid, processStartedAt: currentStamp },
        { db, now: () => now },
      );
      // PID reused: same PID as current process, but different start stamp -> must become interrupted.
      const reused = createRun(
        { project: "infra", environment: "prod", kind: "run", target: "reused.yml", options: {}, actor: "cli", pid: process.pid, processStartedAt: "linux-ticks:1-old" },
        { db, now: () => now },
      );
      // Dead PID -> must become interrupted.
      const dead = createRun(
        { project: "infra", environment: "prod", kind: "run", target: "dead.yml", options: {}, actor: "cli", pid: 999_999_999, processStartedAt: "linux-ticks:2" },
        { db, now: () => now },
      );

      expect(getRun(alive.id, { db, now: () => now })?.status).toBe("running");
      expect(getRun(reused.id, { db, now: () => now })?.status).toBe("interrupted");
      expect(getRun(reused.id, { db, now: () => now })?.finishedAt).toBe(now.toISOString());

      const listed = listRuns({ project: "infra" }, { db, now: () => now });
      expect(listed.find((r) => r.id === dead.id)?.status).toBe("interrupted");
      expect(listed.find((r) => r.id === alive.id)?.status).toBe("running");
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-012
  test("AC-012 deletes all runs of a removed project without affecting other projects", () => {
    const db = openServiceDb();
    try {
      const deps = { db, processAlive: () => true };
      createRun({ project: "infra", environment: "prod", kind: "run", target: "a.yml", options: {}, actor: "cli" }, deps);
      createRun({ project: "infra", environment: "prod", kind: "simulate", target: "b.yml", options: {}, actor: "cli" }, deps);
      createRun({ project: "keep", environment: "prod", kind: "run", target: "c.yml", options: {}, actor: "cli" }, deps);

      expect(countProjectRuns("infra", deps)).toBe(2);
      expect(deleteProjectRuns("infra", deps)).toBe(2);
      expect(countProjectRuns("infra", deps)).toBe(0);
      expect(listRuns({ project: "infra" }, deps)).toEqual([]);
      expect(countProjectRuns("keep", deps)).toBe(1);
    } finally {
      db.close();
    }
  });
});
