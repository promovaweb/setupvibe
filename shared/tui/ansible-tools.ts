/**
 * Galaxy, modules, check and templates in the Ansible screen (spec 0113,
 * FR-011): the lines of the four parts, of their plans and of their results,
 * in the language of the TUI. They come from the answers of the registered
 * commands, which already have the secrets masked. Nothing here draws or runs.
 */
import type { FileChange } from "../ansible/files.ts";
import type { GalaxyItem, GalaxyList, GalaxyOutcome, GalaxyPlan, GalaxyPlanItem, GalaxyRemovalPlan } from "../ansible/galaxy.ts";
import type { LintFixOutcome, LintFixPlan, LintReport, LintResult, LintSeverity } from "../ansible/lint.ts";
import { docText, type DocPart, type ModuleDetail, type ModuleOption, type ModulePage } from "../ansible/modules.ts";
import type { TemplateDetail, TemplatePlan, TemplateSummary } from "../ansible/templates.ts";
import type { Localized } from "../inventory.ts";
import { commandText, shortPath, type Failure } from "./ansible-data.ts";
import type { Job } from "./ansible-forms.ts";
import { BLANK, cut, cutStart, field, line, pad, paragraph, span, type Line, type Span, type Tone } from "./ansible-lines.ts";
import { failureLines, fileLines, type PartView } from "./ansible-panels.ts";
import { hasText, tr, tuiLanguage, type TextKey } from "./i18n.ts";
import { clean } from "./virtual-details.ts";

/** What was read of one item: a module or a template. */
export interface Detail<T> { loading: boolean; data?: T; failure?: Failure }

/** A text of a template, in the language of the TUI. */
export const local = (text: Localized): string => text[tuiLanguage()];
const heading = (text: string, count?: number): Line => line(span(text, "accent", true), ...(count === undefined ? [] : [span(` · ${count}`, "dim")]));
const matches = (filter: string, ...texts: string[]) => !filter || texts.join("\n").toLowerCase().includes(filter.toLowerCase());
const nothing = (filter: string): Line => line(span(tr(filter ? "ans.t.noMatch" : "ans.t.empty"), "dim"));
const warned = (texts: readonly string[], width: number) => texts.flatMap((one) => paragraph(`! ${clean(one)}`, width, "warn"));
/** What a detail that is being read, or failed, says in the place of its content. */
const waiting = <T>(detail: Detail<T> | undefined, width: number, ask: TextKey): Line[] | undefined => {
  if (detail?.failure) return failureLines(detail.failure, width);
  if (detail?.data) return undefined;
  return detail?.loading ? [line(span(tr("ans.t.reading"), "warn"))] : paragraph(tr(ask), width, "accent");
};

/* ------------------------------------------------------------------ Galaxy */

export const galaxyItem = (one: Pick<GalaxyItem, "kind" | "name" | "folder">) => `galaxy:${one.kind}:${one.folder}:${one.name}`;
const allOf = (list: GalaxyList) => [...list.collections, ...list.roles];
export const findGalaxy = (list: GalaxyList, item: string | undefined) => allOf(list).find((one) => galaxyItem(one) === item);
export const asksGalaxy = (list: GalaxyList) => allOf(list).some((one) => one.requested);
/** The person can delete it: it is on the disk and nothing locks it. */
export const removable = (one: GalaxyItem | undefined): one is GalaxyItem => one !== undefined && one.path !== null && one.locked === null;

const kindText = (kind: GalaxyItem["kind"]) => tr(`ans.t.g.kind.${kind}`);
const nameOf = ({ name, version }: { name: string; version: string | null }) => `${name}${version && version !== "*" ? ` ${version}` : ""}`;

