/**
 * A SetupVibe 1 machine in a temporary folder (spec 0048): the `.zshrc` and
 * `.tmux.conf` of 0.41.21 with lines the person added (one of them a
 * token), the `ssh_copy_id` script and two duplicates (`~/.local/go` and
 * `~/.rbenv`). Nothing here reads or writes the real HOME.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { V1_TMUX, V1_ZSHRC } from "../../legacy/v1.ts";

/** Value of the token line: it must never leave the machine in a read. */
export const V1_TOKEN = "abc123secretvalue";

export interface V1Home {
  home: string;
  /** SETUPVIBE_HOME of the fixture, `<home>/.setupvibe`. */
  data: string;
  /** Writes `migratedFromV1` into config.json, as a successful `migrate` does. */
  markMigrated: (at?: string) => void;
  remove: () => void;
}

/** Builds the fixture; `empty` leaves only the folders, a machine without SetupVibe 1. */
export function v1Home(options: { empty?: boolean; duplicates?: boolean; home?: string } = {}): V1Home {
  const home = options.home ?? mkdtempSync(join(tmpdir(), "sv-v1-home-"));
  const data = join(home, ".setupvibe");
  mkdirSync(join(data, "bin"), { recursive: true });
  if (!options.empty) {
    writeFileSync(join(home, ".zshrc"), `${V1_ZSHRC[0]}\nexport GITHUB_TOKEN=${V1_TOKEN}\nalias ll='ls -la --color'\n`);
    writeFileSync(join(home, ".tmux.conf"), V1_TMUX[0]!);
    writeFileSync(join(data, "bin", "ssh_copy_id"), "#!/bin/bash\n# SetupVibe 1 ssh_copy_id\n");
    if (options.duplicates !== false) {
      mkdirSync(join(home, ".local", "go"), { recursive: true });
      mkdirSync(join(home, ".rbenv"), { recursive: true });
    }
  }
  return {
    home,
    data,
    markMigrated: (at = "2026-12-08T10:00:00.000Z") => writeFileSync(join(data, "config.json"), JSON.stringify({ schemaVersion: 1, migratedFromV1: { at, edition: "desktop" } })),
    remove: () => rmSync(home, { recursive: true, force: true }),
  };
}

/** Probe of paths for the fixture: only what exists inside its HOME (no NodeSource or Linuxbrew of the real machine). */
export const insideHome = (home: string, exists: (p: string) => boolean) => (path: string) => path.startsWith(home) && exists(path);
