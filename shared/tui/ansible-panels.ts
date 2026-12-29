/**
 * What the Ansible screen says (spec 0109, FR-011): the lines of the list of
 * projects, of the first four parts of a project, of a plan and of a result, in the
 * language of the TUI. Every state has a symbol, a color and a word. No value
 * of a secret gets here: the reads bring the mask in its place.
 */
import type { DoctorCheck, HostCheck, HostFacts } from "../ansible/connect.ts";
import type { InventoryVariable } from "../ansible/inventory.ts";
import type { KeyRow } from "../ansible/keys.ts";
import type { SecretRow } from "../ansible/secrets.ts";
import type { Finding } from "../ansible/scan.ts";
import { formatBytes } from "../tailscale/status.ts";
import { commandText, keyNeed, keyOf, shortPath, type Failure, type FlatGroup, type KeyNeed, type MachinesRead, type ProjectView, type SecretsRead } from "./ansible-data.ts";
import { scopeText, type At, type Job } from "./ansible-forms.ts";
import { BLANK, cut, cutStart, field, line, pad, paragraph, span, type Line, type Span, type Tone } from "./ansible-lines.ts";
import { adhocPlanLines, executionResultLines, isAdhocPlanData, isExecutionDoneData, isPlaybookPlanData, isSyntaxResultData, playbookPlanLines, syntaxResultLines } from "./ansible-run.ts";
import { hasText, tr, type TextKey } from "./i18n.ts";
import { clean } from "./virtual-details.ts";

export const PARTS = ["machines", "secrets", "keys", "doctor", "playbooks", "history", "galaxy", "modules", "lint", "templates"] as const;
export type Part = (typeof PARTS)[number];

/** A list and what explains the chosen item, side by side or one inside the other. */
export interface PartView {
  /** What comes before the list. */
  head: Line[];
  list: Line[];
  detail: (item: string, width: number) => Line[];
}

const heading = (text: string, count?: number): Line => line(span(text, "accent", true), ...(count === undefined ? [] : [span(` · ${count}`, "dim")]));
const state = (symbol: string, word: string, tone: Tone): Span[] => [span(`${symbol} ${word}`, tone)];
export const itemsOf = (lines: readonly Line[]): string[] => [...new Set(lines.flatMap((one) => (one.item === undefined ? [] : [one.item])))];
const matches = (filter: string, ...texts: string[]) => !filter || texts.join("\n").toLowerCase().includes(filter.toLowerCase());
const none = (filter: string): Line => line(span(filter ? tr("ans.t.noMatch") : tr("ans.t.empty"), "dim"));

/* -------------------------------------------------------------------- Keys */

const NEEDS: Record<KeyNeed, readonly [symbol: string, tone: Tone]> = { none: ["✓", "ok"], new: ["○", "warn"], missing: ["!", "warn"], wrong: ["✗", "error"], pending: ["!", "warn"] };
/** State of the key of an environment, as symbol, word and tone. */
export function keyState(row: KeyRow | undefined): { symbol: string; word: string; tone: Tone } {
  const need = keyNeed(row);
  const [symbol, tone] = NEEDS[need];
  return { symbol, tone, word: tr(need === "none" ? (row?.state === "ok" ? "ans.t.key.ok" : "ans.t.key.ready") : `ans.t.key.${need}`) };
}
/** The worst key of a project speaks for it. */
export function projectState(view: ProjectView): { symbol: string; word: string; tone: Tone } {
  if (!view.exists) return { symbol: "✗", word: tr("ans.t.gone"), tone: "error" };
  if (view.failure) return { symbol: "✗", word: tr("ans.t.failed"), tone: "error" };
  if (!view.environments.length) return { symbol: "!", word: tr("ans.t.noEnvironment"), tone: "warn" };
  const worst = (["wrong", "pending", "missing", "new"] as const).map((need) => view.keys.find((row) => keyNeed(row) === need)).find(Boolean);
  // With one environment ready, a new one without a key is not a problem of the project.
  return keyState(worst && keyNeed(worst) === "new" ? (view.keys.find((row) => row.state === "ok") ?? worst) : (worst ?? view.keys.find((row) => row.state === "ok") ?? view.keys[0]));
}

