/**
 * Operation events in `logs/service.log` (spec 0031, FR-010 and NFR-001).
 *
 * Each step of an operation writes one line through the service log of
 * spec 0029: `operation_planned`, `operation_started`, `operation_finished`
 * and `operation_refused`, with the operation id, the command path (never its
 * arguments or option values), the status, the actor and the IP. A refusal
 * also records its error code. The log itself drops the query string and
 * masks secrets; this module never hands it a header, a cookie or a body.
 */
import type { ServiceLog } from "../log.ts";

export type OperationLogEvent = "operation_planned" | "operation_started" | "operation_finished" | "operation_refused";

export interface OperationAudit {
  id?: string;
  /** Command path, such as ["install"] or ["qemu", "vm", "start"]. */
  command?: unknown;
  status: string;
  actor: string;
  ip: string;
  /** Exit code of a finished run or HTTP status of a refusal. */
  code?: number;
}

/** Text of a command path; anything that is not a list of short words becomes "invalid". */
export function commandText(command: unknown): string {
  if (!Array.isArray(command) || !command.length || command.length > 4) return "invalid";
  return command.every((c) => typeof c === "string" && /^[a-z][a-z0-9-]{0,31}$/.test(c)) ? command.join(" ") : "invalid";
}

/** Writes one operation event. */
export function auditOperation(log: ServiceLog | undefined, event: OperationLogEvent, entry: OperationAudit): void {
  log?.write({
    event,
    ...(entry.id ? { id: entry.id } : {}),
    command: commandText(entry.command),
    status: entry.status,
    actor: entry.actor,
    ip: entry.ip,
    ...(entry.code !== undefined ? { code: entry.code } : {}),
  });
}
