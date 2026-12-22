/**
 * Docker container and Swarm service log reader (spec 0087, FR-001, FR-003,
 * NFR-001).
 *
 * Reads `/containers/{id}/logs` and `/services/{id}/logs` through the Engine
 * Unix socket client (`DockerClient`), supporting one-shot reads (`follow=0`)
 * and live streams (`follow=1`). Non-TTY streams are demultiplexed from
 * Docker's 8-byte binary frame header into `stdout` and `stderr`; TTY streams
 * emit lines marked `tty`. Service logs request `details=1` and extract the
 * originating Swarm `task` and `node` from the Engine's detail prefix. Every
 * line longer than 16 KiB is cut cleanly on a UTF-8 boundary and marked with
 * `[truncated]`.
 */
import type { DockerClient } from "../service/sources/docker.ts";

/** Default number of trailing lines when `tail` is omitted. */
export const DEFAULT_LOG_TAIL = 200;

/** Maximum trailing lines accepted by CLI and HTTP API. */
export const MAX_LOG_TAIL = 5000;

/** Maximum trailing lines returned by the MCP `docker_logs` tool. */
export const MAX_MCP_LOG_TAIL = 1000;

/** Maximum UTF-8 byte length of a single log line before truncation. */
export const MAX_LOG_LINE_BYTES = 16 * 1024;

/** Marker appended when a log line exceeds `MAX_LOG_LINE_BYTES`. */
export const LOG_TRUNCATED_SUFFIX = " [truncated]";

export type LogTargetKind = "container" | "service";
export type LogStreamKind = "stdout" | "stderr" | "tty";

/** One decoded log line from a container or Swarm service. */
export interface LogLine {
  ts: string | null;
  stream: LogStreamKind;
  line: string;
  truncated?: boolean;
  task?: string;
  node?: string;
}

/** Options accepted by `readDockerLogs` and `openDockerLogStream`. */
export interface ReadLogsOptions {
  tail?: number;
  since?: string;
  timestamps?: boolean;
  maxTail?: number;
  signal?: AbortSignal;
  now?: () => number;
}

/** Snapshot result of `readDockerLogs`. */
export interface ReadLogsResult {
  lines: LogLine[];
  truncated: boolean;
}

export type DockerLogsErrorCode = "not_found" | "swarm_inactive" | "invalid_since" | "engine_error";

/** Typed error thrown when validating or opening a Docker log target fails. */
export class DockerLogsError extends Error {
  readonly status: 400 | 404 | 409 | 502;
  constructor(readonly code: DockerLogsErrorCode, message: string, status?: 400 | 404 | 409 | 502) {
    super(message);
    this.name = "DockerLogsError";
    this.status = status ?? (code === "not_found" ? 404 : code === "swarm_inactive" ? 409 : code === "invalid_since" ? 400 : 502);
  }
}

const DURATION_UNITS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86_400,
};

/**
 * Parses `since` into a Unix timestamp (seconds) for the Docker Engine API.
 * Accepts relative durations (`30s`, `10m`, `2h`, `1d`), Unix seconds, or
 * ISO 8601 timestamps.
 */
export function parseSince(since: string, now: () => number = Date.now): string {
  const trimmed = since.trim();
  if (!trimmed) throw new DockerLogsError("invalid_since", "Invalid since value: empty.");
  const rel = /^(\d+)([smhd])$/i.exec(trimmed);
  if (rel) {
    const amount = Number(rel[1]);
    const unit = DURATION_UNITS[rel[2]!.toLowerCase()]!;
    return String(Math.max(0, Math.floor(now() / 1000) - amount * unit));
  }
  if (/^\d+$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) return String(Math.max(0, Math.floor(parsed / 1000)));
  throw new DockerLogsError("invalid_since", `Invalid since value "${since}". Use a duration like 10m, 1h, a Unix timestamp, or ISO 8601.`);
}

/** Clamps a requested tail value between 1 and `max`. */
export function clampTail(tail: number | undefined, max = MAX_LOG_TAIL): number {
  if (tail === undefined || Number.isNaN(tail)) return Math.min(DEFAULT_LOG_TAIL, max);
  return Math.max(1, Math.min(Math.trunc(tail), max));
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const SUFFIX_BYTES = encoder.encode(LOG_TRUNCATED_SUFFIX).byteLength;

/** Cuts a string so its UTF-8 byte length stays within `MAX_LOG_LINE_BYTES`. */
export function truncateLogLine(text: string): { line: string; truncated: boolean } {
  const bytes = encoder.encode(text);
  if (bytes.byteLength <= MAX_LOG_LINE_BYTES) return { line: text, truncated: false };
  let limit = MAX_LOG_LINE_BYTES - SUFFIX_BYTES;
  // Back off from any UTF-8 continuation bytes (10xxxxxx) so we never split a codepoint.
  while (limit > 0 && (bytes[limit]! & 0xc0) === 0x80) limit--;
  return { line: decoder.decode(bytes.subarray(0, limit)) + LOG_TRUNCATED_SUFFIX, truncated: true };
}

const ISO_TS = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))(?:\s+(.*))?$/;
const SWARM_DETAILS = /^((?:[A-Za-z0-9._-]+=[A-Za-z0-9._:/+-]+,)*[A-Za-z0-9._-]+=[A-Za-z0-9._:/+-]+)(?:\s+(.*))?$/;

