/**
 * Path builders for the Docker web module (spec 0111, Lote U2).
 *
 * Every Docker place has a path-only address with no query parameters.
 * Stacks whose name matches a fixed route segment (`new`, `sources`, `item`)
 * use `/docker/stacks/item/:name` so they never collide with fixed pages.
 */
import type { Tab } from "./collections.tsx";

const RESERVED_STACK_NAMES: ReadonlySet<string> = new Set(["new", "sources", "item"]);

/** Address of a Docker collection list: containers at `/docker`, others below it. */
export function collectionRoute(tab: Tab): string {
  return tab === "containers" ? "/docker" : `/docker/${tab}`;
}

/** Address of a full-page Docker resource detail (`/docker/:view/:id`). */
export function resourceHref(tab: Exclude<Tab, "stacks">, id: string): string {
  return `/docker/${tab}/${encodeURIComponent(id)}`;
}

/** Address of a Docker Swarm stack or one of its subpages, avoiding collisions with fixed routes. */
export function stackHref(name: string, sub?: "source" | "source/select" | "map" | "edit"): string {
  const encoded = encodeURIComponent(name);
  const base = RESERVED_STACK_NAMES.has(name) ? `/docker/stacks/item/${encoded}` : `/docker/stacks/${encoded}`;
  return sub ? `${base}/${sub}` : base;
}

/** Address of live logs for a Docker container or Swarm service (no `?name=`). */
export function logsHref(kind: "container" | "service", id: string): string {
  return `/docker/logs/${kind}/${encodeURIComponent(id)}`;
}
