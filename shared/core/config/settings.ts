/**
 * Reading and writing settings.json.
 *
 * The file keeps preferences in plain text. Nested keys use dot notation
 * (`output.format`). The schema below lists the keys the skeleton knows;
 * derived projects extend `SETTINGS_SCHEMA` and get validation, defaults and
 * automatic documentation in the `config` command help.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { paths, exists, ensureBaseDir } from "./paths.ts";
import { classifyFsError, error } from "../app/errors.ts";
import { ExitCode } from "../app/exit-codes.ts";
import { currentEditionId, type EditionId } from "../app/edition.ts";

/** Type accepted by a settings key. */
export type SettingType = "string" | "number" | "boolean" | "enum";

/** Description of a known key. */
export interface SettingDefinition {
  key: string;
  type: SettingType;
  default: string | number | boolean;
  description: string;
  /** Accepted values when `type` is `enum`. */
  values?: readonly string[];
  /** Extra check after the type conversion; returns the error text, or undefined when the value is valid. */
  validate?: (value: unknown) => string | undefined;
}

/** TUI tabs every edition has. */
export const STANDARD_TABS = ["overview", "inventory", "user", "doctor", "logs", "tailscale", "machine", "about"] as const;

/** Extra tabs: `wsl` on the Windows and WSL editions, `qemu` on Omarchy. */
export const VIRTUAL_TABS = ["wsl", "qemu"] as const;

/**
 * Tabs the WSL edition leaves out: Inventory, User and Doctor run commands of
 * the Linux stack (install, remove, user, doctor --fix) that the Windows host
 * edition does not have. Its own WSL screen holds the doctor of the host.
 */
export const WSL_HIDDEN_TABS: readonly string[] = ["inventory", "user", "doctor"];

/** Tabs of the WSL edition: the standard ones it keeps, its WSL screen and Ansible (spec 0109). */
export function wslTabs(): string[] {
  return [...STANDARD_TABS.filter((tab) => !WSL_HIDDEN_TABS.includes(tab)), "wsl", "ansible"];
}

/** Values of `tui.initialTab` in an edition: the WSL edition accepts only its tabs; the others keep the whole list. */
export function initialTabValues(id: EditionId = currentEditionId()): string[] {
  // proxmox, docker and service: the Proxmox (spec 0090), Docker (spec 0034) and Service (spec 0033) modules of Remote, Server, Linux and Omarchy. ansible (spec 0109): every edition but Windows. machines (spec 0118): the editions with Docker.
  return id === "wsl" ? wslTabs() : [...STANDARD_TABS, ...VIRTUAL_TABS, "proxmox", "ansible", "machines", "docker", "service"];
}

