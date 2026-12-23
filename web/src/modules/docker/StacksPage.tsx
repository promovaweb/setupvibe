/**
 * Detail screen for a Docker Swarm stack (`/docker/stacks/:name`, spec 0088, T021/T023).
 *
 * Shows breadcrumb (`SetupVibe › Docker › Stacks › <name>`), `PageHeader` with
 * status, file origin and actions (Edit, Deploy, Remove), full-width services
 * `DataGrid` linking each service to its live logs (`/docker/logs/service/:id`),
 * compact lists for networks, configs and secrets, and the saved YAML in
 * read-only mode with Copy (or a prompt to generate YAML when no file exists).
 */
import { useEffect, useId, useMemo, useState } from "react";
import { ArrowLeft, Boxes, Check, Copy, FileCode2, KeyRound, Layers, Lock, Network, Pencil, Rocket, ScrollText, Settings, Sparkles, Trash2, Unplug } from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import { useApp } from "../../app/state.tsx";
import { CodeEditor } from "../../components/data/code-editor.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerStackDetail, DockerStackService } from "../../lib/types.ts";
import { StackDeployDialog, StackRemoveDialog } from "./stack-dialogs.tsx";

export interface StacksPageProps {
  /** Override stack name (used by mockup pages and tests). */
  stackName?: string;
  /** Static detail for mockup rendering without network calls. */
  staticDetail?: DockerStackDetail | null;
  /** Static state override for mockup rendering (`default`, `empty`, `error`, `swarm_inactive`, `off`). */
  staticState?: "ready" | "not_found" | "swarm_inactive" | "off" | "error";
  /** Optional static error message for mockup rendering. */
  staticError?: string;
}

type ReadState =
  | { state: "loading" }
  | { state: "ready"; detail: DockerStackDetail }
  | { state: "off" }
  | { state: "missing" }
  | { state: "swarm_inactive" }
  | { state: "not_found" }
  | { state: "error"; message?: string };

function formatPorts(service: DockerStackService): string {
  if (!service.ports.length) return "—";
  return service.ports
    .map((port) => `${port.published === null ? "" : `${port.published}→`}${port.target}/${port.protocol}`)
    .join(", ");
}

