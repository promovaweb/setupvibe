/**
 * Migrations of service.db, in order (spec 0029, DEC-002).
 *
 * The single executable does not read files from disk, so each migration is
 * a module imported here. `openServiceDb` reads `MAX(version)` from
 * `schema_migrations` and applies the missing ones, one transaction each.
 * Migrations only add tables, columns with a default and indexes; there is
 * no down migration. Spec 0030 appends `0002` (account and sessions), spec
 * 0031 `0003` (operations) and spec 0039 `0004` (the PIN: the only migration
 * that removes data, the old password and the sessions).
 */
import type { Database } from "bun:sqlite";
import { metricsMigration } from "./0001_metrics.ts";
import { authMigration } from "./0002_auth.ts";
import { operationsMigration } from "./0003_operations.ts";
import { pinMigration } from "./0004_pin.ts";
import { historyIndexesMigration } from "./0005_history_indexes.ts";
import { managedStacksMigration } from "./0006_managed_stacks.ts";
import { proxmoxConnectionsMigration } from "./0007_proxmox_connections.ts";
import { ansibleProjectsMigration } from "./0008_ansible_projects.ts";
import { ansibleRunsMigration } from "./0009_ansible_runs.ts";
import { dockerLogHistoryMigration } from "./0010_docker_log_history.ts";
import { machinesMigration } from "./0011_machines.ts";
import { machineRunsMigration } from "./0012_machine_runs.ts";

/** One versioned schema change. */
export interface ServiceMigration {
  /** Consecutive version, starting at 1. */
  version: number;
  /** Short name recorded in `schema_migrations`. */
  name: string;
  /** Applies the change; runs inside the transaction opened by the executor. */
  up(db: Database): void;
}

/** Every migration the binary knows, in version order. */
export const SERVICE_MIGRATIONS: readonly ServiceMigration[] = Object.freeze([
  metricsMigration,
  authMigration,
  operationsMigration,
  pinMigration,
  historyIndexesMigration,
  managedStacksMigration,
  proxmoxConnectionsMigration,
  ansibleProjectsMigration,
  ansibleRunsMigration,
  dockerLogHistoryMigration,
  machinesMigration,
  machineRunsMigration,
]);

/** Latest schema version this binary knows. */
export function latestServiceSchema(migrations: readonly ServiceMigration[] = SERVICE_MIGRATIONS): number {
  return migrations.at(-1)?.version ?? 0;
}
