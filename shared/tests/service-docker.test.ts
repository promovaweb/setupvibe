/**
 * Docker collection of the service (spec 0029), against a fake Engine on a
 * temporary Unix socket: counts and per-container usage, no connection with
 * the access off, and failure isolation when the socket is missing.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceDb } from "../service/db";
import { Collector, setDockerAccess, sourceStates } from "../service/collector";
import { openServiceLog } from "../service/log";
import { SystemSource } from "../service/sources/system";
import { FakeClock, fakeCpus, fakeProc, fakeStatfs, startFakeEngine } from "./fixtures/service-fakes";

const T0 = 1_800_000_000_000;
const SECRET = "supersecretvalue1234";
let home: string;
let db: Database;
const saved = { home: process.env[HOME_VARIABLE], key: process.env.SETUPVIBE_MASTER_KEY };

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-dk-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  db = openServiceDb();
});
afterEach(() => {
  db.close();
  setDockerAccess(() => false);
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], ["SETUPVIBE_MASTER_KEY", saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

function collector(clock: FakeClock, extra: Partial<ConstructorParameters<typeof Collector>[0]> = {}) {
  const step = () => Math.floor((clock.now() - T0) / 60_000) + 1;
  const system = new SystemSource({ readFile: fakeProc(step), statfs: fakeStatfs, cpus: fakeCpus(step), now: clock.now });
  return new Collector({ db, clock, system, directories: () => [], ...extra });
}

const count = (table: string, where = "1=1") => (db.query(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get() as { n: number }).n;

const containers = [
  { id: "a".repeat(64), name: "web", image: "nginx:1.27", state: "running" as const },
  { id: "b".repeat(64), name: "db", image: "postgres:17", state: "running" as const },
  { id: "c".repeat(64), name: "job", image: "alpine:3", state: "exited" as const },
];

describe("docker source", () => {
  // SPECSFY: SPEC-0029 AC-016 US-004 FR-008 FR-009
  test("Engine habilitado grava totais e uso por contêiner", async () => {
    const engine = startFakeEngine({ socket: join(home, "docker.sock"), containers, networks: 2, volumes: [1, 2, 3, 4].map((i) => ({ name: `v${i}`, size: i })), images: [{ id: "sha256:1", tag: "nginx:1.27", size: 10 }], services: 1, swarm: true });
    setDockerAccess(() => true);
    const clock = new FakeClock(T0);
    const c = collector(clock, { dockerSocket: engine.socket });
    await clock.advance(60_000);
    await c.runCycle();
    engine.stop();

    const totals = db.query("SELECT * FROM docker_samples").get() as Record<string, number>;
    expect(totals).toMatchObject({ containers: 3, running: 2, paused: 0, stopped: 1, images: 1, volumes: 4, networks: 2, services: 1 });
    const rows = db.query("SELECT * FROM container_samples ORDER BY name").all() as Array<Record<string, number | string>>;
    expect(rows.map((r) => r.name)).toEqual(["db", "web"]);
    for (const row of rows) {
      expect(row.state).toBe("running");
      // (400M - 300M) / (20G - 19G) * 4 cores * 100 = 40%
      expect(row.cpu_pct).toBeCloseTo(40, 5);
      expect(row.mem_used).toBe(60 * 1024 * 1024);
      expect(row.mem_limit).toBe(1024 * 1024 * 1024);
      for (const column of ["net_rx_bps", "net_tx_bps", "blk_read_bps", "blk_write_bps"]) expect(row[column] as number).toBeGreaterThanOrEqual(0);
    }
    expect(engine.calls.some((call) => call.startsWith("/system/df"))).toBe(false);
    expect(engine.calls.some((call) => call.startsWith("/containers/" + "c".repeat(64)))).toBe(false);
    expect(sourceStates().docker?.status).toBe("ok");
  });

  // SPECSFY: SPEC-0029 AC-017 US-004 FR-008 NFR-002
  test("acesso desligado não abre o socket", async () => {
    const engine = startFakeEngine({ socket: join(home, "docker.sock"), containers, volumes: [{ name: "v", size: 1 }] });
    setDockerAccess(() => false);
    const clock = new FakeClock(T0);
    const c = collector(clock, { dockerSocket: engine.socket });
    for (let i = 0; i < 3; i++) {
      await clock.advance(60_000);
      await c.runCycle();
    }
    await c.runSizes();
    engine.stop();
    expect(engine.calls).toEqual([]);
    expect(c.states().docker.status).toBe("disabled");
    expect(sourceStates().docker?.status).toBe("disabled");
    expect(count("docker_samples")).toBe(0);
    expect(count("container_samples")).toBe(0);
    expect(count("size_measurements", "kind LIKE 'docker%'")).toBe(0);
    expect(count("samples")).toBe(3);
  });

  // SPECSFY: SPEC-0029 AC-019 US-004 FR-008 FR-011 FR-007 NFR-003 NFR-002
  test("socket ausente marca a fonte e o sistema segue", async () => {
    process.env.SETUPVIBE_MASTER_KEY = SECRET;
    const socket = join(home, `docker-${SECRET}.sock`);
    const log = openServiceLog({ stdout: false });
    setDockerAccess(() => true);
    const clock = new FakeClock(T0);
    const c = collector(clock, { dockerSocket: socket, log });
    await clock.advance(60_000);
    await c.runCycle();
    await clock.advance(60_000);
    await c.runCycle();

    expect(count("samples")).toBe(2);
    const events = () => db.query("SELECT status, message FROM collector_events WHERE source = 'docker' ORDER BY id").all() as Array<{ status: string; message: string }>;
    expect(events().map((e) => e.status)).toEqual(["unavailable"]);
    expect(events()[0]!.message).not.toContain(SECRET);

    const engine = startFakeEngine({ socket, containers: [] });
    await clock.advance(60_000);
    await c.runCycle();
    engine.stop();
    expect(events().map((e) => e.status)).toEqual(["unavailable", "ok"]);

    const text = readFileSync(log.path, "utf8");
    expect(text).toContain("\"unavailable\"");
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("SETUPVIBE_MASTER_KEY");
    expect(statSync(log.path).mode & 0o777).toBe(0o600);
    for (const line of text.trim().split("\n")) expect(() => JSON.parse(line)).not.toThrow();
  });
});
