/**
 * Migration screen of the TUI and the web (spec 0048): whether the
 * migration from SetupVibe 1 is possible here, and what the screen shows.
 *
 * `migrationAvailable` is the one rule of visibility, read by the TUI (the
 * `M` key, the Home), the API (`GET /api/v1/migration`), the MCP
 * (`migration_status`), the summary of the next step and the web: the
 * edition has the `migrate` capability, SetupVibe 1 was found by
 * `detectV1`, and `config.json` has no `migratedFromV1` yet.
 *
 * `migrationStatus` reads the machine once: the traces of SetupVibe 1, the
 * files the migration converts, the lines that move to the `.local` files
 * (masked by `maskSecretLine`, so a token never leaves the machine in a
 * read), the duplicates `migrate --remove-legacy` can remove, and the
 * record of a previous migration. Paths inside the home are written as
 * `~/...`. The run itself is always the registered `migrate` command.
 *
 * `migrationDeps` holds the home and the path probe so the tests read a
 * SetupVibe 1 home built in a temporary folder.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { edition as editionOf, currentEditionId, type EditionId } from "../core/app/edition.ts";
import { manifest } from "../core/app/manifest.ts";
import { legacyFindings } from "../ops/maintenance.ts";
import { readState } from "../state/store.ts";
import { homedir } from "../system/home.ts";
import { addedLines, detectV1, maskSecretLine, v2EditionOf, V1_TMUX, V1_ZSHRC, type V1Edition } from "./v1.ts";

/** Reads replaced in tests: the home of the person and the probe of paths. */
export const migrationDeps = {
  home: (): string => homedir(),
  exists: (path: string): boolean => existsSync(path),
};

export interface MigrationInput {
  /** The edition has the `migrate` capability. */
  capable: boolean;
  /** `detectV1` found SetupVibe 1. */
  found: boolean;
  /** `config.json` has `migratedFromV1`. */
  migrated: boolean;
}

export type MigrationReason = "available" | "no-capability" | "migrated" | "not-found";

/** True only with the capability, SetupVibe 1 found and no migration recorded. */
export function migrationAvailable(input: MigrationInput): boolean {
  return input.capable && input.found && !input.migrated;
}

/** Why the migration is (not) possible: the capability first, then a recorded migration, then the traces. */
export function migrationReason(input: MigrationInput): MigrationReason {
  if (!input.capable) return "no-capability";
  if (input.migrated) return "migrated";
  if (!input.found) return "not-found";
  return "available";
}

/** A file the migration changes. */
export interface MigrationFile {
  id: "zshrc" | "tmux" | "omarchy" | "ssh-copy-id";
  path: string;
  /** convert: backup, own lines to the `.local` file, SetupVibe 2 block; replace-block: the Omarchy block; shortcut: ssh_copy_id calls `ssh copy-id`. */
  action: "convert" | "replace-block" | "shortcut";
  /** The `.local` file that keeps the lines of the person. */
  local?: string;
  /** Lines that move to the `.local` file. */
  moved: number;
}

/** A SetupVibe 1 duplicate of what SetupVibe 2 installs with mise. */
export interface MigrationDuplicate {
  /** Id accepted by `--remove-legacy`, or `linuxbrew`. */
  id: string;
  path: string;
  /** False for Linuxbrew: SetupVibe only shows its uninstaller. */
  removable: boolean;
}

export interface MigrationStatus {
  available: boolean;
  reason: MigrationReason;
  /** Edition that answers. */
  edition: EditionId;
  /** SetupVibe 2 edition that takes over the SetupVibe 1 install. */
  target: EditionId;
  v1: { found: boolean; edition?: V1Edition; traces: string[] };
  files: MigrationFile[];
  moved: { zshrc: string[]; tmux: string[] };
  duplicates: MigrationDuplicate[];
  linuxbrew: boolean;
  /** The record of a previous migration. */
  migrated?: { at: string; edition: string | null };
  /** The command a terminal runs: `setupvibe linux migrate`. */
  command: string;
}

const DUPLICATE_PATHS: Record<string, string> = {
  go: "~/.local/go",
  rbenv: "~/.rbenv",
  "npm-global": "~/.npm-global",
  nodesource: "/etc/apt/sources.list.d/nodesource.list",
  linuxbrew: "/home/linuxbrew/.linuxbrew",
};

