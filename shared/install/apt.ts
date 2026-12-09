/**
 * APT source inspection and conflict detection (spec 0063, issue #73).
 *
 * Reads active `.list` (one-line format) and `.sources` (DEB822) files,
 * ignoring comments, `Enabled: no` stanzas and backup extensions like `.save`.
 * Used by `aptRepositorySteps` to avoid creating duplicate `setupvibe-*.list`
 * files with conflicting `Signed-By` values, and by Doctor to detect and fix
 * existing conflicts without ever modifying user-owned repository files.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

export interface AptSourceEntry {
  path: string;
  url: string;
  suite: string;
  signedBy?: string;
}

export interface AptConflict {
  /** SetupVibe-managed file (`/etc/apt/sources.list.d/setupvibe-<name>.list`). */
  managedPath: string;
  /** External source file configuring the same URL and suite. */
  externalPath: string;
  url: string;
  suite: string;
  managedSignedBy?: string;
  externalSignedBy?: string;
}

/** Normalizes an APT repository URL for comparison (trims trailing slashes). */
export function normalizeAptUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function parseListFile(path: string, content: string): AptSourceEntry[] {
  const entries: AptSourceEntry[] = [];
  for (const rawLine of content.split("\n")) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line || !/^deb(?:-src)?\s/.test(line)) continue;
    let rest = line.replace(/^deb(?:-src)?\s+/, "");
    let signedBy: string | undefined;
    const optsMatch = rest.match(/^\[([^\]]+)\]\s+(.*)$/);
    if (optsMatch) {
      const opts = optsMatch[1]!;
      rest = optsMatch[2]!.trim();
      const sb = opts.match(/(?:^|\s)signed-by=(\S+)/i);
      if (sb) signedBy = sb[1]!.trim();
    }
    const tokens = rest.split(/\s+/);
    const url = tokens[0];
    const suite = tokens[1];
    if (!url || !suite) continue;
    entries.push({ path, url: normalizeAptUrl(url), suite, ...(signedBy ? { signedBy } : {}) });
  }
  return entries;
}

function parseSourcesFile(path: string, content: string): AptSourceEntry[] {
  const entries: AptSourceEntry[] = [];
  const stanzas = content.split(/\r?\n\s*\r?\n/);
  for (const stanza of stanzas) {
    const fields = new Map<string, string>();
    let currentKey: string | undefined;
    for (const rawLine of stanza.split(/\r?\n/)) {
      if (/^\s*#/.test(rawLine) || !rawLine.trim()) continue;
      if (/^\s+/.test(rawLine) && currentKey) {
        fields.set(currentKey, `${fields.get(currentKey) ?? ""}\n${rawLine.trim()}`);
        continue;
      }
      const idx = rawLine.indexOf(":");
      if (idx === -1) continue;
      currentKey = rawLine.slice(0, idx).trim().toLowerCase();
      fields.set(currentKey, rawLine.slice(idx + 1).trim());
    }
    if (!fields.size) continue;
    const enabled = (fields.get("enabled") ?? "yes").trim().toLowerCase();
    if (enabled === "no" || enabled === "false") continue;
    const uris = (fields.get("uris") ?? "").split(/\s+/).filter(Boolean);
    const suites = (fields.get("suites") ?? "").split(/\s+/).filter(Boolean);
    const signedBy = fields.get("signed-by")?.trim();
    for (const uri of uris) {
      for (const suite of suites) {
        entries.push({ path, url: normalizeAptUrl(uri), suite, ...(signedBy ? { signedBy } : {}) });
      }
    }
  }
  return entries;
}

/** Parses an in-memory list of APT source files (`.list` and `.sources`). */
export function parseAptSources(files: Array<{ path: string; content: string }>): AptSourceEntry[] {
  const out: AptSourceEntry[] = [];
  for (const file of files) {
    if (file.path.endsWith(".sources")) out.push(...parseSourcesFile(file.path, file.content));
    else if (file.path.endsWith(".list")) out.push(...parseListFile(file.path, file.content));
  }
  return out;
}

/** Reads `/etc/apt/sources.list` and `/etc/apt/sources.list.d/*.{list,sources}`. */
export function readAptSources(aptRoot = "/etc/apt"): AptSourceEntry[] {
  const files: Array<{ path: string; content: string }> = [];
  const mainList = join(aptRoot, "sources.list");
  if (existsSync(mainList)) {
    try {
      files.push({ path: mainList, content: readFileSync(mainList, "utf8") });
    } catch {
      // Ignore unreadable files.
    }
  }
  const dir = join(aptRoot, "sources.list.d");
  if (existsSync(dir)) {
    try {
      for (const name of readdirSync(dir).sort()) {
        if (!name.endsWith(".list") && !name.endsWith(".sources")) continue;
        const full = join(dir, name);
        try {
          files.push({ path: full, content: readFileSync(full, "utf8") });
        } catch {
          // Ignore unreadable entries.
        }
      }
    } catch {
      // Ignore unreadable directory.
    }
  }
  return parseAptSources(files);
}

/** Finds an active APT source for the same URL and suite outside `ignorePath`. */
export function findExistingAptSource(
  entries: AptSourceEntry[],
  url: string,
  suite: string,
  ignorePath?: string,
): AptSourceEntry | undefined {
  const target = normalizeAptUrl(url);
  return entries.find((e) => e.url === target && e.suite === suite && e.path !== ignorePath);
}

/** True when `path` is a SetupVibe-managed APT source file (`setupvibe-*.list`). */
export function isManagedAptSource(path: string): boolean {
  return /^setupvibe-[a-z0-9-]+\.list$/.test(basename(path));
}

/**
 * Finds conflicts where a SetupVibe-managed `setupvibe-*.list` file defines
 * the same `(url, suite)` as another active APT source file.
 */
export function findAptConflicts(entries: AptSourceEntry[]): AptConflict[] {
  const conflicts: AptConflict[] = [];
  const seen = new Set<string>();
  for (const managed of entries) {
    if (!isManagedAptSource(managed.path)) continue;
    const external = entries.find(
      (e) => !isManagedAptSource(e.path) && e.url === managed.url && e.suite === managed.suite,
    );
    if (!external) continue;
    if (managed.signedBy && external.signedBy && managed.signedBy === external.signedBy) continue;
    const key = `${managed.path}|${external.path}|${managed.url}|${managed.suite}`;
    if (seen.has(key)) continue;
    seen.add(key);
    conflicts.push({
      managedPath: managed.path,
      externalPath: external.path,
      url: managed.url,
      suite: managed.suite,
      ...(managed.signedBy ? { managedSignedBy: managed.signedBy } : {}),
      ...(external.signedBy ? { externalSignedBy: external.signedBy } : {}),
    });
  }
  return conflicts;
}
