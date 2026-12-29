/**
 * Full-page detail screen for a Docker Swarm config (`/docker/configs/:id`,
 * spec 0114, AC-026, AC-027, NFR-004).
 *
 * Loads with `content=false` initially so the body is never fetched or shown
 * until the user clicks "Mostrar conteúdo", always accompanied by the
 * sensitive-data warning. Refuses removal while referenced by services.
 */
import { useEffect, useId, useState } from "react";
import { ArrowLeft, Check, Copy, Download, Eye, EyeOff, FileCode2, LoaderCircle, Lock, RefreshCw, Settings, Trash2, TriangleAlert, Unplug, Users } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { bytes, dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerConfigDetail, DockerSwarmAvailability } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { SwarmUnavailablePanel } from "./DockerPage.tsx";
import { SwarmOperationDialog } from "./node-dialogs.tsx";
import "./swarm-messages.ts";

type ReadState =
  | { state: "loading" }
  | { state: "ready"; detail: DockerConfigDetail }
  | { state: "swarm_unavailable"; swarmState: DockerSwarmAvailability; reason: string | null; managers: string[] }
  | { state: "not_found" }
  | { state: "off" }
  | { state: "missing" }
  | { state: "error"; message?: string };

export function ConfigPage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const [, navigate] = useLocation();
  const params = useParams<{ id?: string }>();
  const id = decodeSegment(params.id);
  const enabled = session?.dockerEnabled ?? false;

  const summaryId = useId();
  const usedById = useId();
  const contentId = useId();

  const [reading, setReading] = useState<ReadState>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [contentVisible, setContentVisible] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);
  const [contentError, setContentError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [installAsk, setInstallAsk] = useState<OperationAsk>();

  useEffect(() => {
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading({ state: "loading" });
    setContentVisible(false);
    setContentError(undefined);
    // Always fetch metadata first with content=false (AC-026, NFR-004).
    api.dockerConfig(id, false).then(
      (detail) => {
        if (stale) return;
        if (!detail.available) {
          setReading({
            state: "swarm_unavailable",
            swarmState: detail.swarm_state,
            reason: detail.reason ?? null,
            managers: detail.managers ?? [],
          });
          return;
        }
        setReading({ state: "ready", detail });
      },
      (error: unknown) => {
        if (stale) return;
        const code = error instanceof ApiError ? error.code : "";
        const status = error instanceof ApiError ? error.status : 0;
        setReading(
          code === "docker_disabled"
            ? { state: "off" }
            : code === "docker_unavailable"
              ? { state: "missing" }
              : status === 404 || code === "not_found"
                ? { state: "not_found" }
                : { state: "error", message: error instanceof ApiError ? error.message : undefined },
        );
      },
    );
    return () => {
      stale = true;
    };
  }, [enabled, id, turn]);

  const revealContent = async () => {
    if (contentVisible) {
      setContentVisible(false);
      return;
    }
    setLoadingContent(true);
    setContentError(undefined);
    try {
      const full = await api.dockerConfig(id, true);
      setReading({ state: "ready", detail: full });
      setContentVisible(true);
    } catch (error) {
      setContentError(error instanceof ApiError ? error.message : t("dk.error"));
    } finally {
      setLoadingContent(false);
    }
  };

  const detail = reading.state === "ready" ? reading.detail : undefined;
  const config = detail?.config;
  const services = detail?.services ?? [];
  const inUse = services.length > 0;

  return (
    <>
      <PageHeader
        title={config ? config.name : id || t("dk.configs")}
        icon={FileCode2}
        meta={config ? <span className="font-mono text-xs text-ink-2">{config.short_id}</span> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/docker/configs">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
            {config ? (
              <Button
                type="button"
                variant="danger"
                disabled={inUse}
                title={inUse ? t("dk.sw.config.inUse", { count: services.length }) : undefined}
                onClick={() => setRemoving(true)}
              >
                <Trash2 size={16} aria-hidden="true" />
                {t("dk.v.remove")}
              </Button>
            ) : null}
            {enabled && reading.state !== "off" && reading.state !== "missing" ? (
              <Button type="button" onClick={() => setTurn((v) => v + 1)}>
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
            <Button
              variant="primary"
              onClick={() => setInstallAsk({ title: t("inv.op.install", { ids: "docker" }), request: { command: ["install"], args: ["docker"] } })}
            >
              <Download size={16} aria-hidden="true" />
              {t("btn.install")}
            </Button>
          }
        />
      ) : reading.state === "swarm_unavailable" ? (
        <SwarmUnavailablePanel swarmState={reading.swarmState} reason={reading.reason} managers={reading.managers} />
      ) : reading.state === "loading" ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : reading.state === "error" ? (
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} className="py-4" />
      ) : reading.state === "not_found" || !config ? (
        <EmptyNote
          className="max-w-none"
          icon={FileCode2}
          title={t("dk.sw.config.notFound")}
          body={t("dk.sw.config.notFoundWhy", { id })}
          action={
            <Button variant="primary" asChild>
              <Link href="/docker/configs">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
          <Panel aria-labelledby={summaryId} style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id={summaryId} title={t("dk.detail.section")} icon={FileCode2} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  ["ID", <span className="font-mono text-sm">{config.short_id}</span>],
                  [t("dk.c.name"), config.name],
                  [t("dk.c.size"), bytes(config.size_bytes, language)],
                  [t("dk.c.version"), <span className="font-mono text-sm">{String(config.version)}</span>],
                  [t("dk.c.created"), dateTime(config.created_at ?? undefined, language) || "—"],
                  [t("dk.c.updated"), dateTime(config.updated_at ?? undefined, language) || "—"],
                  [
                    t("dk.sw.node.labels"),
                    Object.keys(config.labels).length ? (
                      <span className="font-mono text-xs">
                        {Object.entries(config.labels)
                          .map(([k, v]) => `${k}=${v}`)
                          .join(", ")}
                      </span>
                    ) : (
                      "—"
                    ),
                  ],
                ]}
              />
            </div>
          </Panel>

          <Panel aria-labelledby={contentId} style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id={contentId} title={t("dk.sw.config.contentTitle")} icon={FileCode2} />
            <div className="flex flex-col gap-3 p-4">
              <p role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>{t("dk.sw.config.sensitiveWarning")}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" disabled={loadingContent} onClick={() => void revealContent()}>
                  {loadingContent ? (
                    <LoaderCircle size={16} aria-hidden="true" className="spinner" />
                  ) : contentVisible ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                  {t(contentVisible ? "dk.sw.config.hideContent" : "dk.sw.config.showContent")}
                </Button>
                {contentVisible && !detail?.is_binary && typeof detail?.content === "string" ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(detail.content ?? "");
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        } catch {
                          setCopied(false);
                        }
                      }}
                    >
                      {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                      {copied ? t("op.copiedShort") : t("dk.sw.config.copyContent")}
                    </Button>
                    <span aria-live="polite" className="sr-only">
                      {copied ? t("op.copied") : ""}
                    </span>
                  </>
                ) : null}
              </div>
              {contentError ? (
                <ErrorNote message={t("dk.error")} hint={contentError} retryLabel={t("app.retry")} onRetry={() => void revealContent()} />
              ) : null}
              {contentVisible ? (
                detail?.is_binary ? (
                  <p className="text-sm text-ink-2">
                    {t("dk.sw.config.binaryNote", { label: detail.binary_label ?? "binary" })}
                  </p>
                ) : (
                  <pre className="max-h-96 overflow-auto rounded-md border border-rule bg-well p-3 font-mono text-xs text-ink">
                    <code>{detail?.content ?? ""}</code>
                  </pre>
                )
              ) : null}
            </div>
          </Panel>

          <Panel aria-labelledby={usedById} style={enter(3)} className="enter-rise h-auto">
            <PanelHeader id={usedById} title={t("dk.sw.usedBy")} icon={Users} />
            <div className="flex flex-col gap-3 p-4">
              {inUse ? (
                <>
                  <p className="text-sm text-warn">{t("dk.sw.config.inUse", { count: services.length })}</p>
                  <ul className="flex flex-col divide-y divide-rule text-sm">
                    {services.map((svc) => (
                      <li key={`${svc.id}-${svc.target}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-medium">
                          {svc.name}
                          {svc.stack ? <span className="ml-2 text-xs text-ink-2">({svc.stack})</span> : null}
                        </span>
                        <span className="font-mono text-xs text-ink-2">{svc.target}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-ink-2">{t("dk.sw.usedByNone")}</p>
              )}
            </div>
          </Panel>
        </div>
      )}

      {config && removing ? (
        <SwarmOperationDialog
          title={t("dk.sw.config.removeTitle", { name: config.name })}
          warning={t("dk.sw.config.removeWarn", { name: config.name })}
          request={{ command: ["docker", "config", "remove"], args: [config.id], options: {}, fixed: ["--yes"] }}
          destructive
          onClose={(changed) => {
            setRemoving(false);
            if (changed) navigate("/docker/configs");
          }}
        />
      ) : null}

      {installAsk ? (
        <OperationDialog
          ask={installAsk}
          onClose={(changed) => {
            setInstallAsk(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
    </>
  );
}
