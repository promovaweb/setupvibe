/**
 * Dedicated page of an install bundle at `/inventory/kit-<id>` (spec 0058):
 * header with Back link to `/inventory`, distinct icon, title, description,
 * summarized state and Install/Update actions; then a Panel with a status
 * filter and a full-width DataGrid of the tools in bundle order.
 *
 * Short descriptions are enriched from `GET /api/v1/inventory` (no new
 * backend route). Pinned version is intentionally omitted (DEC-005): only the
 * installed version is shown unless the API exposes `stableVersion` (mise).
 * Missing and outdated items carry a Switch to exclude them before running
 * `bundle install <id> --exclude ...` or `update <ids>` via OperationDialog.
 */
import { ArrowLeft } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { Panel, PanelHeader, Segmented, StateBadge } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { ApiError, api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { Bundle, BundleDetails, BundleItem, InventoryItem } from "../../lib/types.ts";
import { BADGE } from "./BundleBento.tsx";
import { BUNDLE_ICON_COMPONENTS, bundleItemPasses, kitHref } from "./bundles.ts";
import { toolHref } from "./ToolPage.tsx";
import { FILTERS, toneOf, type Filter } from "./model.ts";

interface ToolRow extends BundleItem {
  description: string;
}

const DETAIL_SECTIONS: ReadonlyArray<keyof BundleDetails> = ["purpose", "whatItDoes", "audience", "included", "configures", "firstSteps"];
const GuideIcon = conceptIcon("guide");
const InstallIcon = conceptIcon("install");
const UpdateIcon = conceptIcon("update");
const RefreshIcon = conceptIcon("refresh");
const FilterClearIcon = conceptIcon("filterClear");
const EmptyPackageIcon = conceptIcon("emptyPackage");
const FallbackKitIcon = conceptIcon("inventory");

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function localizedDescription(
  source: { en: string; "pt-BR": string } | string | undefined,
  language: "pt-BR" | "en",
): string {
  if (!source) return "—";
  if (typeof source === "string") return source;
  return source[language] || source.en || "—";
}

function shortVersion(value: string | null | undefined) {
  if (!value) return "—";
  return /^[0-9a-f]{40}$/.test(value) ? <span title={value}>{value.slice(0, 7)}</span> : value;
}

export function BundlePage({ kitId }: { kitId: string }) {
  const { t, language } = useI18n();
  const bundleRes = useResource(async () => {
    try {
      const data = await api.bundle(kitId);
      return { bundle: data.bundle, notFound: false as const };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return { bundle: undefined, notFound: true as const };
      throw error;
    }
  }, [kitId]);
  const invRes = useResource(api.inventory, []);
  const [filter, setFilter] = useState<Filter>("all");
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState<OperationAsk>();
  const aboutId = useId();
  const tableId = useId();

  const bundle = bundleRes.data?.bundle;
  const notFound = Boolean(bundleRes.data?.notFound);

  const inventoryById = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const cat of invRes.data?.categories ?? []) {
      for (const item of cat.items) map.set(item.id, item);
    }
    return map;
  }, [invRes.data]);

  const rows = useMemo<ToolRow[]>(() => {
    if (!bundle) return [];
    return bundle.items.map((item) => ({
      ...item,
      description: localizedDescription(item.description ?? inventoryById.get(item.id)?.description, language),
    }));
  }, [bundle, inventoryById, language]);

  const visible = useMemo(() => rows.filter((item) => bundleItemPasses(item, filter)), [rows, filter]);
  const hasStable = useMemo(() => rows.some((item) => Boolean(item.stableVersion)), [rows]);

  const choosable = useMemo(() => {
    if (!bundle) return new Set<string>();
    return new Set([...bundle.missing, ...bundle.outdated]);
  }, [bundle]);

  /** Selected set for DataGrid Switch: choosable items that are NOT excluded. */
  const included = useMemo(() => {
    const next = new Set<string>();
    for (const id of choosable) if (!excluded.has(id)) next.add(id);
    return next;
  }, [choosable, excluded]);

  const onSelectionChange = (next: Set<string>) => {
    const nextExcluded = new Set<string>();
    for (const id of choosable) if (!next.has(id)) nextExcluded.add(id);
    setExcluded(nextExcluded);
  };

  const targets = bundle ? bundle.missing.filter((id) => !excluded.has(id)) : [];
  const updates = bundle ? bundle.outdated.filter((id) => !excluded.has(id)) : [];

  const installBundle = (b: Bundle) => {
    const excludedMissing = b.missing.filter((id) => excluded.has(id));
    const name = b.name[language];
    setAsk({
      title: excludedMissing.length ? t("bun.op.installExcept", { name, ids: excludedMissing.join(", ") }) : t("bun.op.install", { name }),
      request: { command: ["bundle", "install"], args: [b.id], ...(excludedMissing.length ? { options: { exclude: excludedMissing.join(",") } } : {}) },
    });
  };

  const updateItems = (ids: string[]) => {
    if (!ids.length) return;
    setAsk({ title: t("bun.op.update", { ids: ids.join(", ") }), request: { command: ["update"], args: ids } });
  };

  const columns = useMemo<GridColumn<ToolRow>[]>(
    () => [
      {
        id: "tool",
        header: t("bun.col.tool"),
        accessorKey: "name",
        cell: (cell) => {
          const item = cell.row.original;
          return (
            <span className="flex max-w-[11rem] min-w-0 flex-col">
              <span className="font-medium leading-snug text-ink">{item.name}</span>
              <code className="truncate font-mono text-xs text-muted">{item.id}</code>
            </span>
          );
        },
      },
      {
        id: "description",
        header: t("bun.col.description"),
        accessorKey: "description",
        wide: true,
        grow: true,
        cell: (cell) => (
          <span title={cell.row.original.description} className="line-clamp-2 max-w-[20rem] whitespace-normal text-sm leading-snug text-ink-2">
            {cell.row.original.description}
          </span>
        ),
      },
      ...(hasStable
        ? [
            {
              id: "stable",
              header: t("bun.col.stable"),
              accessorFn: (item: ToolRow) => item.stableVersion ?? "",
              numeric: true,
              wide: true,
              cell: (cell: { row: { original: ToolRow } }) => shortVersion(cell.row.original.stableVersion),
            } as GridColumn<ToolRow>,
          ]
        : []),
      {
        id: "installed",
        header: t("bun.col.installed"),
        accessorFn: (item) => item.installed ?? "",
        numeric: true,
        wide: true,
        cell: (cell) => shortVersion(cell.row.original.installed),
      },
      {
        id: "status",
        header: t("bun.col.status"),
        accessorKey: "status",
        cell: (cell) => (
          <span className="whitespace-nowrap">
            <StatusBadge tone={toneOf(cell.row.original.status)}>{t(`status.${cell.row.original.status}`)}</StatusBadge>
          </span>
        ),
      },
      {
        id: "method",
        header: t("bun.col.method"),
        accessorFn: (item) => item.method ?? "",
        wide: true,
        nowrap: true,
        cell: (cell) => <code className="whitespace-nowrap font-mono text-xs text-ink-2">{cell.row.original.method || "—"}</code>,
      },
    ],
    [t, hasStable],
  );

  const Icon = bundle ? (BUNDLE_ICON_COMPONENTS[bundle.icon] ?? FallbackKitIcon) : FallbackKitIcon;
  const reloadAll = () => {
    bundleRes.reload();
    invRes.reload();
  };

  if (notFound) {
    return (
      <>
        <PageHeader
          title={t("tab.inventory")}
          actions={
            <Button variant="outline" asChild>
              <Link href="/inventory">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("bun.back")}
              </Link>
            </Button>
          }
        />
        <EmptyNote
          icon={EmptyPackageIcon}
          title={t("bun.notFound")}
          body={t("bun.notFoundWhy", { id: kitId })}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={bundle ? bundle.name[language] : kitId}
        description={bundle?.description[language]}
        meta={
          bundle ? (
            <div className="flex flex-wrap items-center gap-3">
              <span data-kit-icon="" aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-md border border-rule bg-well text-ink">
                <Icon size={18} />
              </span>
              <StateBadge state={BADGE[bundle.state]}>{t(`bundle.state.${bundle.state}`)}</StateBadge>
              <span data-bundle-summary="" className="num text-sm text-ink-2">
                {t("bun.installedCount", { done: bundle.done, total: bundle.total })}
              </span>
            </div>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/inventory">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("bun.back")}
              </Link>
            </Button>
            {bundle && targets.length > 0 ? (
              <Button variant="primary" onClick={() => installBundle(bundle)}>
                <InstallIcon size={16} aria-hidden="true" />
                {t("bun.install")}
              </Button>
            ) : null}
            {bundle && updates.length > 0 ? (
              <Button variant={targets.length ? "outline" : "primary"} onClick={() => updateItems(updates)}>
                <UpdateIcon size={16} aria-hidden="true" />
                {t("bun.update")}
              </Button>
            ) : null}
            <Button variant="outline" onClick={reloadAll}>
              <RefreshIcon size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      <RegionState
        loading={bundleRes.loading}
        failed={bundleRes.failed}
        ready={Boolean(bundle)}
        skeleton={<GridSkeleton columns={5} rows={6} />}
        error={t("bun.error")}
        onRetry={reloadAll}
      >
        {bundle ? (
          <div data-layout="fluid" data-kit-page={bundle.id} className="flex flex-col gap-gutter">
            {bundle.details ? (
              <Panel data-kit-details="" aria-labelledby={aboutId} style={enter(0)} className="enter-rise flex h-auto min-w-0 flex-col">
                <PanelHeader id={aboutId} icon={GuideIcon} title={t("bun.about")} />
                <div className="grid grid-cols-1 gap-x-8 gap-y-5 p-4 xl:grid-cols-2">
                  {DETAIL_SECTIONS.map((key) => {
                    const entry = bundle.details?.[key];
                    const text = entry?.[language] || entry?.en;
                    if (!text) return null;
                    const DetailIcon = conceptIcon(key);
                    return (
                      <section key={key} data-kit-detail={key} className="flex min-w-0 flex-col gap-1.5">
                        <h3 className="m-0 flex items-center gap-1.5 font-display text-sm font-semibold text-ink">
                          <DetailIcon size={14} aria-hidden="true" className="shrink-0 text-muted" />
                          {t(`bun.detail.${key}`)}
                        </h3>
                        <p className="m-0 measure break-words text-sm leading-relaxed text-ink-2">
                          <InlineCode text={text} />
                        </p>
                      </section>
                    );
                  })}
                </div>
              </Panel>
            ) : null}
            <Panel aria-labelledby={tableId} style={enter(1)} className="enter-rise @container flex h-auto min-w-0 flex-col">
              <PanelHeader id={tableId} icon={conceptIcon("inventory")} title={t("bun.items")}>
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <Segmented
                    label={t("bun.filter")}
                    value={filter}
                    onChange={(next) => setFilter(next as Filter)}
                    options={FILTERS.map((value) => ({
                      value,
                      label: upper(t(`filter.${value}`)),
                      icon: conceptIcon(value),
                    }))}
                  />
                  <span className="num text-sm text-ink-2">{t("inv.count", { n: visible.length })}</span>
                </div>
              </PanelHeader>
              {visible.length ? (
                <DataGrid
                  flush
                  label={t("bun.items")}
                  columns={columns}
                  rows={visible}
                  rowId={(item) => item.id}
                  href={(item) => toolHref(item.id)}
                  linkState={() => ({ from: kitHref(bundle.id) })}
                  link="tool"
                  selection={
                    choosable.size
                      ? {
                          selected: included,
                          onChange: onSelectionChange,
                          rowLabel: (id) => t("bun.include", { id }),
                          allLabel: t("inv.markVisible"),
                          reach: (id) => choosable.has(id),
                        }
                      : undefined
                  }
                />
              ) : (
                <EmptyNote
                  framed={false}
                  className="p-4"
                  icon={FilterClearIcon}
                  title={t("bun.emptyTools")}
                  body={t("bun.emptyToolsWhy")}
                  action={
                    <Button variant="outline" onClick={() => setFilter("all")}>
                      <FilterClearIcon size={16} aria-hidden="true" />
                      {t("bun.clearFilter")}
                    </Button>
                  }
                />
              )}
            </Panel>
          </div>
        ) : null}
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (!changed) return;
            setExcluded(new Set());
            reloadAll();
          }}
        />
      ) : null}
    </>
  );
}
