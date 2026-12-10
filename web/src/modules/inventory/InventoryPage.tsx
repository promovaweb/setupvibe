/**
 * Inventory of the web (spec 0034, US-001): the screen of the TUI with the
 * same data and actions. Since spec 0046 (FR-005) one view: the strip of the
 * statuses (figures with links since spec 0053, no bar), the status filter as tabs with their counts, the list in one card
 * with the category select in its header, and the detail of the open item at
 * the right. Category, status
 * filter and open item live in the address. Install, update and remove run
 * the commands `install`, `update` and `remove` through the operation
 * dialog, over the marked items or over the open one.
 *
 * Spec 0042: the heading explains the inventory and the detected system,
 * the legend says what each status means, and an empty list says why.
 *
 * Spec 0042, etapa 3: each row has the button of its action and See
 * details; Mark visible is a button; the batch bar counts what each action
 * reaches and runs it only over those items.
 *
 * Spec 0051: where the edition offers install bundles, the first tab,
 * Pacotes, is the default view of /inventory: a bento with one cell per
 * bundle (BundleBento) and the detail of a bundle at `?bundle=<id>`
 * (BundleDetail). The other tabs keep their list and their addresses; Todos
 * is `?status=all` there, and `?category=` or `?item=` alone open the list.
 *
 * Spec 0052: the name of an item, in any tab or in the detail of a bundle,
 * opens its sheet in a drawer over the page (ItemDrawer), at `?item=<id>`
 * added to the current address; the side panel of before is gone. The drawer
 * waits while the operation dialog of one of its actions is open, so one
 * dialog shows at a time, and comes back with the sheet read again.
 *
 * Keys, as in the TUI: `i` installs, `U` updates and `r` removes the marked
 * items, `a` marks the visible ones and `s` moves to the next status filter.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { GridSkeleton } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { CategorySelect } from "./CategoryList.tsx";
import { categoryIcon } from "./categoryIcon.tsx";
import { InventoryGrid } from "./InventoryGrid.tsx";
import { InventoryIntro } from "./InventoryIntro.tsx";
import { LegendToggle, StatusLegend, useLegend } from "./StatusLegend.tsx";
import { SelectionBar } from "./SelectionBar.tsx";
import { BundleGrid } from "./BundleBento.tsx";
import { kitHref } from "./bundles.ts";
import { toolHref } from "./ToolPage.tsx";
import type { Bundle } from "../../lib/types.ts";
import { allows, emptyKey, FILTERS, isFilter, markable, passes, stripOf, type Filter, type Verb } from "./model.ts";

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const RefreshIcon = conceptIcon("refresh");
const FilterClearIcon = conceptIcon("filterClear");
const EmptyPackageIcon = conceptIcon("emptyPackage");

export function InventoryPage() {
  const { t, language } = useI18n();
  const url = useUrlState();
  const [, navigate] = useLocation();
  const data = useResource(api.inventory, []);
  // Spec 0051: the bundles of the edition; a 404 (Windows, WSL) leaves the list as the only view.
  const bundles = useResource(api.bundles, []);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState<OperationAsk>();
  const listId = useId();
  const base = useTabsId();
  const legendId = useId();
  const [legendOpen, toggleLegend] = useLegend();

  const category = url.get("category");
  const filter: Filter = isFilter(url.get("status")) ? (url.get("status") as Filter) : "all";
  const categories = data.data?.categories ?? [];
  const all = useMemo(() => categories.flatMap((entry) => entry.items), [categories]);
  const scope = useMemo(() => (category ? (categories.find((entry) => entry.id === category)?.items ?? []) : all), [categories, all, category]);
  const visible = useMemo(() => scope.filter((item) => passes(item, filter)), [scope, filter]);
  const unsupported = !!data.data && !data.data.system && !categories.length;
  const bundleList = bundles.data?.bundles ?? [];
  const offersBundles = bundleList.length > 0;
  const legacyBundle = url.get("bundle");
  const legacyItem = url.get("item");
  const listAddress = Boolean(url.get("status") || url.get("category"));
  const view: "bundles" | "list" = offersBundles && !listAddress ? "bundles" : "list";
  const currentListHref = url.href({ item: null, bundle: null });
  const markedItems = useMemo(() => all.filter((item) => marked.has(item.id)), [all, marked]);
  /** The marked items an action reaches: the keys and the batch bar run it only over them. */
  const reach = (verb: Verb) => markedItems.filter((item) => allows(verb, item)).map((item) => item.id);
  const markVisible = () => setMarked(new Set([...marked, ...visible.filter(markable).map((item) => item.id)]));

  const act = (verb: Verb, ids: string[]) => {
    if (!ids.length) return;
    const title = t(`inv.op.${verb}`, { ids: ids.join(", ") });
    if (verb === "remove") setAsk(removal(title, { command: ["remove"], args: ids, fixed: ["--yes"] }, t("inv.removeWarning")));
    else setAsk({ title, request: { command: [verb], args: ids } });
  };

  const installBundle = (bundle: Bundle, excluded: string[] = []) => {
    const name = bundle.name[language];
    setAsk({
      title: excluded.length ? t("bun.op.installExcept", { name, ids: excluded.join(", ") }) : t("bun.op.install", { name }),
      request: { command: ["bundle", "install"], args: [bundle.id], ...(excluded.length ? { options: { exclude: excluded.join(",") } } : {}) },
    });
  };
  const updateItems = (_bundle: Bundle, ids: string[]) => {
    if (ids.length) setAsk({ title: t("bun.op.update", { ids: ids.join(", ") }), request: { command: ["update"], args: ids } });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "i") act("install", reach("install"));
      else if (event.key === "U") act("update", reach("update"));
      else if (event.key === "r") act("remove", reach("remove"));
      else if (event.key === "a") markVisible();
      else if (event.key === "s") url.set({ status: FILTERS[(FILTERS.indexOf(filter) + 1) % FILTERS.length]!, item: null }, { replace: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (legacyBundle) navigate(kitHref(legacyBundle), { replace: true });
    else if (legacyItem) navigate(toolHref(legacyItem), { replace: true });
  }, [legacyBundle, legacyItem, navigate]);

  if (legacyBundle || legacyItem) return null;

  return (
    <>
      <PageHeader title={t("tab.inventory")} description={t("sub.inventory")} actions={
          <Button onClick={data.reload}>
            <RefreshIcon size={16} aria-hidden="true" />
            <ActionText>{t("mod.reload")}</ActionText>
          </Button>
        }
      />
      <RegionState loading={data.loading || (bundles.loading && !listAddress && !bundles.data)} failed={data.failed} ready={!!data.data} skeleton={<GridSkeleton columns={6} rows={8} />} error={t("inv.error")} onRetry={data.reload}>
        {unsupported ? (
          <EmptyNote icon={EmptyPackageIcon} title={t("empty.unsupported")} body={t("inv.unsupportedWhy")} />
        ) : (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            {/* One band of figures, no bar (spec 0053, FR-004): each count once, its label a link to the tab or filter that shows it; the system and the explanations of the statuses at its side. */}
            <div data-inv-summary="" style={enter(1)} className="enter-rise">
              <SummaryStrip
                label={t("inv.dist")}
                figures={stripOf(scope, offersBundles ? bundleList.length : undefined).map((entry) => ({
                  label: t(`inv.fig.${entry.key}`),
                  icon: conceptIcon(entry.key),
                  value: entry.value,
                  tone: (entry.key === "outdated" || entry.key === "failed") && entry.value > 0 ? (entry.key === "failed" ? "error" : "warn") : undefined,
                  href: entry.status ? url.href({ status: entry.status, item: null, bundle: null }) : url.href({ status: null, category: null, item: null, bundle: null }),
                }))}
                aside={
                  <>
                    <InventoryIntro system={data.data?.system ?? null} />
                    <LegendToggle open={legendOpen} controls={legendId} onToggle={toggleLegend} />
                  </>
                }
                after={<StatusLegend items={scope} id={legendId} open={legendOpen} className="px-0 pb-1" />}
              />
            </div>
            {/* The status is the tab of the list, with how many items each holds; the category is a select in the header of the list (spec 0046, FR-005). */}
            <Tabs
              base={base}
              marker="data-page-tabs"
              label={t("inv.filter")}
              value={view === "bundles" ? "bundles" : filter}
              replace
              items={[
                ...(offersBundles ? [{ id: "bundles", label: t("bun.tab"), icon: conceptIcon("bundles"), href: url.href({ status: null, category: null, item: null, bundle: null }), count: bundleList.length }] : []),
                ...FILTERS.map((value) => ({ id: value, label: upper(t(`filter.${value}`)), icon: conceptIcon(value), href: url.href({ status: value === "all" ? (offersBundles ? "all" : null) : value, item: null, bundle: null }), count: scope.filter((entry) => passes(entry, value)).length })),
              ]}
            />
            {view === "bundles" ? (
              <TabPanel base={base} value="bundles">
                <div className="@container flex min-w-0 flex-1 flex-col gap-3">
                  <p className="m-0 text-sm text-ink-2">{t("bun.intro")}</p>
                  <BundleGrid bundles={bundleList} href={(bundle) => kitHref(bundle.id)} onInstall={(bundle) => installBundle(bundle)} onUpdate={(bundle) => updateItems(bundle, bundle.outdated)} first={2} />
                </div>
              </TabPanel>
            ) : (
            <TabPanel base={base} value={filter} className="lg:flex-row lg:items-start">
              {/* A container: the row buttons follow the width of this column, not of the window (Hallmark sweep of spec 0042). */}
              <Panel aria-labelledby={listId} className="@container flex h-auto min-w-0 flex-1 flex-col">
                <PanelHeader id={listId} icon={category ? categoryIcon(category) : conceptIcon("inventory")} title={t("inv.items")}>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                    <CategorySelect categories={categories} current={category} className="w-64 max-w-full" />
                    <span className="num text-sm text-ink-2">{t("inv.count", { n: visible.length })}</span>
                  </div>
                </PanelHeader>
                {markedItems.length ? (
                  <div className="px-4 pt-3">
                    <SelectionBar marked={markedItems} onAction={act} onClear={() => setMarked(new Set())} />
                  </div>
                ) : null}
                {visible.length ? (
                  <InventoryGrid
                    flush
                    items={visible}
                    href={(item: InventoryItem) => toolHref(item.id, currentListHref === "/inventory?status=all" ? undefined : currentListHref)}
                    selection={{ selected: marked, onChange: setMarked, rowLabel: (id) => t("inv.mark", { id }), allLabel: t("inv.markVisible"), reach: (id) => visible.some((item) => item.id === id && markable(item)) }}
                    onAction={act}
                  />
                ) : (
                  <EmptyNote
                    framed={false}
                    className="p-4"
                    icon={FilterClearIcon}
                    title={t(filter === "all" ? "empty.all" : emptyKey(filter))}
                    body={t(filter !== "all" || category ? "inv.emptyWhy" : "inv.emptyAllWhy")}
                    action={
                      filter !== "all" || category ? (
                        <Button onClick={() => url.set({ status: null, category: null, item: null })}>
                          <FilterClearIcon size={16} aria-hidden="true" />
                          {t("inv.showAll")}
                        </Button>
                      ) : undefined
                    }
                  />
                )}
              </Panel>
            </TabPanel>
            )}
          </div>
        )}
      </RegionState>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (!changed) return;
            setMarked(new Set());
            data.reload();
            bundles.reload();
          }}
        />
      ) : null}
    </>
  );
}
