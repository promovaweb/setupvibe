/**
 * Service database (spec 0029): creation, migrations, newer schema and the
 * size and index plan of a full week of samples.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { insertCycle, openServiceDb, serviceDbPath, serviceDbStats, seriesBetween, SERIES_TABLES } from "../service/db";
import { latestServiceSchema, SERVICE_MIGRATIONS } from "../../migrations/service/index";

let home: string;
const saved = process.env[HOME_VARIABLE];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-db-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
  if (saved === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved;
});

const mode = (path: string) => statSync(path).mode & 0o777;

describe("service.db", () => {
  // SPECSFY: SPEC-0029 AC-011 US-003 FR-006 NFR-002
  test("primeira abertura cria o banco 0600 em WAL", () => {
    const db = openServiceDb();
    const path = serviceDbPath();
    expect(path).toBe(join(home, ".setupvibe", "service.db"));
    expect(existsSync(path)).toBe(true);
    expect(mode(path)).toBe(0o600);
    expect(mode(dirname(path))).toBe(0o700);
    expect((db.query("PRAGMA journal_mode").get() as { journal_mode: string }).journal_mode).toBe("wal");
    expect((db.query("PRAGMA auto_vacuum").get() as { auto_vacuum: number }).auto_vacuum).toBe(2);
    expect((db.query("PRAGMA foreign_keys").get() as { foreign_keys: number }).foreign_keys).toBe(1);
    expect((db.query("PRAGMA busy_timeout").get() as { timeout: number }).timeout).toBe(5000);
    const rows = db.query("SELECT version, name, applied_at FROM schema_migrations").all() as Array<{ version: number; name: string; applied_at: string }>;
    expect(rows).toHaveLength(SERVICE_MIGRATIONS.length);
    expect(rows[0]!.version).toBe(1);
    expect(rows[0]!.name).toBe(SERVICE_MIGRATIONS[0]!.name);
    expect(Number.isNaN(Date.parse(rows[0]!.applied_at))).toBe(false);
    const schema = db.query("SELECT sql FROM sqlite_master ORDER BY name").all();
    db.close();

    const again = openServiceDb();
    expect(again.query("SELECT COUNT(*) AS n FROM schema_migrations").get()).toEqual({ n: SERVICE_MIGRATIONS.length });
    expect(again.query("SELECT sql FROM sqlite_master ORDER BY name").all()).toEqual(schema);
    expect(serviceDbStats(again).schemaVersion).toBe(latestServiceSchema());
    again.close();
  });

  // SPECSFY: SPEC-0029 AC-012 US-003 FR-006 FR-002 NFR-003
  test("esquema mais novo sai com 3 e não muda o arquivo", () => {
    const path = serviceDbPath();
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const old = new Database(path, { create: true });
    old.exec("CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)");
    old.exec("INSERT INTO schema_migrations VALUES (9999, 'future', '2030-01-01T00:00:00Z')");
    old.close();
    const before = readFileSync(path);

    let caught: unknown;
    try {
      openServiceDb();
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    const error = caught as AppError;
    expect(error.code).toBe(ExitCode.CONFIG);
    expect(error.message).toContain("9999");
    expect(error.message).toContain(String(SERVICE_MIGRATIONS.at(-1)!.version));
    expect(error.message).toContain("upgrade");
    expect(Buffer.compare(readFileSync(path), before)).toBe(0);
    expect(existsSync(`${path}-wal`)).toBe(false);
  });

  // SPECSFY: SPEC-0029 AC-015 US-003 FR-006 FR-010 NFR-001
  test("uma semana sintética fica abaixo de 200 MB e usa índice", () => {
    const db = openServiceDb();
    const start = 1_800_000_000;
    const mounts = ["/", "/home", "/srv", "/var"];
    const ifaces = ["eth0", "eth1", "wlan0", "tailscale0"];
    const ids = Array.from({ length: 30 }, (_, i) => `${i.toString(16).padStart(2, "0")}${"a".repeat(62)}`);
    for (let i = 0; i < 10_080; i++) {
      const ts = start + i * 60;
      insertCycle(db, {
        ts,
        system: { cpu_pct: 12.5, load1: 0.5, load5: 0.4, load15: 0.3, mem_used: 4e9, mem_total: 8e9, swap_used: 1e8, swap_total: 2e9, uptime_sec: 1000 + i * 60 },
        disks: mounts.map((mount, d) => ({ mount, device: `/dev/sda${d + 1}`, fs_type: "ext4", size_bytes: 1e11, used_bytes: 4e10, avail_bytes: 6e10, read_bps: 1024.5, write_bps: 2048.5 })),
        net: ifaces.map((iface) => ({ iface, rx_bps: 5000.5, tx_bps: 2500.5, rx_total: i * 300_000, tx_total: i * 150_000 })),
        docker: { containers: 30, running: 30, paused: 0, stopped: 0, images: 40, volumes: 12, networks: 5, services: 0 },
        containers: ids.map((container_id, c) => ({ container_id, name: `app-${c}`, image: "registry.example/app:1.2.3", state: "running", cpu_pct: 1.25, mem_used: 2e8, mem_limit: 1e9, net_rx_bps: 100.5, net_tx_bps: 50.5, blk_read_bps: 10.5, blk_write_bps: 20.5 })),
      }, ts);
    }
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    const size = statSync(serviceDbPath()).size;
    expect(size).toBeLessThan(200 * 1024 * 1024);
    expect(serviceDbStats(db).tables.container_samples).toBe(10_080 * 30);

    for (const table of SERIES_TABLES) {
      const plan = db.query(`EXPLAIN QUERY PLAN SELECT * FROM ${table} WHERE ts BETWEEN ? AND ?`).all(start, start + 3600) as Array<{ detail: string }>;
      expect(plan.map((p) => p.detail).join(" ")).toMatch(/SEARCH .*USING (INTEGER PRIMARY KEY|PRIMARY KEY|INDEX|COVERING INDEX)/);
    }
    expect(seriesBetween("samples", start, start + 3540, db)).toHaveLength(60);
    db.close();
  }, 120_000);
});
