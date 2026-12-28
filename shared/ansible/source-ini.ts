/**
 * Inventory files in INI (spec 0109): reading, and editing line by line. The
 * lines that are not part of the change stay byte by byte, and the file never
 * becomes YAML.
 */
import { error } from "../core/app/errors.ts";
import { expandRange, rawGroup, type RawInventory, type RawVariable } from "./source-yaml.ts";

type SectionKind = "hosts" | "vars" | "children";

interface Section {
  /** `ungrouped` for the lines before the first header. */
  group: string;
  kind: SectionKind;
  /** Index of the header line, -1 for the lines before the first one. */
  header: number;
  /** Index after its last line. */
  end: number;
}

interface Token {
  text: string;
  start: number;
  end: number;
}

const linesOf = (text: string) => text.split("\n");
const isContent = (line: string) => line.trim() !== "" && !/^\s*[#;]/.test(line);

function sectionsOf(lines: string[]): Section[] {
  const sections: Section[] = [{ group: "ungrouped", kind: "hosts", header: -1, end: lines.length }];
  lines.forEach((line, i) => {
    const header = /^\s*\[([^:\]]+)(?::(\w+))?\]/.exec(line);
    if (!header) return;
    sections.at(-1)!.end = i;
    sections.push({ group: header[1]!.trim(), kind: header[2] === "vars" ? "vars" : header[2] === "children" ? "children" : "hosts", header: i, end: lines.length });
  });
  return sections;
}

/** Words of a machine line, with quotes kept together, up to a comment. */
function tokensOf(line: string): Token[] {
  const tokens: Token[] = [];
  const word = /(?:[^\s"']|"(?:\\.|[^"\\])*"|'[^']*'|["'])+/g;
  for (let m = word.exec(line); m; m = word.exec(line)) {
    if (m[0].startsWith("#")) break;
    tokens.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  return tokens;
}

/** A value as Ansible reads it: a number, a boolean, or a text without its quotes. */
function literal(raw: string): unknown {
  const text = raw.trim();
  const quoted = /^"((?:\\.|[^"\\])*)"$/.exec(text)?.[1]?.replace(/\\(["\\])/g, "$1") ?? /^'([^']*)'$/.exec(text)?.[1];
  if (quoted !== undefined) return quoted;
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(text)) return Number(text);
  if (text === "True") return true;
  if (text === "False") return false;
  return text === "None" ? null : text;
}

/** Name of a machine line and the port written with it, as in `web-01:2222`. */
function hostName(token: string): { name: string; port: number | null } {
  const port = /^([^:]*(?:\[[^\]]*\][^:]*)*):(\d+)$/.exec(token);
  return port ? { name: port[1]!, port: Number(port[2]) } : { name: token, port: null };
}

const splitVariable = (token: string) => {
  const at = token.indexOf("=");
  return at > 0 ? { name: token.slice(0, at), raw: token.slice(at + 1) } : undefined;
};

export function readIniInventory(text: string): RawInventory {
  const inventory: RawInventory = { groups: new Map(), hosts: [] };
  const lines = linesOf(text);
  for (const section of sectionsOf(lines)) {
    if (section.header < 0 && !lines.slice(0, section.end).some(isContent)) continue;
    const group = rawGroup(inventory, section.group);
    for (let i = section.header + 1; i < section.end; i++) {
      const line = lines[i]!;
      if (!isContent(line)) continue;
      if (section.kind === "vars") {
        const entry = splitVariable(line.trim());
        if (entry) group.variables.push({ name: entry.name.trim(), value: literal(entry.raw), line: i + 1, encrypted: null });
        continue;
      }
      const [first, ...rest] = tokensOf(line);
      if (!first) continue;
      if (section.kind === "children") {
        group.children.push(first.text);
        rawGroup(inventory, first.text);
        continue;
      }
      const { name, port } = hostName(first.text);
      const variables: RawVariable[] = port === null ? [] : [{ name: "ansible_port", value: port, line: i + 1, encrypted: null }];
      for (const token of rest) {
        const entry = splitVariable(token.text);
        if (entry) variables.push({ name: entry.name, value: literal(entry.raw), line: i + 1, encrypted: null });
      }
      group.hosts.push(name);
      inventory.hosts.push({ name, variables });
    }
  }
  return inventory;
}

/* ----------------------------------------------------------------- Editing */

/** A value for a machine line, in quotes when a space or a sign would cut it. */
const wordValue = (raw: string) => (/^[\w.:/@%+,-]+$/.test(raw) ? raw : `"${raw.replace(/(["\\])/g, "\\$1")}"`);

const hostLine = (name: string, variables: Record<string, string>) => [name, ...Object.entries(variables).map(([k, v]) => `${k}=${wordValue(v)}`)].join(" ");

/** Runs an edit over the lines, keeping the line endings of the file. */
function edit(text: string, change: (lines: string[]) => void): string {
  const crlf = text.includes("\r\n");
  const lines = linesOf(crlf ? text.replaceAll("\r\n", "\n") : text);
  change(lines);
  const out = lines.join("\n");
  return crlf ? out.replaceAll("\n", "\r\n") : out;
}

/** Index where a new line of the section goes: after its last item, or after its header. */
function insertionPoint(lines: string[], section: Section): number {
  for (let i = section.end - 1; i > section.header; i--) if (isContent(lines[i]!)) return i + 1;
  if (section.header >= 0) return section.header + 1;
  let at = section.end;
  while (at > 0 && !lines[at - 1]!.trim()) at--;
  return at;
}

function appendSection(lines: string[], header: string, items: string[]): void {
  while (lines.length && !lines.at(-1)!.trim()) lines.pop();
  lines.push(...(lines.length ? [""] : []), `[${header}]`, ...items, "");
}

