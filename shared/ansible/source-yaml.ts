/**
 * Inventory and variable files in YAML (spec 0109): reading, and editing that
 * changes only the text of the item.
 *
 * Writing a document back would reformat it, so the parser only says where
 * each item is and the edit cuts or inserts text there: comments, order,
 * quotes, indentation and line endings of the rest stay byte by byte. The
 * file is read as YAML 1.1, as Ansible does (`yes` is a boolean).
 */
import { Document, isAlias, isMap, isScalar, isSeq, LineCounter, parseDocument, type Node, type Pair, type ParsedNode, type Scalar, type YAMLMap } from "yaml";
import { error } from "../core/app/errors.ts";

/** A variable as written in a file. */
export interface RawVariable {
  name: string;
  value: unknown;
  line: number;
  /** Encrypted text of a `!vault` value. */
  encrypted: string | null;
}

export interface RawGroup {
  name: string;
  /** Machines as written: a name may be a range, such as `web-[01:03]`. */
  hosts: string[];
  children: string[];
  variables: RawVariable[];
}

export interface RawHost {
  /** Name as written. */
  name: string;
  variables: RawVariable[];
}

/** What one inventory file says, before the ranges are expanded. */
export interface RawInventory {
  groups: Map<string, RawGroup>;
  hosts: RawHost[];
}

export function rawGroup(inventory: RawInventory, name: string): RawGroup {
  let group = inventory.groups.get(name);
  if (!group) inventory.groups.set(name, (group = { name, hosts: [], children: [], variables: [] }));
  return group;
}

/** Machines of a name that may be a range: `web-[01:03]`, `db-[a:c]`, with an optional step. */
export function expandRange(name: string): string[] {
  const range = /^(.*?)\[(\w+):(\w+)(?::(\d+))?\](.*)$/.exec(name);
  if (!range) return [name];
  const [, head, from, to, step, tail] = range as unknown as [string, string, string, string, string | undefined, string];
  const by = Math.max(1, Number(step ?? 1));
  const items: string[] = [];
  if (/^\d+$/.test(from) && /^\d+$/.test(to)) {
    const width = from.startsWith("0") && from.length > 1 ? from.length : 0;
    for (let i = Number(from); i <= Number(to) && items.length < 10_000; i += by) items.push(String(i).padStart(width, "0"));
  } else if (from.length === 1 && to.length === 1) {
    for (let i = from.charCodeAt(0); i <= to.charCodeAt(0); i += by) items.push(String.fromCharCode(i));
  }
  return items.flatMap((item) => expandRange(`${head}${item}${tail}`));
}

/* ----------------------------------------------------------------- Reading */

type AnyPair = Pair<ParsedNode, ParsedNode | null>;
type AnyMap = YAMLMap<ParsedNode, ParsedNode | null>;

interface Parsed {
  doc: Document.Parsed;
  line: (offset: number) => number;
}

/** Parses a file, or refuses it with the line and without quoting its content, which may hold a password. */
function parseYaml(text: string, path: string): Parsed {
  const counter = new LineCounter();
  const doc = parseDocument(text, { version: "1.1", prettyErrors: false, uniqueKeys: false, logLevel: "silent", lineCounter: counter });
  const problem = doc.errors[0];
  if (problem) throw error.config(`${path} is not valid YAML at line ${counter.linePos(problem.pos[0]).line} (${problem.code}).`, { path, reason: "invalid-yaml" });
  return { doc, line: (offset) => counter.linePos(offset).line };
}

const keyText = (pair: AnyPair) => (isScalar(pair.key) ? String((pair.key as Scalar).source ?? pair.key.value) : String(pair.key));
const pairsOf = (node: unknown): AnyPair[] => (isMap(node) ? (node.items as AnyPair[]) : []);
/** The last one wins when a key is repeated, as in Ansible. */
const findPair = (node: unknown, key: string) => pairsOf(node).findLast((p) => keyText(p) === key);
const isVault = (node: unknown) => isScalar(node) && (node as Scalar).tag === "!vault";

