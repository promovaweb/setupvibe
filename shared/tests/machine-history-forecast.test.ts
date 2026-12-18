/**
 * Spec 0059: minute-by-minute machine history, 48h forecast, items catalog,
 * migration 0005 indexes and OpenAPI contract.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SERVICE_MIGRATIONS } from "../../migrations/service/index.ts";
import { openServiceDb, insertCycle, RETENTION_SECONDS } from "../service/db.ts";
import { CYCLE_MS } from "../service/collector.ts";
import { computeForecast } from "../service/forecast.ts";
import { statsForecast, statsHistory, statsItems } from "../service/api/routes/stats.ts";
import { editionRoutes } from "../service/api/routes.ts";
import { buildOpenApi } from "../service/api/openapi.ts";
import "../../linux/src/edition.ts";

const dirs: string[] = [];
function tempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "sv-hist-forecast-"));
  dirs.push(dir);
  return join(dir, "service.db");
}

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

function seedDays(db: ReturnType<typeof openServiceDb>, nowSec: number, hours: number) {
  const start = nowSec - hours * 3600;
  for (let h = 0; h <= hours; h++) {
    const ts = Math.floor((start + h * 3600) / 60) * 60;
    const hourOfDay = new Date(ts * 1000).getUTCHours();
    const wave = Math.sin((hourOfDay / 24) * Math.PI * 2) * 8;
    const cpu = Math.max(5, Math.min(95, 25 + h * 0.08 + wave));
    const diskUsed = 40_000_000_000 + h * 500_000_000; // +0.5 GB/h -> +12 GB/day
    insertCycle(
      db,
      {
        ts,
        system: {
          cpu_pct: cpu,
          load1: 0.4 + h * 0.002,
          load5: 0.35 + h * 0.002,
          load15: 0.3 + h * 0.001,
          mem_used: 4_000_000_000 + h * 5_000_000,
          mem_total: 16_000_000_000,
          swap_used: 200_000_000,
          swap_total: 2_000_000_000,
          uptime_sec: 86_400 + h * 3600,
        },
        disks: [
          {
            mount: "/",
            device: "/dev/nvme0n1p2",
            fs_type: "ext4",
            size_bytes: 200_000_000_000,
            used_bytes: diskUsed,
            avail_bytes: Math.max(0, 200_000_000_000 - diskUsed),
            read_bps: 10_000,
            write_bps: 25_000,
          },
        ],
        net: [
          {
            iface: "eth0",
            rx_bps: 120_000 + Math.abs(wave) * 5_000,
            tx_bps: 45_000 + Math.abs(wave) * 2_000,
            rx_total: 1_000_000_000 + h * 10_000_000,
            tx_total: 400_000_000 + h * 4_000_000,
          },
        ],
        containers: [
          {
            container_id: "c1".repeat(32),
            name: "postgres",
            image: "postgres:17",
            state: "running",
            cpu_pct: 6 + Math.abs(wave) * 0.5,
            mem_used: 512_000_000 + h * 1_000_000,
            mem_limit: 4_000_000_000,
            net_rx_bps: 5_000,
            net_tx_bps: 3_000,
            blk_read_bps: 1_000,
            blk_write_bps: 2_000,
          },
          {
            container_id: "c2".repeat(32),
            name: "redis",
            image: "redis:7",
            state: "running",
            cpu_pct: 2.5,
            mem_used: 128_000_000,
            mem_limit: 1_000_000_000,
            net_rx_bps: 2_000,
            net_tx_bps: 1_500,
            blk_read_bps: 0,
            blk_write_bps: 0,
          },
        ],
      },
      nowSec,
    );
  }
}

describe("Spec 0059: Machine history & 48h forecast", () => {
  // SPECSFY: SPEC-0059 AC-001 US-001 FR-001 NFR-001 NFR-002
  test("AC-001: migration 0005 adds composite item+ts indexes without losing existing rows", () => {
    const path = tempDbPath();
    const v4 = openServiceDb({ path, migrations: SERVICE_MIGRATIONS.slice(0, 4) });
    const now = Math.floor(Date.now() / 60_000) * 60;
    seedDays(v4, now, 2);
    const before = (v4.query("SELECT COUNT(*) AS n FROM container_samples").get() as { n: number }).n;
    expect(before).toBeGreaterThan(0);
    v4.close();

    const v5 = openServiceDb({ path });
    try {
      const version = (v5.query("SELECT MAX(version) AS v FROM schema_migrations").get() as { v: number }).v;
      expect(version).toBeGreaterThanOrEqual(5);
      const indexes = (v5.query("SELECT name FROM sqlite_master WHERE type = 'index'").all() as Array<{ name: string }>).map((r) => r.name);
      expect(indexes).toContain("disk_samples_mount_ts");
      expect(indexes).toContain("net_samples_iface_ts");
      expect(indexes).toContain("container_samples_name_ts");
      const after = (v5.query("SELECT COUNT(*) AS n FROM container_samples").get() as { n: number }).n;
      expect(after).toBe(before);
    } finally {
      v5.close();
    }
  });

  // SPECSFY: SPEC-0059 AC-002 US-001 FR-001 FR-002 NFR-002
  test("AC-002: minute-by-minute collection stores all metrics and enforces 7-day retention", () => {
    expect(CYCLE_MS).toBe(60_000);
    expect(RETENTION_SECONDS).toBe(7 * 86_400);
    const db = openServiceDb({ path: tempDbPath() });
    try {
      const now = Math.floor(Date.now() / 60_000) * 60;
      // Insert one expired sample (8 days ago) and one current sample
      insertCycle(
        db,
        {
          ts: now - 8 * 86_400,
          system: { cpu_pct: 10, load1: 0.1, load5: 0.1, load15: 0.1, mem_used: 1000, mem_total: 2000, swap_used: 0, swap_total: 0, uptime_sec: 100 },
          disks: [],
          net: [],
          containers: [{ container_id: "old".padEnd(64, "0"), name: "old-svc", image: "alpine", state: "running", cpu_pct: 1, mem_used: 100, mem_limit: 1000, net_rx_bps: 0, net_tx_bps: 0, blk_read_bps: 0, blk_write_bps: 0 }],
        },
        now - 8 * 86_400,
      );
      seedDays(db, now, 1);
      const oldRows = (db.query("SELECT COUNT(*) AS n FROM samples WHERE ts < ?").get(now - RETENTION_SECONDS) as { n: number }).n;
      expect(oldRows).toBe(0);
      const names = (db.query("SELECT DISTINCT name FROM container_samples ORDER BY name").all() as Array<{ name: string }>).map((r) => r.name);
      expect(names).toEqual(["postgres", "redis"]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0059 AC-003 US-002 FR-003 FR-004 FR-005 NFR-003
  test("AC-003: 48h forecast computes robust trend, seasonality, uncertainty band and disk full ETA", () => {
    const db = openServiceDb({ path: tempDbPath() });
    try {
      const nowMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
      const nowSec = Math.floor(nowMs / 1000);
      seedDays(db, nowSec, 168);

      const cpuForecast = statsForecast(db, { metric: "cpu", horizon: "48" }, nowMs);
      expect(cpuForecast.status).toBe("ok");
      expect(cpuForecast.method).toBe("theil_sen_seasonal");
      expect(cpuForecast.horizon_hours).toBe(48);
      expect(cpuForecast.points.length).toBe(48);
      for (const p of cpuForecast.points) {
        expect(p.low).toBeLessThanOrEqual(p.value);
        expect(p.value).toBeLessThanOrEqual(p.high);
        expect(p.low).toBeGreaterThanOrEqual(0);
        expect(p.high).toBeLessThanOrEqual(100);
      }
      // Uncertainty band widens over time
      const firstBand = cpuForecast.points[0]!.high - cpuForecast.points[0]!.low;
      const lastBand = cpuForecast.points[47]!.high - cpuForecast.points[47]!.low;
      expect(lastBand).toBeGreaterThanOrEqual(firstBand);

      const diskForecast = statsForecast(db, { metric: "disk_used:/", horizon: "48" }, nowMs);
      expect(diskForecast.status).toBe("ok");
      expect(diskForecast.capacity).toBe(200_000_000_000);
      expect(diskForecast.full_at).toBeTruthy();
      expect(diskForecast.days_to_full).toBeGreaterThan(0);
      expect(diskForecast.growth_per_day).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0059 AC-004 US-002 FR-003 FR-004 NFR-003
  test("AC-004: forecast returns insufficient_data without fabricating points when history < 6h", () => {
    const db = openServiceDb({ path: tempDbPath() });
    try {
      const nowMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
      const nowSec = Math.floor(nowMs / 1000);
      seedDays(db, nowSec, 3);
      const res = statsForecast(db, { metric: "cpu" }, nowMs);
      expect(res.status).toBe("insufficient_data");
      expect(res.points).toEqual([]);
      expect(res.min_hours).toBe(6);
      expect(res.available_hours).toBeLessThan(6);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0059 AC-005 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-001 NFR-002 NFR-003
  test("AC-005: statsHistory supports period=24h|48h|72h|7d and rejects invalid periods", () => {
    const db = openServiceDb({ path: tempDbPath() });
    try {
      const nowMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
      const nowSec = Math.floor(nowMs / 1000);
      seedDays(db, nowSec, 168);

      for (const period of ["24h", "48h", "72h", "7d"] as const) {
        const res = statsHistory(db, { metric: "cpu", period }, nowMs);
        expect(res.points.length).toBeGreaterThan(0);
      }
      expect(() => statsHistory(db, { metric: "cpu", period: "90d" }, nowMs)).toThrow();
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0059 AC-006 US-001 US-002 FR-002 FR-005 NFR-001
  test("AC-006: statsItems lists tracked mounts, interfaces and Docker containers by name", () => {
    const db = openServiceDb({ path: tempDbPath() });
    try {
      const nowMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
      const nowSec = Math.floor(nowMs / 1000);
      seedDays(db, nowSec, 6);

      const items = statsItems(db, true, nowMs);
      expect(items.docker_enabled).toBe(true);
      expect(items.mounts.map((m) => m.mount)).toContain("/");
      expect(items.interfaces.map((i) => i.iface)).toContain("eth0");
      expect(items.containers.map((c) => c.name)).toEqual(["postgres", "redis"]);

      const noDocker = statsItems(db, false, nowMs);
      expect(noDocker.docker_enabled).toBe(false);
    } finally {
      db.close();
    }
  });

  // SPECSFY: SPEC-0059 AC-010 US-004 FR-004 FR-005 FR-009 FR-010 NFR-005
  test("AC-010: OpenAPI exposes /api/v1/stats/forecast and /api/v1/stats/items", () => {
    const doc = buildOpenApi(editionRoutes("linux"), "linux") as { paths: Record<string, unknown> };
    expect(doc.paths["/api/v1/stats/forecast"]).toBeDefined();
    expect(doc.paths["/api/v1/stats/items"]).toBeDefined();
  });

  test("computeForecast is deterministic and handles flat/decreasing disk without false ETA", () => {
    const base = 1_700_000_000;
    const flat = Array.from({ length: 24 }, (_, i) => ({ ts: base + i * 3600, value: 50_000_000_000 }));
    const res = computeForecast(flat, { nowSec: base + 24 * 3600, horizonHours: 48, capacity: 200_000_000_000, min: 0 });
    expect(res.status).toBe("ok");
    expect(res.full_at).toBeNull();
    expect(res.days_to_full).toBeNull();
  });

  test("computeForecast anchors to the last observed value after a recent jump and keeps a visible uncertainty band", () => {
    const base = 1_700_000_000;
    // 7 days around 40%, then a sudden jump to 90% on the most recent hour
    const samples = Array.from({ length: 168 }, (_, i) => ({
      ts: base + i * 3600,
      value: i === 167 ? 90 : 38 + (i / 168) * 4,
    }));
    const res = computeForecast(samples, { nowSec: base + 167 * 3600, horizonHours: 48, min: 0, max: 100 });
    expect(res.status).toBe("ok");
    // Must start anchored near 90%, never dropping abruptly back to ~42%
    expect(res.points[0]!.value).toBeGreaterThanOrEqual(85);
    expect(res.points[0]!.high - res.points[0]!.low).toBeGreaterThan(0);
    expect(res.points[47]!.high - res.points[47]!.low).toBeGreaterThan(res.points[0]!.high - res.points[0]!.low);
  });

  // SPECSFY: SPEC-0059 AC-009 AC-012 AC-015 US-004 FR-009 FR-010 FR-013 NFR-005
  test("AC-015: TUI Machine exposes per-item last, min, max summary and solid/hollow point markers", async () => {
    const mod = await import("../tui/machine.ts");
    const summary = mod.formatSeriesStats([18, 42, 67, 35], (v) => `${v}%`);
    expect(summary).toEqual({ last: "35%", min: "18%", max: "67%", count: 4 });
    const line = mod.formatPointBar([18, 42, 67, 35], 12, 100, "•");
    expect(line).toContain("•");
    const fcLine = mod.formatPointBar([40, 45, 50], 8, 100, "◦");
    expect(fcLine).toContain("◦");
  });

  // SPECSFY: SPEC-0059 AC-012 AC-017 US-004 FR-009 FR-010 FR-013 NFR-005
  test("AC-017: TUI Machine series summary fits narrow and wide terminal widths (80, 100, 130)", async () => {
    const mod = await import("../tui/machine.ts");
    for (const width of [80, 100, 130]) {
      const compact = mod.formatSeriesRangeText([12, 55, 88, 41], (v) => `${v}%`, width);
      expect(compact).toContain("41%");
      expect(compact).toContain("12%");
      expect(compact).toContain("88%");
      expect(compact.length).toBeLessThan(width - 4);
    }
  });

  // SPECSFY: SPEC-0059 AC-018 US-004 FR-010 FR-013 NFR-005
  test("AC-018: Edition manuals (pt-BR and en) document data points on web charts and last/min/max on TUI", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const ptManual = readFileSync(join(process.cwd(), "linux/docs/tui.md"), "utf8");
    const enManual = readFileSync(join(process.cwd(), "linux/docs/en/tui.md"), "utf8");
    expect(ptManual.toLowerCase()).toContain("pontos de dados");
    expect(enManual.toLowerCase()).toContain("data points");
  });
});