function galaxyState(one: GalaxyItem): Span {
  if (one.missing) return span(`✗ ${tr("ans.t.g.s.missing")}`, "error");
  if (one.missing === null) return span(`? ${tr("ans.t.g.s.unknown")}`, "warn");
  if (!one.used) return span(`○ ${tr("ans.t.g.s.unused")}`, "dim");
  if (one.requested) return span(`✓ ${tr("ans.t.g.s.asked")}`, "ok");
  if (one.locked === "own-code") return span(`· ${tr("ans.t.g.s.own")}`, "dim");
  return span(`· ${tr(one.locked === "system" ? "ans.t.g.s.system" : "ans.t.g.s.extra")}`, "dim");
}

const GALAXY_WARNING = /^Ansible did not list the installed collections\.$/;

export function galaxyPart(list: GalaxyList, filter: string, width: number): PartView {
  const all = allOf(list);
  const shown = all.filter((one) => matches(filter, one.name, kindText(one.kind), one.origin.address ?? ""));
  const lacks = (one: GalaxyItem) => one.missing !== false;
  const groups: Array<[TextKey, GalaxyItem[]]> = [
    ["ans.t.g.group.missing", shown.filter(lacks)],
    ["ans.t.g.group.asked", shown.filter((one) => !lacks(one) && one.requested)],
    ["ans.t.g.group.others", shown.filter((one) => !lacks(one) && !one.requested && one.locked !== "system")],
    ["ans.t.g.group.system", shown.filter((one) => !lacks(one) && !one.requested && one.locked === "system")],
  ];
  const missing = all.filter((one) => one.missing).length;
  const asked = all.filter((one) => one.requested).length;
  const wide = Math.min(Math.floor(width * 0.5), Math.max(14, ...shown.map((one) => one.name.length)) + 2);
  const rows = groups.filter(([, items]) => items.length).flatMap(([title, items], i): Line[] => [
    ...(i ? [BLANK] : []), heading(tr(title), items.length),
    ...items.map((one): Line => ({ item: galaxyItem(one), spans: [span(pad(one.name, wide), "strong", true), span(one.version && one.version !== "*" ? one.version : kindText(one.kind), "dim")], right: [galaxyState(one)] })),
  ]);
  return {
    head: [
      ...(!asked ? [...paragraph(`○ ${tr("ans.t.g.noRequest")}`, width, "strong"), ...paragraph(tr("ans.t.g.noRequestBody"), width, "dim")]
        : missing ? paragraph(`! ${tr("ans.t.g.lacks", { n: missing, total: asked })}`, width, "warn") : paragraph(`✓ ${tr("ans.t.g.allThere")}`, width, "ok")),
      ...warned(list.warnings.map((one) => (GALAXY_WARNING.test(one) ? tr("ans.t.g.notListed") : one)), width),
      BLANK,
    ],
    list: rows.length ? rows : filter ? [nothing(filter)] : [],
    detail: (item, room) => {
      const one = findGalaxy(list, item);
      if (!one) return [];
      return [
        // A name that the list had to cut is whole here.
        ...(one.name.length >= wide ? paragraph(one.name, room, "strong") : []),
        ...field(tr("ans.t.g.l.kind"), kindText(one.kind), room),
        ...field(tr("ans.t.g.l.version"), one.version && one.version !== "*" ? one.version : tr(one.missing ? "ans.t.g.none" : "ans.t.g.noVersion"), room, one.missing ? "error" : "text"),
        ...(one.requested ? field(tr("ans.t.g.l.asked"), one.requestedVersion ?? tr("ans.t.g.newest"), room) : []),
        ...field(tr("ans.t.g.l.from"), [tr(`ans.t.g.from.${one.origin.kind}`), one.origin.address].filter(Boolean).join(" · "), room),
        ...field(tr(one.missing ? "ans.t.g.l.goesTo" : "ans.t.g.l.folder"), shortPath(one.path ?? one.folder), room),
        ...(one.missing === null ? paragraph(tr("ans.t.g.byAddress"), room, "dim") : []),
        ...(one.used || one.missing ? [] : paragraph(`! ${tr("ans.t.g.unusedHelp")}`, room, "warn")),
        ...(one.locked ? paragraph(tr(`ans.t.g.lock.${one.locked}`), room, "dim") : []),
      ];
    },
  };
}

