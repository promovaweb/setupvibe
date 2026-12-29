/**
 * Shared types of the HTTP API (spec 0031): the declarative route, the
 * runtime each handler receives and the live source of the readings.
 *
 * A route is declared once (method, path, editions, zod schemas of query,
 * body and data, handler) and feeds both the registration on the service
 * router and the OpenAPI document. The runtime carries what the handlers
 * read: the edition the service runs, the database, the log, the live
 * readings, the Docker client and the switch of the Docker access, the
 * command executor and the topic hub.
 */
import type { Database } from "bun:sqlite";
import type { z } from "zod";
import type { EditionId } from "../../core/app/edition.ts";
import type { LiveReading } from "../../system/live.ts";
import type { ServiceLog } from "../log.ts";
import type { HttpMethod, RouteContext, Router } from "../router.ts";
import type { DockerClient } from "../sources/docker.ts";

/** A live reading with the moment it was taken (ms). */
export type MeasuredReading = LiveReading & { measuredAt: number };

/** Source of the live readings: the LiveSampler of the service, or a fake in tests. */
export interface LiveSource {
  latest(): MeasuredReading | undefined;
  onReading(listener: (reading: MeasuredReading) => void): () => void;
  start(): void;
  stop(): void;
}

/** What a command run reports back. */
export interface ExecResult {
  exitCode: number;
  stdout: string;
}

/** Handle of one running command. */
export interface ExecHandle {
  done: Promise<ExecResult>;
  kill(signal: NodeJS.Signals): void;
}

/**
 * Runs `setupvibe <argv>` without a shell and calls `onLine` for each line
 * of stdout. `stdin`, when given, is written to the process (the secret of
 * `--password-stdin`, spec 0031 FR-011) and never stored. `sudoSecret`, when
 * given, is the sudo password typed in the web (spec 0036): the real executor
 * passes it on fd 3, apart from stdin, and never stores it either. The
 * default spawns the binary itself; tests inject a fake.
 */
export type Executor = (argv: string[], onLine: (line: string) => void, stdin?: string, sudoSecret?: string) => ExecHandle;

/** Everything a handler reads. */
export interface ApiRuntime {
  edition: EditionId;
  router: Router;
  db(): Database;
  log?: ServiceLog;
  /** Current time in ms. */
  now(): number;
  live: LiveSource;
  docker(): DockerClient;
  dockerEnabled(): boolean;
  executor: Executor;
  /** Set by installApi: the topic hub of live.ts. */
  hub: { publish(topic: string, data: unknown): void };
}

/** A handler result with a success status other than the route default. */
export class Answer {
  constructor(readonly status: 200 | 201 | 202, readonly data: unknown) {}
}

/** Input handed to a route handler, already validated. */
export interface ApiInput {
  ctx: RouteContext;
  runtime: ApiRuntime;
  query: Record<string, unknown>;
  params: Record<string, string>;
}

/** One route of the API. */
export interface ApiRoute {
  method: HttpMethod;
  /** Absolute path; `:name` segments become params. */
  path: string;
  summary: string;
  tag: string;
  /** Edition test; every edition when absent. */
  available?: (edition: EditionId) => boolean;
  /** Query parameters (strings); a failure answers 400 usage with details.field. */
  query?: z.ZodObject;
  /** Request body, for the OpenAPI document (the handler reads and checks it). */
  body?: z.ZodType;
  /** The body is a file, `application/octet-stream`, that the handler reads in pieces (spec 0104). */
  binaryBody?: boolean;
  /** Largest body, 1 MiB by default. */
  maxBody?: number;
  /** Shape of `data` in the success envelope, for the OpenAPI document. */
  data?: z.ZodType;
  /** Success status. Default 200. */
  success?: 200 | 201 | 202;
  /** Response outside the envelope: the media type of the success answer. */
  raw?: "application/json" | "text/event-stream" | "text/plain";
  /** Error statuses the route answers besides the guard ones, for the OpenAPI document. */
  errors?: number[];
  handler(input: ApiInput): unknown;
}