export function projectLines(views: readonly ProjectView[], filter: string, width: number): Line[] {
  const shown = views.filter(({ project, environments }) => matches(filter, project.name, project.path, ...environments.map((one) => one.name)));
  if (!shown.length) return [none(filter)];
  return shown.flatMap((view): Line[] => {
    const { project, environments } = view;
    const look = projectState(view);
    const word = `${look.symbol} ${look.word}`;
    const names = environments.map((one) => one.name).join(", ");
    const path = shortPath(project.path);
    // In a narrow list the environments take a line of their own.
    const together = path.length + names.length + 3 <= width;
    return [
      { item: project.name, spans: [span(cut(project.name, Math.max(8, width - word.length - 1)), "strong", true)], right: [span(word, look.tone)] },
      { item: project.name, spans: [span(cutStart(path, together ? width - names.length - 3 : width), "dim"), ...(together && names ? [span(` · ${names}`, "dim")] : [])] },
      ...(together || !names ? [] : [{ item: project.name, spans: [span(names, "dim")] }]),
      BLANK,
    ];
  });
}

/** The line of an environment that has no working key, with the way out. */
export function needLines(row: KeyRow | undefined, width: number): Line[] {
  const need = keyNeed(row);
  if (need === "none") return [];
  return [...paragraph(`${NEEDS[need][0]} ${tr(`ans.t.need.${need}`)}`, width, NEEDS[need][1]), BLANK];
}

export function keysPart(view: ProjectView, width: number): PartView {
  const list = view.environments.map(({ name }): Line => {
    const row = keyOf(view, name);
    const look = keyState(row);
    return { item: `env:${name}`, spans: [span(cut(name, width - 30), "strong", true)], right: state(look.symbol, look.word, look.tone) };
  });
  return {
    head: [...paragraph(tr("ans.t.keysIntro"), width, "dim"), BLANK], list,
    detail: (item, room) => {
      const row = keyOf(view, item.slice(4));
      if (!row) return [];
      return [
        ...needLines(row, room),
        ...field(tr("ans.t.l.encrypted"), String(row.encryptedFiles), room),
        ...(row.locked.length ? field(tr("ans.t.l.locked"), row.locked.join(", "), room, "error") : []),
        ...field(tr("ans.t.l.copy"), row.exportedAt ? row.exportedAt.slice(0, 10) : tr(row.stored ? "ans.t.neverExported" : "ans.t.none1"), room, row.stored && !row.exportedAt ? "warn" : "text"),
        ...(row.stored && !row.exportedAt ? [BLANK, ...paragraph(`! ${tr("ans.t.noCopy")}`, room, "warn")] : []),
      ];
    },
  };
}

/* ---------------------------------------------------------------- Machines */

export type Check = "testing" | (HostCheck & { solution?: string | null });
export interface MachinesMore { checks: ReadonlyMap<string, Check>; facts: ReadonlyMap<string, HostFacts | "reading">; /** Lines of the project that turn the SSH identity check off. */ identity: readonly string[]; /** Folders of the environment, which the origin of a variable leaves out. */ sources: readonly string[]; filter: string }

function checkState(check: Check | undefined): Span[] {
  if (!check) return [];
  if (check === "testing") return state("…", tr("ans.t.c.testing"), "warn");
  const time = check.durationMs === null ? "" : ` · ${(check.durationMs / 1000).toFixed(1)} s`;
  return check.status === "reached" ? [span(`✓ ${tr("ans.t.c.reached")}`, "ok"), span(time, "dim")] : state("✗", tr(`ans.t.c.${check.status}`), "error");
}

function variableLines(variables: readonly InventoryVariable[], sources: readonly string[], width: number): Line[] {
  if (!variables.length) return paragraph(tr("ans.t.noVariables"), width, "dim");
  const name = Math.min(Math.floor(width * 0.34), Math.max(12, ...variables.map((one) => one.name.length)) + 2);
  return variables.map((one): Line => {
    const folder = sources.find((source) => one.file?.startsWith(`${source}/`));
    const from = one.file ? cutStart(`${folder ? one.file.slice(folder.length + 1) : one.file}${one.line ? `:${one.line}` : ""}`, Math.floor(width * 0.42)) : "";
    const value = one.secret ? tr("ans.t.secretMark") : clean(typeof one.value === "string" ? one.value : JSON.stringify(one.value) ?? "").replace(/\s+/g, " ");
    return { spans: [span(pad(one.name, name), "dim"), span(value || "-", one.secret ? "warn" : "text")], right: [span(from, "dim")] };
  });
}