const PLAN_NOTES: ReadonlyArray<readonly [RegExp, TextKey]> = [
  [/^Its name is only known after the download\.$/, "ans.t.g.byAddress"],
  [/^It is own code, /, "ans.t.g.n.own"],
  [/^The folder is deleted and downloaded again/, "ans.t.g.n.replace"],
  [/^(.+) stays: only an upgrade changes a role\.$/, "ans.t.g.n.stays"],
];
function planNote(note: string): string {
  for (const [pattern, key] of PLAN_NOTES) {
    const found = pattern.exec(note);
    if (found) return tr(key, { a: found[1] === "Another version" ? tr("ans.t.g.anotherVersion") : (found[1] ?? "") });
  }
  return clean(note);
}

const STEPS = { install: ["+", "ok"], upgrade: ["↑", "accent"], replace: ["~", "warn"], keep: ["=", "dim"] } as const satisfies Record<GalaxyPlanItem["action"], readonly [string, Tone]>;

function galaxyPlanLines(plan: GalaxyPlan, width: number): Line[] {
  const moving = plan.items.filter((one) => one.action !== "keep");
  const still = plan.items.filter((one) => one.action === "keep");
  return [
    ...paragraph(tr("ans.t.g.network"), width, "warn"), BLANK,
    ...moving.flatMap((one): Line[] => {
      const [symbol, tone] = STEPS[one.action];
      return [
        { spans: [span(`${symbol} `, tone), span(cut(nameOf(one), width - 26), "strong", true)], right: [span(tr(`ans.t.g.step.${one.action}`), tone)] },
        ...field(tr("ans.t.g.l.from"), [tr(`ans.t.g.from.${one.source}`), one.address].filter(Boolean).join(" · "), width),
        ...field(tr("ans.t.g.l.folder"), shortPath(one.folder), width),
        ...(one.installed ? field(tr("ans.t.g.l.has"), one.installed, width) : []),
        ...(one.note ? paragraph(`! ${planNote(one.note)}`, width, "warn") : []),
        BLANK,
      ];
    }),
    ...(still.length ? [heading(tr("ans.t.g.step.keep"), still.length), ...still.flatMap((one) => [line(span("= ", "dim"), span(cut(nameOf({ name: one.name, version: one.installed }), width - 2))), ...(one.note ? paragraph(planNote(one.note), width, "dim", 2) : [])]), BLANK] : []),
  ];
}

const removalLines = (plan: GalaxyRemovalPlan, width: number): Line[] => [
  line(span(nameOf(plan), "strong", true), span(` · ${kindText(plan.kind)}`, "dim")), BLANK,
  ...paragraph(tr("ans.t.g.removes"), width),
  ...plan.paths.map((path) => line(span("- ", "error"), span(cutStart(shortPath(path), width - 2)))),
  ...paragraph(tr("ans.t.g.staysAsked"), width, "dim"), BLANK,
];

/* ----------------------------------------------------------------- Modules */

export const moduleItem = (name: string) => `module:${name}`;
export const moduleOf = (item: string | undefined) => (item?.startsWith("module:") ? item.slice(7) : undefined);
export const pagesOf = (page: Pick<ModulePage, "total" | "perPage">) => Math.max(1, Math.ceil(page.total / page.perPage));

