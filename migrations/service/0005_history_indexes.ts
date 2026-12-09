/**
 * Migration 0005 of service.db (spec 0059): composite indexes by item and timestamp.
 *
 * `disk_samples`, `net_samples` and `container_samples` use `(ts, <item>)` as their
 * WITHOUT ROWID primary key so retention deletes by `ts` stay fast. Queries for one
 * mount, interface or container name over 7 days (history charts, 48h forecast and
 * the `/api/v1/stats/items` catalog) benefit from secondary indexes led by the item
 * name.
 */
import type { ServiceMigration } from "./index.ts";

export const historyIndexesMigration: ServiceMigration = {
  version: 5,
  name: "history_indexes",
  up(db) {
    db.exec(`
      CREATE INDEX IF NOT EXISTS disk_samples_mount_ts ON disk_samples (mount, ts);
      CREATE INDEX IF NOT EXISTS net_samples_iface_ts ON net_samples (iface, ts);
      CREATE INDEX IF NOT EXISTS container_samples_name_ts ON container_samples (name, ts);
    `);
  },
};