function factLines(facts: HostFacts | "reading" | undefined, width: number): Line[] {
  if (!facts) return [];
  if (facts === "reading") return [line(span(`… ${tr("ans.t.i.reading")}`, "warn")), BLANK];
  const row = (label: TextKey, value: string | null | undefined) => (value ? field(tr(label), clean(value), width) : []);
  return [
    heading(tr("ans.t.i.title")),
    ...row("ans.t.i.system", [facts.system, facts.version].filter(Boolean).join(" ")),
    ...row("ans.t.i.kernel", [facts.kernel, facts.architecture].filter(Boolean).join(" ")),
    ...row("ans.t.i.processor", [facts.processor, facts.cores === null ? "" : tr("ans.t.i.cores", { n: facts.cores })].filter(Boolean).join(" · ")),
    ...row("ans.t.i.memory", facts.memoryBytes === null ? "" : tr("ans.t.i.free", { free: facts.memoryFreeBytes === null ? "-" : formatBytes(facts.memoryFreeBytes), total: formatBytes(facts.memoryBytes) })),
    ...facts.disks.flatMap((disk) => field(tr("ans.t.i.disk", { mount: disk.mount }), tr("ans.t.i.free", { free: formatBytes(disk.freeBytes), total: formatBytes(disk.sizeBytes) }), width)),
    ...row("ans.t.i.addresses", facts.addresses.join(", ")),
    ...row("ans.t.i.python", facts.python),
    BLANK,
  ];
}

function checkLines(check: Check | undefined, width: number): Line[] {
  if (!check || check === "testing" || check.status === "reached") return [];
  const command = check.reason === "identity-changed" ? /ssh-keygen -R (?:"[^"]+"|\S+)/.exec(check.solution ?? "")?.[0] : undefined;
  return [
    ...paragraph(`✗ ${tr(check.reason ? `ans.t.c.${check.reason}` : "ans.t.c.module")}`, width, "error"),
    ...(command ? paragraph(command, width, "accent", 2) : []),
    ...(check.message ? paragraph(cut(clean(check.message), width * 2), width, "dim", 2) : []),
    BLANK,
  ];
}

/** The item of a machine has the group it is under, since one machine may be in many. */
export const machineOf = (item: string | undefined) => (item?.startsWith("host:") ? item.slice(item.indexOf("/") + 1) : undefined);
export const groupOf = (item: string | undefined) => (item?.startsWith("group:") ? item.slice(6) : item?.startsWith("host:") ? item.slice(5, item.indexOf("/")) : undefined);

