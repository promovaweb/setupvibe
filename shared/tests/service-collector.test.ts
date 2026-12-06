/**
 * Service collector (spec 0029): one sample per minute, retention of 7 days
 * and the 10-minute size rounds, with a fake clock and fake sources.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceDb } from "../service/db";
import { Collector, setDockerAccess } from "../service/collector";
import { SystemSource } from "../service/sources/system";
import { directorySize } from "../service/sources/sizes";
import { FakeClock, fakeCpus, fakeProc, fakeStatfs, startFakeEngine } from "./fixtures/service-fakes";

const T0 = 1_800_000_000_000; // aligned to the minute and to 10 minutes
let home: string;
let db: Database;
const saved = process.env[HOME_VARIABLE];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-col-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  db = openServiceDb();
  setDockerAccess(() => false);
});
afterEach(() => {
  db.close();
  setDockerAccess(() => false);
  rmSync(home, { recursive: true, force: true });
  if (saved === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved;
});

function fakeSystem(clock: FakeClock) {
  const step = () => Math.floor((clock.now() - T0) / 60_000) + 1;
  return new SystemSource({ readFile: fakeProc(step), statfs: fakeStatfs, cpus: fakeCpus(step), now: clock.now });
}

const count = (table: string, where = "1=1", ...params: Array<string | number>) =>
  (db.query(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get(...params) as { n: number }).n;

describe("collector", () => {
  // SPECSFY: SPEC-0029 AC-013 US-003 FR-007 FR-010 NFR-001
  test("três minutos geram três amostras completas", async () => {
    const clock = new FakeClock(T0);
    const now = T0 / 1000;
    db.query("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, 1, 0, 0, 0, 1, 1, 0, 0, 1)").run(now - 8 * 86_400);
    const collector = new Collector({ db, clock, system: fakeSystem(clock), directories: () => [] });
    collector.start();
    await clock.advance(180_000);
    await collector.stop();

    const rows = db.query("SELECT * FROM samples ORDER BY ts").all() as Array<Record<string, number>>;
    expect(rows.map((r) => r.ts)).toEqual([now + 60, now + 120, now + 180]);
    for (const row of rows) {
      for (const column of ["cpu_pct", "load1", "load5", "load15", "mem_used", "mem_total", "swap_used", "swap_total", "uptime_sec"]) {
        expect(typeof row[column]).toBe("number");
      }
      expect(row.mem_total).toBe(8_000_000 * 1024);
      expect(row.mem_used).toBe(3_000_000 * 1024);
      expect(row.swap_used).toBe(500_000 * 1024);
      expect(row.load1).toBe(0.5);
    }
    expect(rows[2]!.cpu_pct).toBe(25);
    // Two real mounts (/ and /srv); /home is a bind of the same device, /proc, /run and overlay are left out.
    expect(count("disk_samples")).toBe(3 * 2);
    expect((db.query("SELECT DISTINCT mount FROM disk_samples ORDER BY mount").all() as Array<{ mount: string }>).map((r) => r.mount)).toEqual(["/", "/srv"]);
    expect(count("net_samples")).toBe(3 * 2);
    expect((db.query("SELECT DISTINCT iface FROM net_samples ORDER BY iface").all() as Array<{ iface: string }>).map((r) => r.iface)).toEqual(["eth0", "wlan0"]);
    const eth0 = db.query("SELECT rx_bps, tx_bps FROM net_samples WHERE iface = 'eth0' AND ts = ?").get(now + 180) as { rx_bps: number; tx_bps: number };
    expect(eth0.rx_bps).toBe(1000);
    expect(eth0.tx_bps).toBe(500);
    // The retention ran inside the first cycle.
    expect(count("samples", "ts < ?", now)).toBe(0);
    expect(collector.lastCycleMs).toBeLessThan(500);
  });

  // SPECSFY: SPEC-0029 AC-014 US-003 FR-010 NFR-001
  test("retenção apaga só o que passou de 7 dias", async () => {
    const clock = new FakeClock(T0);
    const now = T0 / 1000;
    const ages = { old: now - 604_860, exact: now - 604_800, recent: now - 3600 };
    for (const ts of Object.values(ages)) {
      db.query("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, 1, 0, 0, 0, 1, 1, 0, 0, 1)").run(ts);
      db.query("INSERT INTO disk_samples (ts, mount, device, fs_type, size_bytes, used_bytes, avail_bytes, read_bps, write_bps) VALUES (?, '/x', '/dev/x', 'ext4', 1, 1, 0, 0, 0)").run(ts);
      db.query("INSERT INTO net_samples (ts, iface, rx_bps, tx_bps, rx_total, tx_total) VALUES (?, 'ethx', 0, 0, 0, 0)").run(ts);
      db.query("INSERT INTO docker_samples (ts, containers, running, paused, stopped, images, volumes, networks, services) VALUES (?, 0, 0, 0, 0, 0, 0, 0, 0)").run(ts);
      db.query("INSERT INTO container_samples (ts, container_id, name, image, state, cpu_pct, mem_used, mem_limit, net_rx_bps, net_tx_bps, blk_read_bps, blk_write_bps) VALUES (?, 'c1', 'web', 'nginx', 'running', 0, 0, 0, 0, 0, 0, 0)").run(ts);
      db.query("INSERT INTO collector_events (ts, source, status, message) VALUES (?, 'system', 'ok', 'x')").run(ts);
    }
    const measure = db.query("INSERT INTO size_measurements (measured_at, kind, name, path, size_bytes, duration_ms) VALUES (?, ?, ?, NULL, 1, 1)");
    measure.run(now - 8 * 86_400, "docker_volume", "only-old");
    measure.run(now - 8 * 86_400, "docker_volume", "renewed");
    measure.run(now - 3600, "docker_volume", "renewed");

    const collector = new Collector({ db, clock, system: fakeSystem(clock), directories: () => [] });
    await collector.runCycle();

    for (const table of ["samples", "disk_samples", "net_samples", "docker_samples", "container_samples", "collector_events"]) {
      expect(count(table, "ts = ?", ages.old)).toBe(0);
      expect(count(table, "ts = ?", ages.exact)).toBe(1);
      expect(count(table, "ts = ?", ages.recent)).toBe(1);
    }
    expect(count("size_measurements", "name = 'only-old'")).toBe(1);
    expect(count("size_measurements", "name = 'renewed'")).toBe(1);
    expect(count("size_measurements", "name = 'renewed' AND measured_at = ?", now - 3600)).toBe(1);
  });

  // SPECSFY: SPEC-0029 AC-018 US-004 FR-009 FR-007
  test("rodada de 10 minutos mede volumes e diretórios com horário", async () => {
    const app = join(home, "srv-app");
    mkdirSync(join(app, "sub"), { recursive: true });
    writeFileSync(join(app, "a.txt"), "a".repeat(1000));
    writeFileSync(join(app, "sub", "b.bin"), "b".repeat(2000));
    writeFileSync(join(home, "outside.bin"), "c".repeat(10_000));
    symlinkSync(join(home, "outside.bin"), join(app, "link.bin"));
    symlinkSync(home, join(app, "loop"));
    expect(await directorySize(app)).toBe(3000);

    const missing = join(home, "does-not-exist");
    const engine = startFakeEngine({ socket: join(home, "docker.sock"), volumes: [{ name: "pgdata", size: 5000 }], images: [{ id: "sha256:abc", tag: "nginx:latest", size: 7000 }], buildCache: [100, 200] });
    setDockerAccess(() => true);
    const clock = new FakeClock(T0);
    const collector = new Collector({ db, clock, system: fakeSystem(clock), directories: () => [app, missing], dockerSocket: engine.socket });
    collector.start();
    // The size round does real file and socket I/O outside the fake clock: wait for each one, or the
    // clock runs past the round's timeout and the round is cancelled before it writes.
    const inFlight = () => (collector as unknown as { sizesRun?: Promise<void> }).sizesRun;
    // Minute by minute, so the fake clock never reaches the round's own timeout while its real I/O runs.
    for (let minute = 0; minute < 20; minute++) {
      await clock.advance(60_000);
      await inFlight();
    }
    await collector.stop();
    engine.stop();

    const rows = db.query("SELECT measured_at, kind, name, path, size_bytes, duration_ms FROM size_measurements ORDER BY measured_at, kind").all() as Array<Record<string, string | number | null>>;
    const rounds = [...new Set(rows.map((r) => r.measured_at))];
    expect(rounds).toHaveLength(2);
    expect(rows).toHaveLength(8);
    for (const row of rows) expect(row.duration_ms as number).toBeGreaterThanOrEqual(0);
    expect(rows.filter((r) => r.kind === "directory").map((r) => [r.name, r.path, r.size_bytes])).toEqual([[app, app, 3000], [app, app, 3000]]);
    expect(rows.find((r) => r.kind === "docker_volume")).toMatchObject({ name: "pgdata", size_bytes: 5000 });
    expect(rows.find((r) => r.kind === "docker_image")).toMatchObject({ name: "nginx:latest", size_bytes: 7000 });
    expect(rows.find((r) => r.kind === "docker_build_cache")).toMatchObject({ size_bytes: 300 });
    expect(count("size_measurements", "name = ?", missing)).toBe(0);
    const errors = db.query("SELECT message FROM collector_events WHERE source = 'sizes' AND status = 'error'").all() as Array<{ message: string }>;
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toContain(missing);
    expect(engine.calls.filter((c) => c.startsWith("/system/df"))).toHaveLength(2);
  });

  // SPECSFY: SPEC-0029 AC-023 US-003 FR-009 FR-011 NFR-001
  test("medição de 150 s não atrasa nem sobrepõe", async () => {
    const clock = new FakeClock(T0);
    let running = 0;
    let peak = 0;
    let calls = 0;
    let duration = 150_000;
    const measureDirectory = async (_path: string, signal: AbortSignal) => {
      calls++;
      running++;
      peak = Math.max(peak, running);
      try {
        await clock.sleep(duration, signal);
        return 42;
      } finally {
        running--;
      }
    };
    const collector = new Collector({ db, clock, system: fakeSystem(clock), directories: () => ["/srv/big"], measureDirectory });
    collector.start();
    await clock.advance(5 * 60_000);
    await collector.stop();
    expect(count("samples")).toBe(5);
    expect(peak).toBe(1);
    expect(calls).toBe(1);
    expect(count("size_measurements", "name = '/srv/big'")).toBe(1);

    duration = 400_000;
    const slow = new Collector({ db, clock, system: fakeSystem(clock), directories: () => ["/srv/slow"], measureDirectory });
    const startedAt = clock.now();
    slow.start();
    await clock.advance(7 * 60_000);
    await slow.stop();
    expect(count("samples", "ts > ?", startedAt / 1000)).toBe(7);
    expect(count("size_measurements", "name = '/srv/slow'")).toBe(0);
    const errors = db.query("SELECT message FROM collector_events WHERE source = 'sizes' AND status = 'error'").all() as Array<{ message: string }>;
    expect(errors.length).toBe(1);
    expect(errors[0]!.message).toMatch(/300 s/);
  });
});
