/**
 * The roles and collections of a project (spec 0113): what it asks and is
 * missing comes first. The ones that came with the system, which are often
 * dozens, wait behind a button that counts them. An installation brings only what the requirements file
 * asks, and nothing enters or leaves without its plan.
 */
import { useMemo, useState } from "react";
import { ArrowUpCircle, ChevronDown, ChevronUp, Download, EllipsisVertical, Package, RefreshCw, SearchX, Trash2, TriangleAlert } from "lucide-react";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleGalaxyItem } from "../../lib/types.ts";
import { useScreenState } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, type AnsibleCalls, type AnsibleData } from "./ansible.ts";
import { AnsibleOperation, type AnsibleAsk } from "./AnsibleOperation.tsx";
import { Notes } from "./Notes.tsx";
import { GRID_MENU, ReadFailure, Section, usePhone, useRead } from "./parts.tsx";

/** Six columns with a path need more than a tablet has. */
const NARROW = "(max-width: 64rem)";
/** What is asked and missing comes first; the rest keeps the order of the service. */
export const missingFirst = (items: readonly AnsibleGalaxyItem[]) => [...items.filter((item) => item.missing !== false), ...items.filter((item) => item.missing === false)];
const idOf = (item: AnsibleGalaxyItem) => `${item.kind} ${item.folder} ${item.name}`;