export function machinesPart(read: MachinesRead, { checks, facts, identity, sources, filter }: MachinesMore, width: number): PartView {
  const { inventory, groups, hosts } = read;
  const address = (name: string) => {
    const host = hosts.find((one) => one.name === name)!;
    return [host.address === name ? "" : host.address, host.user, host.port].filter((one) => one !== null && one !== undefined && one !== "").map((one) => (one === "(secret)" ? tr("ans.t.secretMark") : clean(String(one)))).join(" · ");
  };
  const wide = Math.min(Math.floor(width * 0.45), Math.max(10, ...hosts.map((one) => one.name.length)) + 2);
  const hostLine = (group: FlatGroup, name: string): Line => ({
    item: `host:${group.name}/${name}`,
    spans: [span("  ".repeat(group.depth + 1)), span(pad(name, wide), "strong", true), span(address(name), "dim")],
    right: checkState(checks.get(name)),
  });
  const list: Line[] = filter ? [] : [{ item: "group:all", spans: [span(tr("ans.t.scope.all"), "strong", true), span(` · ${hosts.length}`, "dim")] }];
  for (const group of groups) {
    const inside = group.hosts.filter((name) => matches(filter, name, address(name)));
    if (filter && !inside.length && !matches(filter, group.name)) continue;
    list.push({ item: `group:${group.name}`, spans: [span("  ".repeat(group.depth)), span(group.name === "ungrouped" ? tr("ans.t.ungrouped") : group.name, "accent", true), span(` · ${group.total}`, "dim")] });
    list.push(...inside.map((name) => hostLine(group, name)));
  }
  if (!list.length) list.push(none(filter));
  const answered = hosts.map((one) => checks.get(one.name)).filter((one) => one !== undefined && one !== "testing");
  const reached = answered.filter((one) => one.status === "reached").length;
  return {
    head: [
      ...(inventory.complete ? [] : [...paragraph(`! ${tr("ans.t.incomplete")}`, width, "warn"), BLANK]),
      ...inventory.warnings.flatMap((one) => paragraph(`! ${clean(one)}`, width, "warn")),
      ...(identity.length ? [...paragraph(`! ${tr("ans.t.c.identityOff", { place: identity.join(", ") })}`, width, "warn"), BLANK] : []),
      ...(answered.length ? [line(span(tr("ans.t.c.count", { n: reached, total: answered.length }), reached === answered.length ? "ok" : "warn")), BLANK] : []),
      ...(hosts.length ? [] : [...paragraph(`○ ${tr("ans.t.noHosts")}`, width, "strong"), ...paragraph(tr("ans.t.noHostsBody"), width, "dim"), BLANK]),
    ],
    list,
    detail: (item, room) => {
      const host = hosts.find((one) => one.name === machineOf(item));
      if (host) {
        return [
          ...checkLines(checks.get(host.name), room),
          // A name that the list had to cut is whole here.
          ...(host.name.length >= wide ? field(tr("ans.t.f.name"), host.name, room) : []),
          ...field(tr("ans.t.l.address"), clean(String(host.address === "(secret)" ? tr("ans.t.secretMark") : host.address)), room),
          ...field(tr("ans.t.l.groups"), host.groups.join(", ") || tr("ans.t.ungrouped"), room),
          ...(host.readOnly ? paragraph(`! ${tr("ans.t.readOnly")}`, room, "warn") : []),
          BLANK,
          ...factLines(facts.get(host.name), room),
          heading(tr("ans.t.variables"), host.variables.length), ...variableLines(host.variables, sources, room),
        ];
      }
      const group = groups.find((one) => one.name === groupOf(item));
      const variables = item === "group:all" ? read.everywhere : (group?.variables ?? []);
      return [heading(tr("ans.t.variables"), variables.length), ...variableLines(variables, sources, room)];
    },
  };
}

/* ----------------------------------------------------------------- Secrets */

export const secretItem = (row: SecretRow) => `secret:${row.scope ? `${row.scope.kind}:${row.scope.name}` : "-"}/${row.name}`;
export const findingItem = (one: Finding) => `open:${one.file}:${one.line}`;
const count = (n: number, one: TextKey, many: TextKey) => (n === 1 ? tr(one) : tr(many, { n }));