function plainData(node: ParsedNode | null | undefined, doc: Document.Parsed): unknown {
  if (!node) return null;
  if (isVault(node)) return { __ansible_vault: String((node as Scalar).value) };
  if (isMap(node)) return Object.fromEntries(pairsOf(node).filter((p) => keyText(p) !== "<<").map((p) => [keyText(p), plainData(p.value, doc)]));
  if (isSeq(node)) return node.items.map((item) => plainData(item as ParsedNode, doc));
  const value = isAlias(node) ? node.resolve(doc) : node;
  const data: unknown = value ? (value as Node).toJS(doc) : null;
  return data instanceof Date ? data.toISOString() : typeof data === "bigint" ? String(data) : data;
}

function variablesOf(node: unknown, parsed: Parsed): RawVariable[] {
  return pairsOf(node).filter((p) => keyText(p) !== "<<").map((p) => ({
    name: keyText(p),
    value: plainData(p.value, parsed.doc),
    line: parsed.line(p.key.range![0]),
    encrypted: isVault(p.value) ? String((p.value as unknown as Scalar).value) : null,
  }));
}

/** Variables of a file of `group_vars` or `host_vars`. */
export function readYamlVariables(text: string, path: string): RawVariable[] {
  const parsed = parseYaml(text, path);
  if (parsed.doc.contents !== null && !isMap(parsed.doc.contents) && !(isScalar(parsed.doc.contents) && parsed.doc.contents.value === null)) {
    throw error.config(`${path} is not a list of variables.`, { path, reason: "invalid-yaml" });
  }
  return variablesOf(parsed.doc.contents, parsed);
}

/** Every value with `!vault` in a file, at any depth, by the name of its nearest key. */
export function inlineSecrets(text: string, path: string): Array<{ name: string; encrypted: string }> {
  const found: Array<{ name: string; encrypted: string }> = [];
  const visit = (node: unknown, name: string) => {
    if (isVault(node)) found.push({ name, encrypted: String((node as Scalar).value) });
    else if (isMap(node)) for (const p of pairsOf(node)) visit(p.value, keyText(p));
    else if (isSeq(node)) for (const item of node.items) visit(item, name);
  };
  visit(parseYaml(text, path).doc.contents, "");
  return found;
}

/** An open value under a key, at any depth. The items of a list have the name of the list. */
export interface YamlLeaf {
  name: string;
  line: number;
  /** As Ansible reads it. */
  value: string | number;
  /** As written, for a number such as `0123`. */
  source: string;
  /** False for an item of a list, which `replaceYamlLeaf` does not change. */
  keyed: boolean;
}

/** Every open text and number of a file, in the order of the file. */
export function yamlLeaves(text: string, path: string): YamlLeaf[] {
  const found: YamlLeaf[] = [];
  const { doc, line } = parseYaml(text, path);
  const visit = (node: unknown, name: string, at: number, keyed: boolean) => {
    if (isMap(node)) for (const p of pairsOf(node)) visit(p.value, keyText(p), p.key.range[0], true);
    else if (isSeq(node)) for (const item of node.items as Array<ParsedNode | null>) visit(item, name, item?.range[0] ?? at, false);
    else if (isScalar(node) && !isVault(node) && (typeof node.value === "string" || typeof node.value === "number")) {
      found.push({ name, line: line(at), value: node.value, source: typeof node.value === "string" ? node.value : String((node as Scalar).source ?? node.value), keyed });
    }
  };
  visit(doc.contents, "", 0, false);
  return found;
}

/** True when the file is the configuration of an inventory plugin. */
export function isPluginConfig(text: string, path: string): boolean {
  return findPair(parseYaml(text, path).doc.contents, "plugin") !== undefined;
}

/** True when the text is a YAML mapping, for a file without extension. */
export function isYamlMap(text: string): boolean {
  try {
    return isMap(parseYaml(text, "").doc.contents);
  } catch {
    return false;
  }
}

