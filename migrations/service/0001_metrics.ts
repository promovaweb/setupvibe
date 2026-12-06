/**
 * Migration 0001 of service.db (spec 0029): the metrics schema.
 *
 * `samples` and `docker_samples` use `ts` as the integer primary key; the
 * other series tables use `(ts, <item>)` as a WITHOUT ROWID primary key, so
 * every range query on `ts` reads an index and the retention deletes by
 * table. Series tables have no foreign keys between them (DEC-006).
 */
import type { ServiceMigration } from "./index.ts";

export const metricsMigration: ServiceMigration = {
  version: 1,
  name: "metrics",
  up(db) {
    db.exec(`
      CREATE TABLE samples (
        ts INTEGER PRIMARY KEY,
        cpu_pct REAL NOT NULL CHECK (cpu_pct BETWEEN 0 AND 100),
        load1 REAL NOT NULL CHECK (load1 >= 0),
        load5 REAL NOT NULL CHECK (load5 >= 0),
        load15 REAL NOT NULL CHECK (load15 >= 0),
        mem_used INTEGER NOT NULL CHECK (mem_used >= 0),
        mem_total INTEGER NOT NULL CHECK (mem_total >= 0),
        swap_used INTEGER NOT NULL CHECK (swap_used >= 0),
        swap_total INTEGER NOT NULL CHECK (swap_total >= 0),
        uptime_sec INTEGER NOT NULL CHECK (uptime_sec >= 0)
      );
      CREATE TABLE disk_samples (
        ts INTEGER NOT NULL,
        mount TEXT NOT NULL,
        device TEXT NOT NULL,
        fs_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
        used_bytes INTEGER NOT NULL CHECK (used_bytes >= 0),
        avail_bytes INTEGER NOT NULL CHECK (avail_bytes >= 0),
        read_bps REAL NOT NULL CHECK (read_bps >= 0),
        write_bps REAL NOT NULL CHECK (write_bps >= 0),
        PRIMARY KEY (ts, mount)
      ) WITHOUT ROWID;
      CREATE TABLE net_samples (
        ts INTEGER NOT NULL,
        iface TEXT NOT NULL,
        rx_bps REAL NOT NULL CHECK (rx_bps >= 0),
        tx_bps REAL NOT NULL CHECK (tx_bps >= 0),
        rx_total INTEGER NOT NULL CHECK (rx_total >= 0),
        tx_total INTEGER NOT NULL CHECK (tx_total >= 0),
        PRIMARY KEY (ts, iface)
      ) WITHOUT ROWID;
      CREATE TABLE docker_samples (
        ts INTEGER PRIMARY KEY,
        containers INTEGER NOT NULL CHECK (containers >= 0),
        running INTEGER NOT NULL CHECK (running >= 0),
        paused INTEGER NOT NULL CHECK (paused >= 0),
        stopped INTEGER NOT NULL CHECK (stopped >= 0),
        images INTEGER NOT NULL CHECK (images >= 0),
        volumes INTEGER NOT NULL CHECK (volumes >= 0),
        networks INTEGER NOT NULL CHECK (networks >= 0),
        services INTEGER NOT NULL CHECK (services >= 0)
      );
      CREATE TABLE container_samples (
        ts INTEGER NOT NULL,
        container_id TEXT NOT NULL,
        name TEXT NOT NULL,
        image TEXT NOT NULL,
        state TEXT NOT NULL,
        cpu_pct REAL NOT NULL CHECK (cpu_pct >= 0),
        mem_used INTEGER NOT NULL CHECK (mem_used >= 0),
        mem_limit INTEGER NOT NULL CHECK (mem_limit >= 0),
        net_rx_bps REAL NOT NULL CHECK (net_rx_bps >= 0),
        net_tx_bps REAL NOT NULL CHECK (net_tx_bps >= 0),
        blk_read_bps REAL NOT NULL CHECK (blk_read_bps >= 0),
        blk_write_bps REAL NOT NULL CHECK (blk_write_bps >= 0),
        PRIMARY KEY (ts, container_id)
      ) WITHOUT ROWID;
      CREATE TABLE size_measurements (
        id INTEGER PRIMARY KEY,
        measured_at INTEGER NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('docker_volume', 'docker_image', 'docker_build_cache', 'directory')),
        name TEXT NOT NULL,
        path TEXT,
        size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
        duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0)
      );
      CREATE INDEX size_measurements_item ON size_measurements (kind, name, measured_at);
      CREATE TABLE collector_events (
        id INTEGER PRIMARY KEY,
        ts INTEGER NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('system', 'docker', 'sizes', 'database')),
        status TEXT NOT NULL CHECK (status IN ('ok', 'unavailable', 'disabled', 'error')),
        message TEXT NOT NULL
      );
      CREATE INDEX collector_events_ts ON collector_events (ts);
    `);
  },
};
