/**
 * The modules of the installed collections (spec 0113). The service searches
 * and gives pages of 50; while it still reads the other collections it answers
 * with the ones it has, and the page asks again.
 */
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FilterX, Info } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleModuleSummary } from "../../lib/types.ts";
import { detailState, useScreenState } from "../../lib/url.ts";
import { CALLS, type AnsibleCalls, type Target } from "./ansible.ts";
import { CodeName } from "./docs.tsx";
import { Notes } from "./Notes.tsx";
import { CARD_LINK, ReadFailure, usePhone, useRead } from "./parts.tsx";
import { moduleHref } from "./routes.ts";

export const MODULES_PER_PAGE = 50;
const TYPING_MS = 250;
const AGAIN_MS = 1500;

/** A value that follows another one once it stops changing. */
function useSettled(value: string, wait: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

export function ModulesTab({ target, calls = CALLS }: { target: Target; calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const phone = usePhone();
  const screen = useScreenState();
  const { project } = target;
  const typed = screen.get("q") ?? "";
  const search = useSettled(typed, TYPING_MS);
  const [first, setFirst] = useState(typed);
  const page = Math.max(1, Number(screen.get("page")) || 1);
  // Another search starts at its first page.
  useEffect(() => {
    if (typed === first) return;
    setFirst(typed);
    screen.set({ page: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);
  const list = useRead(() => calls.read(project, "modules", { ...(search.trim() ? { search: search.trim() } : {}), page: String(page), limit: String(MODULES_PER_PAGE) }), [project, search, page]);
  const { data, reload } = list;
  useEffect(() => {
    if (!data?.loading || list.loading) return;
    const timer = setTimeout(reload, AGAIN_MS);
    return () => clearTimeout(timer);
  }, [data, list.loading, reload]);

  const label = t("ans.md.list", { name: project });
  const pages = data ? Math.max(1, Math.ceil(data.total / data.perPage)) : 1;
  const columns = useMemo<GridColumn<AnsibleModuleSummary>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", enableSorting: false, cell: (cell) => <span className="inline-block min-w-56 font-mono text-code break-words"><CodeName name={cell.row.original.name} /></span> },
      { id: "collection", header: t("ans.md.collection"), accessorKey: "collection", enableSorting: false, nowrap: true, cell: (cell) => <span className="font-mono text-code">{cell.row.original.collection}</span> },
      { id: "summary", header: t("ans.md.summary"), accessorKey: "summary", enableSorting: false, grow: true, cell: (cell) => <span lang="en">{cell.row.original.summary}</span> },
    ],
    [t],
  );
  const href = (module: AnsibleModuleSummary) => moduleHref(target, module.name);
  const count = !data ? "" : data.total === 1 ? t("ans.md.one") : pages === 1 ? t("ans.md.many", { n: data.total }) : t("ans.md.pages", { n: data.total, page: data.page, pages });

  if (list.failed && !data) return <ReadFailure refusal={list.refusal} message={t("ans.md.error")} onRetry={reload} />;
  return (
    <>
      <FilterBar param="q" label={t("ans.md.search")} placeholder={t("ans.md.searchHint")} aside={<span role="status" className="num">{count}</span>} />
      {data?.loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-2">
          <Info size={16} aria-hidden="true" className="shrink-0" />
          {data.collections.total === null ? t("ans.md.loadingSome") : t("ans.md.loading", { read: data.collections.read, total: data.collections.total })}
        </p>
      ) : null}
      {data && !data.loading ? <Notes label={t("ans.md.warnings")} items={data.warnings.map((warning) => warning.message)} /> : null}
      <RegionState
        loading={list.loading}
        failed={list.failed}
        ready={data !== undefined}
        empty={data?.items.length === 0 && !data.loading}
        skeleton={<GridSkeleton columns={3} rows={8} />}
        error={t("ans.md.error")}
        onRetry={reload}
        whenEmpty={
          <EmptyNote
            icon={FilterX}
            title={t("ans.md.none")}
            body={t("ans.md.noneBody")}
            className="max-w-none"
            action={<Button onClick={() => (typed || page > 1 ? screen.set({ q: null, page: null }) : reload())}>{t(typed || page > 1 ? "ans.md.clear" : "ans.reload")}</Button>}
          />
        }
      >
        {phone ? (
          <ul aria-label={label} className="flex flex-col rounded-lg border border-rule bg-raised">
            {(data?.items ?? []).map((module) => (
              <li key={module.name} className="relative flex flex-col gap-1 border-b border-rule px-4 py-3 last:border-b-0">
                <Link href={href(module)} state={detailState()} className={`${CARD_LINK} font-mono text-code`}>
                  <CodeName name={module.name} />
                </Link>
                <span lang="en" className="text-sm text-ink-2">{module.summary}</span>
              </li>
            ))}
          </ul>
        ) : (
          <DataGrid<AnsibleModuleSummary> label={label} columns={columns} rows={data?.items ?? []} rowId={(module) => module.name} href={href} linkState={detailState} link="name" />
        )}
        {pages > 1 ? (
          <nav aria-label={count} className="flex items-center justify-between gap-3">
            <Button aria-label={t("ans.md.previous")} disabled={page <= 1} onClick={() => screen.set({ page: page === 2 ? null : String(page - 1) })}>
              <ChevronLeft size={16} aria-hidden="true" />
              <span className="max-sm:hidden">{t("ans.md.previous")}</span>
            </Button>
            <Button aria-label={t("ans.md.next")} disabled={page >= pages} onClick={() => screen.set({ page: String(page + 1) })}>
              <span className="max-sm:hidden">{t("ans.md.next")}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </nav>
        ) : null}
      </RegionState>
    </>
  );
}
