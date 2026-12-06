/**
 * Log of the service (spec 0029, NFR-002).
 *
 * One JSON line per event in `logs/service.log` (mode 0600 in a 0700
 * folder), copied to stdout so journald keeps it under systemd. Every string
 * goes through `maskSecrets`. The access log records method, path without the
 * query, status, duration and IP, never headers, cookies, body or query; the
 * hash of an MCP URL (spec 0032) is masked as `/mcp/***`. The
 * file rotates at 10 MiB, keeping service.log, service.log.1 and
 * service.log.2.
 */
import { appendFileSync, chmodSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { maskSecrets } from "../state/log.ts";
import { statePath } from "../state/store.ts";

/** Size at which the log rotates. */
export const SERVICE_LOG_MAX_BYTES = 10 * 1024 * 1024;

/** Files kept, the current one included. */
export const SERVICE_LOG_FILES = 3;

export type ServiceLogEvent = "start" | "stop" | "source" | "http" | "error" | "auth"
  // Operations of the API (spec 0031).
  | "operation_planned" | "operation_started" | "operation_finished" | "operation_refused"
  // One tool call of the MCP over HTTP (spec 0032).
  | "mcp_tool";

/** One log line; only these fields are written. */
export interface ServiceLogEntry {
  event: ServiceLogEvent;
  source?: string;
  status?: string;
  method?: string;
  path?: string;
  code?: number;
  ms?: number;
  ip?: string;
  message?: string;
  /** Authentication event name (spec 0030), with `event: "auth"`. */
  name?: string;
  /** JSON detail of an authentication event; never holds a secret. */
  detail?: string;
  /** Operation id (spec 0031). */
  id?: string;
  /** Command path of an operation, without its arguments (spec 0031). */
  command?: string;
  /** Who asked for an operation: session, key:<public prefix> or mcp (spec 0031). */
  actor?: string;
  /** Tool name of an `mcp_tool` event (spec 0032); never its arguments. */
  tool?: string;
  /** Whether the tool call ended in error (spec 0032). */
  isError?: boolean;
  /** Duration of the tool call in ms (spec 0032). */
  duration_ms?: number;
}

export interface ServiceLog {
  readonly path: string;
  write(entry: ServiceLogEntry): void;
}

export interface ServiceLogOptions {
  path?: string;
  /** Copy each line to stdout (journald). Default true. */
  stdout?: boolean;
  maxBytes?: number;
  now?: () => Date;
}

const FIELDS: ReadonlyArray<keyof ServiceLogEntry> = ["event", "source", "status", "method", "path", "code", "ms", "ip", "message", "name", "detail", "id", "command", "actor", "tool", "isError", "duration_ms"];

/** Opens the service log, creating its folder with mode 0700. */
export function openServiceLog(options: ServiceLogOptions = {}): ServiceLog {
  const path = options.path ?? statePath("logs", "service.log");
  const maxBytes = options.maxBytes ?? SERVICE_LOG_MAX_BYTES;
  const now = options.now ?? (() => new Date());
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const rotate = (incoming: number) => {
    let size = 0;
    try {
      size = statSync(path).size;
    } catch {
      return;
    }
    if (size + incoming <= maxBytes) return;
    rmSync(`${path}.${SERVICE_LOG_FILES - 1}`, { force: true });
    for (let i = SERVICE_LOG_FILES - 2; i >= 1; i--) {
      try {
        renameSync(`${path}.${i}`, `${path}.${i + 1}`);
      } catch {
        // Not there yet.
      }
    }
    renameSync(path, `${path}.1`);
    secured = false;
  };
  let secured = false;
  return {
    path,
    write(entry) {
      const line: Record<string, unknown> = { time: now().toISOString() };
      for (const field of FIELDS) {
        const value = entry[field];
        if (value === undefined) continue;
        line[field] = typeof value === "string" ? maskSecrets(value) : value;
      }
      if (typeof line.path === "string") line.path = line.path.split("?")[0]!.replace(/^\/mcp\/[^/]*/, "/mcp/***");
      const text = `${JSON.stringify(line)}\n`;
      try {
        rotate(text.length);
        appendFileSync(path, text, { mode: 0o600 });
        if (!secured) {
          chmodSync(path, 0o600);
          secured = true;
        }
      } catch {
        // A full disk must not stop the service; stdout still gets the line.
      }
      if (options.stdout !== false) process.stdout.write(text);
    },
  };
}