/** True when the edition registers the `migrate` command. */
export function migrationCapable(id: EditionId = currentEditionId()): boolean {
  try {
    return editionOf(id).capabilities.includes("migrate");
  } catch {
    return false;
  }
}

/** The record of `migratedFromV1`, when the config has one. */
function migrationRecord(config: Record<string, unknown>): MigrationStatus["migrated"] {
  const record = config.migratedFromV1 as { at?: unknown; edition?: unknown } | undefined;
  if (!record) return undefined;
  return { at: typeof record.at === "string" ? record.at : "", edition: typeof record.edition === "string" ? record.edition : null };
}

/** Reads what SetupVibe 1 left in `home` and whether the migration is possible in the edition. */
export function migrationStatus(options: { home?: string; edition?: EditionId; config?: Record<string, unknown> } = {}): MigrationStatus {
  const home = options.home ?? migrationDeps.home();
  const id = options.edition ?? currentEditionId();
  const config = options.config ?? readState<Record<string, unknown>>("config.json", {});
  const exists = migrationDeps.exists;
  const read = (path: string) => {
    try {
      return exists(path) ? readFileSync(path, "utf8") : "";
    } catch {
      return "";
    }
  };
  const tilde = (path: string) => (path.startsWith(home) ? `~/${relative(home, path).split(sep).join("/")}` : path);
  const detection = detectV1({ home, exists, read, programData: process.env.ProgramData ?? process.env.PROGRAMDATA });
  const record = migrationRecord(config);
  const input = { capable: migrationCapable(id), found: detection.found, migrated: Boolean(record) };
  const moved = {
    zshrc: detection.zshrc ? addedLines(read(join(home, ".zshrc")), V1_ZSHRC).map(maskSecretLine) : [],
    tmux: detection.tmux ? addedLines(read(join(home, ".tmux.conf")), V1_TMUX).map(maskSecretLine) : [],
  };
  const files: MigrationFile[] = [];
  if (detection.zshrc) files.push({ id: "zshrc", path: "~/.zshrc", action: "convert", local: "~/.zshrc.local", moved: moved.zshrc.length });
  if (detection.tmux) files.push({ id: "tmux", path: "~/.tmux.conf", action: "convert", local: "~/.tmux.conf.local", moved: moved.tmux.length });
  if (detection.omarchyBlock) files.push({ id: "omarchy", path: "~/.bashrc", action: "replace-block", moved: 0 });
  if (detection.sshCopyId) files.push({ id: "ssh-copy-id", path: "~/.setupvibe/bin/ssh_copy_id", action: "shortcut", moved: 0 });
  const findings = legacyFindings(exists, home);
  const duplicates = findings.map((f) => {
    const dup = f.id.replace(/^legacy-/, "");
    return { id: dup, path: DUPLICATE_PATHS[dup] ?? dup, removable: dup !== "linuxbrew" };
  });
  return {
    available: migrationAvailable(input),
    reason: migrationReason(input),
    edition: id,
    target: v2EditionOf(detection.edition, process.platform),
    v1: { found: detection.found, ...(detection.edition ? { edition: detection.edition } : {}), traces: detection.traces.map((trace) => trace.replace(home, "~")) },
    files,
    moved,
    duplicates,
    linuxbrew: duplicates.some((d) => d.id === "linuxbrew"),
    ...(record ? { migrated: record } : {}),
    command: `${manifest.bin} ${id} migrate`,
  };
}

let cached: { at: number; key: string; value: boolean } | undefined;

/**
 * Whether the migration is possible now, for the TUI: read again at most
 * every two seconds, because the TUI asks on every key and every draw of
 * the Home. `resetMigrationCache` forces the next read (after a run).
 */
export function migrationOpen(now = Date.now()): boolean {
  const key = `${currentEditionId()}:${migrationDeps.home()}`;
  if (cached && cached.key === key && now - cached.at < 2000) return cached.value;
  let value = false;
  try {
    value = migrationStatus().available;
  } catch {
    value = false;
  }
  cached = { at: now, key, value };
  return value;
}

export function resetMigrationCache(): void {
  cached = undefined;
}