export function readYamlInventory(text: string, path: string): RawInventory {
  const parsed = parseYaml(text, path);
  const inventory: RawInventory = { groups: new Map(), hosts: [] };
  const visit = (name: string, node: unknown) => {
    const group = rawGroup(inventory, name);
    group.variables.push(...variablesOf(findPair(node, "vars")?.value, parsed));
    for (const host of pairsOf(findPair(node, "hosts")?.value)) {
      group.hosts.push(keyText(host));
      inventory.hosts.push({ name: keyText(host), variables: variablesOf(host.value, parsed) });
    }
    for (const child of pairsOf(findPair(node, "children")?.value)) {
      if (!group.children.includes(keyText(child))) group.children.push(keyText(child));
      visit(keyText(child), child.value);
    }
  };
  for (const pair of pairsOf(parsed.doc.contents)) visit(keyText(pair), pair.value);
  return inventory;
}

/** Paths of every place a group is written, such as `["all", "children", "web"]`. */
export function yamlGroupPaths(text: string, path: string, group: string): Array<{ path: string[]; empty: boolean; hasHosts: boolean }> {
  const found: Array<{ path: string[]; empty: boolean; hasHosts: boolean }> = [];
  const visit = (at: string[], node: unknown) => {
    if (at.at(-1) === group) found.push({ path: at, empty: !pairsOf(node).length, hasHosts: findPair(node, "hosts") !== undefined });
    for (const child of pairsOf(findPair(node, "children")?.value)) visit([...at, "children", keyText(child)], child.value);
  };
  for (const pair of pairsOf(parseYaml(text, path).doc.contents)) visit([keyText(pair)], pair.value);
  return found;
}

/** Paths of every place a machine is written, with the names of its variables there. */
export function yamlHostPaths(text: string, path: string, host: string): Array<{ path: string[]; group: string; variables: string[] }> {
  const found: Array<{ path: string[]; group: string; variables: string[] }> = [];
  const visit = (at: string[], node: unknown) => {
    const pair = findPair(findPair(node, "hosts")?.value, host);
    if (pair) found.push({ path: [...at, "hosts", host], group: at.at(-1)!, variables: pairsOf(pair.value).map(keyText) });
    for (const child of pairsOf(findPair(node, "children")?.value)) visit([...at, "children", keyText(child)], child.value);
  };
  for (const pair of pairsOf(parseYaml(text, path).doc.contents)) visit([keyText(pair)], pair.value);
  return found;
}

/* ----------------------------------------------------------------- Editing */

/** What to write: a text typed by a person, nothing, or a mapping of them. */
export type YamlValue = string | null | { [key: string]: YamlValue };

const lineStart = (text: string, at: number) => text.lastIndexOf("\n", at - 1) + 1;
/** End of the line of `at`, before its line break. */
function lineEnd(text: string, at: number): number {
  const end = text.indexOf("\n", at);
  if (end < 0) return text.length;
  return end > at && text[end - 1] === "\r" ? end - 1 : end;
}
const columnOf = (text: string, at: number) => at - lineStart(text, at);
const eolOf = (text: string) => (text.includes("\r\n") ? "\r\n" : "\n");

/** Whether the value takes no text at all, as in `web-02:`. */
const isBlank = (node: ParsedNode | null) => !node || (isScalar(node) && node.value === null && !(node as Scalar).source);
const isEmpty = (node: ParsedNode | null) => isBlank(node) || (isScalar(node) && node.value === null) || (isMap(node) && !node.items.length);

/** End of the text of an item, without the comments and blank lines after it. */
function contentEnd(text: string, node: ParsedNode | null, key?: ParsedNode): number {
  if (isBlank(node)) return key ? key.range[1] : 0;
  if (isMap(node) && !node.flow && node.items.length) {
    const last = (node.items as AnyPair[]).at(-1)!;
    return contentEnd(text, last.value, last.key);
  }
  if (isSeq(node) && !node.flow && node.items.length) {
    const last = node.items.at(-1) as ParsedNode;
    return isBlank(last) ? node.range[1] : contentEnd(text, last);
  }
  let end = node!.range[1];
  while (end > node!.range[0] && /\s/.test(text[end - 1]!)) end--;
  return end;
}

