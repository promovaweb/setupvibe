/**
 * Docker of the web (spec 0034, US-008; spec 0111): containers, services,
 * stacks, networks, volumes and images, one view each, with its own address
 * (`/docker`, `/docker/services`... spec 0046, FR-001). The views are children
 * of Docker in the sidebar. Each view is one summary strip and one full-width
 * table of up to six data columns; a click or `Enter` on a row opens its full
 * detail page (`/docker/:view/:id` or `/docker/stacks/:name`), with every
 * column, the hidden ones included.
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
import { useEffect, useId, useMemo, useState } from "react";
import { Box, Boxes, Download, Ellipsis, ExternalLink, FolderSearch, Lock, Pencil, Play, Plus, RefreshCw, Rocket, RotateCw, Scaling, ScrollText, Server, Settings, Square, Trash2, Unplug, UserPlus, type LucideIcon } from "lucide-react";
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
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { DockerNodeQuorum, DockerService, DockerSwarmAvailability } from "../../lib/types.ts";
import { COLLECTIONS, isTab, type Tab, type Verb } from "./collections.tsx";
import { collectionRoute, createHref, joinHref, logsHref, resourceHref, stackHref, type CreatableTab } from "./routes.ts";
import { ScaleDialog } from "./ScaleDialog.tsx";
import { StackDeployDialog, StackRemoveDialog } from "./stack-dialogs.tsx";

export { collectionRoute };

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
type Reading = { tab?: Tab } & (
  | { state: "loading" }
  | { state: "ready"; rows: unknown[]; quorum?: DockerNodeQuorum }
  | { state: "swarm_unavailable"; swarmState: DockerSwarmAvailability; reason: string | null; managers: string[] }
  | { state: "missing" }
  | { state: "off" }
  | { state: "swarm_inactive" }
  | { state: "error"; message?: string }
);

const CREATABLE_LABELS: Partial<Record<Tab, string>> = {
  networks: "dk.sw.newNetwork",
  volumes: "dk.sw.newVolume",
  secrets: "dk.sw.newSecret",
  configs: "dk.sw.newConfig",
};

/** Reusable panel shown when a manager-only Swarm resource is opened on a worker or outside Swarm (AC-027). */
export function SwarmUnavailablePanel({
  swarmState,
  reason,
  managers,
}: {
  swarmState: DockerSwarmAvailability;
  reason: string | null;
  managers: readonly string[];
}) {
  const { t } = useI18n();
  const headingId = useId();
  const title = swarmState === "worker" ? t("dk.sw.workerTitle") : t("dk.sw.inactiveTitle");
  return (
    <Panel aria-labelledby={headingId} className="h-auto">
      <PanelHeader id={headingId} title={title} icon={Server} />
      <div className="flex flex-col gap-3 p-4">
        {reason ? <p className="text-sm text-ink-2">{reason}</p> : null}
        {managers.length ? (
          <div className="flex flex-col gap-1.5">
            <h3 className="text-sm font-medium text-ink">{t("dk.sw.managersList")}</h3>
            <ul className="flex flex-wrap gap-2">
              {managers.map((addr) => (
                <li key={addr} className="rounded-md border border-rule bg-well px-2.5 py-1 font-mono text-sm">
                  {addr}
                </li>
              ))}
            </ul>
          </div>
        ) : swarmState === "worker" ? (
          <p className="text-sm text-ink-2">{t("dk.sw.noManagers")}</p>
        ) : null}
      </div>
    </Panel>
  );
}