/** Parses one raw line from Docker logs into a structured `LogLine`. */
export function parseLogLine(raw: string, stream: LogStreamKind, isService: boolean): LogLine {
  let rest = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
  let ts: string | null = null;
  const tsMatch = ISO_TS.exec(rest);
  if (tsMatch) {
    ts = tsMatch[1]!;
    rest = tsMatch[2] ?? "";
  }
  let task: string | undefined;
  let node: string | undefined;
  if (isService) {
    const detMatch = SWARM_DETAILS.exec(rest);
    if (detMatch && detMatch[1]!.includes("com.docker.swarm.")) {
      for (const pair of detMatch[1]!.split(",")) {
        const eq = pair.indexOf("=");
        if (eq <= 0) continue;
        const key = pair.slice(0, eq);
        const val = pair.slice(eq + 1);
        if (key === "com.docker.swarm.task.name" || (key === "com.docker.swarm.task.id" && !task)) task = val;
        if (key === "com.docker.swarm.node.name" || (key === "com.docker.swarm.node.id" && !node)) node = val;
      }
      rest = detMatch[2] ?? "";
    }
  }
  const { line, truncated } = truncateLogLine(rest);
  return {
    ts,
    stream,
    line,
    ...(truncated ? { truncated: true } : {}),
    ...(task ? { task } : {}),
    ...(node ? { node } : {}),
  };
}

function engineMessage(body: unknown, status: number): string {
  const message = (body as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message.trim() : `Docker answered ${status}.`;
}

interface ResolvedTarget {
  id: string;
  tty: boolean;
  isService: boolean;
}

/** Validates Swarm state (for services) and inspects the target to resolve its ID and TTY mode. */
async function resolveTarget(client: DockerClient, kind: LogTargetKind, ref: string): Promise<ResolvedTarget> {
  if (kind === "service") {
    const info = await client.send("GET", "/info", 5000);
    if (info.status >= 400) throw new DockerLogsError("engine_error", engineMessage(info.body, info.status), 502);
    const swarm = (info.body as { Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } } | null)?.Swarm;
    if (!(swarm?.LocalNodeState === "active" && swarm.ControlAvailable === true)) {
      throw new DockerLogsError("swarm_inactive", "Docker Swarm is not active on this machine.", 409);
    }
    const answer = await client.send("GET", `/services/${encodeURIComponent(ref)}`, 5000);
    if (answer.status === 404) throw new DockerLogsError("not_found", `No service "${ref}" on this Docker.`, 404);
    if (answer.status >= 400) throw new DockerLogsError("engine_error", engineMessage(answer.body, answer.status), 502);
    const body = (answer.body ?? {}) as { ID?: string; Spec?: { TaskTemplate?: { ContainerSpec?: { TTY?: boolean } } } };
    return { id: body.ID ?? ref, tty: body.Spec?.TaskTemplate?.ContainerSpec?.TTY === true, isService: true };
  }
  const answer = await client.send("GET", `/containers/${encodeURIComponent(ref)}/json`, 5000);
  if (answer.status === 404) throw new DockerLogsError("not_found", `No container "${ref}" on this Docker.`, 404);
  if (answer.status >= 400) throw new DockerLogsError("engine_error", engineMessage(answer.body, answer.status), 502);
  const body = (answer.body ?? {}) as { Id?: string; Config?: { Tty?: boolean } };
  return { id: body.Id ?? ref, tty: body.Config?.Tty === true, isService: false };
}

function buildLogsPath(target: ResolvedTarget, options: ReadLogsOptions, follow: boolean): string {
  const max = options.maxTail ?? MAX_LOG_TAIL;
  const tail = clampTail(options.tail, max);
  const params = new URLSearchParams({
    stdout: "1",
    stderr: "1",
    timestamps: options.timestamps === false ? "0" : "1",
    tail: String(tail),
    follow: follow ? "1" : "0",
  });
  if (target.isService) params.set("details", "1");
  if (options.since !== undefined && options.since !== "") {
    params.set("since", parseSince(options.since, options.now));
  }
  const base = target.isService ? `/services/${encodeURIComponent(target.id)}/logs` : `/containers/${encodeURIComponent(target.id)}/logs`;
  return `${base}?${params.toString()}`;
}

/** Incremental decoder for Docker's 8-byte multiplexed log stream or raw TTY stream. */
class LogChunkDecoder {
  private buffer: Uint8Array = new Uint8Array(0);
  private readonly partials: Record<LogStreamKind, string> = { stdout: "", stderr: "", tty: "" };

