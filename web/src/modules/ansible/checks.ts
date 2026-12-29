/**
 * The last test of the connection, kept in the state of the screen (spec
 * 0111): going to a machine and back does not lose it, and a new visit starts
 * without it. Only the name and the state of each machine are kept, never
 * what Ansible said.
 */
import type { AnsibleHostCheck } from "../../lib/types.ts";
import { useScreenState } from "../../lib/url.ts";

export type KnownCheck = Pick<AnsibleHostCheck, "host" | "status">;
const STATES: ReadonlySet<unknown> = new Set<AnsibleHostCheck["status"]>(["reached", "refused", "down", "failed"]);

function parse(text: string | null): KnownCheck[] {
  try {
    const rows: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(rows) ? rows.filter((row): row is KnownCheck => typeof row?.host === "string" && STATES.has(row.status)) : [];
  } catch {
    return [];
  }
}

/** The state of each tested machine by its name, and how to add the result of another test, which keeps what the last one said of the others. */
export function useChecks(): [ReadonlyMap<string, KnownCheck>, (rows: readonly AnsibleHostCheck[]) => void] {
  const screen = useScreenState();
  const known = new Map(parse(screen.get("checks")).map((check) => [check.host, check]));
  const add = (rows: readonly AnsibleHostCheck[]) => {
    if (!rows.length) return;
    const next = new Map(known);
    for (const { host, status } of rows) next.set(host, { host, status });
    screen.set({ checks: JSON.stringify([...next.values()]) });
  };
  return [known, add];
}
