/**
 * Expensive size reads of the service collector (spec 0029, FR-009).
 *
 * Every 10 minutes the collector measures the absolute directories of
 * `service.directories` (the sum of regular files, never following a
 * symbolic link) and, with the Docker access on, the volumes, images and
 * build cache of `/system/df`. A round is cancelled through its
 * `AbortSignal` when it passes 300 s. A missing or unreadable directory
 * becomes an error of the `sizes` source, not a measurement.
 */
import { lstat, readdir } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import type { SizeMeasurement } from "../types.ts";
import type { DockerClient } from "./docker.ts";

/** Time limit of one size round. */
export const SIZE_ROUND_TIMEOUT_MS = 300_000;

/** Parses `service.directories`: comma-separated absolute paths. */
export function parseDirectories(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value.split(",").map((p) => p.trim()).filter(Boolean);
}

/** Error text for `service.directories` with a relative path, or undefined when every path is absolute. */
export function directoriesProblem(value: string): string | undefined {
  const relative = parseDirectories(value).filter((p) => !isAbsolute(p));
  return relative.length ? `"service.directories" takes absolute paths separated by commas; not absolute: ${relative.join(", ")}.` : undefined;
}

/**
 * Sum of the sizes of the regular files under `path`, without following
 * symbolic links. Unreadable subfolders are skipped; an unreadable root throws.
 */
export async function directorySize(path: string, signal?: AbortSignal): Promise<number> {
  const root = await lstat(path);
  if (root.isFile()) return root.size;
  if (!root.isDirectory()) return 0;
  let total = 0;
  let visited = 0;
  const pending = [path];
  while (pending.length) {
    signal?.throwIfAborted();
    const dir = pending.pop()!;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (dir === path) throw error;
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) pending.push(full);
      else if (entry.isFile()) {
        try {
          total += (await lstat(full)).size;
        } catch {
          // Removed while measuring.
        }
      }
      if (++visited % 1000 === 0) signal?.throwIfAborted();
    }
  }
  return total;
}

export interface SizeRoundOptions {
  directories: readonly string[];
  /** Present only when the Docker access is on. */
  docker?: DockerClient;
  measuredAt: number;
  signal: AbortSignal;
  /** Clock in milliseconds, for `duration_ms`. */
  now: () => number;
  measureDirectory?: (path: string, signal: AbortSignal) => Promise<number>;
}

export interface SizeRoundResult {
  measurements: SizeMeasurement[];
  errors: Array<{ source: "sizes" | "docker"; message: string }>;
}

/** Runs one round. Directories are measured one at a time. */
export async function measureSizes(options: SizeRoundOptions): Promise<SizeRoundResult> {
  const measure = options.measureDirectory ?? directorySize;
  const measurements: SizeMeasurement[] = [];
  const errors: SizeRoundResult["errors"] = [];
  for (const dir of options.directories) {
    options.signal.throwIfAborted();
    if (!isAbsolute(dir)) {
      errors.push({ source: "sizes", message: `Directory ${dir} is not an absolute path.` });
      continue;
    }
    const started = options.now();
    try {
      const size = await measure(dir, options.signal);
      measurements.push({ measured_at: options.measuredAt, kind: "directory", name: dir, path: dir, size_bytes: size, duration_ms: Math.max(0, options.now() - started) });
    } catch (error) {
      if (options.signal.aborted) throw options.signal.reason;
      const code = (error as { code?: string }).code;
      errors.push({ source: "sizes", message: code === "ENOENT" ? `Directory ${dir} does not exist.` : `Cannot measure ${dir}${code ? ` (${code})` : ""}.` });
    }
  }
  if (options.docker) {
    try {
      measurements.push(...(await options.docker.diskUsage(options.measuredAt, options.signal)));
    } catch (error) {
      if (options.signal.aborted) throw options.signal.reason;
      errors.push({ source: "docker", message: error instanceof Error ? error.message : String(error) });
    }
  }
  return { measurements, errors };
}