function addItem(lines: string[], group: string, kind: SectionKind, item: string): void {
  const section = sectionsOf(lines).find((s) => s.group === group && s.kind === kind);
  if (section) lines.splice(insertionPoint(lines, section), 0, item);
  else appendSection(lines, kind === "hosts" ? group : `${group}:${kind}`, [item]);
}

/** Indexes of the lines of a machine, in every group. */
function hostLines(lines: string[], host: string): number[] {
  return sectionsOf(lines).filter((s) => s.kind === "hosts").flatMap((s) => {
    const found: number[] = [];
    for (let i = s.header + 1; i < s.end; i++) if (isContent(lines[i]!) && hostName(tokensOf(lines[i]!)[0]?.text ?? "").name === host) found.push(i);
    return found;
  });
}

const variableToken = (line: string, name: string) => tokensOf(line).slice(1).findLast((t) => splitVariable(t.text)?.name === name);

/** Adds a machine to a group, or to none with `ungrouped`. */
export function addIniHost(text: string, group: string, host: string, variables: Record<string, string>): string {
  return edit(text, (lines) => addItem(lines, group, "hosts", hostLine(host, variables)));
}

/** Writes a variable on the line of a machine: where it is, or at the end of the first line that has variables. */
export function setIniHostVariable(text: string, host: string, name: string, value: string): string {
  return edit(text, (lines) => {
    const at = hostLines(lines, host);
    const existing = at.findLast((i) => variableToken(lines[i]!, name));
    if (existing !== undefined) {
      const line = lines[existing]!;
      const token = variableToken(line, name)!;
      lines[existing] = `${line.slice(0, token.start)}${name}=${wordValue(value)}${line.slice(token.end)}`;
      return;
    }
    const target = at.find((i) => tokensOf(lines[i]!).length > 1) ?? at[0];
    if (target === undefined) throw error.notFound(`No line of ${host} in the inventory.`, { host });
    const line = lines[target]!;
    const first = tokensOf(line)[0]!;
    if (name === "ansible_port" && hostName(first.text).port !== null) {
      lines[target] = `${line.slice(0, first.start)}${hostName(first.text).name}:${value}${line.slice(first.end)}`;
      return;
    }
    const end = tokensOf(line).at(-1)!.end;
    lines[target] = `${line.slice(0, end)} ${name}=${wordValue(value)}${line.slice(end)}`;
  });
}

export function removeIniHostVariable(text: string, host: string, name: string): string {
  return edit(text, (lines) => {
    for (const i of hostLines(lines, host)) {
      for (let token = variableToken(lines[i]!, name); token; token = variableToken(lines[i]!, name)) {
        lines[i] = lines[i]!.slice(0, token.start).trimEnd() + lines[i]!.slice(token.end);
      }
    }
  });
}

/** Takes a machine out of every group. */
export function removeIniHost(text: string, host: string): string {
  return edit(text, (lines) => { for (const i of hostLines(lines, host).reverse()) lines.splice(i, 1); });
}

/** Takes a machine out of one group. */
export function removeIniMember(text: string, group: string, host: string): string {
  return edit(text, (lines) => {
    const sections = sectionsOf(lines).filter((s) => s.kind === "hosts" && s.group === group);
    for (const i of hostLines(lines, host).reverse()) if (sections.some((s) => i > s.header && i < s.end)) lines.splice(i, 1);
  });
}

export function addIniGroup(text: string, group: string, parent: string | undefined): string {
  return edit(text, (lines) => {
    if (parent !== undefined && parent !== "all") addItem(lines, parent, "children", group);
    appendSection(lines, group, []);
  });
}

/** Takes out the sections of a group and its line in the parents. */
export function removeIniGroup(text: string, group: string): string {
  return edit(text, (lines) => {
    for (const section of sectionsOf(lines).reverse()) {
      if (section.kind === "children") {
        for (let i = section.end - 1; i > section.header; i--) if (isContent(lines[i]!) && tokensOf(lines[i]!)[0]?.text === group) lines.splice(i, 1);
      }
    }
    for (const section of sectionsOf(lines).reverse()) {
      if (section.header < 0 || section.group !== group) continue;
      // The comments after the last item belong to what comes next.
      let end = Math.max(section.header + 1, insertionPoint(lines, section));
      while (end < section.end && !lines[end]!.trim() && end < lines.length - 1) end++;
      lines.splice(section.header, end - section.header);
    }
  });
}

function groupVariableLine(lines: string[], group: string, name: string): number {
  for (const section of sectionsOf(lines).filter((s) => s.kind === "vars" && s.group === group)) {
    for (let i = section.end - 1; i > section.header; i--) if (isContent(lines[i]!) && splitVariable(lines[i]!.trim())?.name.trim() === name) return i;
  }
  return -1;
}

/** Changes a variable that is already in `[group:vars]`. */
export function setIniGroupVariable(text: string, group: string, name: string, value: string): string {
  return edit(text, (lines) => {
    const i = groupVariableLine(lines, group, name);
    if (i >= 0) lines[i] = lines[i]!.replace(/^(\s*[^=]+?\s*=\s*).*$/, (_all, head: string) => head + value);
  });
}

export function removeIniGroupVariable(text: string, group: string, name: string): string {
  return edit(text, (lines) => {
    const i = groupVariableLine(lines, group, name);
    if (i >= 0) lines.splice(i, 1);
  });
}

/** True when the machine is only part of a range, which has no line of its own to edit. */
export function isRange(name: string): boolean {
  return expandRange(name).length !== 1 || expandRange(name)[0] !== name;
}