export function StacksPage({ stackName, staticDetail, staticState, staticError }: StacksPageProps = {}) {
  const { t, language } = useI18n();
  const { session } = useApp();
  const [, params] = useRoute<{ name: string }>("/docker/stacks/:name");
  const [, navigate] = useLocation();
  const servicesPanelId = useId();
  const yamlPanelId = useId();

  const name = stackName ?? decodeURIComponent(params?.name ?? "");
  const enabled = session?.dockerEnabled ?? false;
  const isStatic = staticState !== undefined || staticDetail !== undefined;

  const [reading, setReading] = useState<ReadState>(() => {
    if (staticState === "off") return { state: "off" };
    if (staticState === "swarm_inactive") return { state: "swarm_inactive" };
    if (staticState === "not_found") return { state: "not_found" };
    if (staticState === "error") return { state: "error", message: staticError };
    if (staticDetail) return { state: "ready", detail: staticDetail };
    return { state: "loading" };
  });
  const [turn, setTurn] = useState(0);
  const [copied, setCopied] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  useEffect(() => {
    if (isStatic) return;
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    if (!name) {
      setReading({ state: "not_found" });
      return;
    }
    let stale = false;
    setReading((prev) => (prev.state === "ready" && prev.detail.name === name ? prev : { state: "loading" }));
    api
      .dockerStack(name)
      .then((detail) => {
        if (!stale) setReading({ state: "ready", detail });
      })
      .catch((err: unknown) => {
        if (stale) return;
        const code = err instanceof ApiError ? err.code : "";
        const status = err instanceof ApiError ? err.status : 0;
        if (code === "docker_disabled" || status === 403) setReading({ state: "off" });
        else if (code === "docker_unavailable" || status === 503) setReading({ state: "missing" });
        else if (code === "swarm_inactive" || status === 409) setReading({ state: "swarm_inactive" });
        else if (code === "not_found" || status === 404) setReading({ state: "not_found" });
        else setReading({ state: "error", message: err instanceof ApiError ? err.message : undefined });
      });
    return () => {
      stale = true;
    };
  }, [enabled, isStatic, name, turn]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const serviceColumns = useMemo<GridColumn<DockerStackService>[]>(
    () => [
      { id: "id", header: "ID", accessorKey: "id", wide: true, cell: (c) => <span className="font-mono text-sm">{c.row.original.id.slice(0, 12)}</span> },
      { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (c) => <span className="font-medium">{c.row.original.name}</span> },
      { id: "mode", header: t("dk.c.mode"), accessorKey: "mode", wide: true },
      { id: "replicas", header: t("dk.c.replicas"), accessorKey: "replicas", numeric: true },
      {
        id: "image",
        header: t("dk.c.image"),
        accessorKey: "image",
        wide: true,
        cell: (c) => (
          <span title={c.row.original.image} className="block max-w-[26ch] truncate font-mono text-sm">
            {c.row.original.image.replace(/@sha256:[0-9a-f]+$/, "")}
          </span>
        ),
      },
      { id: "ports", header: t("dk.c.ports"), accessorFn: formatPorts, wide: true, cell: (c) => <span className="num whitespace-nowrap">{formatPorts(c.row.original)}</span> },
    ],
    [t],
  );

  const serviceLogsHref = (service: DockerStackService) =>
    `/docker/logs/service/${encodeURIComponent(service.id)}?name=${encodeURIComponent(service.name)}`;

  const copyYaml = async (yaml: string) => {
    try {
      await navigator.clipboard.writeText(yaml);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const breadcrumb = (
    <nav aria-label={t("top.breadcrumb")} className="text-sm text-ink-2">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="hover:text-ink">
            SetupVibe
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href="/docker" className="hover:text-ink">
            {t("tab.docker")}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href="/docker/stacks" className="hover:text-ink">
            {t("dk.stacks")}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li aria-current="page" className="font-medium text-ink">
          {name}
        </li>
      </ol>
    </nav>
  );

  if (reading.state === "off") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.stacks")} icon={Boxes} />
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
      </div>
    );
  }

  if (reading.state === "missing") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.stacks")} icon={Boxes} />
        <EmptyNote icon={Unplug} title={t("dk.missing")} body={t("dk.missingBody")} />
      </div>
    );
  }

  if (reading.state === "swarm_inactive") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.stacks")} icon={Boxes} />
        <EmptyNote
          icon={Boxes}
          title={t("dk.stack.swarmInactive")}
          body={t("dk.stack.swarmInactiveBody")}
          action={
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
          }
        />
      </div>
    );
  }

  if (reading.state === "not_found") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.stacks")} icon={Boxes} />
        <EmptyNote
          icon={Boxes}
          title={t("dk.stack.notFound")}
          body={t("dk.stack.notFoundBody", { name })}
          action={
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
          }
        />
      </div>
    );
  }

  if (reading.state === "loading") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.stacks")} icon={Boxes} />
        <GridSkeleton columns={5} />
      </div>
    );
  }

  if (reading.state === "error") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={name || t("dk.stacks")} icon={Boxes} />
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} />
      </div>
    );
  }

  const { detail } = reading;
  const editHref = `/docker/stacks/${encodeURIComponent(detail.name)}/edit`;
  const generateHref = `/docker/stacks/${encodeURIComponent(detail.name)}/edit?generate=1`;

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
      {breadcrumb}

      <PageHeader
        title={detail.name}
        icon={Boxes}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={detail.status === "running" ? "ok" : "off"}>
              {t(`dk.stack.status.${detail.status}`)}
            </StatusBadge>
            <StatusBadge tone={detail.origin === "none" ? "warn" : "ok"}>
              {t(`dk.stack.origin.${detail.origin}`)}
            </StatusBadge>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
            <Link href={editHref} data-hit className={buttonVariants({ className: "no-underline" })}>
              <Pencil size={16} aria-hidden="true" />
              {t("dk.v.edit")}
            </Link>
            {detail.file ? (
              <Button type="button" variant="primary" onClick={() => setDeployOpen(true)}>
                <Rocket size={16} aria-hidden="true" />
                {t("dk.v.deploy")}
              </Button>
            ) : null}
            <Button type="button" variant="danger" onClick={() => setRemoveOpen(true)}>
              <Trash2 size={16} aria-hidden="true" />
              {t("dk.v.remove")}
            </Button>
          </div>
        }
      />

      <Panel aria-labelledby={servicesPanelId} style={enter(1)} className="enter-rise flex min-w-0 flex-col">
        <PanelHeader id={servicesPanelId} title={t("dk.stack.servicesTitle")} icon={Layers} />
        {detail.services.length ? (
          <DataGrid
            flush
            label={t("dk.stack.servicesTitle")}
            columns={serviceColumns}
            rows={detail.services}
            rowId={(row) => row.id}
            href={serviceLogsHref}
            link="name"
            actionsLabel={t("mod.actions")}
            actions={(row) => (
              <Link href={serviceLogsHref(row)} data-hit className={buttonVariants({ className: "no-underline" })}>
                <ScrollText size={14} aria-hidden="true" />
                {t("dk.v.logs")}
              </Link>
            )}
          />
        ) : (
          <p className="px-4 py-4 text-sm text-ink-2">{t("dk.stack.noServices")}</p>
        )}
      </Panel>

      <div style={enter(2)} className="enter-rise grid min-w-0 grid-cols-1 gap-gutter md:grid-cols-3">
        <Panel className="flex min-w-0 flex-col gap-2 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Network size={16} aria-hidden="true" className="text-ink-2" />
            {t("dk.stack.networks")} ({detail.networks.length})
          </h2>
          {detail.networks.length ? (
            <ul className="flex flex-col gap-1.5 text-sm">
              {detail.networks.map((net) => (
                <li key={net.id} className="flex items-center justify-between gap-2 border-b border-rule pb-1 last:border-b-0 last:pb-0">
                  <span className="truncate font-mono">{net.name}</span>
                  <span className="shrink-0 text-xs text-ink-2">{net.driver ?? "—"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{t("dk.stack.none")}</p>
          )}
        </Panel>

        <Panel className="flex min-w-0 flex-col gap-2 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <FileCode2 size={16} aria-hidden="true" className="text-ink-2" />
            {t("dk.stack.configs")} ({detail.configs.length})
          </h2>
          {detail.configs.length ? (
            <ul className="flex flex-col gap-1.5 text-sm">
              {detail.configs.map((cfg) => (
                <li key={cfg.id} className="truncate border-b border-rule pb-1 font-mono last:border-b-0 last:pb-0">
                  {cfg.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{t("dk.stack.none")}</p>
          )}
        </Panel>

        <Panel className="flex min-w-0 flex-col gap-2 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <KeyRound size={16} aria-hidden="true" className="text-ink-2" />
            {t("dk.stack.secrets")} ({detail.secrets.length})
          </h2>
          {detail.secrets.length ? (
            <ul className="flex flex-col gap-1.5 text-sm">
              {detail.secrets.map((sec) => (
                <li key={sec.id} className="truncate border-b border-rule pb-1 font-mono last:border-b-0 last:pb-0">
                  {sec.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{t("dk.stack.none")}</p>
          )}
        </Panel>
      </div>

      <Panel aria-labelledby={yamlPanelId} style={enter(3)} className="enter-rise flex min-w-0 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 id={yamlPanelId} className="flex items-center gap-2 text-base font-semibold text-ink">
              <FileCode2 size={16} aria-hidden="true" className="text-ink-2" />
              {t("dk.stack.yamlTitle")}
            </h2>
            {detail.file ? (
              <p className="text-xs text-ink-2">
                {t("dk.stack.yamlUpdated", { date: dateTime(detail.file.updatedAt, language) ?? detail.file.updatedAt })}
              </p>
            ) : null}
          </div>
          {detail.file ? (
            <Button type="button" onClick={() => void copyYaml(detail.file!.yaml)}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {t(copied ? "dk.stack.copiedYaml" : "dk.stack.copyYaml")}
            </Button>
          ) : null}
        </div>

        {detail.file ? (
          <CodeEditor value={detail.file.yaml} readOnly ariaLabel={t("dk.stack.yamlTitle")} minRows={12} />
        ) : (
          <EmptyNote
            icon={Sparkles}
            title={t("dk.stack.noFileTitle")}
            body={t("dk.stack.noFileBody")}
            action={
              <Link href={generateHref} data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
                <Sparkles size={16} aria-hidden="true" />
                {t("dk.stack.generateYaml")}
              </Link>
            }
          />
        )}
      </Panel>

      {deployOpen ? (
        <StackDeployDialog
          name={detail.name}
          onClose={(changed) => {
            setDeployOpen(false);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {removeOpen ? (
        <StackRemoveDialog
          name={detail.name}
          onClose={(changed) => {
            setRemoveOpen(false);
            if (changed) navigate("/docker/stacks");
          }}
        />
      ) : null}
    </div>
  );
}
