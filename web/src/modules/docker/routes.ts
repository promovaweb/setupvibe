/**
 * Path builders for the Docker web module (spec 0111, Lote U2; spec 0114).
 *
 * Every Docker place has a path-only address with no query parameters.
 * Resources whose name matches a fixed route segment (`new`, `item`, and
 * `sources` for stacks) use `/docker/<collection>/item/:name` so they never
 * collide with fixed pages.
 */
import { useLocation } from "wouter";
import type { Tab } from "./collections.tsx";

const RESERVED_STACK_NAMES: ReadonlySet<string> = new Set(["new", "sources", "item"]);
const RESERVED_RESOURCE_NAMES: ReadonlySet<string> = new Set(["new", "item"]);

export type CreatableTab = "networks" | "volumes" | "secrets" | "configs";

/** Address of a Docker collection list: containers at `/docker`, others below it. */
export function collectionRoute(tab: Tab): string {
  return tab === "containers" ? "/docker" : `/docker/${tab}`;
}

/** Address of a full-page Docker resource detail (`/docker/:view/:id` or `/item/:id`). */
export function resourceHref(tab: Exclude<Tab, "stacks">, id: string): string {
  const encoded = encodeURIComponent(id);
  return RESERVED_RESOURCE_NAMES.has(id) ? `/docker/${tab}/item/${encoded}` : `/docker/${tab}/${encoded}`;
}

/** Address of a Docker resource creation form (`/docker/:tab/new`). */
export function createHref(tab: CreatableTab): string {
  return `/docker/${tab}/new`;
}

/** Address of the Swarm cluster join page (`/docker/swarm/join`). */
export function joinHref(): string {
  return "/docker/swarm/join";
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

/** Address of the Docker log history sources list (`/docker/logs/history`, spec 0115). */
export function logHistoryHref(): string {
  return "/docker/logs/history";
}

/** Address of one Docker log history source (`/docker/logs/history/:kind/:ref`, spec 0115). */
export function logHistorySourceHref(kind: "container" | "service", ref: string): string {
  return `/docker/logs/history/${kind}/${encodeURIComponent(ref)}`;
}

/** Address of one UTC day of a Docker log history source (`/docker/logs/history/:kind/:ref/:day`, spec 0115). */
export function logHistoryDayHref(kind: "container" | "service", ref: string, day: string): string {
  return `/docker/logs/history/${kind}/${encodeURIComponent(ref)}/${encodeURIComponent(day)}`;
}

/**
 * Reads `:kind`, `:ref` and `:day` of a log history address from the raw path.
 * The router half-decodes params (`%2F` stays, `%25` turns into `%`), so a name
 * with `/`, space or `%` is decoded here once, from the raw segments.
 */
export function logHistoryParams(pathname: string): { kind: "container" | "service"; ref: string; day: string } {
  const parts = pathname.replace(/^\/docker\/logs\/history\/?/, "").split("/");
  const decode = (raw: string | undefined) => {
    if (!raw) return "";
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  };
  return { kind: parts[0] === "container" ? "container" : "service", ref: decode(parts[1]), day: decode(parts[2]) };
}

/**
 * The log history params of the current screen. The raw browser path wins, since
 * the router path is already half-decoded; the mockup, which routes in memory,
 * falls back to the router path.
 */
export function useLogHistoryParams(): { kind: "container" | "service"; ref: string; day: string } {
  const [routerPath] = useLocation();
  const raw = typeof window !== "undefined" && window.location.pathname.startsWith("/docker/logs/history/") ? window.location.pathname : routerPath;
  return logHistoryParams(raw);
}