/** Indentation of the file, taken from its first nested mapping. */
function indentStep(text: string, node: unknown): number {
  for (const pair of pairsOf(node)) {
    if (!isMap(pair.value) || pair.value.flow || !pair.value.items.length) continue;
    const step = columnOf(text, pairsOf(pair.value)[0]!.key.range[0]) - columnOf(text, pair.key.range[0]);
    if (step > 0) return step;
  }
  return 2;
}

/** The text of a scalar typed by a person: numbers and booleans stay as such, and everything else is read back exactly as typed. */
export function scalarText(raw: string, flow = false): string {
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(raw) || /^(true|false|yes|no|on|off)$/i.test(raw)) return raw;
  const doc = parseDocument(flow ? `{k: ${raw}}` : `k: ${raw}`, { version: "1.1", prettyErrors: false, logLevel: "silent" });
  const pair = findPair(doc.contents, "k");
  if (!doc.errors.length && !doc.comment && pairsOf(doc.contents).length === 1 && isScalar(pair?.value) && pair.value.value === raw && !pair.value.comment) return raw;
  return JSON.stringify(raw);
}

function blockText(key: string, value: YamlValue, indent: number, step: number, eol: string): string {
  const head = `${" ".repeat(indent)}${scalarKey(key)}:`;
  if (value === null) return head;
  if (typeof value === "string") return `${head} ${scalarText(value)}`;
  return [head, ...Object.entries(value).map(([k, v]) => blockText(k, v, indent + step, step, eol))].join(eol);
}

function flowText(key: string, value: YamlValue): string {
  const head = `${scalarKey(key)}: `;
  if (value === null) return `${head}null`;
  if (typeof value === "string") return head + scalarText(value, true);
  return `${head}{${Object.entries(value).map(([k, v]) => flowText(k, v)).join(", ")}}`;
}

/** A key that YAML would read as something else than this text goes in quotes. */
function scalarKey(key: string): string {
  const text = scalarText(key, true);
  return text === key && !/^(-?\d|true$|false$|yes$|no$|on$|off$)/i.test(key) ? key : JSON.stringify(key);
}

const nest = (path: string[], value: YamlValue): YamlValue => path.reduceRight<YamlValue>((inner, key) => ({ [key]: inner }), value);

function insertPair(text: string, map: AnyMap, key: string, value: YamlValue, step: number): string {
  const last = pairsOf(map).at(-1)!;
  if (map.flow) {
    const at = contentEnd(text, last.value, last.key);
    return `${text.slice(0, at)}, ${flowText(key, value)}${text.slice(at)}`;
  }
  const eol = eolOf(text);
  const at = lineEnd(text, contentEnd(text, last.value, last.key));
  return text.slice(0, at) + eol + blockText(key, value, columnOf(text, pairsOf(map)[0]!.key.range[0]), step, eol) + text.slice(at);
}

/** Puts a first item under a key that has none, such as `hosts:`, `hosts: {}` or `{web-02: null}`. */
function fillPair(text: string, pair: AnyPair, inFlow: boolean, key: string, value: YamlValue, step: number): string {
  let end = pair.key.range[1];
  const colon = text.slice(end).match(/^\s*:/);
  const bare = !colon;
  if (colon) end += colon[0].length;
  const tail = isBlank(pair.value) ? end : pair.value!.range[1];
  if (inFlow) return `${text.slice(0, end)}${bare ? ":" : ""} {${flowText(key, value)}}${text.slice(tail)}`;
  const rest = text.slice(0, end) + text.slice(tail);
  const eol = eolOf(text);
  const at = lineEnd(rest, end);
  return rest.slice(0, at) + eol + blockText(key, value, columnOf(text, pair.key.range[0]) + step, step, eol) + rest.slice(at);
}