export function secretsPart(read: SecretsRead, at: At, row: KeyRow | undefined, filter: string, width: number): PartView {
  const secrets = read.secrets.filter((one) => matches(filter, one.name, one.variable, one.file ?? "", scopeText(one.scope)));
  const findings = read.findings.filter((one) => matches(filter, one.name ?? "", one.file));
  const missing = read.secrets.filter((one) => one.missingIn.length).length;
  const wide = Math.min(Math.floor(width * 0.5), Math.max(12, ...secrets.map((one) => one.name.length), ...findings.map((one) => one.name?.length ?? 0)) + 2);
  const list: Line[] = [
    ...secrets.map((one): Line => ({
      item: secretItem(one), spans: [span(pad(one.name, wide), "strong", true), span(scopeText(one.scope), "dim")],
      right: !one.opened ? state("✗", tr("ans.t.s.closed"), "error") : one.missingIn.length ? state("!", tr("ans.t.s.missing"), "warn") : state("✓", tr("ans.t.s.encrypted"), "ok"),
    })),
    ...(findings.length ? [...(secrets.length ? [BLANK] : []), heading(tr("ans.t.s.openTitle"), findings.length)] : []),
    ...findings.map((one): Line => ({
      item: findingItem(one), spans: [span(pad(one.name ?? tr("ans.t.s.unnamed"), wide), "strong", true), span(cutStart(`${one.file}:${one.line}`, Math.max(10, width - wide - 12)), "dim")],
      right: state("!", tr("ans.t.s.open"), "warn"),
    })),
  ];
  return {
    head: [
      line(span(count(read.secrets.length, "ans.t.s.one", "ans.t.s.many"), "strong", true), span(` · ${tr("ans.t.s.missingCount", { n: missing })}`, missing ? "warn" : "dim"), span(` · ${count(read.findings.length, "ans.t.s.openOne", "ans.t.s.openMany")}`, read.findings.length ? "warn" : "ok")),
      BLANK,
      ...needLines(row, width),
      ...read.warnings.flatMap((one) => paragraph(`! ${clean(one)}`, width, "warn")),
      ...(read.secrets.length || filter ? [] : [...paragraph(`○ ${tr("ans.t.s.none")}`, width, "strong"), ...paragraph(tr("ans.t.s.noneBody"), width, "dim"), BLANK]),
    ],
    list: list.length || !filter ? list : [none(filter)],
    detail: (item, room) => {
      const secret = read.secrets.find((one) => secretItem(one) === item);
      if (secret && !secret.opened) return [...field(tr("ans.t.l.file"), secret.file ?? "-", room), ...paragraph(tr("ans.t.s.closedHelp"), room, "dim")];
      if (secret) {
        const show = commandText({ path: ["secret", "show"], args: [secret.name], options: { reveal: true, project: at.project, env: at.environment, ...(secret.scope && secret.scope.name !== "all" ? { [secret.scope.kind]: secret.scope.name } : {}) } });
        return [
          ...field(tr("ans.t.l.variable"), secret.variable, room),
          ...field(tr("ans.t.l.file"), secret.file ?? "-", room),
          ...field(tr("ans.t.l.usedIn"), secret.usedIn.map((use) => `${use.file}:${use.line}`).join(", ") || tr("ans.t.s.noUse"), room, secret.usedIn.length ? "text" : "dim"),
          ...field(tr("ans.t.l.missingIn"), secret.missingIn.join(", ") || tr("ans.t.s.nowhere"), room, secret.missingIn.length ? "warn" : "dim"),
          ...(secret.unknownIn.length ? field(tr("ans.t.l.unknownIn"), secret.unknownIn.join(", "), room, "warn") : []),
          BLANK, ...paragraph(tr("ans.t.s.show"), room, "dim"), ...paragraph(show, room, "accent"),
        ];
      }
      const finding = read.findings.find((one) => findingItem(one) === item);
      if (!finding) return [];
      return [
        ...field(tr("ans.t.l.why"), tr(`ans.t.o.${finding.reason}`), room),
        ...field(tr("ans.t.l.file"), `${finding.file}:${finding.line}`, room),
        ...(finding.inGit ? paragraph(`! ${tr("ans.t.d.inGit")}`, room, "warn") : []),
        ...paragraph(tr(finding.fix && finding.name ? "ans.t.o.protect" : "ans.t.o.byHand"), room, "dim"),
      ];
    },
  };
}

/* --------------------------------------------------------------- Diagnosis */

const MARKS = { ok: ["✓", "ok"], warn: ["!", "warn"], fail: ["✗", "error"] } as const;
/** Environment whose key a check asks for. */
export const keyCheck = ({ id, status }: Pick<DoctorCheck, "id" | "status">) => (id.startsWith("key:") && status !== "ok" ? id.slice(4) : undefined);

/** A check in the language of the screen. One that is not known keeps the words it came with. */
export function checkText({ id, status, message, solution }: DoctorCheck): { title: string; fix?: string } {
  const [kind, name] = id.includes(":") ? [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)] : [id, ""];
  const text = (key: string) => (hasText(`ans.t.dc.${key}`) ? tr(`ans.t.dc.${key}` as TextKey, { name }) : undefined);
  const variant = kind === "config" && status !== "ok" ? (message.includes("host_key_checking") ? "identity" : "warn")
    : kind === "key" && status === "warn" ? (solution?.includes(" key export ") ? "copy" : "external") : status;
  const title = text(`${kind}.${variant}`) ?? text(kind);
  if (!title) return { title: clean(message), ...(solution ? { fix: clean(solution) } : {}) };
  const fix = status === "ok" ? undefined : (text(`${kind}.${variant}Fix`) ?? text(`${kind}.fix`));
  return { title, ...(fix ? { fix } : {}) };
}