export function modulesPart(page: ModulePage, details: ReadonlyMap<string, Detail<ModuleDetail>>, filter: string, width: number): PartView {
  const pages = pagesOf(page);
  const { read, total } = page.collections;
  const wide = Math.min(Math.floor(width * 0.55), Math.max(18, ...page.items.map((one) => one.name.length)) + 2);
  return {
    head: [
      line(span(page.total ? tr("ans.t.mo.page", { page: page.page, pages, total: page.total }) : tr("ans.t.mo.none"), "strong", true)),
      ...(page.loading ? paragraph(`… ${tr("ans.t.mo.loading")}${total === null ? "" : ` · ${tr("ans.t.mo.read", { read, total })}`}`, width, "warn") : []),
      ...page.warnings.flatMap((one) => paragraph(`! ${one.collection ? tr("ans.t.mo.leftOut", { name: one.collection }) : tr("ans.t.g.notListed")}`, width, "warn")),
      BLANK,
    ],
    list: page.items.length ? page.items.map((one): Line => ({ item: moduleItem(one.name), spans: [span(pad(one.name, wide), "strong", true), span(clean(one.summary), "dim")] })) : [nothing(filter)],
    detail: (item, room) => {
      const summary = page.items.find((one) => moduleItem(one.name) === item);
      if (!summary) return [];
      const detail = details.get(summary.name);
      return [
        ...paragraph(summary.name, room, "strong"), ...paragraph(clean(detail?.data?.summary || summary.summary), room), BLANK,
        ...(waiting(detail, room, "ans.t.mo.ask") ?? moduleLines(detail!.data!, room)),
      ];
    },
  };
}

const prose = (parts: DocPart[][], width: number, tone: Tone, indent = 0) => parts.flatMap((one) => paragraph(clean(docText(one)), width, tone, indent));

function optionLines(options: readonly ModuleOption[], width: number, indent = 0): Line[] {
  // What has to be given comes first.
  return [...options].sort((a, b) => Number(b.required) - Number(a.required)).flatMap((one): Line[] => [
    { spans: [span(" ".repeat(indent)), span(one.name, "strong", true), span(`  ${one.type}${one.elements ? ` · ${one.elements}` : ""}`, "dim")], ...(one.required ? { right: [span(tr("ans.t.mo.required"), "warn")] } : {}) },
    ...prose(one.description, width, "text", indent + 2),
    ...(one.choices.length ? paragraph(`${tr("ans.t.mo.values")}: ${one.choices.map((choice) => clean(choice.value)).join(", ")}`, width, "accent", indent + 2) : []),
    ...one.choices.filter((choice) => choice.description.length).flatMap((choice) => paragraph(`${clean(choice.value)}: ${clean(docText(choice.description))}`, width, "dim", indent + 4)),
    ...(one.default === null ? [] : paragraph(`${tr("ans.t.mo.default")}: ${clean(one.default) || '""'}`, width, "ok", indent + 2)),
    ...(one.aliases.length ? paragraph(`${tr("ans.t.mo.aliases")}: ${one.aliases.join(", ")}`, width, "dim", indent + 2) : []),
    ...(one.suboptions.length ? optionLines(one.suboptions, width, Math.min(indent + 2, 8)) : []),
    ...(indent ? [] : [BLANK]),
  ]);
}

/** A text whose indentation has a meaning, such as YAML. */
const verbatim = (text: string, width: number): Line[] => clean(text.trimEnd()).split("\n").flatMap((row) => {
  const indent = Math.min(row.length - row.trimStart().length, Math.floor(width / 2));
  return paragraph(row.trimStart(), width, row.trimStart().startsWith("#") ? "dim" : "text", indent);
});

function moduleLines(detail: ModuleDetail, width: number): Line[] {
  return [
    ...(detail.deprecated ? [...paragraph(`! ${tr("ans.t.mo.deprecated")}`, width, "warn"), ...prose(detail.deprecated, width, "warn", 2), BLANK] : []),
    ...(detail.description.length ? [...prose(detail.description, width, "text"), BLANK] : []),
    ...(detail.requirements.length ? [heading(tr("ans.t.mo.requirements")), ...prose(detail.requirements, width, "text"), BLANK] : []),
    heading(tr("ans.t.mo.options"), detail.options.length),
    ...(detail.options.length ? optionLines(detail.options, width) : [...paragraph(tr("ans.t.mo.noOptions"), width, "dim"), BLANK]),
    ...(detail.examples.trim() ? [heading(tr("ans.t.mo.examples")), ...verbatim(detail.examples, width)] : []),
  ];
}

