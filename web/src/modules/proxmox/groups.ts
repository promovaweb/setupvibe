/**
 * The resource pools, the tags and the actions on a group of Proxmox in the web
 * (spec 0108): the reads, the requests of each command, the selection a group
 * is made of, the plan each one answers and the progress of each guest, read
 * from the events of the operation (`guest 102 (pve2): running`).
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { api } from "../../lib/api.ts";
import { ApiError } from "../../lib/api.ts";
import type { OperationRequest, OperationView, ProxmoxBulkAction, ProxmoxBulkPlan, ProxmoxBulkResult, ProxmoxGroupSelector, ProxmoxNodeGuestsAction, RunEvent } from "../../lib/types.ts";
import { groupsMessages } from "./groups-messages.ts";

addWebMessages(groupsMessages);

export type ReadGroups = typeof api.proxmoxGroupsRead;
export const BULK_ACTIONS: readonly ProxmoxBulkAction[] = ["start", "shutdown", "stop", "reboot", "suspend"];
export const NODE_ACTIONS: readonly ProxmoxNodeGuestsAction[] = ["start", "stop", "migrate"];
export const PARALLEL_MAX = 8;
export const POOL_NAME = /^[A-Za-z0-9._-]+$/;
export const TAG_NAME = /^[a-z0-9][a-z0-9_.+-]*$/;

/** Machines as people read them: the id, then the name. */
export const machine = (row: { vmid: number; name: string }) => `${row.vmid} ${row.name}`.trim();

/* --------------------------------------------------------------- Requests */

const request = (command: string[], args: string[], options: Record<string, string | true>): OperationRequest => ({ command: ["proxmox", ...command], args, options });
/** A list goes as one text with a value per line, which the service splits. */
const lines = (values: ReadonlyArray<string | number>) => values.map(String).join("\n");

/** The options of a selection. */
export function selectorOptions(selector: ProxmoxGroupSelector): Record<string, string> {
  return {
    ...(selector.tags?.length ? { tag: lines(selector.tags) } : {}),
    ...(selector.pool ? { pool: selector.pool } : {}),
    ...(selector.node ? { node: selector.node } : {}),
    ...(selector.type ? { type: selector.type } : {}),
    ...(selector.vmids?.length ? { vmid: lines(selector.vmids) } : {}),
  };
}

export const poolCreateRequest = (connection: string, pool: string, comment: string) => request(["pool", "create"], [pool], { connection, ...(comment ? { comment } : {}) });
export const poolSetRequest = (connection: string, pool: string, comment: string) => request(["pool", "set"], [pool], { connection, comment });
export const poolAddRequest = (connection: string, pool: string, vmids: readonly number[], storages: readonly string[], move: boolean) =>
  request(["pool", "add"], [pool], { connection, ...(vmids.length ? { vmid: lines(vmids) } : {}), ...(storages.length ? { storage: lines(storages) } : {}), ...(move ? { move: true as const } : {}) });
export const poolDropRequest = (connection: string, pool: string, vmids: readonly number[], storages: readonly string[] = []) =>
  request(["pool", "drop"], [pool], { connection, ...(vmids.length ? { vmid: lines(vmids) } : {}), ...(storages.length ? { storage: lines(storages) } : {}) });
/** The name goes with the request, in the plan and in the run: the command refuses without it, and the page waits for it typed again. */
export const poolRemoveRequest = (connection: string, pool: string) => request(["pool", "remove"], [pool], { connection, "confirm-name": pool });
export const tagRequest = (connection: string, action: "add" | "remove", tag: string, selector: ProxmoxGroupSelector) => request(["tag", action], [tag], { connection, ...selectorOptions(selector) });

export interface BulkChoices {
  parallel: number;
  stopOnError: boolean;
  /** Seconds, for a shutdown; empty is the default of Proxmox. */
  timeout: string;
}
export const BULK_DEFAULTS: BulkChoices = { parallel: 2, stopOnError: false, timeout: "" };

