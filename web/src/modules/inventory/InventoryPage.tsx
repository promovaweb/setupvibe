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
 * Keys, as in the TUI: `i` installs, `U` updates and `r` removes the marked
 * items, `a` marks the visible ones and `s` moves to the next status filter.
 */
import { useEffect, useMemo, useState } from "react";
import { GridSkeleton } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Segmented } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { CategoryList } from "./CategoryList.tsx";
import { InventoryGrid } from "./InventoryGrid.tsx";
import { ItemDetail } from "./ItemDetail.tsx";
import { InventoryIntro } from "./InventoryIntro.tsx";
import { StatusLegend } from "./StatusLegend.tsx";
import { emptyKey, FILTERS, isFilter, passes, type Filter } from "./model.ts";

type Verb = "install" | "update" | "remove";
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function InventoryPage() {
  const { t } = useI18n();
  const url = useUrlState();
  const data = useResource(api.inventory, []);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState<OperationAsk>();

  const category = url.get("category");
  const filter: Filter = isFilter(url.get("status")) ? (url.get("status") as Filter) : "all";
  const categories = data.data?.categories ?? [];
  const all = useMemo(() => categories.flatMap((entry) => entry.items), [categories]);
  const scope = useMemo(() => (category ? (categories.find((entry) => entry.id === category)?.items ?? []) : all), [categories, all, category]);
  const visible = useMemo(() => scope.filter((item) => passes(item, filter)), [scope, filter]);
  const unsupported = !!data.data && !data.data.system && !categories.length;
  const open = all.find((item) => item.id === url.get("item"));

  const act = (verb: Verb, ids: string[]) => {
    if (!ids.length) return;
    const title = t(`inv.op.${verb}`, { ids: ids.join(", ") });
    if (verb === "remove") setAsk(removal(title, { command: ["remove"], args: ids, fixed: ["--yes"] }, t("inv.removeWarning")));
    else setAsk({ title, request: { command: [verb], args: ids } });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "i") act("install", [...marked]);
      else if (event.key === "U") act("update", [...marked]);
      else if (event.key === "r") act("remove", [...marked]);
      else if (event.key === "a") setMarked(new Set(visible.map((item) => item.id)));
      else if (event.key === "s") url.set({ status: FILTERS[(FILTERS.indexOf(filter) + 1) % FILTERS.length]!, item: null }, { replace: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <PageHeader title={t("tab.inventory")} description={t("sub.inventory")} actions={<Button onClick={data.reload}>{t("mod.reload")}</Button>} />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<GridSkeleton columns={6} rows={8} />} error={t("inv.error")} onRetry={data.reload}>
        {unsupported ? (
          <EmptyNote title={t("empty.unsupported")} />
        ) : (
          <div className="flex flex-col gap-4">
            <InventoryIntro system={data.data?.system ?? null} />
            <StatusLegend items={scope} />
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
              <CategoryList categories={categories} current={category} />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <FilterBar aside={t("inv.count", { n: visible.length })}>
                  <Segmented
                    label={t("inv.filter")}
                    value={filter}
                    onChange={(value) => url.set({ status: value === "all" ? null : value, item: null })}
                    options={FILTERS.map((value) => ({ value, label: upper(t(`filter.${value}`)) }))}
                  />
                </FilterBar>
                {marked.size ? (
                  <div role="region" aria-label={t("inv.selection")} className="flex flex-wrap items-center gap-2 rounded-md border border-accent px-3 py-2">
                    <p role="status" className="mr-auto text-sm font-medium">
                      {t(marked.size === 1 ? "inv.markedOne" : "inv.markedMany", { n: marked.size })}
                    </p>
                    <Button variant="primary" onClick={() => act("install", [...marked])}>
                      {t("btn.install")}
                    </Button>
                    <Button onClick={() => act("update", [...marked])}>{t("btn.update")}</Button>
                    <Button variant="danger" onClick={() => act("remove", [...marked])}>
                      {t("btn.remove")}
                    </Button>
                    <Button variant="ghost" onClick={() => setMarked(new Set())}>
                      {t("inv.clear")}
                    </Button>
                  </div>
                ) : null}
                {visible.length ? (
                  <InventoryGrid
                    items={visible}
                    activeId={open?.id}
                    href={(item: InventoryItem) => url.href({ item: item.id })}
                    selection={{ selected: marked, onChange: setMarked, rowLabel: (id) => t("inv.mark", { id }), allLabel: t("inv.markVisible") }}
                  />
                ) : (
                  <EmptyNote
                    title={t(filter === "all" ? "empty.all" : emptyKey(filter))}
                    action={filter !== "all" || category ? <Button onClick={() => url.set({ status: null, category: null, item: null })}>{t("inv.showAll")}</Button> : undefined}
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
