/**
 * Check of a text before it is recorded (spec 0109, NFR-001): the operations of
 * the API and the calls of the MCP are stored with their arguments, so a value
 * that is a secret has to be refused before the command sees it.
 */
import { EnvironmentFiles } from "./inventory.ts";
import { listProjects, projectExists, readEnvironments } from "./projects.ts";
import { environmentKey, isReference, looksSecret, type AnsibleDeps } from "./run.ts";
import { formatOf } from "./scan.ts";

/** Shorter texts are too common to say that they are a secret; `ansible var set` uses the same limit. */
const MIN_LENGTH = 8;

/**
 * True when a text is a known format of secret, or has a secret or a key of the
 * project. Without a known project or environment, it looks at all of them.
 */
export function holdsSecret(text: string, where: { project?: string; environment?: string } = {}, deps: AnsibleDeps = {}): boolean {
  if (formatOf(text)) return true;
  if (text.length < MIN_LENGTH) return false;
  const narrow = <T extends { name: string }>(all: T[], name: string | undefined) => (all.some((x) => x.name === name) ? all.filter((x) => x.name === name) : all);
  return narrow(listProjects(deps).filter(projectExists), where.project).some((project) => {
    const { environments } = readEnvironments(project.path);
    if (environments.some((e) => { const key = environmentKey(project.name, e.name); return key !== undefined && text.includes(key); })) return true;
    return narrow(environments, where.environment).some((environment) => new EnvironmentFiles(project, environment).masker.text(text) !== text);
  });
}

/** Looked at without being consumed, so a pair inside another value is found too. */
const VALUE = String.raw`(?=(\{\{[^{}]*\}\}|"[^"]*"|'[^']*'|[^\s,}&;|]+))`;
/** `name=value`, `--name=value`, `name: value` and `"name": "value"`, also inside an address. */
const PAIR = new RegExp(String.raw`(?:^|[\s"'{,;&|?(])-{0,2}([A-Za-z_][\w.-]*)["']?\s*[=:]\s*${VALUE}`, "g");
/** `--name value`, as most programs take their options. */
const LONG_OPTION = new RegExp(String.raw`(?:^|\s)--([A-Za-z][\w-]*)\s+(?!-)${VALUE}`, "g");
/** HTTP Authorization header (`Authorization: Bearer <token>`, `Basic <token>` or `Token <token>`). */
const AUTH_HEADER = /(?:^|[\s"'{,;])authorization["']?\s*[:=]\s*(?:bearer|basic|token)\s+(\{\{[^{}]*\}\}|[^\s"'`,;)}]+)/gi;

/**
 * True when an ad-hoc `--args` string carries a secret value, or gives a value
 * to a name that looks like a secret. A `{{ reference }}` is not a value.
 */
export function holdsSecretInArgs(args: string, where: { project?: string; environment?: string } = {}, deps: AnsibleDeps = {}): boolean {
  if (holdsSecret(args, where, deps)) return true;
  if ([...args.matchAll(AUTH_HEADER)].some((m) => m[1]!.trim() !== "" && !isReference(m[1]!))) return true;
  return [PAIR, LONG_OPTION].some((pattern) =>
    [...args.matchAll(pattern)].some((match) => {
      const value = match[2]!.replace(/^(["'])(.*)\1$/, "$2");
      return looksSecret(match[1]!) && value.trim() !== "" && !isReference(value);
    }),
  );
}

/**
 * True when a `--var` `name=value` entry carries a secret by variable name or
 * by value.
 */
export function holdsSecretInVar(entry: string, where: { project?: string; environment?: string } = {}, deps: AnsibleDeps = {}): boolean {
  const eq = entry.indexOf("=");
  if (eq <= 0) return holdsSecret(entry, where, deps);
  return looksSecret(entry.slice(0, eq)) || holdsSecret(entry.slice(eq + 1), where, deps);
}

const PRIVATE_KEY_TEXT = /BEGIN [A-Z0-9 ]*PRIVATE KEY|PuTTY-User-Key-File/i;

/** Every name and text inside a JSON value, each one with the name it is under. */
function leavesOf(value: unknown, name: string): Array<{ name: string; text: string }> {
  if (Array.isArray(value)) return value.flatMap((item) => leavesOf(item, name));
  if (value !== null && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => [{ name, text: key }, ...leavesOf(item, key)]);
  return [{ name, text: String(value) }];
}

/**
 * True when a `name=value` of a template carries a secret (spec 0113): its
 * value may be JSON, so the names and the texts inside it are looked at too.
 */
export function holdsSecretInTemplateVar(entry: string, where: { project?: string; environment?: string } = {}, deps: AnsibleDeps = {}): boolean {
  if (PRIVATE_KEY_TEXT.test(entry) || holdsSecretInVar(entry, where, deps)) return true;
  const eq = entry.indexOf("=");
  const [name, raw] = [entry.slice(0, eq), entry.slice(eq + 1)];
  if (eq <= 0 || !/^\s*[[{"]/.test(raw)) return false;
  try {
    return leavesOf(JSON.parse(raw), name).some((leaf) => holdsSecretInVar(`${leaf.name}=${leaf.text}`, where, deps));
  } catch {
    // Text that only looks like JSON: the pairs in it are checked as text.
    return holdsSecretInArgs(raw, where, deps);
  }
}
