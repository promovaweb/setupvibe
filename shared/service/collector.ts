/**
 * Collector of the service (spec 0029, FR-007 to FR-011).
 *
 * A timer aligned to the minute runs one cycle every 60 s: it reads the
 * system, reads Docker when the access is on, and writes everything with the
 * 7-day retention in one transaction. The first cycle and then one every
 * 10 minutes also start a size round, which runs apart, never overlaps the
 * previous one and is cancelled at 300 s. A failing source never stops the
 * others: the collector marks it, records only the state transitions in
 * `collector_events` and in the log, and tries again on the next cycle.
 *
 * Contract for specs 0030 and 0031: `setDockerAccess(fn)` gives the function
 * that says whether the Docker socket may be opened (off until spec 0030
 * installs it), `onCycle(listener)` hands out each cycle just written (for
 * real time) and `sourceStates()` returns the state of each source of the
 * running collector. The clock is injectable for tests.
 */
import type { Database } from "bun:sqlite";
import { maskSecrets } from "../state/log.ts";
import { insertCycle, insertEvents, insertMeasurements } from "./db.ts";
import type { ServiceLog } from "./log.ts";
import { DockerClient, DEFAULT_DOCKER_SOCKET, DockerUnavailable } from "./sources/docker.ts";
import { LogHistoryCollector, type LogHistoryCollectorOptions } from "../docker/log-history.ts";
import { measureSizes, SIZE_ROUND_TIMEOUT_MS } from "./sources/sizes.ts";
import { SystemSource, type SystemReader } from "./sources/system.ts";
import { SOURCES, type CollectorEvent, type CycleData, type SourceName, type SourceState, type SourceStatus } from "./types.ts";

/** Interval of the cycle. */
export const CYCLE_MS = 60_000;

/** Interval of the size rounds. */
export const SIZES_MS = 600_000;

/** How often `PRAGMA incremental_vacuum` runs, in seconds. */
export const VACUUM_SECONDS = 3600;

