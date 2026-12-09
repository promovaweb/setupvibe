/**
 * Update check.
 *
 * At start-up, the TUI and the CLI check `version.json` on the v2 branch for
 * a newer SetupVibe. The check has a short timeout and caches the answer for
 * six hours in `~/.setupvibe/state/update-check.json`; without network the
 * binary carries on. Spec sections 10 and 11.
 */
import { existsSync, readFileSync } from "node:fs";
import { CHANGELOG_URL, INSTALL_SH_URL, SEMVER_URL, VERSION_MANIFEST_URL } from "../repo.ts";
import { readState, statePath, writeJsonAtomic } from "./store.ts";

export type Channel = "stable" | "beta";

/** Content of version.json at the root of the v2 branch. */
export interface VersionManifest {
  schemaVersion: 1;
  channels: Record<Channel, { version: string; minimum: string; changelog: string }>;
}

export interface UpdateStatus {
  current: string;
  latest?: string;
  minimum?: string;
  changelog?: string;
  updateAvailable: boolean;
  updateRequired: boolean;
  checkedAt: string;
  source: "network" | "cache" | "offline";
}

/** Cache lifetime: six hours. */
export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * Compares SemVer versions, prerelease included
 * (`2.0.0-dev.2` < `2.0.0-dev.10` < `2.0.0`).
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string) => {
    const [core, pre] = v.replace(/^v/, "").split("-", 2) as [string, string | undefined];
    return { nums: core.split(".").map((n) => Number.parseInt(n, 10) || 0), pre };
  };
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const diff = (pa.nums[i] ?? 0) - (pb.nums[i] ?? 0);
    if (diff !== 0) return diff;
  }
  if (pa.pre === pb.pre) return 0;
  if (pa.pre === undefined) return 1;
  if (pb.pre === undefined) return -1;
  const ia = pa.pre.split(".");
  const ib = pb.pre.split(".");
  for (let i = 0; i < Math.max(ia.length, ib.length); i++) {
    const x = ia[i];
    const y = ib[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isNaN(nx) && !Number.isNaN(ny)) {
      if (nx !== ny) return nx - ny;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

/** Strict SemVer pattern for the root SEMVER file (spec 0068). */
const SEMVER_LINE = /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?(?:\+[0-9A-Za-z.-]+)?)$/;

/**
 * Parses and validates the content of the root `SEMVER` file (spec 0068).
 * Returns the normalized SemVer string (without a leading `v`), or undefined
 * when the text is empty, multi-line or not a valid SemVer.
 */
export function parseSemverFile(text: string): string | undefined {
  const trimmed = text.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return undefined;
  const match = SEMVER_LINE.exec(trimmed);
  return match?.[1];
}

/** Status for `current` against a manifest channel. */
export function evaluate(current: string, manifest: VersionManifest, channel: Channel, source: UpdateStatus["source"], now: Date): UpdateStatus {
  const entry = manifest.channels[channel];
  return {
    current,
    latest: entry.version,
    minimum: entry.minimum,
    changelog: entry.changelog,
    updateAvailable: compareSemver(entry.version, current) > 0,
    updateRequired: compareSemver(current, entry.minimum) < 0,
    checkedAt: now.toISOString(),
    source,
  };
}

interface CacheFile {
  fetchedAt: string;
  semver?: string;
  manifest?: VersionManifest;
}

function isValidManifest(value: unknown): value is VersionManifest {
  if (!value || typeof value !== "object") return false;
  const channels = (value as { channels?: unknown }).channels;
  return Boolean(channels && typeof channels === "object");
}

function evaluateCached(
  current: string,
  data: { semver?: string; manifest?: VersionManifest },
  channel: Channel,
  source: UpdateStatus["source"],
  now: Date,
): UpdateStatus | undefined {
  const entry = data.manifest?.channels?.[channel];
  const semver = data.semver ? parseSemverFile(data.semver) : undefined;
  if (semver) {
    const minimum = entry?.minimum;
    const changelog = entry?.changelog ?? CHANGELOG_URL;
    return {
      current,
      latest: semver,
      ...(minimum ? { minimum } : {}),
      changelog,
      updateAvailable: compareSemver(semver, current) > 0,
      updateRequired: minimum ? compareSemver(current, minimum) < 0 : false,
      checkedAt: now.toISOString(),
      source,
    };
  }
  if (entry && typeof entry.version === "string" && parseSemverFile(entry.version)) {
    return evaluate(current, data.manifest!, channel, source, now);
  }
  return undefined;
}

/**
 * Checks for updates, reading the root `SEMVER` file first and using
 * `version.json` for `minimum`, `changelog` and as fallback (spec 0068).
 * Uses the 6-hour cache when it is fresh.
 *
 * @param options.fetcher replaceable in tests; defaults to `fetch`
 * @param options.timeoutMs network timeout, two seconds by default
 */
export async function checkForUpdate(
  current: string,
  channel: Channel,
  options: { now?: Date; fetcher?: typeof fetch; timeoutMs?: number; force?: boolean } = {},
): Promise<UpdateStatus> {
  const now = options.now ?? new Date();
  const cachePath = statePath("state", "update-check.json");
  if (!options.force && existsSync(cachePath)) {
    try {
      const cache = JSON.parse(readFileSync(cachePath, "utf8")) as CacheFile;
      if (now.getTime() - new Date(cache.fetchedAt).getTime() < CACHE_TTL_MS) {
        const cached = evaluateCached(current, cache, channel, "cache", now);
        if (cached) return cached;
      }
    } catch {
      // A broken cache is ignored and replaced.
    }
  }
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? 2000;
  const [semverResult, manifestResult] = await Promise.allSettled([
    (async () => {
      const response = await fetcher(SEMVER_URL, { signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) return undefined;
      return parseSemverFile(await response.text());
    })(),
    (async () => {
      const response = await fetcher(VERSION_MANIFEST_URL, { signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) return undefined;
      const parsed = (await response.json()) as unknown;
      return isValidManifest(parsed) ? parsed : undefined;
    })(),
  ]);
  const semver = semverResult.status === "fulfilled" ? semverResult.value : undefined;
  const manifest = manifestResult.status === "fulfilled" ? manifestResult.value : undefined;
  const evaluated = evaluateCached(current, { semver, manifest }, channel, "network", now);
  if (evaluated) {
    try {
      writeJsonAtomic(cachePath, {
        fetchedAt: now.toISOString(),
        ...(semver ? { semver } : {}),
        ...(manifest ? { manifest } : {}),
      } satisfies CacheFile);
    } catch {
      // Cache write failure does not discard a valid network check.
    }
    return evaluated;
  }
  return { current, updateAvailable: false, updateRequired: false, checkedAt: now.toISOString(), source: "offline" };
}

/**
 * One-line installer of the README, the command that updates the binary
 * (spec 0038, R-002): there is no `self update`.
 */
export const INSTALL_COMMAND = `curl --proto '=https' --tlsv1.2 -fsSL ${INSTALL_SH_URL} | sh`;

/**
 * SemVer printed by `<binary> --version` (`setupvibe 2.0.0-dev.51`); the
 * last line ending with a version wins, so a warning before it is ignored.
 * Undefined when no line carries one.
 */
export function parseVersionOutput(text: string): string | undefined {
  let found: string | undefined;
  for (const line of text.split(/\r?\n/)) {
    const match = /(?:^|\s)v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(line.trim());
    if (match) found = match[1];
  }
  return found;
}


/** `channel` of config.json, or null when it is missing or not a channel. */
export function configuredChannel(): Channel | null {
  try {
    const value = readState<Record<string, unknown>>("config.json", {}, { readOnly: true }).channel;
    return value === "stable" || value === "beta" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Channel the update notice reads (spec 0043, FR-005): the `channel` of
 * config.json when set; otherwise `beta` for a pre-release build and
 * `stable` for a release. `version.json` keeps `stable` at an old
 * pre-release, so a dev build reading it would show a `latest` older than
 * the version that runs. `upgrade` keeps its own default (`--channel`,
 * then config.json, then stable).
 */
export function updateChannel(current: string, configured: Channel | string | null = configuredChannel()): Channel {
  if (configured === "stable" || configured === "beta") return configured;
  return current.replace(/^v/, "").includes("-") ? "beta" : "stable";
}
