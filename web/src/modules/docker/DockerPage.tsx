/**
 * Docker of the web (spec 0034, US-008): containers, services, networks,
 * volumes and images, one view each, with its own address (`/docker`,
 * `/docker/services`... spec 0046, FR-001). The views are children of
 * Docker in the sidebar; an old link with `?tab=` is replaced by the new
 * address. Each view is one summary strip and one table of up to six data
 * columns; a click or `Enter` on a row opens its detail (`?row=<id>`),
 * with every column, the hidden ones included.
 * The open collection is read again every 5 seconds. Start, stop, restart
 * and remove run the `docker` commands through the operation dialog; a
 * removal never forces, so the error of the Engine is what the person sees.
 *
 * Two ways the module is unavailable, each with its way out: the access to
 * the socket is off (the Settings turn it on; no docker route is asked) or
 * Docker is not on the machine (the plan of `install docker`).
 *
 * Keys: `u` reads again; `[` and `]` (the shell) move between the collections.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useState } from "react";
import { Box, Boxes, Download, Ellipsis, ExternalLink, FolderSearch, Lock, Pencil, Play, Plus, RefreshCw, Rocket, RotateCw, Scaling, ScrollText, Settings, Square, Trash2, Unplug, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "wouter";
import { viewIdOf } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { DropdownMenu, ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { RowDetail } from "../../components/data/RowDetail.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { DockerService } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { COLLECTIONS, isTab, type Tab, type Verb } from "./collections.tsx";
import { ScaleDialog } from "./ScaleDialog.tsx";
import { StackDeployDialog, StackRemoveDialog } from "./stack-dialogs.tsx";

/** Address of a collection: the containers at `/docker`, the others below it. */
export const collectionRoute = (tab: Tab) => (tab === "containers" ? "/docker" : `/docker/${tab}`);

/** Same pace as the Docker screen of the TUI. */
export const REFRESH_MS = 5000;
const VERB_ICONS: Record<Verb, LucideIcon> = {
  logs: ScrollText,
  start: Play,
  stop: Square,
  restart: RotateCw,
  scale: Scaling,
  open: ExternalLink,
  edit: Pencil,
  deploy: Rocket,
  remove: Trash2,
};

/** A reading belongs to the collection it was asked for; the one of another tab counts as loading. */
type Reading = { tab?: Tab } & ({ state: "loading" } | { state: "ready"; rows: unknown[] } | { state: "missing" } | { state: "off" } | { state: "swarm_inactive" } | { state: "error"; message?: string });