/* ------------------------------------------------------------------- Check */

/** The last check of a project, kept until something changes its files. */
export interface LintRead { data?: LintResult; failure?: Failure }

const SEVERITY = { error: ["✗", "error"], warning: ["!", "warn"], note: ["·", "dim"] } as const satisfies Record<LintSeverity, readonly [string, Tone]>;
export const findingsOf = (report: LintReport) => report.files.flatMap(({ file, findings }, f) => findings.map((one, i) => ({ item: `lint:${f}:${i}`, file, ...one })));
/** Rules with an automatic correction among what was found, without their variants. */
export const fixableRules = (report: LintReport) => [...new Set(findingsOf(report).filter((one) => one.fixable).map((one) => one.rule.split("[")[0]!))].sort();
const totalsText = ({ totals }: LintReport) => tr("ans.t.li.totals", { error: totals.error, warning: totals.warning, note: totals.note });
const LINT_WARNING = /^The installed collections could not be listed/;
const lintWarnings = (texts: readonly string[], width: number) => warned(texts.map((one) => (LINT_WARNING.test(one) ? tr("ans.t.g.notListed") : one)), width);

export function lintPart(read: LintRead | undefined, filter: string, width: number): { lines: Line[] } | PartView {
  if (read?.failure) return { lines: failureLines(read.failure, width, tr("ans.t.li.retry")) };
  const report = read?.data;
  if (!report) return { lines: [...paragraph(`○ ${tr("ans.t.li.never")}`, width, "strong"), ...paragraph(tr("ans.t.li.neverBody"), width, "dim")] };
  const { profile, totals } = report;
  const all = findingsOf(report);
  const shown = all.filter((one) => matches(filter, one.file, one.rule, one.text));
  const files = [...new Set(shown.map((one) => one.file))];
  const rules = profile.name ? tr("ans.t.li.profile", { name: profile.name, from: profile.file ?? tr("ans.t.li.default") }) : tr("ans.t.li.noProfile", { from: profile.file ?? "" });
  // Beside the totals when there is room, which keeps them on a small screen with the first finding open.
  const beside = totals.total > 0 && Bun.stringWidth(totalsText(report)) + Bun.stringWidth(rules) + 2 <= width;
  return {
    head: [
      ...(totals.total ? [{ ...line(span(totalsText(report), totals.error ? "error" : "warn", true)), ...(beside ? { right: [span(rules, "dim")] } : {}) }, ...paragraph(tr(totals.fixable ? "ans.t.li.fixable" : "ans.t.li.noFixable", { n: totals.fixable }), width, totals.fixable ? "accent" : "dim")] : paragraph(`✓ ${tr("ans.t.li.clean")}`, width, "ok")),
      ...(beside ? [] : paragraph(rules, width, "dim")),
      ...(report.missingCollections.length ? paragraph(`! ${tr("ans.t.li.collections", { names: report.missingCollections.join(", ") })}`, width, "warn") : []),
      ...lintWarnings(report.warnings, width),
      BLANK,
    ],
    list: files.length ? files.flatMap((file, i): Line[] => [
      ...(i ? [BLANK] : []),
      { spans: [span(cutStart(file, width - 8), "accent", true)], right: [span(String(shown.filter((one) => one.file === file).length), "dim")] },
      ...shown.filter((one) => one.file === file).map((one): Line => {
        const [symbol, tone] = SEVERITY[one.severity];
        return { item: one.item, spans: [span(pad(one.line === null ? "-" : String(one.line), 5), "dim"), span(one.rule, "strong", true)], right: [span(`${symbol} ${tr(`ans.t.li.s.${one.severity}`)}`, tone)] };
      }),
    ]) : filter ? [nothing(filter)] : [],
    detail: (item, room) => {
      const one = all.find((finding) => finding.item === item);
      if (!one) return [];
      return [
        ...paragraph(clean(one.text), room), BLANK,
        ...field(tr("ans.t.li.l.rule"), one.rule, room),
        ...field(tr("ans.t.l.file"), `${one.file}${one.line === null ? "" : `:${one.line}`}${one.column === null ? "" : `:${one.column}`}`, room),
        ...field(tr("ans.t.li.l.fix"), tr(one.fixable ? "ans.t.li.automatic" : "ans.t.li.byHand"), room, one.fixable ? "ok" : "text"),
        ...(one.missingCollection ? paragraph(`! ${tr("ans.t.li.needs", { name: one.missingCollection })}`, room, "warn") : []),
        ...(one.url ? field(tr("ans.t.li.l.page"), one.url, room, "accent") : []),
      ];
    },
  };
}

