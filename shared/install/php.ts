/**
 * PHP built by mise (spec 0022).
 *
 * - `memory_limit = 2G` in the `conf.d/php.ini` of the installation, written
 *   as one managed line so a file the person edited keeps every other line;
 * - the GD test shared by the `php` item check and the doctor finding: JPEG,
 *   WebP and FreeType must be compiled in.
 *
 * The configure options themselves come from the `env` field of the item's
 * install entry (PHP_EXTRA_CONFIGURE_OPTIONS, read by the vfox-php plugin).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { System } from "../inventory.ts";
import type { Step } from "../exec/runner.ts";

/** memory_limit SetupVibe writes for the command line and FPM. */
export const PHP_MEMORY_LIMIT = "2G";

/** Inline ini comment that marks the line SetupVibe owns. */
export const PHP_INI_MARK = "; managed by SetupVibe";

const MEMORY_LINE = /^\s*memory_limit\s*=/;

/**
 * php.ini text with the managed memory_limit line.
 *
 * - a line carrying PHP_INI_MARK is rewritten in place;
 * - an active memory_limit line written by the person is kept as is;
 * - otherwise the managed line is appended.
 *
 * Idempotent: applying it twice gives the same text.
 */
export function withMemoryLimit(text: string, limit = PHP_MEMORY_LIMIT): string {
  const managed = `memory_limit = ${limit} ${PHP_INI_MARK}`;
  const lines = text.split("\n");
  const own = lines.findIndex((l) => MEMORY_LINE.test(l) && l.includes(PHP_INI_MARK));
  if (own !== -1) {
    lines[own] = managed;
    return lines.join("\n");
  }
  if (lines.some((l) => MEMORY_LINE.test(l))) return text;
  const base = text === "" || text.endsWith("\n") ? text : `${text}\n`;
  return `${base}${managed}\n`;
}

/**
 * Folder of one PHP version installed by mise: the Omarchy data directory of
 * SetupVibe, or MISE_DATA_DIR (default ~/.local/share/mise) elsewhere.
 */
export function phpInstallDir(home: string, system: System, version: string, env: Record<string, string | undefined> = process.env): string {
  const data = system === "omarchy" ? join(home, ".setupvibe", "omarchy", "mise") : (env.MISE_DATA_DIR || join(home, ".local", "share", "mise"));
  return join(data, "installs", "php", version.replace(/^v/, ""));
}

/** php.ini read from the scan directory of the installation. */
export function phpIniPath(home: string, system: System, version: string, env?: Record<string, string | undefined>): string {
  return join(phpInstallDir(home, system, version, env), "conf.d", "php.ini");
}

/** Writes the managed memory_limit line into a php.ini; returns true when the file changed. */
export function applyMemoryLimit(file: string, limit = PHP_MEMORY_LIMIT): boolean {
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  const after = withMemoryLimit(before, limit);
  if (after === before && existsSync(file)) return false;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, after);
  return true;
}

/** Step that sets memory_limit in the conf.d/php.ini of one installed version. Runs after mise. */
export function phpIniStep(home: string, system: System, version: string): Step {
  const dir = phpInstallDir(home, system, version);
  const file = join(dir, "conf.d", "php.ini");
  return {
    id: "php:ini",
    description: `Set memory_limit = ${PHP_MEMORY_LIMIT} in ${file}`,
    commands: [],
    actionDescription: `write the line "memory_limit = ${PHP_MEMORY_LIMIT} ${PHP_INI_MARK}" in ${file}, keeping the other lines and a memory_limit set by hand`,
    action: async () => {
      if (!existsSync(dir)) throw new Error(`PHP ${version} is not installed in ${dir}.`);
      applyMemoryLimit(file);
    },
  };
}

/** GD features the PHP build must have, as named by gd_info(). */
export const PHP_GD_FEATURES = ["JPEG", "WebP", "FreeType"] as const;

/**
 * PHP code that exits 1 and prints "GD without <list>" on stderr when GD
 * lacks one of PHP_GD_FEATURES. The same code is in the `php` item verify.
 */
export const PHP_GD_PROBE =
  '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\\n";';

/**
 * Missing GD features from the probe result: [] when complete, undefined
 * when the result does not come from the probe (PHP failed to start).
 */
export function parseGdProbe(code: number, output: string): string[] | undefined {
  if (code === 0) return [];
  const match = output.match(/GD without ([A-Za-z, ]+)/);
  if (!match) return undefined;
  return match[1]!.split(",").map((s) => s.trim()).filter(Boolean);
}

/** Runs the GD probe with one PHP binary; undefined when the binary is missing or does not answer. */
export function probePhpGd(bin: string): string[] | undefined {
  if (!existsSync(bin)) return undefined;
  const r = Bun.spawnSync([bin, "-r", PHP_GD_PROBE], { stdout: "pipe", stderr: "pipe", timeout: 15_000 });
  return parseGdProbe(r.exitCode ?? 1, `${r.stdout.toString()}\n${r.stderr.toString()}`);
}