export function doctorPart(checks: readonly DoctorCheck[], width: number): PartView {
  const problems = checks.filter((one) => one.status !== "ok").length;
  return {
    head: [line(span(problems ? tr("ans.t.dc.problems", { n: problems }) : `✓ ${tr("ans.t.dc.allOk")}`, problems ? "warn" : "ok", true)), BLANK],
    list: checks.map((one): Line => {
      const [symbol, tone] = MARKS[one.status];
      return { item: one.id, spans: [span(cut(checkText(one).title, width - 14), "strong")], right: state(symbol, tr(`ans.t.dc.s.${one.status}`), tone) };
    }),
    detail: (item, room) => {
      const check = checks.find((one) => one.id === item);
      if (!check) return [];
      const { fix } = checkText(check);
      const command = keyCheck(check) ? undefined : /(?:^|: )((?:setupvibe|sudo|ansible-galaxy|ssh-keygen) .+)$/.exec(check.solution ?? "")?.[1];
      return [
        ...(fix ? paragraph(fix, room, "text") : []),
        ...(command ? [...paragraph(tr("ans.t.dc.run"), room, "dim"), ...paragraph(command, room, "accent")] : []),
        ...(check.status === "ok" ? [] : paragraph(clean(check.message), room, "dim")),
        ...(keyCheck(check) ? paragraph(tr("ans.t.dc.openKeys", { name: keyCheck(check)! }), room, "accent") : []),
      ];
    },
  };
}

/* ------------------------------------------------------- Plans and results */

interface PlanFile { path: string; action: string; diff?: string; content?: string; encrypted?: boolean }
interface PlanData { unchanged?: boolean; files?: Array<PlanFile | string>; notes?: string[]; changed?: boolean; encryptedFiles?: number; skipped?: string[]; resumes?: boolean; from?: { project: string; environment: string }; keysKept?: string[]; warning?: string | null; backup?: string | null; path?: string }

const NOTES: ReadonlyArray<readonly [RegExp, TextKey]> = [
  [/^(\S+) stays: delete it if nothing else uses it\.$/, "ans.t.m.stays"],
  [/^This value is already in the history of Git/, "ans.t.d.inGit"],
  [/^A random value of (\d+) characters/, "ans.t.m.random"],
  [/which was never exported\. Export it before/, "ans.t.d.neverCopied"],
  [/^This key was exported from (.+)\.$/, "ans.t.m.from"],
  [/^(\S+) is in open text: the whole file becomes encrypted\.$/, "ans.t.m.whole"],
];
/** A note of a command in the language of the screen, or as it came. */
export function noteText(note: string): string {
  for (const [pattern, key] of NOTES) {
    const found = pattern.exec(note);
    if (found) return tr(key, { a: found[1] ?? "" });
  }
  return clean(note);
}

/** True when there is nothing to write. */
export const isNoop = (job: Job, data: unknown): boolean => {
  const { files, changed, unchanged } = (data ?? {}) as PlanData;
  return changed === false || unchanged === true || (["host", "group", "var"].includes(job.request.path[0]!) && files?.length === 0);
};

function diffLines(diff: string, width: number): Line[] {
  return clean(diff).split("\n").filter((row, i, all) => !(row === "" && i === all.length - 1) && !/^(---|\+\+\+) /.test(row)).map((row) => {
    const tone: Tone = row.startsWith("+") ? "ok" : row.startsWith("-") ? "error" : row.startsWith("@@") ? "accent" : "dim";
    return line(span(row.startsWith("@@") ? "┄" : row.slice(0, 1) || " ", tone), " ", span(cut(row.startsWith("@@") ? row.replace(/^@@ | @@.*$/g, "") : row.slice(1), width - 2), tone));
  });
}

/** Each file of a plan, with what is done to it and the difference. */
export function fileLines(files: PlanData["files"], width: number): Line[] {
  return (files ?? []).flatMap((one): Line[] => {
    if (typeof one === "string") return [line(span("~ ", "warn"), span(cutStart(one, width - 2)))];
    const action = hasText(`ans.t.file.${one.action}`) ? tr(`ans.t.file.${one.action}` as TextKey) : one.action;
    return [
      { spans: [span(cutStart(one.path, width - 24), "strong", true)], right: [span(one.encrypted ? `${action} · ${tr("ans.t.file.encrypted")}` : action, one.action === "delete" ? "error" : one.action === "create" ? "ok" : "warn")] },
      ...diffLines(one.diff ?? (one.content ?? "").replace(/^(?=[\s\S])/gm, "+"), width),
      BLANK,
    ];
  });
}

