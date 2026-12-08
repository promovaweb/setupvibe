/**
 * Read of the Migration screen in the web (spec 0048): `GET
 * /api/v1/migration`, the same read of the TUI and of the MCP tool
 * `migration_status`.
 *
 * Each user of the hook (the shell, for the item of the sidebar, and the
 * page) holds its own copy and reads it again when the overview topic of
 * the socket changes or when `migrationChanged()` is called, which the page
 * does when the operation dialog closes. So the item leaves the sidebar
 * right after a migration, without a reload.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "./api.ts";
import { useTopic } from "./live.ts";
import type { MigrationStatus } from "./types.ts";

const listeners = new Set<() => void>();

/** Asks every reader of the migration to read it again. */
export function migrationChanged(): void {
  for (const listener of [...listeners]) listener();
}

export interface MigrationRead {
  data?: MigrationStatus;
  loading: boolean;
  failed: boolean;
  reload(): void;
}

export function useMigration(): MigrationRead {
  const [data, setData] = useState<MigrationStatus>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const overviewAt = useTopic<unknown>("overview")?.at;
  const reload = useCallback(() => {
    let stale = false;
    setLoading(true);
    api.migration().then(
      (next) => {
        if (stale) return;
        setData(next);
        setFailed(false);
        setLoading(false);
      },
      () => {
        if (stale) return;
        setFailed(true);
        setLoading(false);
      },
    );
    return () => {
      stale = true;
    };
  }, []);
  useEffect(() => reload(), [reload, overviewAt]);
  useEffect(() => {
    const listener = () => void reload();
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, [reload]);
  return { data, loading, failed, reload: () => void reload() };
}
