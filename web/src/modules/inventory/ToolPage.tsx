/**
 * Dedicated detail page of one inventory tool at `/inventory/<id>` (spec 0072).
 *
 * Replaces `ItemDrawer` and `?item=<id>`: displays a PageHeader with icon,
 * name, status, installed version, method, Back link to the origin list and
 * item actions (`install`, `update`, `remove` through `OperationDialog`), then
 * a fluid 12-column layout with the embedded bilingual guide sections
 * (Purpose, What it does, Quick start with copyable commands, How to use, Tips)
 * on the main column and the technical sheet (versions, install date, method,
 * binary, verify command, kits, relations, CLI command and on-demand plan) plus
 * external links (`target="_blank" rel="noopener noreferrer"`) on the side column.
 *
 * When a tool has no embedded guide, the page degrades cleanly using the
 * inventory `description`, `details` and `homepage` without empty blocks.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { InventoryItem, ItemInfo } from "../../lib/types.ts";
import { kitHref } from "./bundles.ts";
import { categoryIcon } from "./categoryIcon.tsx";
import { ItemPlan } from "./ItemPlan.tsx";
import { LanguageVersion } from "./LanguageVersion.tsx";
import { MethodNote } from "./MethodNote.tsx";
import { toneOf, VERBS, type Verb } from "./model.ts";

const VERB_ICON = { install: conceptIcon("install"), update: conceptIcon("update"), remove: conceptIcon("remove") } as const;
const GuideIcon = conceptIcon("guide");
const PurposeIcon = conceptIcon("purpose");
const WhatItDoesIcon = conceptIcon("whatItDoes");
const QuickStartIcon = conceptIcon("quickStart");
const HowToUseIcon = conceptIcon("howToUse");
const TipsIcon = conceptIcon("tips");
const SpecsIcon = conceptIcon("cpu");
const PlanIcon = conceptIcon("plan");
const ExternalLinkIcon = conceptIcon("externalLink");
const RefreshIcon = conceptIcon("refresh");
const PackageSearchIcon = conceptIcon("packageSearch");

type Sheet = { state: "loading" } | { state: "ready"; item: ItemInfo } | { state: "missing" } | { state: "failed" };

/** A version: a Git commit pinned as a version shows its first seven characters, with the whole hash in the title. */
function version(value: string | null | undefined) {
  if (!value) return undefined;
  return /^[0-9a-f]{40}$/.test(value) ? <span title={value}>{value.slice(0, 7)}</span> : value;
}

/** Validates an internal return address under `/inventory`, preventing open redirects. */
function safeBackHref(): string {
  if (typeof window === "undefined") return "/inventory?status=all";
  const from = new URLSearchParams(window.location.search).get("from");
  if (from && from.startsWith("/inventory") && !from.startsWith("//")) return from;
  return "/inventory?status=all";
}

/** Builds a clean `/inventory/<id>` link preserving an optional return address. */
export function toolHref(id: string, from?: string): string {
  const base = `/inventory/${encodeURIComponent(id)}`;
  if (!from || !from.startsWith("/inventory") || from.startsWith("//")) return base;
  return `${base}?from=${encodeURIComponent(from)}`;
}