/** Schema of the keys the skeleton recognizes. */
export const SETTINGS_SCHEMA: readonly SettingDefinition[] = Object.freeze([
  {
    key: "output.format",
    type: "enum",
    default: "text",
    values: ["text", "json"],
    description: "Default CLI output format when --json is not given.",
  },
  {
    key: "output.colors",
    type: "boolean",
    default: true,
    description: "Use ANSI colors in text output. NO_COLOR=1 always disables them.",
  },
  {
    key: "tui.initialTab",
    type: "enum",
    default: "overview",
    get values() { return initialTabValues(); },
    description: "Tab opened when the TUI starts; overview is the Home tab. wsl exists on the Windows and WSL editions, qemu on Omarchy, proxmox, machines and docker on Remote, Server, Linux and Omarchy, ansible on every edition but Windows; elsewhere they open the Home. The WSL edition accepts only overview, logs, tailscale, machine, about, wsl and ansible.",
  },
  {
    key: "tui.language",
    type: "enum",
    default: "pt-BR",
    values: ["pt-BR", "en"],
    description: "TUI language; the L key or the PT · EN switch in the header changes it.",
  },
  {
    key: "tui.icons",
    type: "boolean",
    default: true,
    description: "Nerd Font icons in the TUI; false switches to plain symbols for terminals without a Nerd Font.",
  },
  {
    key: "tui.mouse",
    type: "boolean",
    default: true,
    description: "Mouse in the TUI: click tabs, items, buttons and keys, scroll lists. Shift+drag still selects text.",
  },
  {
    key: "shell.agentAliases",
    type: "boolean",
    default: true,
    description: "Write the agent aliases (cco, cxo, oco, cx, oc) that skip the permission prompts. Run shell apply after changing it.",
  },
  {
    key: "omarchy.exposePhp",
    type: "boolean",
    default: true,
    description: "Link php, composer and laravel from SetupVibe's mise directory into ~/.local/bin on Omarchy. Set to false to preserve another PHP installation. Run setupvibe omarchy install php after changing it.",
  },
  {
    key: "tui.theme",
    type: "enum",
    default: "night",
    values: ["night", "day", "terminal"],
    description: "TUI brightness mode (`night`, `day` or `terminal`), independent from the color theme (`tui.palette`). `night` is the default.",
  },
  {
    key: "tui.palette",
    type: "enum",
    default: "marinho",
    values: [
      "marinho",
      "petroleo",
      "marca",
      "monocromo",
      "ambar",
      "fosforo",
      "floresta",
      "oceano",
      "ameixa",
      "vinho",
      "cobre",
      "promovaweb",
      "tokyonight",
      "indigo",
      "ametista",
      "carmim",
      "brasa",
      "farol",
      "fucsia",
      "jade",
      "linho",
    ],
    description: "Machine color theme shared by the TUI and the web, independent from `tui.theme`. `marinho` is the default; `petroleo` preserves the previous palette.",
  },
  {
    key: "service.host",
    type: "string",
    default: "0.0.0.0",
    description: "Address the service (service run) listens on. 0.0.0.0 takes every interface; 127.0.0.1 keeps it local. No TLS: put it behind Tailscale or a proxy.",
    validate: (value) => (typeof value === "string" && value.trim() !== "" && !/\s/.test(value) ? undefined : '"service.host" takes an IP address or host name, such as 0.0.0.0 or 127.0.0.1.'),
  },
  {
    key: "service.port",
    type: "number",
    default: 7373,
    description: "TCP port of the service (service run), from 1 to 65535.",
    validate: (value) => (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 65535 ? undefined : `"service.port" takes a whole number from 1 to 65535; got ${String(value)}.`),
  },
  {
    key: "service.directories",
    type: "string",
    default: "",
    description: "Absolute directories, separated by commas, whose size the service measures every 10 minutes. Empty by default.",
    validate: (value) => {
      const relative = String(value ?? "").split(",").map((p) => p.trim()).filter((p) => p && !p.startsWith("/"));
      return relative.length ? `"service.directories" takes absolute paths separated by commas; not absolute: ${relative.join(", ")}.` : undefined;
    },
  },
  {
    key: "service.docker_logs_max_mb",
    type: "number",
    default: 500,
    description: "Maximum total disk space in megabytes for saved Docker log history across all sources (oldest files pruned first).",
    validate: (value) => (Number.isInteger(value) && (value as number) >= 1 ? undefined : `"service.docker_logs_max_mb" takes a positive whole number of megabytes; got ${String(value)}.`),
  },
  {
    key: "docker.stackSearchPaths",
    type: "string",
    default: "~/stacks*,~/stacks-internos,/opt/stacks,/srv,~",
    description: "Comma-separated directories or ~/glob patterns scanned when searching for Swarm stack source files (depth 3).",
    validate: (value) => {
      const invalid = String(value ?? "").split(",").map((p) => p.trim()).filter((p) => p && !p.startsWith("/") && !p.startsWith("~"));
      return invalid.length ? `"docker.stackSearchPaths" takes absolute or ~ paths separated by commas; invalid: ${invalid.join(", ")}.` : undefined;
    },
  },
  {
    key: "telemetry.enabled",
    type: "boolean",
    default: false,
    description: "Reserved for derived projects. The skeleton sends nothing.",
  },
]);

export type Settings = Record<string, unknown>;

/** Returns an object with every default value, already nested. */
export function defaultSettings(): Settings {
  const result: Settings = {};
  for (const def of SETTINGS_SCHEMA) setPath(result, def.key, def.default);
  return result;
}

/** Reads settings.json. A missing file yields the defaults. */
export function readSettings(): Settings {
  const path = paths.settings();
  if (!exists(path)) return defaultSettings();
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (e) {
    throw classifyFsError(e, ExitCode.CONFIG, `Failed to read ${path}`);
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw error.config(`${path} does not contain valid JSON.`, { path });
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw error.config(`${path} must contain a JSON object.`, { path });
  }
  return merge(defaultSettings(), data as Settings);
}