function leftOutLines(plan: LintFixPlan, width: number): Line[] {
  if (!plan.leftOut.length) return [];
  return [heading(tr("ans.t.li.leftOut"), plan.leftOut.length), ...plan.leftOut.flatMap((one) => field(tr(`ans.t.li.why.${one.reason}`), one.file, width, "text", 22)), BLANK];
}
const remainingLines = (plan: LintFixPlan, width: number): Line[] => (plan.remaining.totals.total ? [...paragraph(`${tr("ans.t.li.remains")} ${totalsText(plan.remaining)}.`, width, "warn"), BLANK] : [...paragraph(`✓ ${tr("ans.t.li.noneRemains")}`, width, "ok"), BLANK]);

/** What is left out has as much weight as what changes, so it comes before the difference, which may be long. */
const fixPlanLines = (plan: LintFixPlan, width: number): Line[] => [
  ...(plan.rules ? field(tr("ans.t.li.rules"), plan.rules.join(", "), width) : []),
  ...paragraph(tr("ans.t.li.reformat"), width, "dim"),
  ...remainingLines(plan, width), ...leftOutLines(plan, width), ...lintWarnings(plan.warnings, width),
  ...fileLines(plan.changes as FileChange[], width),
];

/* --------------------------------------------------------------- Templates */

export const templateItem = (id: string) => `template:${id}`;
export const templateOf = (item: string | undefined) => (item?.startsWith("template:") ? item.slice(9) : undefined);

export function templatesPart(templates: readonly TemplateSummary[], details: ReadonlyMap<string, Detail<TemplateDetail>>, filter: string, width: number): PartView {
  const shown = templates.filter((one) => matches(filter, one.id, local(one.title), local(one.summary)));
  return {
    head: [...paragraph(tr("ans.t.te.intro"), width, "dim"), BLANK],
    list: shown.length ? shown.map((one): Line => ({ item: templateItem(one.id), spans: [span(local(one.title), "strong", true)], right: [one.changesAccess ? span(`! ${tr("ans.t.te.access")}`, "warn") : span(one.id, "dim")] })) : [nothing(filter)],
    detail: (item, room) => {
      const one = templates.find((template) => templateItem(template.id) === item);
      if (!one) return [];
      const detail = details.get(one.id);
      return [
        ...paragraph(local(one.summary), room), BLANK,
        ...(one.changesAccess ? [...paragraph(`! ${tr("ans.t.te.accessHelp")}`, room, "warn"), BLANK] : []),
        // The rest comes with Enter: on a narrow screen it would push the other templates away.
        ...(waiting(detail, room, "ans.t.te.ask") ?? templateLines(detail!.data!, room)),
      ];
    },
  };
}

