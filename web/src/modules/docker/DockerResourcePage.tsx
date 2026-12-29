/**
 * Full-page detail screen for a Docker container, service, network, volume or
 * image (`/docker/:view/:id`, spec 0111, Lote U2).
 *
 * Replaces the side `RowDetail` panel (`?row=`): renders `PageHeader` in the
 * Docker group band, all resource actions below the band, and every collection
 * column (including `wide` and `detail` columns) in a two-column `Facts` grid
 * on mobile, with loading, error, disabled, unavailable and not-found states.
 * The item is read again every 5 seconds, as the list; a repeated read never
 * blanks the page.
 */
import { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  Download,
  Lock,
  Play,
  RefreshCw,
  RotateCw,
  Scaling,
  ScrollText,
  Settings,
  Square,
  Trash2,
  Unplug,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { viewIdOf } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { cellOf, headerOf } from "../../components/data/RowDetail.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerContainer, DockerNetworkDetail, DockerService, DockerVolumeDetail } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { COLLECTIONS, type Tab, type Verb } from "./collections.tsx";
import { collectionRoute, logsHref } from "./routes.ts";
import { ScaleDialog } from "./ScaleDialog.tsx";
import "./swarm-messages.ts";

addWebMessages({
  "pt-BR": {
    "dk.detail.back": "Voltar",
    "dk.detail.section": "Detalhes",
    "dk.detail.notFound.containers": "Container não encontrado",
    "dk.detail.notFound.services": "Serviço não encontrado",
    "dk.detail.notFound.networks": "Rede não encontrada",
    "dk.detail.notFound.volumes": "Volume não encontrado",
    "dk.detail.notFound.images": "Imagem não encontrada",
    "dk.detail.notFoundWhy": "O item {id} não está disponível no Docker desta máquina.",
  },
  en: {
    "dk.detail.back": "Back",
    "dk.detail.section": "Details",
    "dk.detail.notFound.containers": "Container not found",
    "dk.detail.notFound.services": "Service not found",
    "dk.detail.notFound.networks": "Network not found",
    "dk.detail.notFound.volumes": "Volume not found",
    "dk.detail.notFound.images": "Image not found",
    "dk.detail.notFoundWhy": "The item {id} is not available in Docker on this machine.",
  },
});

type ResourceTab = "containers" | "services" | "networks" | "volumes" | "images";

const RESOURCE_TABS: ReadonlySet<string> = new Set(["containers", "services", "networks", "volumes", "images"]);

const VERB_ICONS: Partial<Record<Verb, LucideIcon>> = {
  logs: ScrollText,
  start: Play,
  stop: Square,
  restart: RotateCw,
  scale: Scaling,
  remove: Trash2,
};

/** Same pace as the list of the collection. */
const REFRESH_MS = 5000;

type ReadState =
  | { state: "loading" }
  | { state: "ready"; rows: unknown[] }
  | { state: "off" }
  | { state: "missing" }
  | { state: "swarm_inactive" }
  | { state: "error"; message?: string };

function DetailSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function DockerResourcePage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const [path, navigate] = useLocation();
  const params = useParams<{ id?: string }>();
  const sectionId = useId();

  const rawView = viewIdOf(path, "/docker");
  const tab: ResourceTab = RESOURCE_TABS.has(rawView) ? (rawView as ResourceTab) : "containers";
  const id = decodeSegment(params.id);
  const collection = COLLECTIONS[tab];
  const backHref = collectionRoute(tab);
  const enabled = session?.dockerEnabled ?? false;

  const [reading, setReading] = useState<ReadState>({ state: "loading" });
  const [networkDetail, setNetworkDetail] = useState<DockerNetworkDetail>();
  const [volumeDetail, setVolumeDetail] = useState<DockerVolumeDetail>();
  const [turn, setTurn] = useState(0);
  const [ask, setAsk] = useState<OperationAsk>();
  const [scaling, setScaling] = useState<DockerService>();
  const [removing, setRemoving] = useState(false);
  const usedById = useId();

  useEffect(() => {
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading({ state: "loading" });
    const read = () => {
      if (tab === "networks" && id) {
        void api.dockerNetworkDetail(id).then(
          (detail) => {
            if (!stale) setNetworkDetail(detail);
          },
          () => undefined,
        );
      }
      if (tab === "volumes" && id) {
        void api.dockerVolumeDetail(id).then(
          (detail) => {
            if (!stale) setVolumeDetail(detail);
          },
          () => undefined,
        );
      }
      return COLLECTIONS[tab].load().then(
        (rows) => {
          if (!stale) setReading({ state: "ready", rows });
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
    };
    void read();
    const timer = setInterval(() => {
      if (!document.hidden) void read();
    }, REFRESH_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [enabled, tab, turn]);

  const columns = useMemo(() => collection.columns(t, language), [collection, t, language]);
  const row = reading.state === "ready" ? reading.rows.find((entry) => collection.id(entry) === id) : undefined;
  const title = row ? collection.name(row) : id || t(`dk.${tab}`);

  const act = (verb: Verb, target: unknown) => {
    const name = collection.name(target);
    if (verb === "logs" && (collection.kind === "container" || collection.kind === "service")) {
      navigate(logsHref(collection.kind, collection.id(target)));
      return;
    }
    if (verb === "scale") {
      setScaling(target as DockerService);
      return;
    }
    const opTitle = t(`dk.op.${verb}`, { name });
    const request = { command: ["docker", collection.kind!, verb], args: [collection.id(target)] };
    if (verb === "remove") {
      setRemoving(true);
      setAsk(removal(opTitle, { ...request, fixed: ["--yes"] }, t(`dk.w.${collection.kind}`, { name })));
    } else {
      setRemoving(false);
      setAsk({
        title: opTitle,
        request,
        summary: (view) => {
          const state = view.result?.data?.state;
          return typeof state === "string" ? [t("dk.newState", { state })] : [];
        },
      });
    }
  };

  const containerRow = tab === "containers" && row ? (row as DockerContainer) : undefined;
  const verbs = row ? collection.verbs(row) : [];

  return (
    <>
      <PageHeader
        title={title}
        icon={collection.icon}
        meta={
          row ? (
            <div className="flex flex-wrap items-center gap-2">
              {containerRow ? (
                <StatusBadge tone={containerRow.state === "running" ? "ok" : containerRow.state === "exited" ? "off" : "warn"}>
                  {containerRow.state}
                </StatusBadge>
              ) : null}
              <span className="font-mono text-xs text-ink-2">
                {containerRow ? containerRow.short_id : collection.id(row).replace(/^sha256:/, "").slice(0, 12)}
              </span>
            </div>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
            {row
              ? verbs.map((verb) => {
                  const Icon = VERB_ICONS[verb];
                  if (verb === "logs" && (collection.kind === "container" || collection.kind === "service")) {
                    return (
                      <Link key={verb} href={logsHref(collection.kind, collection.id(row))} data-hit className={buttonVariants({ className: "no-underline" })}>
                        {Icon ? <Icon size={16} aria-hidden="true" /> : null}
                        {t("dk.v.logs")}
                      </Link>
                    );
                  }
                  return (
                    <Button key={verb} type="button" variant={verb === "remove" ? "danger" : "outline"} onClick={() => act(verb, row)}>
                      {Icon ? <Icon size={16} aria-hidden="true" /> : null}
                      {t(`dk.v.${verb}`)}
                    </Button>
                  );
                })
              : null}
            {enabled && reading.state !== "off" && reading.state !== "missing" ? (
              <Button type="button" onClick={() => setTurn((value) => value + 1)}>
                <RefreshCw size={16} aria-hidden="true" />
                <ActionText>{t("mod.reload")}</ActionText>
              </Button>
            ) : null}
          </div>
        }
      />

      {!enabled || reading.state === "off" ? (
        <EmptyNote
          className="max-w-none"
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
      ) : reading.state === "missing" ? (
        <EmptyNote
          className="max-w-none"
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
      ) : reading.state === "swarm_inactive" ? (
        <EmptyNote
          className="max-w-none"
          icon={Boxes}
          title={t("dk.stack.swarmInactive")}
          body={t("dk.stack.swarmInactiveBody")}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
          }
        />
      ) : reading.state === "loading" ? (
        <DetailSkeleton />
      ) : reading.state === "error" ? (
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((value) => value + 1)} className="py-4" />
      ) : row ? (
        <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
          <Panel aria-labelledby={sectionId} style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id={sectionId} title={t("dk.detail.section")} icon={collection.icon} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  ...columns.map((column) => [headerOf(column), cellOf(column, row)] as const),
                  ...(tab === "networks" && networkDetail?.subnets.length
                    ? ([[t("dk.sw.subnets"), <span className="font-mono text-sm">{networkDetail.subnets.join(", ")}</span>]] as const)
                    : []),
                  ...(tab === "networks" && networkDetail?.system
                    ? ([[t("dk.sw.systemNetwork"), <StatusBadge tone="off">{t("dk.sw.systemNetwork")}</StatusBadge>]] as const)
                    : []),
                ]}
              />
            </div>
          </Panel>
          {tab === "networks" && networkDetail ? (
            <Panel aria-labelledby={usedById} style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id={usedById} title={t("dk.sw.usedBy")} icon={Users} />
              <div className="flex flex-col gap-4 p-4">
                {networkDetail.containers.length === 0 && networkDetail.services.length === 0 ? (
                  <p className="text-sm text-ink-2">{t("dk.sw.usedByNone")}</p>
                ) : (
                  <>
                    {networkDetail.containers.length ? (
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-sm font-medium text-ink-2">{t("dk.sw.usedByContainers")}</h3>
                        <ul className="flex flex-col divide-y divide-rule text-sm">
                          {networkDetail.containers.map((item) => (
                            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                              <span className="font-medium">{item.name}</span>
                              <span className="font-mono text-xs text-ink-2">{item.ipv4 ?? item.ipv6 ?? item.short_id}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {networkDetail.services.length ? (
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-sm font-medium text-ink-2">{t("dk.sw.usedByServices")}</h3>
                        <ul className="flex flex-col divide-y divide-rule text-sm">
                          {networkDetail.services.map((item) => (
                            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                              <span className="font-medium">{item.name}</span>
                              <span className="text-xs text-ink-2">{item.stack ?? "—"}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </Panel>
          ) : null}
          {tab === "volumes" && volumeDetail ? (
            <Panel aria-labelledby={usedById} style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id={usedById} title={t("dk.sw.usedBy")} icon={Users} />
              <div className="flex flex-col gap-2 p-4">
                {volumeDetail.containers.length === 0 ? (
                  <p className="text-sm text-ink-2">{t("dk.sw.usedByNone")}</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-rule text-sm">
                    {volumeDetail.containers.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium">{item.name}</span>
                        <span className="font-mono text-xs text-ink-2">{item.destination ?? item.state}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          ) : null}
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={collection.icon}
          title={t(`dk.detail.notFound.${tab}`)}
          body={t("dk.detail.notFoundWhy", { id })}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
          }
        />
      )}

      {scaling ? (
        <ScaleDialog
          service={scaling}
          onClose={() => setScaling(undefined)}
          onConfirm={(replicas) => {
            const target = scaling;
            setScaling(undefined);
            setRemoving(false);
            setAsk({
              title: t("dk.op.scale", { name: target.name }),
              request: { command: ["docker", "service", "scale"], args: [target.id, String(replicas)] },
              done: t("dk.scale.done", { replicas }),
            });
          }}
        />
      ) : null}

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            const wasRemove = removing;
            setAsk(undefined);
            setRemoving(false);
            if (!changed) return;
            if (wasRemove) navigate(backHref);
            else setTurn((value) => value + 1);
          }}
        />
      ) : null}
    </>
  );
}