export function planLines(job: Job, data: unknown, width: number): Line[] {
  if (isPlaybookPlanData(data)) return playbookPlanLines(job, data.plan, width);
  if (isAdhocPlanData(data)) return adhocPlanLines(job, data.plan, width);
  const plan = (data ?? {}) as PlanData;
  if (isNoop(job, data)) return [...paragraph(`✓ ${tr("ans.t.nothing")}`, width, "ok"), BLANK, ...paragraph(tr("ans.t.back"), width, "dim")];
  const warnings = [...new Set([...(job.warnings ?? []), ...(plan.notes ?? []).map(noteText), ...(plan.skipped?.length ? [tr("ans.t.m.skipped", { names: plan.skipped.join(", ") })] : [])])];
  const about = [
    ...(plan.resumes ? paragraph(tr("ans.t.m.resumes"), width) : []),
    ...job.body.flatMap((one) => paragraph(one, width)),
    ...(plan.encryptedFiles && ["set", "import"].includes(job.request.path[1]!) ? paragraph(tr("ans.t.m.opens", { n: plan.encryptedFiles }), width) : []),
    ...(plan.keysKept?.length ? paragraph(tr("ans.t.m.keysKept", { names: plan.keysKept.join(", ") }), width) : []),
    ...(plan.path ? field(tr("ans.t.l.file"), shortPath(plan.path), width) : []),
    ...warnings.flatMap((one) => paragraph(`! ${one}`, width, "warn")),
  ];
  return [
    ...paragraph(`${tr("ans.t.planHead")} ${tr("ans.t.planHint", { key: job.key })}`, width, "warn"),
    BLANK,
    ...(about.length ? [...about, BLANK] : []),
    ...fileLines(plan.files, width),
    ...paragraph(tr("ans.t.runs"), width, "dim"), ...paragraph(commandText(job.request), width, "accent"),
  ];
}

export function resultLines(job: Job, data: unknown, width: number): Line[] {
  if (isExecutionDoneData(data)) return executionResultLines(data, width);
  if (isSyntaxResultData(data)) return syntaxResultLines(data, width);
  const result = (data ?? {}) as PlanData;
  return [
    ...paragraph(`✓ ${job.done}`, width, "ok"),
    ...(result.path ? field(tr("ans.t.l.file"), shortPath(result.path), width) : []),
    ...(result.backup ? paragraph(tr("ans.t.m.backup", { path: shortPath(result.backup) }), width) : []),
    ...(result.warning ? paragraph(`! ${clean(result.warning)}`, width, "warn") : []),
    ...(result.notes ?? []).filter((one) => !/never exported/.test(one)).flatMap((one) => paragraph(`! ${noteText(one)}`, width, "warn")),
    ...(job.copyOf ? [BLANK, ...paragraph(`! ${tr("ans.t.keepCopy")}`, width, "warn"), ...paragraph(tr("ans.t.keepCopyKey"), width, "accent")] : []),
    BLANK, ...paragraph(tr("ans.t.back"), width, "dim"),
  ];
}

/** Why something did not happen and the way out. */
export function failureLines(failure: Failure, width: number, hint?: string): Line[] {
  if (failure.kind === "missing") {
    const lint = failure.program === "ansible-lint";
    return [...paragraph(`✗ ${tr(lint ? "ans.t.li.missing" : "ans.t.missing")}`, width, "error"), BLANK, ...paragraph(tr(lint ? "ans.t.li.missingBody" : "ans.t.missingBody"), width), ...paragraph(failure.install ?? "", width, "accent"), ...(hint ? [BLANK, ...paragraph(hint, width, "dim")] : [])];
  }
  const key = `ans.t.e.${failure.kind}`;
  return [
    ...paragraph(`✗ ${hasText(key) ? tr(key) : tr("ans.t.failed")}`, width, "error"),
    ...(hasText(key) && ["changed", "wrong-phrase", "short-phrase", "folder-gone", "cancelled", "interrupted"].includes(failure.kind) ? [] : [BLANK, ...paragraph(failure.message, width, hasText(key) ? "dim" : "text")]),
    ...(failure.added?.length ? [BLANK, ...paragraph(tr("ans.t.g.before", { names: failure.added.join(", ") }), width)] : []),
    ...(failure.missing?.length ? [BLANK, ...paragraph(tr("ans.t.g.stillMissing", { names: failure.missing.join(", ") }), width)] : []),
    ...(hint ? [BLANK, ...paragraph(hint, width, "dim")] : []),
  ];
}