export function GalaxyTab({ project, calls = CALLS }: { project: string; calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const cards = usePhone(NARROW);
  const screen = useScreenState();
  const [asked, setAsked] = useState<GalaxyAsk>();
  const list = useRead(() => calls.read(project, "galaxy"), [project]);
  const items = useMemo(() => missingFirst([...(list.data?.roles ?? []), ...(list.data?.collections ?? [])]), [list.data]);
  const missing = items.filter((item) => item.missing).length;
  // What came with the system and nobody asked for: alone, it is what there is to show.
  const system = items.filter((item) => item.locked === "system" && !item.requested);
  const mixed = system.length > 0 && system.length < items.length;
  const whole = screen.get("system") === "all";
  const search = (screen.get("q") ?? "").trim().toLowerCase();
  // A search looks at everything, whatever is on the page.
  const shown = search ? items.filter((item) => item.name.toLowerCase().includes(search)) : mixed && !whole ? items.filter((item) => !system.includes(item)) : items;
  const label = t("ans.gx.list", { name: project });

  const version = (item: AnsibleGalaxyItem) =>
    item.missing ? (
      <StatusBadge tone="warn">{t("ans.gx.missing")}</StatusBadge>
    ) : (
      <span className="flex flex-col items-start gap-1">
        {item.version ? <span className="font-mono text-code">{item.version}</span> : item.missing === null ? <StatusBadge tone="off">{t("ans.gx.unknown")}</StatusBadge> : <span className="text-ink-2">—</span>}
        {item.used || item.missing === null ? null : <span className="text-xs text-ink-2">{t("ans.gx.unused")}</span>}
      </span>
    );
  const askedVersion = (item: AnsibleGalaxyItem) => (item.requested ? item.requestedVersion ? <span className="font-mono text-code">{item.requestedVersion}</span> : t("ans.gx.any") : <span className="text-ink-2">—</span>);
  const origin = (item: AnsibleGalaxyItem) => (
    <span className="flex min-w-0 flex-col">
      {t(`ans.gx.origin.${item.origin.kind}`)}
      {item.origin.address ? <span className="font-mono text-xs wrap-anywhere text-ink-2">{item.origin.address}</span> : null}
    </span>
  );
  const menu = (item: AnsibleGalaxyItem) =>
    item.locked || item.missing !== false ? null : (
      <DropdownMenu label={t("mod.actionsOf", { name: item.name })} trigger={<EllipsisVertical size={16} aria-hidden="true" />} items={[{ label: t("ans.remove"), icon: Trash2, onSelect: () => setAsked({ kind: "remove", item }) }]} />
    );
  const columns = useMemo<GridColumn<AnsibleGalaxyItem>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", nowrap: true, cell: (cell) => <span className="font-mono text-code">{cell.row.original.name}</span> },
      { id: "kind", header: t("ans.gx.type"), accessorFn: (item) => t(`ans.gx.${item.kind}`), nowrap: true },
      { id: "version", header: t("ans.gx.version"), accessorFn: (item) => item.version ?? "", cell: (cell) => version(cell.row.original) },
      { id: "asked", header: t("ans.gx.asked"), accessorFn: (item) => item.requestedVersion ?? "", nowrap: true, cell: (cell) => askedVersion(cell.row.original) },
      { id: "origin", header: t("ans.gx.origin"), accessorFn: (item) => t(`ans.gx.origin.${item.origin.kind}`), nowrap: true, cell: (cell) => origin(cell.row.original) },
      { id: "folder", header: t("ans.gx.folder"), accessorKey: "folder", grow: true, cell: (cell) => <span className="font-mono text-xs wrap-anywhere">{cell.row.original.folder}</span> },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  if (list.failed && !list.data) return <ReadFailure refusal={list.refusal} message={t("ans.gx.error")} onRetry={list.reload} />;
  return (
    <>
      <RegionState
        loading={list.loading}
        failed={list.failed}
        ready={list.data !== undefined}
        empty={items.length === 0}
        skeleton={<GridSkeleton columns={6} rows={5} />}
        error={t("ans.gx.error")}
        onRetry={list.reload}
        whenEmpty={
          <EmptyNote
            icon={Package}
            title={t("ans.gx.none")}
            body={t("ans.gx.noneBody")}
            className="max-w-none"
            action={
              <Button onClick={list.reload}>
                <RefreshCw size={16} aria-hidden="true" />
                {t("ans.reload")}
              </Button>
            }
          />
        }
      >
        {missing ? (
          <Alert variant="warning" role="note" className="py-3">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <p className="font-medium">{missing === 1 ? t("ans.gx.missingOne") : t("ans.gx.missingMany", { n: missing })}</p>
              <Button variant="primary" onClick={() => setAsked({ kind: "install" })}>
                <Download size={16} aria-hidden="true" />
                {t("ans.gx.installMissing")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        <Notes label={t("ans.gx.warnings")} items={list.data?.warnings ?? []} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {items.some((item) => item.requested) ? (
            <Button onClick={() => setAsked({ kind: "upgrade" })}>
              <ArrowUpCircle size={16} aria-hidden="true" />
              {t("ans.gx.upgrade")}
            </Button>
          ) : null}
          <Button busy={list.loading} disabled={list.loading} onClick={list.reload}>
            {list.loading ? null : <RefreshCw size={16} aria-hidden="true" />}
            {t("ans.reload")}
          </Button>
        </div>
        {items.length > 8 ? <FilterBar param="q" label={t("ans.gx.search")} placeholder={t("ans.gx.searchHint")} /> : null}
        {shown.length === 0 ? (
          <EmptyNote icon={SearchX} title={t("ans.gx.noMatch")} body={t("ans.gx.noMatchBody")} className="max-w-none" action={<Button onClick={() => screen.set({ q: null })}>{t("ans.md.clear")}</Button>} />
        ) : cards ? (
          <ul aria-label={label} className="flex flex-col rounded-lg border border-rule bg-raised">
            {shown.map((item) => (
              <li key={idOf(item)} className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <span className="font-mono text-code font-medium wrap-anywhere">{item.name}</span>
                  {version(item)}
                  <Meta className="text-sm text-ink-2" items={[t(`ans.gx.${item.kind}`), t(`ans.gx.origin.${item.origin.kind}`)]} />
                  {item.requested ? <p className="text-sm text-ink-2">{t("ans.gx.asked")}: {askedVersion(item)}</p> : null}
                  <span className="font-mono text-xs wrap-anywhere text-ink-2">{item.folder}</span>
                </div>
                <div className="shrink-0">{menu(item)}</div>
              </li>
            ))}
          </ul>
        ) : (
          <DataGrid<AnsibleGalaxyItem> className={GRID_MENU} label={label} columns={columns} rows={shown} rowId={idOf} actions={menu} actionsLabel={t("mod.actions")} />
        )}
        {mixed && !search ? (
          <Button className="self-start" aria-expanded={whole} onClick={() => screen.set({ system: whole ? null : "all" })}>
            {whole ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            {t(whole ? "ans.gx.hideSystem" : "ans.gx.showSystem", { n: system.length })}
          </Button>
        ) : null}
      </RegionState>
      {asked ? (
        <GalaxyDialog
          project={project}
          ask={asked}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) list.reload();
          }}
        />
      ) : null}
    </>
  );
}

export type GalaxyAsk = { kind: "install" | "upgrade" } | { kind: "remove"; item: AnsibleGalaxyItem };
/** One item of the plan of the service. */
interface Step {
  kind: "role" | "collection";
  name: string;
  version: string | null;
  source: string;
  address: string | null;
  folder: string;
  action: "install" | "upgrade" | "replace" | "keep";
  installed: string | null;
  note: string | null;
}
type Came = Array<{ name: string; version: string | null }>;

/** An installation, an upgrade or a removal, from the plan to the end. */
export function GalaxyDialog({ project, ask, onClose }: { project: string; ask: GalaxyAsk; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const options = { project };
  if (ask.kind === "remove") {
    const { name, kind, folder } = ask.item;
    const removal: AnsibleAsk = {
      title: t("ans.gx.removeOf", { name }),
      request: { command: ["ansible", "galaxy", "remove"], args: [name], options: { ...options, kind, folder } },
      destructive: true,
      confirmLabel: t("ans.remove"),
      body: (data) => (
        <>
          <p>{t("ans.gx.removeBody")}</p>
          <ul className="flex flex-col gap-1">
            {((data?.paths as string[] | undefined) ?? []).map((path) => (
              <li key={path} className="font-mono text-code wrap-anywhere">{path}</li>
            ))}
          </ul>
        </>
      ),
      done: t(`ans.gx.removed.${kind}`, { name }),
    };
    return <AnsibleOperation ask={removal} onClose={onClose} />;
  }
  const { kind } = ask;
  const came = (data: AnsibleData | undefined) => (data?.added as Came | undefined) ?? [];
  const change: AnsibleAsk = {
    title: t(`ans.gx.${kind}Of`, { name: project }),
    request: { command: ["ansible", "galaxy", kind], options },
    confirmLabel: t(`ans.gx.${kind}`),
    nothing: (data) => (data?.unchanged === true ? t("ans.gx.nothing") : undefined),
    body: (data) => (
      <>
        <p className="text-ink-2">{t(`ans.gx.${kind}Intro`)}</p>
        <Section title={t("ans.gx.changes")}>
          <ul aria-label={t("ans.gx.changes")} className="flex flex-col rounded-md border border-rule">
            {((data?.items as Step[] | undefined) ?? []).map((step) => (
              <li key={`${step.kind} ${step.name}`} className="flex flex-col gap-0.5 border-b border-rule px-3 py-2.5 last:border-b-0">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-mono text-code font-medium wrap-anywhere">{step.name}</span>
                  <span className="text-sm">{t(`ans.gx.step.${step.action}`)}</span>
                </span>
                <Meta className="text-sm text-ink-2" items={[t(`ans.gx.${step.kind}`), <span className="font-mono text-code">{step.version ?? t("ans.gx.any")}</span>, step.installed && t("ans.gx.has", { version: step.installed }), t(`ans.gx.origin.${step.source}`), step.address && <span className="font-mono text-xs">{step.address}</span>]} />
                <span className="font-mono text-xs wrap-anywhere text-ink-2">{step.folder}</span>
                {step.note ? <span className="text-sm text-warn">{step.note}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      </>
    ),
    done: (data) => {
      const n = came(data).length;
      return n === 0 ? t("ans.gx.doneNone") : n === 1 ? t("ans.gx.doneOne") : t("ans.gx.doneMany", { n });
    },
    explain: (refusal, data) => {
      const failure = data?.failure as { reason: string; message: string } | null | undefined;
      if (!failure) return undefined;
      const entered = came(data).map((item) => item.name);
      return {
        title: t(`ans.gx.fail.${failure.reason}`),
        again: true,
        help: (
          <>
            {/* The refusal, when there is one, already has these words. */}
            {refusal?.message ? null : <p className="text-sm wrap-anywhere">{failure.message}</p>}
            {["offline", "timeout"].includes(failure.reason) ? <p className="text-sm">{t("ans.gx.fail.help")}</p> : null}
            {entered.length ? <p className="text-sm">{t("ans.gx.entered", { names: entered.join(", ") })}</p> : null}
          </>
        ),
      };
    },
  };
  return <AnsibleOperation ask={change} onClose={onClose} />;
}