function replaceValue(text: string, pair: AnyPair, raw: string, inFlow: boolean, path: string): string {
  const node = pair.value;
  if (isBlank(node)) {
    const colon = text.slice(pair.key.range[1]).match(/^\s*:/);
    const at = pair.key.range[1] + (colon?.[0].length ?? 0);
    return `${text.slice(0, at)}${colon ? "" : ":"} ${scalarText(raw, inFlow)}${text.slice(at)}`;
  }
  if (isVault(node)) throw error.usage(`${keyText(pair)} is an encrypted value in ${path}: change it with ansible secret set.`, { path, reason: "secret" });
  if (isMap(node) || isSeq(node)) throw error.usage(`${keyText(pair)} holds a list or a mapping in ${path}: edit it in the file.`, { path, reason: "collection" });
  const [start, end] = node!.range;
  const type = isScalar(node) ? (node as Scalar).type : "PLAIN";
  if (type === "QUOTE_DOUBLE") return text.slice(0, start) + JSON.stringify(raw) + text.slice(end);
  if (type === "QUOTE_SINGLE" && !/[\n\r]/.test(raw)) return `${text.slice(0, start)}'${raw.replaceAll("'", "''")}'${text.slice(end)}`;
  // The range of a block text (`|` or `>`) goes past its line break, which stays.
  const stop = contentEnd(text, node);
  return text.slice(0, start) + scalarText(raw, inFlow) + text.slice(stop);
}

/** Checks that an edited text still parses, so a file is never left broken. */
function checked(text: string, path: string): string {
  try {
    parseYaml(text, path);
  } catch {
    throw error.config(`This change does not fit the way ${path} is written. Nothing was written: edit the file.`, { path, reason: "unsupported" });
  }
  return text;
}

/**
 * Writes a value at a path of keys, creating the missing ones. With `null` or
 * a mapping as the value, a key that exists is refused only by the caller.
 */
export function setYaml(text: string, keys: string[], value: YamlValue, path: string): string {
  const { doc } = parseYaml(text, path);
  const step = indentStep(text, doc.contents);
  let node: unknown = doc.contents;
  if (!pairsOf(node).length) {
    if (node !== null && !isBlank(node as ParsedNode)) {
      if (!isMap(node) && !(isScalar(node) && node.value === null)) throw error.config(`${path} does not hold a mapping.`, { path });
      const { range } = node as ParsedNode;
      return checked(text.slice(0, range[0]) + blockText(keys[0]!, nest(keys.slice(1), value), 0, step, eolOf(text)) + text.slice(range[1]), path);
    }
    const eol = eolOf(text);
    return checked(`${text}${text && !text.endsWith("\n") ? eol : ""}${blockText(keys[0]!, nest(keys.slice(1), value), 0, step, eol)}${eol}`, path);
  }
  let inFlow = false;
  for (const [i, key] of keys.entries()) {
    const map = node as AnyMap;
    inFlow ||= map.flow === true;
    const pair = findPair(map, key);
    const rest = keys.slice(i + 1);
    if (!pair) return checked(insertPair(text, map, key, nest(rest, value), step), path);
    if (!rest.length) {
      if (typeof value === "string") return checked(replaceValue(text, pair, value, inFlow, path), path);
      return text;
    }
    if (isEmpty(pair.value)) return checked(fillPair(text, pair, inFlow, rest[0]!, nest(rest.slice(1), value), step), path);
    if (!isMap(pair.value)) throw error.config(`${keys.slice(0, i + 1).join(".")} is not a mapping in ${path}: edit the file.`, { path, reason: "unsupported" });
    node = pair.value;
  }
  return text;
}

/** Puts another text in the place of the open value of a key at a line, at any depth. */
export function replaceYamlLeaf(text: string, name: string, line: number, value: string, path: string): string {
  const parsed = parseYaml(text, path);
  let result = text;
  const visit = (node: unknown, inFlow: boolean) => {
    if (isSeq(node)) for (const item of node.items) visit(item, inFlow || node.flow === true);
    if (!isMap(node)) return;
    for (const pair of pairsOf(node)) {
      const flow = inFlow || node.flow === true;
      if (keyText(pair) === name && parsed.line(pair.key.range[0]) === line && isScalar(pair.value)) result = replaceValue(text, pair, value, flow, path);
      else visit(pair.value, flow);
    }
  };
  visit(parsed.doc.contents, false);
  return checked(result, path);
}

const quoted = (value: string) => JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

/**
 * Writes a secret in the open text of an encrypted file: always a text, never
 * a number or a boolean, and out of the reach of the templates of Ansible,
 * which would evaluate a password with `{{`.
 */
