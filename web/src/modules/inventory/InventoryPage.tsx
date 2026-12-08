/**
 * Inventory of the web (spec 0034, US-001): the screen of the TUI with the
 * same data and actions. Categories on the left, the table of items in the
 * middle and the detail of the open item on the right. Category, status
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
 * Keys, as in the TUI: `i` installs, `U` updates and `r` removes the marked
 * items, `a` marks the visible ones and `s` moves to the next status filter.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { ChartNoAxesColumn, FilterX, PackageX, RefreshCw } from "lucide-react";
import { GridSkeleton } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Segmented } from "../../components/ui/misc.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { CategoryList, CategorySelect } from "./CategoryList.tsx";
import { InventoryGrid } from "./InventoryGrid.tsx";
import { ItemDetail } from "./ItemDetail.tsx";
import { InventoryIntro } from "./InventoryIntro.tsx";
import { LegendToggle, StatusLegend, useLegend } from "./StatusLegend.tsx";
import { SelectionBar } from "./SelectionBar.tsx";
import { allows, emptyKey, FILTERS, isFilter, legendOf, markable, passes, toneOf, type Filter, type Verb } from "./model.ts";

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function InventoryPage() {
  const { t } = useI18n();
  const url = useUrlState();
  const data = useResource(api.inventory, []);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState<OperationAsk>();
  const distId = useId();
  const legendId = useId();
  const [legendOpen, toggleLegend] = useLegend();

  const category = url.get("category");
  const filter: Filter = isFilter(url.get("status")) ? (url.get("status") as Filter) : "all";
  const categories = data.data?.categories ?? [];
  const all = useMemo(() => categories.flatMap((entry) => entry.items), [categories]);
  const scope = useMemo(() => (category ? (categories.find((entry) => entry.id === category)?.items ?? []) : all), [categories, all, category]);
  const visible = useMemo(() => scope.filter((item) => passes(item, filter)), [scope, filter]);
  const unsupported = !!data.data && !data.data.system && !categories.length;
  const open = all.find((item) => item.id === url.get("item"));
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

  return (
    <>
      <PageHeader title={t("tab.inventory")} description={t("sub.inventory")} actions={
          <Button onClick={data.reload}>
            <RefreshCw size={16} aria-hidden="true" />
            <ActionText>{t("mod.reload")}</ActionText>
          </Button>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<GridSkeleton columns={6} rows={8} />} error={t("inv.error")} onRetry={data.reload}>
        {unsupported ? (
          <EmptyNote icon={PackageX} title={t("empty.unsupported")} body={t("inv.unsupportedWhy")} />
        ) : (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            {/* One summary: the counts of each status once, as parts of a whole, and their explanations one click away (spec 0045, FR-004 and FR-006). */}
            <Panel data-inv-summary="" aria-labelledby={distId} style={enter(1)} className="enter-rise">
              <PanelHeader id={distId} title={t("inv.dist")} icon={ChartNoAxesColumn}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <InventoryIntro system={data.data?.system ?? null} />
                  <LegendToggle open={legendOpen} controls={legendId} onToggle={toggleLegend} />
                </div>
              </PanelHeader>
              <div className="p-4">
                <Distribution label={t("inv.dist")} parts={legendOf(scope).map(({ status, count }) => ({ key: status, label: t(`status.${status}`), value: count, tone: toneOf(status) }))} />
              </div>
              <StatusLegend items={scope} id={legendId} open={legendOpen} />
            </Panel>
            <div style={enter(2)} className="enter-rise flex flex-col gap-gutter lg:flex-row lg:items-start">
              <CategoryList categories={categories} current={category} narrow={!!open} />
              {/* A container: the row buttons follow the width of this column, not of the window (Hallmark sweep of spec 0042). */}
              <div className="@container flex min-w-0 flex-1 flex-col gap-3">
                {/* Where the category rail does not fit, the categories are a select; on a phone the status filter sits beside it, on one line (spec 0045, NFR-003). */}
                <div data-phone-filters="" className={cn("grid grid-cols-2 gap-2 max-sm:grid-cols-[minmax(0,1fr)_auto]", open ? "2xl:hidden" : "lg:hidden")}>
                  <CategorySelect categories={categories} current={category} className="min-w-0 sm:col-span-2" />
                  <div className="min-w-0 sm:hidden">
                    <Select aria-label={t("inv.filter")} value={filter} onChange={(event) => url.set({ status: event.target.value === "all" ? null : event.target.value, item: null })}>
                      {FILTERS.map((value) => (
                        <option key={value} value={value}>
                          {upper(t(`filter.${value}`))}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <FilterBar aside={t("inv.count", { n: visible.length })}>
                  {/* The four filters as a segmented group from 40rem; on a phone they are the select above. Marking what is visible is the toggle of the table header, and the key a. */}
                  <div className="max-w-full overflow-x-auto max-sm:hidden">
                    <Segmented
                      label={t("inv.filter")}
                      value={filter}
                      onChange={(value) => url.set({ status: value === "all" ? null : value, item: null })}
                      options={FILTERS.map((value) => ({ value, label: upper(t(`filter.${value}`)) }))}
                    />
                  </div>
                </FilterBar>
                {markedItems.length ? <SelectionBar marked={markedItems} onAction={act} onClear={() => setMarked(new Set())} /> : null}
                {visible.length ? (
                  <InventoryGrid
                    items={visible}
                    activeId={open?.id}
                    narrow={!!open}
                    href={(item: InventoryItem) => url.href({ item: item.id })}
                    selection={{ selected: marked, onChange: setMarked, rowLabel: (id) => t("inv.mark", { id }), allLabel: t("inv.markVisible"), reach: (id) => visible.some((item) => item.id === id && markable(item)) }}
                    onAction={act}
                  />
                ) : (
                  <EmptyNote
                    icon={FilterX}
                    title={t(filter === "all" ? "empty.all" : emptyKey(filter))}
                    body={t(filter !== "all" || category ? "inv.emptyWhy" : "inv.emptyAllWhy")}
                    action={
                      filter !== "all" || category ? (
                        <Button onClick={() => url.set({ status: null, category: null, item: null })}>
                          <FilterX size={16} aria-hidden="true" />
                          {t("inv.showAll")}
                        </Button>
                      ) : undefined
                    }
                  />
                )}
              </div>
              {open ? <ItemDetail item={open} closeHref={url.href({ item: null })} onAction={act} /> : null}
            </div>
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
          }}
        />
      ) : null}
    </>
  );
}