/** Label of a variable of a template, as in its form. */
export const variableLabel = (name: string): string => (hasText(`ans.t.tv.${name}`) ? tr(`ans.t.tv.${name}` as TextKey) : name);
/** A value as a person types it in the form. */
export const valueText = (value: unknown): string => (Array.isArray(value) ? value.map((one) => (typeof one === "object" ? JSON.stringify(one) : String(one))).join(", ") : typeof value === "boolean" ? tr(value ? "ans.t.yes" : "ans.t.no") : String(value ?? ""));

function templateLines({ variables, secrets, tasks, warnings, systems, collections }: TemplateDetail, width: number): Line[] {
  return [
    ...warnings.flatMap((text) => paragraph(`! ${local(text)}`, width, "warn")), ...(warnings.length ? [BLANK] : []),
    ...field(tr("ans.t.te.systems"), systems.join(", "), width),
    ...(collections.length ? field(tr("ans.t.te.collections"), collections.map((one) => `${one.name} ${one.version}`).join(", "), width) : []),
    BLANK,
    ...(variables.length ? [heading(tr("ans.t.te.variables"), variables.length), ...variables.flatMap((one): Line[] => {
      const value = valueText(one.default);
      return [
        { spans: [span(variableLabel(one.name), "strong", true), span(`  ${one.name}`, "dim")], ...(one.required ? { right: [span(tr("ans.t.mo.required"), "warn")] } : {}) },
        ...paragraph([local(one.description), one.rule ? local(one.rule) : ""].filter(Boolean).join(" "), width, "text", 2),
        ...(value ? paragraph(`${tr("ans.t.mo.default")}: ${value}`, width, "ok", 2) : []),
      ];
    }), BLANK] : []),
    ...(secrets.length ? [heading(tr("ans.t.te.secrets"), secrets.length), ...secrets.flatMap((one): Line[] => [
      { spans: [span(one.name, "strong", true)], right: [span(tr(one.optional ? "ans.t.te.optional" : "ans.t.mo.required"), one.optional ? "dim" : "warn")] },
      ...paragraph(local(one.description), width, "text", 2),
    ]), BLANK] : []),
    heading(tr("ans.t.te.tasks"), tasks.length),
    ...tasks.flatMap((one) => paragraph(`${one.name}${one.when === "always" ? "" : ` (${tr(`ans.t.te.when.${one.when}`)})`}`, width, "text", 2)),
  ];
}

export const missingSecrets = (plan: TemplatePlan) => plan.secrets.filter((one) => one.command !== null);
export const needsCollections = (plan: TemplatePlan) => plan.install !== null;

function secretLines(plan: TemplatePlan, width: number): Line[] {
  const secrets = missingSecrets(plan);
  if (!secrets.length) return [];
  return [heading(tr("ans.t.te.secrets"), secrets.length), ...secrets.flatMap((one): Line[] => [
    { spans: [span(one.name, "strong", true)], right: [one.state === "unknown" ? span(`? ${tr("ans.t.te.closed")}`, "warn") : one.optional ? span(`○ ${tr("ans.t.te.optional")}`, "dim") : span(`! ${tr("ans.t.g.s.missing")}`, "warn")] },
    ...paragraph(local(one.description), width, "dim", 2),
  ]), ...paragraph(tr("ans.t.te.secretsKey"), width, "accent"), BLANK];
}

const targetLines = (plan: TemplatePlan, width: number): Line[] => [
  ...field(tr("ans.t.environment"), plan.environment, width),
  ...field(tr("ans.t.te.target"), `${plan.target.name === "all" ? tr("ans.t.scope.all") : plan.target.name} · ${tr("ans.t.te.machines", { n: plan.target.hosts.length })}`, width, plan.target.name === "all" ? "warn" : "text"),
];