/** `count` is the number typed: everything that is not a start sends it. */
export function bulkRequest(connection: string, action: ProxmoxBulkAction, selector: ProxmoxGroupSelector, choices: BulkChoices, count?: string): OperationRequest {
  return request(["bulk", action], [], {
    connection,
    ...selectorOptions(selector),
    ...(choices.parallel !== BULK_DEFAULTS.parallel ? { parallel: String(choices.parallel) } : {}),
    ...(choices.stopOnError ? { "stop-on-error": true as const } : {}),
    ...(action === "shutdown" && choices.timeout.trim() ? { timeout: choices.timeout.trim() } : {}),
    ...(action !== "start" && count !== undefined ? { "confirm-count": count } : {}),
  });
}

export interface NodeChoices {
  target: string;
  workers: string;
  localDisks: boolean;
}
/** A stop and a migration carry the name of the node, which the page waits for typed again. */
export function nodeGuestsRequest(connection: string, node: string, action: ProxmoxNodeGuestsAction, choices: NodeChoices): OperationRequest {
  return request(["node", "guests", action], [node], {
    connection,
    ...(action === "migrate" && choices.target ? { target: choices.target } : {}),
    ...(action === "migrate" && choices.workers ? { "max-workers": choices.workers } : {}),
    ...(action === "migrate" && choices.localDisks ? { "with-local-disks": true as const } : {}),
    ...(action !== "start" ? { "confirm-name": node } : {}),
  });
}

/** The request as the terminal writes it: a list becomes the option repeated, once per value. */
export function shownCommand(ask: OperationRequest): OperationRequest {
  const lists = Object.entries(ask.options ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].includes("\n"));
  if (!lists.length) return ask;
  const options = Object.fromEntries(Object.entries(ask.options ?? {}).filter(([name]) => !lists.some(([list]) => list === name)));
  return { ...ask, options, fixed: [...lists.flatMap(([name, value]) => value.split("\n").flatMap((one) => [`--${name}`, one])), ...(ask.fixed ?? [])] };
}

/* ------------------------------------------------------------------ Plans */

/** The plan an operation of the groups answered. */
export const planOf = <T>(planned: OperationView | undefined): T | undefined => (planned?.plan?.data as { plan?: T } | undefined)?.plan;
/** What the run answered, also when it failed. */
export const resultOf = <T>(view: OperationView | undefined): T | undefined => (view?.result as { data?: T } | null | undefined)?.data;

/** The two lists of a refusal because the selection changed (409 `plan_mismatch`). */
export function mismatchOf(cause: unknown): { planned: number[]; now: number[] } | undefined {
  if (!(cause instanceof ApiError) || cause.code !== "plan_mismatch") return undefined;
  const numbers = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is number => typeof entry === "number") : []);
  return { planned: numbers(cause.details?.planned), now: numbers(cause.details?.now) };
}

/* --------------------------------------------------------------- Progress */

export type GuestState = "queued" | "running" | "ok" | "failed" | "skipped";
const EVENT = /^guest (\d+) \(([^)]*)\): (running|ok|failed)(?: - (.*))?$/;

/** The state of each guest the events told, by vmid; the last event wins. */
export function progressOf(events: readonly RunEvent[]): Map<number, { state: GuestState; reason?: string }> {
  const states = new Map<number, { state: GuestState; reason?: string }>();
  for (const event of events) {
    const match = event.message?.match(EVENT);
    if (match) states.set(Number(match[1]), { state: match[3] as GuestState, ...(match[4] ? { reason: match[4] } : {}) });
  }
  return states;
}

/** The state of each target of a plan, from the result when there is one and else from the events. */
export function guestStates(plan: ProxmoxBulkPlan, events: readonly RunEvent[], results?: readonly ProxmoxBulkResult[]): Array<{ vmid: number; name: string; node: string; state: GuestState; reason?: string }> {
  const told = progressOf(events);
  return plan.targets.map((target) => {
    const result = results?.find((entry) => entry.vmid === target.vmid);
    if (result) return { vmid: target.vmid, name: target.name, node: target.node, state: result.status, ...(result.error ? { reason: result.error } : {}) };
    const event = told.get(target.vmid);
    return { vmid: target.vmid, name: target.name, node: target.node, state: event?.state ?? "queued", ...(event?.reason ? { reason: event.reason } : {}) };
  });
}