export function DockerPage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const listId = useId();
  const [path, navigate] = useLocation();
  const view = viewIdOf(path, "/docker");
  const tab: Tab = isTab(view) ? view : "containers";
  const collection = COLLECTIONS[tab];
  const enabled = session?.dockerEnabled ?? false;
  const [held, setReading] = useState<Reading>({ state: "loading" });
  const reading: Reading =
    (held.state === "ready" || held.state === "swarm_unavailable") && held.tab !== tab ? { state: "loading" } : held;
  const [turn, setTurn] = useState(0);
  const [ask, setAsk] = useState<OperationAsk>();
  const [scaling, setScaling] = useState<DockerService>();
  const [deployingStack, setDeployingStack] = useState<string>();
  const [removingStack, setRemovingStack] = useState<string>();

  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    setReading((current) => (current.state === "ready" && current.tab === tab ? current : { state: "loading" }));
    const load = () => {
      const target = COLLECTIONS[tab];
      const promise = target.loadSwarm
        ? target.loadSwarm().then((res) => {
            if (stale) return;
            if (!res.available) {
              setReading({ state: "swarm_unavailable", swarmState: res.swarm_state, reason: res.reason, managers: res.managers, tab });
              return;
            }
            setReading({ state: "ready", rows: res.rows, quorum: res.quorum, tab });
          })
        : target.load().then((rows) => {
            if (!stale) setReading({ state: "ready", rows, tab });
          });
      return promise.then(undefined, (error: unknown) => {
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
      });
    };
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
  const quorum = reading.state === "ready" ? reading.quorum : undefined;
  const summary = rows.length ? collection.summary?.(rows, t, language, quorum) : undefined;
  const createLabel = CREATABLE_LABELS[tab];

  const act = (verb: Verb, row: unknown) => {
    const name = collection.name(row);
    if (verb === "logs" && (collection.kind === "container" || collection.kind === "service")) {
      navigate(logsHref(collection.kind, collection.id(row)));
      return;
    }
    if (verb === "open") {
      navigate(stackHref(name));
      return;
    }
    if (verb === "edit") {
      navigate(stackHref(name, "edit"));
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
                <Link href="/docker/stacks/sources" data-hit className={buttonVariants({ className: "no-underline" })}>
                  <FolderSearch size={16} aria-hidden="true" />
                  {t("dk.stack.selectSources")}
                </Link>
                <Link href="/docker/stacks/new" data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                  <Plus size={16} aria-hidden="true" />
                  {t("dk.stack.new")}
                </Link>
              </>
            ) : null}
            {tab === "nodes" ? (
              <Link href={joinHref()} data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                <UserPlus size={16} aria-hidden="true" />
                {t("dk.sw.joinCluster")}
              </Link>
            ) : null}
            {createLabel ? (
              <Link href={createHref(tab as CreatableTab)} data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                <Plus size={16} aria-hidden="true" />
                {t(createLabel)}
              </Link>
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
          ) : reading.state === "swarm_unavailable" ? (
            <SwarmUnavailablePanel swarmState={reading.swarmState} reason={reading.reason} managers={reading.managers} />
          ) : reading.state === "swarm_inactive" ? (
            <EmptyNote icon={Boxes} title={t("dk.stack.swarmInactive")} body={t("dk.stack.swarmInactiveBody")} />
          ) : reading.state === "error" ? (
            <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((value) => value + 1)} className="py-4" />
          ) : reading.rows.length ? (
            <Panel aria-labelledby={listId} style={enter(2)} className="enter-rise flex h-auto min-w-0 flex-1 flex-col">
              <PanelHeader id={listId} title={t(`dk.${tab}`)} icon={collection.icon ?? Box} />
              <DataGrid
                flush
                label={t(`dk.${tab}`)}
                columns={columns}
                rows={reading.rows}
                rowId={(row) => collection.id(row)}
                href={(row) => (tab === "stacks" ? stackHref(collection.id(row)) : resourceHref(tab, collection.routeId ? collection.routeId(row) : collection.id(row)))}
                link={columns.find((column) => column.grow)?.id}
                actionsLabel={collection.kind ? t("mod.actions") : undefined}
                actions={collection.kind ? (row) => <DropdownMenu label={t("mod.actionsOf", { name: collection.name(row) })} trigger={<Ellipsis size={16} aria-hidden="true" />} items={collection.verbs(row).map((verb: Verb) => ({ label: t(`dk.v.${verb}`), icon: VERB_ICONS[verb], onSelect: () => act(verb, row) }))} /> : undefined}
              />
            </Panel>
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
                ) : createLabel ? (
                  <Link href={createHref(tab as CreatableTab)} data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                    <Plus size={16} aria-hidden="true" />
                    {t(createLabel)}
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