const applyPlanLines = (plan: TemplatePlan, width: number): Line[] => [
  ...paragraph(tr("ans.t.te.onlyWrites"), width), BLANK, ...targetLines(plan, width), BLANK,
  ...secretLines(plan, width),
  ...(plan.install ? [...paragraph(`! ${tr("ans.t.te.install", { names: plan.collections.filter((one) => one.missing !== false).map((one) => one.name).join(", ") })}`, width, "warn"), BLANK] : []),
  ...plan.warnings.flatMap((one) => paragraph(`! ${local(one)}`, width, "warn")), ...(plan.warnings.length ? [BLANK] : []),
  ...fileLines(plan.files.map(({ path, action, diff }) => ({ path, action, diff })), width),
];

/* -------------------------------------------------------- Plans and results */

const nameOfJob = (job: Job) => job.request.path.join(" ");
export const isTemplateJob = (job: Job) => nameOfJob(job) === "template apply";

/** The plan of a command of these parts; nothing for the others, whose plan the panels write. */
export function toolPlanLines(job: Job, data: unknown, width: number): Line[] | undefined {
  const name = nameOfJob(job);
  const plan = (data ?? {}) as { unchanged?: boolean };
  if (!["galaxy install", "galaxy upgrade", "galaxy remove", "lint fix", "template apply"].includes(name)) return undefined;
  if (plan.unchanged) {
    return [
      ...paragraph(`✓ ${tr(name === "lint fix" ? "ans.t.li.nothing" : "ans.t.g.allThere")}`, width, "ok"), BLANK,
      ...(name === "lint fix" ? [...leftOutLines(data as LintFixPlan, width), ...lintWarnings((data as LintFixPlan).warnings, width)] : []),
      ...paragraph(tr("ans.t.back"), width, "dim"),
    ];
  }
  const body = name === "galaxy remove" ? removalLines(data as GalaxyRemovalPlan, width) : name === "lint fix" ? fixPlanLines(data as LintFixPlan, width) : name === "template apply" ? applyPlanLines(data as TemplatePlan, width) : galaxyPlanLines(data as GalaxyPlan, width);
  return [
    ...paragraph(`${tr("ans.t.planHead")} ${tr("ans.t.planHint", { key: job.key })}`, width, "warn"), BLANK, ...body,
    ...paragraph(tr("ans.t.runs"), width, "dim"), ...paragraph(commandText(job.request), width, "accent"),
  ];
}

export function toolResultLines(job: Job, data: unknown, width: number): Line[] | undefined {
  const name = nameOfJob(job);
  const end = [BLANK, ...paragraph(tr("ans.t.back"), width, "dim")];
  if (name === "galaxy install" || name === "galaxy upgrade") {
    const { added } = data as GalaxyOutcome;
    return [...paragraph(`✓ ${added.length ? tr("ans.t.g.installed") : tr("ans.t.g.nothingNew")}`, width, "ok"), ...added.map((one) => line(span("+ ", "ok"), span(cut(nameOf(one), width - 20), "strong", true), span(` · ${kindText(one.kind)}`, "dim"))), ...end];
  }
  if (name === "lint fix") {
    const outcome = data as LintFixOutcome;
    return [...paragraph(`✓ ${tr("ans.t.li.fixed")}`, width, "ok"), ...outcome.written.map((path) => line(span("~ ", "warn"), span(cutStart(path, width - 2)))), BLANK, ...remainingLines(outcome, width), ...leftOutLines(outcome, width), ...paragraph(tr("ans.t.back"), width, "dim")];
  }
  if (name === "template apply") {
    const plan = data as TemplatePlan;
    return [
      ...paragraph(`✓ ${tr("ans.t.te.written")}`, width, "ok"), ...plan.files.map((one) => line(span(one.action === "create" ? "+ " : "~ ", one.action === "create" ? "ok" : "warn"), span(cutStart(one.path, width - 2)))), BLANK,
      ...secretLines(plan, width),
      ...(plan.install ? [...paragraph(`! ${tr("ans.t.te.installKey")}`, width, "warn"), BLANK] : []),
      ...paragraph(tr("ans.t.te.next"), width, "accent"), ...end,
    ];
  }
  return undefined;
}