export function DockerPage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const url = useUrlState();
  const listId = useId();
  const [path, navigate] = useLocation();
  const view = viewIdOf(path, "/docker");
  const tab: Tab = isTab(view) ? view : "containers";
  const old = url.get("tab") ?? url.get("collection");
  // A link saved before spec 0046 (`?tab=`) or direct collection link (`?collection=stacks`) becomes the address of the view, replacing the entry.
  useLayoutEffect(() => {
    if (old !== null) navigate(isTab(old) ? collectionRoute(old) : "/docker", { replace: true });
  }, [old, navigate]);
  const collection = COLLECTIONS[tab];
  const enabled = session?.dockerEnabled ?? false;
  const [held, setReading] = useState<Reading>({ state: "loading" });
  const reading: Reading = held.state === "ready" && held.tab !== tab ? { state: "loading" } : held;
  const [turn, setTurn] = useState(0);
  const [ask, setAsk] = useState<OperationAsk>();
  const [scaling, setScaling] = useState<DockerService>();
  const [deployingStack, setDeployingStack] = useState<string>();
  const [removingStack, setRemovingStack] = useState<string>();

  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    setReading((current) => (current.state === "ready" && current.tab === tab ? current : { state: "loading" }));
    const load = () =>
      COLLECTIONS[tab].load().then(
        (rows) => {
          if (!stale) setReading({ state: "ready", rows, tab });
        },
        (error: unknown) => {
          if (stale) return;
          const code = error instanceof ApiError ? error.code : "";
          const status = error instanceof ApiError ? error.status : 0;
          setReading(
            code === "docker_unavailable"
              ? { state: "missing" }
              : code === "docker_disabled"
                ? { state: "off" }
                : code === "swarm_inactive" || status === 409
                  ? { state: "swarm_inactive" }
                  : { state: "error", message: error instanceof ApiError ? error.message : undefined },
          );
        },
      );
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [enabled, tab, turn]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "u") setTurn((value) => value + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const columns = useMemo(() => collection.columns(t, language), [collection, t, language]);
  const rows = reading.state === "ready" ? reading.rows : [];
  const summary = rows.length ? collection.summary?.(rows, t, language) : undefined;
  const open = rows.find((row) => collection.id(row) === url.get("row"));
  const logsHref = (row: unknown) =>
    `/docker/logs/${collection.kind}/${encodeURIComponent(collection.id(row))}?name=${encodeURIComponent(collection.name(row))}`;

  const act = (verb: Verb, row: unknown) => {
    const name = collection.name(row);
    if (verb === "logs") {
      navigate(logsHref(row));
      return;
    }
    if (verb === "open") {
      navigate(`/docker/stacks/${encodeURIComponent(name)}`);
      return;
    }
    if (verb === "edit") {
      navigate(`/docker/stacks/${encodeURIComponent(name)}/edit`);
      return;
    }
    if (verb === "deploy") {
      setDeployingStack(name);
      return;
    }
    if (verb === "scale") {
      setScaling(row as DockerService);
      return;
    }
    if (tab === "stacks" && verb === "remove") {
      setRemovingStack(name);
      return;
    }
    const title = t(`dk.op.${verb}`, { name });
    const request = { command: ["docker", collection.kind!, verb], args: [collection.id(row)] };
    if (verb === "remove") setAsk(removal(title, { ...request, fixed: ["--yes"] }, t(`dk.w.${collection.kind}`, { name })));
    else
      setAsk({
        title,
        request,
        summary: (view) => {
          const state = view.result?.data?.state;
          return typeof state === "string" ? [t("dk.newState", { state })] : [];
        },
      });
  };

  const header = (
    <PageHeader
      title={t("tab.docker")}
      description={t("sub.docker")}
      actions={
        enabled && reading.state === "ready" ? (
          <div className="flex flex-wrap items-center gap-2">
            {tab === "stacks" ? (
              <>
                <Link href="/docker/stacks/fontes" data-hit className={buttonVariants({ className: "no-underline" })}>
                  <FolderSearch size={16} aria-hidden="true" />
                  {t("dk.stack.selectSources")}
                </Link>
                <Link href="/docker/stacks/new" data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                  <Plus size={16} aria-hidden="true" />
                  {t("dk.stack.new")}
                </Link>
              </>
            ) : null}
            <Button onClick={() => setTurn((value) => value + 1)}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("mod.reload")}
            </Button>
          </div>
        ) : undefined
      }
    />
  );

  if (!enabled || reading.state === "off") {
    return (
      <>
        {header}
        <EmptyNote
          icon={Lock}
          title={t("dk.off")}
          body={t("module.dockerOffHint")}
          action={
            <Link href="/settings#acessos" data-hit className={buttonVariants({ className: "no-underline" })}>
              <Settings size={16} aria-hidden="true" />
              {t("module.openSettings")}
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      {header}
      {reading.state === "missing" ? (
        <EmptyNote
          icon={Unplug}
          title={t("dk.missing")}
          body={t("dk.missingBody")}
          action={
            <Button variant="primary" onClick={() => setAsk({ title: t("inv.op.install", { ids: "docker" }), request: { command: ["install"], args: ["docker"] } })}>
              <Download size={16} aria-hidden="true" />
              {t("btn.install")}
            </Button>
          }
        />
      ) : (
        <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
          {rows.length ? (
            // One band: how the rows below split and what they add up to, counts of the same rows (spec 0046, FR-005).
            <SummaryStrip
              label={t("strip.label", { name: t(`dk.${tab}`) })}
              style={enter(1)}
              className="enter-rise"
              figures={[{ label: t(`dk.${tab}`), icon: collection.icon ?? conceptIcon("docker"), value: rows.length }, ...(summary?.figures ?? []).map(([label, value]) => ({ label, value }))]}
            >
              {summary ? <Distribution label={t("strip.label", { name: t(`dk.${tab}`) })} parts={summary.parts} /> : null}
            </SummaryStrip>
          ) : null}
          {reading.state === "loading" ? (
            <GridSkeleton columns={5} />
          ) : reading.state === "swarm_inactive" ? (
            <EmptyNote icon={Boxes} title={t("dk.stack.swarmInactive")} body={t("dk.stack.swarmInactiveBody")} />
          ) : reading.state === "error" ? (
            <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((value) => value + 1)} className="py-4" />
          ) : reading.rows.length ? (
            <div style={enter(2)} className="enter-rise flex flex-col gap-gutter lg:flex-row lg:items-start">
              {/* The table lives in its card, under the title of the collection (spec 0045, FR-005). */}
              <Panel aria-labelledby={listId} className="flex h-auto min-w-0 flex-1 flex-col">
              <PanelHeader id={listId} title={t(`dk.${tab}`)} icon={collection.icon ?? Box} />
              <DataGrid
                flush
                label={t(`dk.${tab}`)}
                columns={columns}
                rows={reading.rows}
                rowId={(row) => collection.id(row)}
                activeId={tab !== "stacks" && open ? collection.id(open) : undefined}
                href={(row) => (tab === "stacks" ? `/docker/stacks/${encodeURIComponent(collection.id(row))}` : url.href({ row: collection.id(row) }))}
                link={columns.find((column) => column.grow)?.id}
                actionsLabel={collection.kind ? t("mod.actions") : undefined}
                actions={collection.kind ? (row) => <DropdownMenu label={t("mod.actionsOf", { name: collection.name(row) })} trigger={<Ellipsis size={16} aria-hidden="true" />} items={collection.verbs(row).map((verb: Verb) => ({ label: t(`dk.v.${verb}`), icon: VERB_ICONS[verb], onSelect: () => act(verb, row) }))} /> : undefined}
              />
              </Panel>
              {tab !== "stacks" && open ? (
                <RowDetail
                  title={collection.name(open)}
                  row={open}
                  columns={columns}
                  closeHref={url.href({ row: null })}
                  closeLabel={t("detail.close")}
                  footer={
                    tab === "containers" || tab === "services" ? (
                      <div className="flex flex-wrap gap-2">
                        <Link href={logsHref(open)} data-hit className={buttonVariants({ className: "no-underline" })}>
                          <ScrollText size={16} aria-hidden="true" />
                          {t("dk.v.logs")}
                        </Link>
                        {tab === "services" ? (
                          <>
                            <Button type="button" onClick={() => act("scale", open)}>
                              <Scaling size={16} aria-hidden="true" />
                              {t("dk.v.scale")}
                            </Button>
                            <Button type="button" onClick={() => act("restart", open)}>
                              <RotateCw size={16} aria-hidden="true" />
                              {t("dk.v.restart")}
                            </Button>
                            <Button type="button" variant="danger" onClick={() => act("remove", open)}>
                              <Trash2 size={16} aria-hidden="true" />
                              {t("dk.v.remove")}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    ) : undefined
                  }
                />
              ) : null}
            </div>
          ) : (
            <EmptyNote
              icon={collection.icon ?? Box}
              title={t(`dk.e.${tab}`)}
              body={t(`dk.why.${tab}`)}
              action={
                tab === "stacks" ? (
                  <Link href="/docker/stacks/new" data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                    <Plus size={16} aria-hidden="true" />
                    {t("dk.stack.new")}
                  </Link>
                ) : (
                  <Button onClick={() => setTurn((value) => value + 1)}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {t("mod.reload")}
                  </Button>
                )
              }
            />
          )}
        </div>
      )}
      {scaling ? (
        <ScaleDialog
          service={scaling}
          onClose={() => setScaling(undefined)}
          onConfirm={(replicas) => {
            const target = scaling;
            setScaling(undefined);
            setAsk({
              title: t("dk.op.scale", { name: target.name }),
              request: { command: ["docker", "service", "scale"], args: [target.id, String(replicas)] },
              done: t("dk.scale.done", { replicas }),
            });
          }}
        />
      ) : null}
      {deployingStack ? (
        <StackDeployDialog
          name={deployingStack}
          onClose={(changed) => {
            setDeployingStack(undefined);
            if (changed) setTurn((value) => value + 1);
          }}
        />
      ) : null}
      {removingStack ? (
        <StackRemoveDialog
          name={removingStack}
          onClose={(changed) => {
            setRemovingStack(undefined);
            if (changed) setTurn((value) => value + 1);
          }}
        />
      ) : null}
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) setTurn((value) => value + 1);
          }}
        />
      ) : null}
    </>
  );
}