/** Writes settings.json with two-space indentation. */
export function writeSettings(settings: Settings): string {
  ensureBaseDir();
  const path = paths.settings();
  try {
    writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`, { mode: 0o600 });
  } catch (e) {
    throw classifyFsError(e, ExitCode.CONFIG, `Failed to write ${path}`);
  }
  return path;
}

/** Reads a value by dot path. Returns `undefined` when absent. */
export function getPath(object: Settings, key: string): unknown {
  return key.split(".").reduce<unknown>((current, part) => {
    if (current && typeof current === "object") return (current as Record<string, unknown>)[part];
    return undefined;
  }, object);
}

/** Sets a value by dot path, creating intermediate levels. */
export function setPath(object: Settings, key: string, value: unknown): void {
  const parts = key.split(".");
  let current: Record<string, unknown> = object;
  for (const part of parts.slice(0, -1)) {
    if (!current[part] || typeof current[part] !== "object") current[part] = {};
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1] as string] = value;
}

/** Removes a value by dot path. Returns `true` when something was removed. */
export function removePath(object: Settings, key: string): boolean {
  const parts = key.split(".");
  let current: Record<string, unknown> = object;
  for (const part of parts.slice(0, -1)) {
    const next = current[part];
    if (!next || typeof next !== "object") return false;
    current = next as Record<string, unknown>;
  }
  const last = parts[parts.length - 1] as string;
  if (!(last in current)) return false;
  delete current[last];
  return true;
}

/** Finds the schema definition of a key. */
export function definitionOf(key: string): SettingDefinition | undefined {
  return SETTINGS_SCHEMA.find((def) => def.key === key);
}

/**
 * Whether PHP, Composer and Laravel from SetupVibe's Omarchy mise directory
 * are linked into `~/.local/bin` (`omarchy.exposePhp`, default `true`).
 */
export function omarchyExposePhpEnabled(settingValue: () => unknown = omarchyExposePhpSetting): boolean {
  return settingValue() !== false;
}

function omarchyExposePhpSetting(): unknown {
  try {
    return getPath(readSettings(), "omarchy.exposePhp");
  } catch {
    return undefined;
  }
}

/**
 * Converts the text typed in the terminal to the type declared in the
 * schema. Keys outside the schema are accepted as strings, leaving room for
 * derived-project extensions; `--help` marks them as free keys.
 */
export function convertValue(key: string, text: string): unknown {
  const def = definitionOf(key);
  if (!def) return text;
  const value = convertType(def, key, text);
  const problem = def.validate?.(value);
  if (problem) throw error.config(problem, { key, value: text });
  return value;
}

function convertType(def: SettingDefinition, key: string, text: string): unknown {
  switch (def.type) {
    case "boolean": {
      const lower = text.toLowerCase();
      if (["true", "1", "yes", "on"].includes(lower)) return true;
      if (["false", "0", "no", "off"].includes(lower)) return false;
      throw error.config(`"${key}" expects true or false; got "${text}".`, { key, value: text });
    }
    case "number": {
      const number = Number(text);
      if (!Number.isFinite(number)) {
        throw error.config(`"${key}" expects a number; got "${text}".`, { key, value: text });
      }
      return number;
    }
    case "enum": {
      if (!def.values?.includes(text)) {
        throw error.config(`"${key}" accepts only: ${def.values?.join(", ")}; got "${text}".`, {
          key,
          value: text,
          accepted: def.values,
        });
      }
      return text;
    }
    default:
      return text;
  }
}

/** Flattens a nested object into `dot.key = value` pairs. */
export function flatten(object: Settings, prefix = ""): Array<[string, unknown]> {
  const pairs: Array<[string, unknown]> = [];
  for (const [k, v] of Object.entries(object)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) pairs.push(...flatten(v as Settings, key));
    else pairs.push([key, v]);
  }
  return pairs.sort((a, b) => a[0].localeCompare(b[0]));
}

function merge(base: Settings, extra: Settings): Settings {
  const out: Settings = { ...base };
  for (const [k, v] of Object.entries(extra)) {
    const current = out[k];
    if (v && typeof v === "object" && !Array.isArray(v) && current && typeof current === "object") {
      out[k] = merge(current as Settings, v as Settings);
    } else {
      out[k] = v;
    }
  }
  return out;
}
