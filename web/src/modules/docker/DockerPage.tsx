/**
 * Docker of the web (spec 0034, US-008): containers, services, networks,
 * volumes and images, one tab each, with the tab in the address (`?tab=`).
 * The open collection is read again every 5 seconds. Start, stop, restart
 * and remove run the `docker` commands through the operation dialog; a
 * removal never forces, so the error of the Engine is what the person sees.
 *
 * Two ways the module is unavailable, each with its way out: the access to
 * the socket is off (the Settings turn it on; no docker route is asked) or
 * Docker is not on the machine (the plan of `install docker`).
 *
 * Keys: `u` reads again; `[` and `]` move between the collections.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { DropdownMenu, ErrorNote } from "../../components/ui/misc.tsx";
import { ApiError } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import { useUrlState } from "../../lib/url.ts";
import { COLLECTIONS, isTab, TABS, type Tab, type Verb } from "./collections.tsx";

/** Same pace as the Docker screen of the TUI. */
export const REFRESH_MS = 5000;

/** A reading belongs to the collection it was asked for; the one of another tab counts as loading. */
type Reading = { tab?: Tab } & ({ state: "loading" } | { state: "ready"; rows: unknown[] } | { state: "missing" } | { state: "off" } | { state: "error"; message?: string });

export function DockerPage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const url = useUrlState();
  const tab: Tab = isTab(url.get("tab")) ? (url.get("tab") as Tab) : "containers";
  const collection = COLLECTIONS[tab];
  const enabled = session?.dockerEnabled ?? false;
  const [held, setReading] = useState<Reading>({ state: "loading" });
  const reading: Reading = held.state === "ready" && held.tab !== tab ? { state: "loading" } : held;
  const [turn, setTurn] = useState(0);
  const [ask, setAsk] = useState<OperationAsk>();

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
          setReading(code === "docker_unavailable" ? { state: "missing" } : code === "docker_disabled" ? { state: "off" } : { state: "error", message: error instanceof ApiError ? error.message : undefined });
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
      const index = TABS.indexOf(tab);
      if (event.key === "u") setTurn((value) => value + 1);
      else if (event.key === "]") url.set({ tab: TABS[(index + 1) % TABS.length]! });
      else if (event.key === "[") url.set({ tab: TABS[(index + TABS.length - 1) % TABS.length]! });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const columns = useMemo(() => collection.columns(t, language), [collection, t, language]);
  const act = (verb: Verb, row: unknown) => {
    const name = collection.name(row);
    const title = t(`dk.op.${verb}`, { name });
    const request = { command: ["docker", collection.kind!, verb], args: [collection.id(row)] };
    if (verb === "remove") setAsk(removal(title, { ...request, fixed: ["--yes"] }, t(`dk.w.${collection.kind}`)));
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

  const header = <PageHeader title={t("tab.docker")} description={t("sub.docker")} actions={enabled && reading.state === "ready" ? <Button onClick={() => setTurn((value) => value + 1)}>{t("mod.reload")}</Button> : undefined} />;

  if (!enabled || reading.state === "off") {
    return (
      <>
        {header}
        <EmptyNote
          title={t("dk.off")}
          body={t("module.dockerOffHint")}
          action={
            <Link href="/settings#acessos" className={buttonVariants({})}>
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
          title={t("dk.missing")}
          body={t("dk.missingBody")}
          action={
            <Button variant="primary" onClick={() => setAsk({ title: t("inv.op.install", { ids: "docker" }), request: { command: ["install"], args: ["docker"] } })}>
              {t("btn.install")}
            </Button>
          }
        />
      ) : (
        <>
          <nav aria-label={t("dk.c.collections")} className="flex gap-1 overflow-x-auto border-b border-rule">
            {TABS.map((entry) => (
              <Link
                key={entry}
                href={url.href({ tab: entry })}
                aria-current={entry === tab ? "page" : undefined}
                className={cn("-mb-px border-b-2 border-transparent px-3 py-2 whitespace-nowrap text-ink-2 no-underline hover:text-ink", entry === tab && "border-accent font-semibold text-ink")}
              >
                {t(`dk.${entry}`)}
              </Link>
            ))}
          </nav>
          {reading.state === "loading" ? (
            <GridSkeleton columns={5} />
          ) : reading.state === "error" ? (
            <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((value) => value + 1)} className="py-4" />
          ) : reading.rows.length ? (
            <>
              <DataGrid
                label={t(`dk.${tab}`)}
                columns={columns}
                rows={reading.rows}
                rowId={(row) => collection.id(row)}
                actionsLabel={collection.kind ? t("mod.actions") : undefined}
                actions={collection.kind ? (row) => <DropdownMenu label={t("mod.actionsOf", { name: collection.name(row) })} trigger="⋯" items={collection.verbs(row).map((verb: Verb) => ({ label: t(`dk.v.${verb}`), onSelect: () => act(verb, row) }))} /> : undefined}
              />
              {tab === "services" ? <p className="text-sm text-ink-2">{t("dk.noRemove")}</p> : null}
            </>
          ) : (
            <EmptyNote title={t("dk.empty")} body={t(`dk.e.${tab}`)} />
          )}
        </>
      )}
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