/** Time source and timers, replaced by a fake clock in tests. */
export interface Clock {
  now(): number;
  setTimeout(fn: () => unknown, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

let dockerAccess: () => boolean = () => false;

/** Installs the function that says whether the Docker socket may be opened (spec 0030). */
export function setDockerAccess(fn: () => boolean): void {
  dockerAccess = fn;
}

/** Current Docker access; a function that throws counts as off. */
export function dockerAccessEnabled(): boolean {
  try {
    return dockerAccess() === true;
  } catch {
    return false;
  }
}

export type CycleListener = (cycle: CycleData) => void;
const listeners = new Set<CycleListener>();

/** Subscribes to every cycle just written; returns the function that unsubscribes. */
export function onCycle(listener: CycleListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let active: Collector | undefined;

/** State of each source of the collector created last in this process (the service one); empty when there is none. */
export function sourceStates(): Partial<Record<SourceName, SourceState>> {
  return active ? active.states() : {};
}

export interface CollectorOptions {
  db: Database;
  clock?: Clock;
  system?: SystemReader;
  /** Docker socket; DEFAULT_DOCKER_SOCKET when absent. */
  dockerSocket?: string;
  /** Absolute directories measured every 10 minutes (`service.directories`). */
  directories?: () => readonly string[];
  /** Directory measurement, replaceable in tests. */
  measureDirectory?: (path: string, signal: AbortSignal) => Promise<number>;
  /** Local Docker log history collector options, or false to disable (spec 0115). */
  logHistory?: Omit<LogHistoryCollectorOptions, "db" | "now" | "log"> | false;
  log?: ServiceLog;
}

const OK_MESSAGES: Record<SourceName, string> = {
  system: "System readings are available.",
  docker: "Docker answers on the socket.",
  sizes: "Size round completed.",
  database: "The database accepts writes.",
};

const capped = <T>(promise: Promise<T> | undefined, ms: number) =>
  promise ? Promise.race([promise.then(() => undefined, () => undefined), new Promise<void>((resolve) => setTimeout(resolve, ms))]) : Promise.resolve();

export class Collector {
  /** Real duration of the last cycle, in milliseconds. */
  lastCycleMs = 0;
  private readonly db: Database;
  private readonly clock: Clock;
  private readonly system: SystemReader;
  private readonly socket: string;
  private readonly directories: () => readonly string[];
  private readonly options: CollectorOptions;
  private docker?: DockerClient;
  private readonly state = Object.fromEntries(SOURCES.map((s) => [s, { status: "unknown" } as SourceState])) as Record<SourceName, SourceState>;
  private timer: unknown;
  private stopped = true;
  private inflight?: Promise<unknown>;
  private sizesRun?: Promise<void>;
  private sizesAbort?: AbortController;
  private readonly logHistory?: LogHistoryCollector;
  private logHistoryRun?: Promise<void>;
  private logHistoryAbort?: AbortController;
  private nextSizesAt = 0;
  private lastVacuum: number;

  constructor(options: CollectorOptions) {
    this.options = options;
    this.db = options.db;
    this.clock = options.clock ?? realClock;
    this.system = options.system ?? new SystemSource({ now: () => this.clock.now() });
    this.socket = options.dockerSocket ?? DEFAULT_DOCKER_SOCKET;
    this.directories = options.directories ?? (() => []);
    this.lastVacuum = Math.floor(this.clock.now() / 1000);
    if (options.logHistory !== false) {
      this.logHistory = new LogHistoryCollector({
        db: this.db,
        now: () => this.clock.now(),
        log: options.log,
        ...options.logHistory,
      });
    }
    active = this;
  }

  /** Copy of the state of each source. */
  states(): Record<SourceName, SourceState> {
    return Object.fromEntries(SOURCES.map((s) => [s, { ...this.state[s] }])) as Record<SourceName, SourceState>;
  }

  /** Starts the timers; the first cycle runs at the next minute. */
  start(): void {
    this.stopped = false;
    active = this;
    this.schedule();
  }

  private schedule(): void {
    if (this.stopped) return;
    const now = this.clock.now();
    const delay = CYCLE_MS - (now % CYCLE_MS) || CYCLE_MS;
    this.timer = this.clock.setTimeout(() => this.tick(), delay);
  }

  private tick(): Promise<unknown> {
    this.schedule();
    if (this.clock.now() >= this.nextSizesAt && !this.sizesRun) {
      this.nextSizesAt = this.clock.now() + SIZES_MS;
      void this.runSizes();
    }
    const cycle = this.runCycle();
    this.inflight = cycle;
    return cycle;
  }

  /** Stops the timers, waits for the cycle in progress and cancels the size round. */
  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer !== undefined) this.clock.clearTimeout(this.timer);
    this.timer = undefined;
    await capped(this.inflight, 5000);
    this.sizesAbort?.abort(new Error("The service is stopping."));
    await capped(this.sizesRun, 2000);
    this.logHistoryAbort?.abort(new Error("The service is stopping."));
    await capped(this.logHistoryRun, 3000);
    if (active === this) active = undefined;
  }

  private transition(events: CollectorEvent[], source: SourceName, status: SourceStatus, message: string, ts: number): void {
    const text = maskSecrets(message);
    const current = this.state[source];
    if (current.status === status) {
      current.message = text;
      return;
    }
    this.state[source] = { status, message: text, since: ts };
    events.push({ ts, source, status, message: text });
    this.options.log?.write({ event: "source", source, status, message: text });
  }

  /** Runs one 60-second cycle now; returns what was written, or undefined when the system read or the write failed. */
  async runCycle(): Promise<CycleData | undefined> {
    const started = performance.now();
    const ts = Math.floor(this.clock.now() / CYCLE_MS) * (CYCLE_MS / 1000);
    const now = Math.floor(this.clock.now() / 1000);
    const events: CollectorEvent[] = [];
    let reading: ReturnType<SystemReader["read"]> | undefined;
    try {
      reading = this.system.read();
      this.transition(events, "system", "ok", OK_MESSAGES.system, ts);
    } catch (error) {
      this.transition(events, "system", "unavailable", `System readings failed: ${error instanceof Error ? error.message : String(error)}`, ts);
    }
    let docker: Pick<CycleData, "docker" | "containers"> = {};
    if (!dockerAccessEnabled()) {
      this.docker = undefined;
      this.transition(events, "docker", "disabled", "Docker access is off.", ts);
    } else {
      this.docker ??= new DockerClient(this.socket, () => this.clock.now());
      try {
        const result = await this.docker.collect();
        docker = { docker: result.docker, containers: result.containers };
        this.transition(events, "docker", "ok", OK_MESSAGES.docker, ts);
      } catch (error) {
        this.docker = undefined;
        const message = error instanceof Error ? error.message : String(error);
        this.transition(events, "docker", error instanceof DockerUnavailable ? "unavailable" : "error", message, ts);
      }
    }
    const cycle = reading ? { ts, ...reading, ...docker } : undefined;
    const previousDb = this.state.database.status;
    if (previousDb !== "ok") this.transition(events, "database", "ok", OK_MESSAGES.database, ts);
    try {
      insertCycle(this.db, cycle ?? { ts, disks: [], net: [], ...docker }, now, events);
      if (now - this.lastVacuum >= VACUUM_SECONDS) {
        this.db.exec("PRAGMA incremental_vacuum");
        this.lastVacuum = now;
      }
    } catch (error) {
      this.state.database = { status: previousDb };
      const failed: CollectorEvent[] = [];
      this.transition(failed, "database", "error", `Cannot write the cycle: ${error instanceof Error ? error.message : String(error)}`, ts);
      try {
        insertEvents(this.db, failed);
      } catch {
        // The log already has the transition.
      }
      this.lastCycleMs = performance.now() - started;
      return undefined;
    }
    this.lastCycleMs = performance.now() - started;
    if (this.logHistory) {
      if (dockerAccessEnabled() && this.docker) {
        void this.runLogHistory(this.docker);
      } else {
        try {
          this.logHistory.prune();
        } catch (err) {
          this.options.log?.write({
            event: "error",
            source: "docker_log_history",
            message: maskSecrets(err instanceof Error ? err.message : String(err)),
          });
        }
      }
    }
    if (cycle) {
      for (const listener of listeners) {
        try {
          listener(cycle);
        } catch {
          // A listener never breaks the collector.
        }
      }
    }
    return cycle;
  }

  /** Runs one size round now, or returns the one in progress. */
  runSizes(): Promise<void> {
    if (this.sizesRun) return this.sizesRun;
    const controller = new AbortController();
    this.sizesAbort = controller;
    const timer = this.clock.setTimeout(() => controller.abort(new Error(`Size round passed ${SIZE_ROUND_TIMEOUT_MS / 1000} s and was cancelled.`)), SIZE_ROUND_TIMEOUT_MS);
    const measuredAt = Math.floor(this.clock.now() / 1000);
    const docker = dockerAccessEnabled() ? (this.docker ??= new DockerClient(this.socket, () => this.clock.now())) : undefined;
    const run = (async () => {
      const events: CollectorEvent[] = [];
      try {
        const result = await measureSizes({
          directories: this.directories(),
          docker,
          measuredAt,
          signal: controller.signal,
          now: () => this.clock.now(),
          measureDirectory: this.options.measureDirectory,
        });
        const sizeErrors = result.errors.filter((e) => e.source === "sizes");
        if (sizeErrors.length) this.transition(events, "sizes", "error", sizeErrors.map((e) => e.message).join(" "), measuredAt);
        else this.transition(events, "sizes", "ok", OK_MESSAGES.sizes, measuredAt);
        const dockerError = result.errors.find((e) => e.source === "docker");
        if (dockerError) this.transition(events, "docker", "unavailable", dockerError.message, measuredAt);
        insertMeasurements(this.db, result.measurements, events);
      } catch (error) {
        this.transition(events, "sizes", "error", error instanceof Error ? error.message : String(error), measuredAt);
        try {
          insertEvents(this.db, events);
        } catch {
          // The log already has the transition.
        }
      } finally {
        this.clock.clearTimeout(timer);
        this.sizesRun = undefined;
        if (this.sizesAbort === controller) this.sizesAbort = undefined;
      }
    })();
    this.sizesRun = run;
    return run;
  }

  /** Runs one Docker log history collection and pruning pass, never overlapping the previous one. */
  private runLogHistory(client: DockerClient): Promise<void> {
    if (this.logHistoryRun || !this.logHistory) return this.logHistoryRun ?? Promise.resolve();
    const controller = new AbortController();
    this.logHistoryAbort = controller;
    const run = (async () => {
      try {
        await this.logHistory!.collectAll(client, controller.signal);
      } catch (err) {
        this.options.log?.write({
          event: "error",
          source: "docker_log_history",
          message: maskSecrets(err instanceof Error ? err.message : String(err)),
        });
      } finally {
        this.logHistoryRun = undefined;
        if (this.logHistoryAbort === controller) this.logHistoryAbort = undefined;
      }
    })();
    this.logHistoryRun = run;
    return run;
  }
}