export function setYamlSecret(text: string, name: string, value: string, path: string): string {
  const unsafe = /\{[{%#]/.test(value) ? "!unsafe " : "";
  return throughMark(text, name, path, (before) => (before.endsWith("!unsafe ") ? "" : unsafe) + quoted(value));
}

/** Writes a value with `!vault` under a key of a file of variables that has none yet, or an open one. */
export function setYamlInline(text: string, name: string, encrypted: string, path: string): string {
  return throughMark(text, name, path, (before, after) => {
    const alone = before.slice(before.lastIndexOf("\n") + 1) === `${name}: ` && /^[ \t]*(\r?\n|$)/.test(after);
    return alone ? `!vault |${indented(encrypted, "  ", eolOf(text))}` : `!vault ${JSON.stringify(encrypted)}`;
  });
}

const indented = (encrypted: string, indent: string, eol: string) => encrypted.trimEnd().split(/\r?\n/).map((l) => eol + indent + l).join("");

/** `setYaml` with a mark in the place of the value, which `write` then turns into text. */
function throughMark(text: string, name: string, path: string, write: (before: string, after: string) => string): string {
  let mark = "setupvibe_value_mark";
  while (text.includes(mark)) mark += "_";
  const marked = setYaml(text, [name], mark, path);
  const found = new RegExp(`(["']?)${mark}\\1`).exec(marked)!;
  const before = marked.slice(0, found.index);
  const after = marked.slice(found.index + found[0].length);
  return checked(before + write(before, after) + after, path);
}

/** Changes the encrypted text of the `!vault` values; `change` receives their order in the file and answers undefined to keep one. */
export function replaceInlineSecrets(text: string, path: string, change: (name: string, index: number) => string | undefined): string {
  const edits: Array<{ start: number; end: number; next: string }> = [];
  let index = 0;
  const visit = (node: unknown, name: string) => {
    if (isVault(node)) {
      const next = change(name, index++);
      if (next === undefined) return;
      const [start, end] = (node as ParsedNode).range;
      const old = text.slice(start, end);
      const block = /^[|>][^\r\n]*\r?\n/.exec(old);
      if (!block) return void edits.push({ start, end, next: JSON.stringify(next) });
      const indent = /^[ \t]*(?=\S)/m.exec(old.slice(block[0].length))![0];
      edits.push({ start, end, next: `|${block[0].trimEnd().slice(1)}${indented(next, indent, eolOf(text))}${/\s*$/.exec(old)![0]}` });
    } else if (isMap(node)) for (const p of pairsOf(node)) visit(p.value, keyText(p));
    else if (isSeq(node)) for (const item of node.items) visit(item, name);
  };
  visit(parseYaml(text, path).doc.contents, "");
  return checked(edits.reverse().reduce((t, e) => t.slice(0, e.start) + e.next + t.slice(e.end), text), path);
}

/** Takes a key and everything under it out of the text. The text stays the same when the key is not there. */
export function removeYaml(text: string, keys: string[], path: string): string {
  const { doc } = parseYaml(text, path);
  let map: unknown = doc.contents;
  for (const key of keys.slice(0, -1)) map = findPair(map, key)?.value;
  const pair = findPair(map, keys.at(-1)!);
  if (!pair) return text;
  const start = pair.key.range[0];
  const end = contentEnd(text, pair.value, pair.key);
  if ((map as AnyMap).flow) {
    const after = /^\s*,\s*/.exec(text.slice(end));
    if (after) return checked(text.slice(0, start) + text.slice(end + after[0].length), path);
    const before = /,\s*$/.exec(text.slice(0, start));
    return checked(text.slice(0, before ? before.index : start) + text.slice(end), path);
  }
  const from = lineStart(text, start);
  if (text.slice(from, start).trim()) throw error.config(`${keys.at(-1)} shares its line in ${path}: edit the file.`, { path, reason: "unsupported" });
  const newline = text.indexOf("\n", end);
  if (newline < 0) return checked(text.slice(0, from).replace(/\r?\n$/, ""), path);
  return checked(text.slice(0, from) + text.slice(newline + 1), path);
}
