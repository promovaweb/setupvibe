/**
 * Screen of one item of the Inventory, /inventory/:id (spec 0042, US-003 and
 * FR-005). The trail leads back to the inventory and the category; the
 * heading carries the category icon, the name, the id and the status with
 * symbol and word, next to the actions the status allows and the site. The
 * main column explains the status, the install method and, on request, what
 * the install does; the side column holds the pinned and installed versions
 * side by side, the site and the other copy. Below 60rem it is one column.
 * An id the inventory does not have gets its own state; actions go through
 * the operation dialog, as in the list.
 */
import { useId, useState } from "react";
import { ArrowLeft, Download, ExternalLink, Info, PackageSearch, RefreshCw, Tag, Trash2, Wrench } from "lucide-react";
import { Link, useParams } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryCategory, InventoryItem } from "../../lib/types.ts";
import { categoryIcon } from "./categoryIcon.tsx";
import { ItemPlan } from "./ItemPlan.tsx";
import { MethodNote } from "./MethodNote.tsx";
import { allows, primaryAction, toneOf, VERBS, type Verb } from "./model.ts";

/** A version: a Git commit pinned as a version shows its first seven characters, with the whole hash in the title. */
const VERB_ICON = { install: Download, update: RefreshCw, remove: Trash2 } as const;

function version(value: string | null | undefined) {
  if (!value) return "—";
  return /^[0-9a-f]{40}$/.test(value) ? <span title={value}>{value.slice(0, 7)}</span> : value;
}

function ItemSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-48" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

export function ItemPage() {
  const { t, language } = useI18n();
  const { id = "" } = useParams<{ id: string }>();
  const data = useResource(api.inventory, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const categories = data.data?.categories ?? [];
  let category: InventoryCategory | undefined;
  let item: InventoryItem | undefined;
  for (const entry of categories) {
    const found = entry.items.find((candidate) => candidate.id === id);
    if (found) [category, item] = [entry, found];
  }

  const act = (verb: Verb) => {
    if (!item) return;
    const title = t(`inv.op.${verb}`, { ids: item.id });
    if (verb === "remove") setAsk(removal(title, { command: ["remove"], args: [item.id], fixed: ["--yes"] }, t("inv.removeWarning")));
    else setAsk({ title, request: { command: [verb], args: [item.id] } });
  };

  return (
    <>
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<ItemSkeleton />} error={t("inv.error")} onRetry={data.reload}>
        {item && category ? (
          <ItemView item={item} category={category} language={language} onAction={act} />
        ) : (
          <div className="flex flex-col gap-5">
            <PageHeader title={t("tab.inventory")} />
            <EmptyNote
              icon={PackageSearch}
              title={t("item.notFound")}
              body={t("item.notFoundWhy", { id })}
              action={
                <Link href="/inventory" className={cn(buttonVariants({ variant: "outline" }), "no-underline")}>
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("item.back")}
                </Link>
              }
            />
          </div>
        )}
      </RegionState>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}

function ItemView({ item, category, language, onAction }: { item: InventoryItem; category: InventoryCategory; language: string; onAction(verb: Verb): void }) {
  const { t } = useI18n();
  const facts = useId();
  const status = useId();
  const method = useId();
  const Icon = categoryIcon(category.id);
  const verbs = VERBS.filter((verb) => allows(verb, item));
  const primary = primaryAction(item);
  const description = typeof item.description === "string" ? item.description : item.description[language as keyof typeof item.description];
  const badge = <StatusBadge tone={toneOf(item.status)}>{t(`status.${item.status}`)}</StatusBadge>;
  return (
    <div data-layout="fluid" className="flex flex-col gap-gutter">
      <nav aria-label={t("item.trail")}>
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
          <li>
            <Link href="/inventory" className="text-ink-2 hover:text-ink">
              {t("tab.inventory")}
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>
            <Link href={`/inventory?category=${encodeURIComponent(category.id)}`} className="text-ink-2 hover:text-ink">
              {category.title}
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>
            <span aria-current="page" className="font-mono text-ink">
              {item.id}
            </span>
          </li>
        </ol>
      </nav>
      <header className="flex flex-col gap-3">
        <PageHeader
          title={item.name}
          description={description}
          // The line of category, id and status sits under the title, so on a phone it comes before the actions (finish review, Hallmark sweep of spec 0042).
          meta={
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span data-category-icon className="inline-flex items-center gap-1.5 text-ink-2">
                <Icon size={16} aria-hidden="true" />
                {category.title}
              </span>
              <span className="font-mono">{item.id}</span>
              {badge}
            </p>
          }
          actions={
            <>
              {verbs.map((verb) => {
                const VerbIcon = VERB_ICON[verb];
                return (
                  <Button key={verb} variant={verb === "remove" ? "danger" : verb === primary ? "primary" : "outline"} onClick={() => onAction(verb)}>
                    <VerbIcon size={16} aria-hidden="true" />
                    {t(`btn.${verb}`)}
                  </Button>
                );
              })}
              {item.homepage ? (
                <a href={item.homepage} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "ghost" }), "no-underline")}>
                  <ExternalLink size={16} aria-hidden="true" />
                  {t("item.openSite")}
                </a>
              ) : null}
            </>
          }
        />
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start 2xl:grid-cols-[minmax(0,1fr)_28rem] 3xl:grid-cols-[minmax(0,1fr)_34rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <div style={enter(1)} className="enter-rise grid gap-5 2xl:grid-cols-2 2xl:items-start">
            <Panel aria-labelledby={status}>
              <PanelHeader id={status} title={t("item.statusTitle")} icon={Info} />
              <div className="flex flex-col gap-2 p-4">
                {/* The badge is in the heading line above; here only what it means (finish review, Hallmark sweep of spec 0042). */}
                <p className="measure text-ink-2">{t(`legend.${item.status}`)}</p>
                {item.elsewhere ? <p className="font-mono text-sm break-all">{item.elsewhere}</p> : null}
              </div>
            </Panel>
            <Panel aria-labelledby={method}>
              <PanelHeader id={method} title={t("item.methodTitle")} icon={Wrench} />
              <div className="p-4">
                <MethodNote method={item.method} />
              </div>
            </Panel>
          </div>
          {primary ? (
            <div style={enter(2)} className="enter-rise">
              <ItemPlan key={`${item.id}-${primary}`} item={item} verb={primary} />
            </div>
          ) : null}
        </div>
        <Panel aria-labelledby={facts} style={enter(3)} className="enter-rise">
          <PanelHeader id={facts} title={t("item.facts")} icon={Tag} />
          <div className="flex flex-col gap-4 p-4">
          <dl className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm text-ink-2">{t("inv.pinned")}</dt>
              <dd className="num font-display text-xl font-bold">{version(item.version)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm text-ink-2">{t("inv.installedVersion")}</dt>
              <dd className="num font-display text-xl font-bold">{version(item.installed)}</dd>
            </div>
          </dl>
          {item.homepage ? (
            <div className="flex flex-col gap-0.5 text-sm">
              <span className="text-ink-2">{t("inv.site")}</span>
              <a href={item.homepage} target="_blank" rel="noreferrer" className="break-all text-accent">
                {item.homepage}
              </a>
            </div>
          ) : null}
          {item.elsewhere ? (
            <div className="flex flex-col gap-0.5 text-sm">
              <span className="text-ink-2">{t("inv.elsewhere")}</span>
              <span className="font-mono break-all">{item.elsewhere}</span>
            </div>
          ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