export function ToolPage({ id }: { id: string }) {
  const { t, language } = useI18n();
  const [sheet, setSheet] = useState<Sheet>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [plan, setPlan] = useState(false);
  const [ask, setAsk] = useState<OperationAsk>();

  const aboutId = useId();
  const quickId = useId();
  const howId = useId();
  const tipsId = useId();
  const specsId = useId();
  const linksId = useId();

  const backHref = safeBackHref();

  useEffect(() => {
    let stale = false;
    setSheet({ state: "loading" });
    setPlan(false);
    api.item(id).then(
      (data) => !stale && setSheet({ state: "ready", item: data.item }),
      (error) => !stale && setSheet({ state: error instanceof ApiError && error.status === 404 ? "missing" : "failed" }),
    );
    return () => {
      stale = true;
    };
  }, [id, turn]);

  const item = sheet.state === "ready" ? sheet.item : undefined;
  const guideLocale = item?.guide?.[language] ?? item?.guide?.en;
  const Icon = categoryIcon(item?.category);
  const verbs = item ? VERBS.filter((verb) => item.actions.includes(verb)) : [];

  const act = (verb: Verb, ids: string[]) => {
    if (!ids.length) return;
    const title = t(`inv.op.${verb}`, { ids: ids.join(", ") });
    if (verb === "remove") setAsk(removal(title, { command: ["remove"], args: ids, fixed: ["--yes"] }, t("inv.removeWarning")));
    else setAsk({ title, request: { command: [verb], args: ids } });
  };

  const links = useMemo(() => {
    if (!item) return [];
    const seen = new Set<string>();
    const out: Array<{ label: string; url: string }> = [];
    const push = (label: string, url?: string) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      out.push({ label, url });
    };
    for (const entry of item.guide?.links ?? []) {
      push(entry.label[language] || entry.label.en, entry.url);
    }
    push(t("tool.officialSite"), item.homepage);
    if (item.docs) push(t("tool.documentation"), item.docs);
    return out;
  }, [item, language, t]);

  const date = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "short" }).format(new Date(at));
  const asItem = (info: ItemInfo): InventoryItem => ({
    id: info.id,
    name: info.name,
    description: info.description,
    version: info.version,
    status: info.status,
    method: info.method,
  });

  const relationLinks = (entries: ItemInfo["requires"]) =>
    entries.length ? (
      <span className="flex min-w-0 flex-wrap gap-1.5">
        {entries.map((entry) => (
          <Link
            key={entry.id}
            href={toolHref(entry.id, backHref)}
            aria-label={t("drawer.open", { name: entry.id })}
            className={cn(buttonVariants({ variant: "outline" }), "h-auto min-h-7 max-w-full flex-wrap gap-x-1.5 gap-y-0.5 px-2 py-1 font-mono text-xs whitespace-normal no-underline")}
          >
            <span className="break-all">{entry.id}</span>
            <span className="font-sans text-muted">{t(`status.${entry.status}`)}</span>
          </Link>
        ))}
      </span>
    ) : undefined;

  if (sheet.state === "missing") {
    return (
      <>
        <PageHeader
          title={t("tab.inventory")}
          actions={
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("bun.back")}
              </Link>
            </Button>
          }
        />
        <div data-item-missing="">
          <EmptyNote icon={PackageSearchIcon} title={t("drawer.missing")} body={t("drawer.missingWhy", { id })} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={item?.name ?? id}
        description={item?.description[language]}
        meta={
          item ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span data-item-icon="" aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-rule bg-well text-ink">
                <Icon size={18} />
              </span>
              <span className="text-sm text-ink-2">{item.categoryName[language]}</span>
              <code className="font-mono text-sm text-muted">{item.id}</code>
              <span data-status-badge="">
                <StatusBadge tone={toneOf(item.status)}>{t(`status.${item.status}`)}</StatusBadge>
              </span>
              {item.installed ? (
                <span className="num text-sm text-ink-2">
                  {t("inv.installedVersion")}: <strong className="font-semibold text-ink">{version(item.installed)}</strong>
                </span>
              ) : null}
              <code className="rounded-sm bg-well px-2 py-0.5 font-mono text-xs text-ink-2">{item.method}</code>
            </div>
          ) : undefined
        }
        actions={
          <div data-item-actions="" className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("bun.back")}
              </Link>
            </Button>
            {item && verbs.length
              ? verbs.map((verb, index) => {
                  const VerbIcon = VERB_ICON[verb];
                  return (
                    <Button
                      key={verb}
                      variant={verb === "remove" ? "danger" : index === 0 ? "primary" : "outline"}
                      onClick={() => act(verb, [item.id])}
                    >
                      <VerbIcon size={16} aria-hidden="true" />
                      {t(`btn.${verb}`)}
                    </Button>
                  );
                })
              : null}
            <Button variant="outline" onClick={() => setTurn((n) => n + 1)}>
              <RefreshIcon size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {sheet.state === "loading" ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait grid grid-cols-1 gap-gutter xl:grid-cols-12">
          <div className="flex flex-col gap-gutter xl:col-span-8">
            <Skeleton className="h-44" />
            <Skeleton className="h-64" />
          </div>
          <div className="flex flex-col gap-gutter xl:col-span-4">
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : sheet.state === "failed" ? (
        <EmptyNote
          icon={PackageSearchIcon}
          title={t("drawer.error")}
          action={
            <Button onClick={() => setTurn((n) => n + 1)}>
              <RefreshIcon size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      ) : item ? (
        <div data-layout="fluid" data-tool-page={item.id} className="grid grid-cols-1 gap-gutter xl:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-gutter xl:col-span-8">
            <Panel aria-labelledby={aboutId} style={enter(0)} className="enter-rise flex h-auto min-w-0 flex-col">
              <PanelHeader id={aboutId} icon={GuideIcon} title={t("tool.about")} />
              <div className="flex flex-col gap-5 p-4">
                {guideLocale ? (
                  <>
                    <section data-guide-purpose="" className="flex min-w-0 flex-col gap-1.5">
                      <h3 className="m-0 flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                        <PurposeIcon size={15} aria-hidden="true" className="shrink-0 text-muted" />
                        {t("tool.purpose")}
                      </h3>
                      <p className="m-0 measure break-words text-sm leading-relaxed text-ink-2">
                        <InlineCode text={guideLocale.purpose} />
                      </p>
                    </section>
                    <section data-guide-what="" className="flex min-w-0 flex-col gap-1.5 border-t border-rule pt-4">
                      <h3 className="m-0 flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                        <WhatItDoesIcon size={15} aria-hidden="true" className="shrink-0 text-muted" />
                        {t("tool.whatItDoes")}
                      </h3>
                      <p className="m-0 measure break-words text-sm leading-relaxed text-ink-2">
                        <InlineCode text={guideLocale.whatItDoes} />
                      </p>
                    </section>
                  </>
                ) : (
                  <p data-item-details="" className="m-0 measure break-words text-sm leading-relaxed text-ink">
                    <InlineCode text={item.details[language]} />
                  </p>
                )}
              </div>
            </Panel>

            {guideLocale?.quickStart.length ? (
              <Panel data-guide-quickstart="" aria-labelledby={quickId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-col">
                <PanelHeader id={quickId} icon={QuickStartIcon} title={t("tool.quickStart")} />
                <ol className="m-0 list-none divide-y divide-rule p-0">
                  {guideLocale.quickStart.map((step, index) => (
                    <li key={`${step.title}-${index}`} className="flex min-w-0 flex-col gap-2.5 p-4">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="num inline-flex size-6 shrink-0 items-center justify-center rounded-sm bg-well font-mono text-xs font-semibold text-ink">
                          {index + 1}
                        </span>
                        <h3 className="m-0 min-w-0 break-words font-display text-sm font-semibold text-ink">{step.title}</h3>
                      </div>
                      <CopyCommand command={step.command} label={step.title} />
                      <p className="m-0 measure break-words text-sm leading-relaxed text-ink-2">
                        <InlineCode text={step.explain} />
                      </p>
                    </li>
                  ))}
                </ol>
              </Panel>
            ) : null}

            {guideLocale?.howToUse.length ? (
              <Panel data-guide-how="" aria-labelledby={howId} style={enter(2)} className="enter-rise flex h-auto min-w-0 flex-col">
                <PanelHeader id={howId} icon={HowToUseIcon} title={t("tool.howToUse")} />
                <ul className="m-0 flex list-disc flex-col gap-2.5 py-4 pr-4 pl-9 text-sm leading-relaxed text-ink-2">
                  {guideLocale.howToUse.map((entry, index) => (
                    <li key={index} className="measure break-words">
                      <InlineCode text={entry} />
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}

            {guideLocale?.tips.length ? (
              <Panel data-guide-tips="" aria-labelledby={tipsId} style={enter(3)} className="enter-rise flex h-auto min-w-0 flex-col">
                <PanelHeader id={tipsId} icon={TipsIcon} title={t("tool.tips")} />
                <ul className="m-0 flex list-disc flex-col gap-2.5 py-4 pr-4 pl-9 text-sm leading-relaxed text-ink-2">
                  {guideLocale.tips.map((tip, index) => (
                    <li key={index} className="measure break-words">
                      <InlineCode text={tip} />
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-col gap-gutter xl:col-span-4">
            {item.language ? (
              <LanguageVersion
                key={`${item.id}-${item.language.choice}`}
                language={item.language}
                onChoose={(choice) => setAsk({ title: t("tool.langOp", { id: item.id, choice }), request: { command: ["languages", "set"], args: [item.id, choice] } })}
              />
            ) : null}
            <Panel data-item-specs="" aria-labelledby={specsId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-col">
              <PanelHeader id={specsId} icon={SpecsIcon} title={t("tool.specs")} />
              <div className="flex flex-col gap-4 p-4">
                <Facts
                  stack
                  rows={[
                    [
                      t("inv.pinned"),
                      <span className="num">
                        {version(item.version)} <span className="text-muted">({item.versionPolicy})</span>
                      </span>,
                    ],
                    [t("inv.installedVersion"), version(item.installed) ?? <span className="text-muted">—</span>],
                    [
                      t("inv.installedOn"),
                      item.installedAt ? (
                        <span className="num">
                          {date(item.installedAt)}
                          {item.installedAtSource === "log" ? <span className="text-muted"> ({t("drawer.fromLog")})</span> : null}
                        </span>
                      ) : (
                        <span className="text-muted">{t("inv.notRecorded")}</span>
                      ),
                    ],
                    [t("inv.method"), <MethodNote method={item.method} />],
                    [
                      t("inv.binary"),
                      item.binary ? <span className="font-mono text-xs break-all text-ink">{item.binary}</span> : <span className="text-muted">{t("inv.noBinary")}</span>,
                    ],
                    ...(item.verify
                      ? ([[t("tool.verify"), <code className="font-mono text-xs break-all text-ink">{item.verify}</code>]] as const)
                      : []),
                    ...(item.elsewhere ? ([[t("inv.elsewhere"), <span className="font-mono text-xs break-all">{item.elsewhere}</span>]] as const) : []),
                    [
                      t("inv.bundles"),
                      item.bundles.length ? (
                        <span className="flex flex-wrap gap-x-3 gap-y-1">
                          {item.bundles.map((bundle) => (
                            <Link key={bundle.id} href={kitHref(bundle.id)} className="text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                              {bundle.name[language]}
                            </Link>
                          ))}
                        </span>
                      ) : (
                        <span className="text-muted">{t("inv.none")}</span>
                      ),
                    ],
                    [t("inv.requires"), relationLinks(item.requires) ?? <span className="text-muted">{t("inv.none")}</span>],
                    [t("inv.requiredBy"), relationLinks(item.requiredBy) ?? <span className="text-muted">{t("inv.none")}</span>],
                  ]}
                />
                <div className="flex flex-col gap-2 border-t border-rule pt-4">
                  <CopyCommand command={item.command} label={t("inv.command")} />
                  {verbs[0] ? (
                    <Button variant="ghost" className="self-start" aria-expanded={plan} onClick={() => setPlan((prev) => !prev)}>
                      <PlanIcon size={16} aria-hidden="true" />
                      {t(plan ? "drawer.hidePlan" : "drawer.plan")}
                    </Button>
                  ) : (
                    <span className="text-xs text-ink-2">{t("drawer.noAction")}</span>
                  )}
                  {plan && verbs[0] ? <ItemPlan key={`${item.id}-${verbs[0]}`} item={asItem(item)} verb={verbs[0]} /> : null}
                </div>
              </div>
            </Panel>

            {links.length ? (
              <Panel data-item-links="" aria-labelledby={linksId} style={enter(2)} className="enter-rise flex h-auto min-w-0 flex-col">
                <PanelHeader id={linksId} icon={ExternalLinkIcon} title={t("tool.links")} />
                <ul className="m-0 flex list-none flex-col divide-y divide-rule p-0">
                  {links.map((entry) => (
                    <li key={entry.url} className="min-w-0">
                      <a
                        href={entry.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 items-start gap-2.5 px-4 py-3 text-sm text-accent no-underline motion-safe:transition-colors motion-safe:duration-(--dur-micro) hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
                      >
                        <ExternalLinkIcon size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                        <span className="flex min-w-0 flex-col">
                          <span className="font-medium text-ink">{entry.label}</span>
                          <span className="break-all font-mono text-xs text-muted">{entry.url}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}
          </div>
        </div>
      ) : null}

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (!changed) return;
            setTurn((n) => n + 1);
          }}
        />
      ) : null}
    </>
  );
}