  constructor(private readonly tty: boolean, private readonly isService: boolean) {}

  private append(chunk: Uint8Array): void {
    if (!chunk.byteLength) return;
    if (!this.buffer.byteLength) {
      this.buffer = chunk;
      return;
    }
    const next = new Uint8Array(this.buffer.byteLength + chunk.byteLength);
    next.set(this.buffer, 0);
    next.set(chunk, this.buffer.byteLength);
    this.buffer = next;
  }

  private pushText(stream: LogStreamKind, text: string, out: LogLine[]): void {
    const combined = this.partials[stream] + text;
    const parts = combined.split("\n");
    this.partials[stream] = parts.pop() ?? "";
    for (const part of parts) out.push(parseLogLine(part, stream, this.isService));
  }

  push(chunk: Uint8Array): LogLine[] {
    const out: LogLine[] = [];
    if (this.tty) {
      this.pushText("tty", decoder.decode(chunk, { stream: true }), out);
      return out;
    }
    this.append(chunk);
    let offset = 0;
    while (this.buffer.byteLength - offset >= 8) {
      const header = this.buffer.subarray(offset, offset + 8);
      const streamByte = header[0]!;
      const length = new DataView(header.buffer, header.byteOffset, 8).getUint32(4, false);
      if (this.buffer.byteLength - offset < 8 + length) break;
      const payload = this.buffer.subarray(offset + 8, offset + 8 + length);
      offset += 8 + length;
      const stream: LogStreamKind = streamByte === 2 ? "stderr" : "stdout";
      this.pushText(stream, decoder.decode(payload), out);
    }
    if (offset > 0) this.buffer = this.buffer.subarray(offset);
    return out;
  }

  flush(): LogLine[] {
    const out: LogLine[] = [];
    if (this.tty) {
      const tail = decoder.decode();
      if (tail) this.pushText("tty", tail, out);
    } else if (this.buffer.byteLength > 0) {
      // Fallback for engines/fixtures that send unframed text on a non-TTY stream.
      this.pushText("stdout", decoder.decode(this.buffer), out);
      this.buffer = new Uint8Array(0);
    }
    for (const stream of ["stdout", "stderr", "tty"] as const) {
      if (this.partials[stream]) {
        out.push(parseLogLine(this.partials[stream], stream, this.isService));
        this.partials[stream] = "";
      }
    }
    return out;
  }
}

/** Reads the trailing logs of a container or service in one shot (`follow=0`). */
export async function readDockerLogs(client: DockerClient, kind: LogTargetKind, ref: string, options: ReadLogsOptions = {}): Promise<ReadLogsResult> {
  const max = options.maxTail ?? MAX_LOG_TAIL;
  const tail = clampTail(options.tail, max);
  const target = await resolveTarget(client, kind, ref);
  const path = buildLogsPath(target, { ...options, tail, maxTail: max }, false);
  const response = await client.stream(path, options.signal);
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (response.status === 404) throw new DockerLogsError("not_found", engineMessage(body, response.status), 404);
    throw new DockerLogsError("engine_error", engineMessage(body, response.status), 502);
  }
  const chunkDecoder = new LogChunkDecoder(target.tty, target.isService);
  const lines: LogLine[] = [];
  if (response.body) {
    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) lines.push(...chunkDecoder.push(value));
      }
    } finally {
      reader.releaseLock();
    }
  }
  lines.push(...chunkDecoder.flush());
  const capped = lines.length > tail ? lines.slice(-tail) : lines;
  const truncated = capped.some((l) => l.truncated === true) || lines.length > tail;
  return { lines: capped, truncated };
}

/**
 * Validates the target, opens a streaming `follow=1` log connection to the
 * Engine, and returns an async generator of `LogLine` plus a `close()` handle
 * that aborts the Engine request immediately.
 */
export async function openDockerLogStream(
  client: DockerClient,
  kind: LogTargetKind,
  ref: string,
  options: ReadLogsOptions = {},
): Promise<{ lines: AsyncGenerator<LogLine>; close(): void }> {
  const target = await resolveTarget(client, kind, ref);
  const path = buildLogsPath(target, options, true);
  const controller = new AbortController();
  const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
  const response = await client.stream(path, signal);
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (response.status === 404) throw new DockerLogsError("not_found", engineMessage(body, response.status), 404);
    throw new DockerLogsError("engine_error", engineMessage(body, response.status), 502);
  }
  const chunkDecoder = new LogChunkDecoder(target.tty, target.isService);
  async function* generate(): AsyncGenerator<LogLine> {
    if (!response.body) return;
    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          for (const line of chunkDecoder.push(value)) yield line;
        }
      }
      for (const line of chunkDecoder.flush()) yield line;
    } catch (error) {
      if (signal.aborted) return;
      throw error;
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  return {
    lines: generate(),
    close: () => controller.abort(),
  };
}
