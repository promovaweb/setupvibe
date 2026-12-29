/**
 * Live logs screen for a Docker container or Swarm service
 * (`/docker/logs/:kind/:ref`, spec 0087, T020; spec 0111, AC-007).
 *
 * Uses `PageHeader`, breadcrumb (`SetupVibe › Docker › Logs de <name>`), and
 * `LogStream` wired to `GET /api/v1/docker/logs/stream`. The display name is
 * resolved from Docker API reads (no `?name=` query parameter), including on
 * direct visits. When Docker access is disabled in Settings, shows the
 * permission state without opening a stream.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, History, ScrollText } from "lucide-react";
import { Link, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { LogStream, type LogStreamProps } from "../../components/data/log-stream.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { api, API_PREFIX } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { logHistorySourceHref } from "./routes.ts";
import "./log-history-messages.ts";

export interface DockerLogsPageProps {
  /** Override target kind (used by mockup pages and tests). */
  kind?: "container" | "service";
  /** Override target ref (used by mockup pages and tests). */
  refId?: string;
  /** Override target display name (used by mockup pages and tests). */
  name?: string;
  /** Optional static props forwarded to `LogStream` for mockups/stories. */
  streamProps?: Omit<LogStreamProps, "streamUrl" | "tail" | "onTailChange">;
}

export function DockerLogsPage({ kind: kindProp, refId: refProp, name: nameProp, streamProps }: DockerLogsPageProps = {}) {
  const { t } = useI18n();
  const { session } = useApp();
  const params = useParams<{ kind?: string; ref?: string }>();

  const rawKind = kindProp ?? params.kind ?? "container";
  const kind: "container" | "service" = rawKind === "service" ? "service" : "container";
  const ref = refProp ?? decodeSegment(params.ref);
  const backHref = kind === "service" ? "/docker/services" : "/docker";
  const enabled = session?.dockerEnabled ?? false;

  const [resolvedName, setResolvedName] = useState<string | undefined>(undefined);

  useEffect(() => {
    setResolvedName(undefined);
    if (nameProp || !enabled || !ref) return;
    let stale = false;
    if (kind === "service") {
      api
        .dockerServices()
        .then((services) => {
          if (stale) return;
          const match = services.find((svc) => svc.id === ref || svc.name === ref);
          if (match) setResolvedName(match.name);
        })
        .catch(() => {});
    } else {
      api
        .dockerContainers()
        .then((containers) => {
          if (stale) return;
          const match = containers.find((entry) => entry.id === ref || entry.short_id === ref || entry.name === ref);
          if (match) setResolvedName(match.name);
        })
        .catch(() => {});
    }
    return () => {
      stale = true;
    };
  }, [enabled, kind, nameProp, ref]);

  const name = nameProp ?? (resolvedName || ref);

  const [tail, setTail] = useState<number>(200);
  const streamUrl =
    !streamProps && enabled && ref
      ? `${API_PREFIX}/docker/logs/stream?kind=${encodeURIComponent(kind)}&ref=${encodeURIComponent(ref)}&tail=${tail}&timestamps=true`
      : undefined;

  const title = t("dk.logs.title", { name });

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-1 flex-col gap-gutter">
      <PageHeader
        title={title}
        icon={ScrollText}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="ok">{t(`dk.logs.kind.${kind}`)}</StatusBadge>
            {ref && ref !== name ? <span className="font-mono text-xs text-ink-2">{ref.slice(0, 12)}</span> : null}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {name ? (
              <Link href={logHistorySourceHref(kind, name)} data-hit className={buttonVariants({ className: "no-underline" })}>
                <History size={16} aria-hidden="true" />
                {t("dk.lh.viewHistory")}
              </Link>
            ) : null}
            <Link href={backHref} data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.logs.back")}
            </Link>
          </div>
        }
      />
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
            <Link href={backHref} className="hover:text-ink">
              {t("tab.docker")}
            </Link>
          </li>
          <li aria-hidden="true" className="text-muted">
            ›
          </li>
          <li aria-current="page" className="font-medium text-ink">
            {title}
          </li>
        </ol>
      </nav>

      <div style={enter(1)} className="enter-rise flex min-w-0 flex-1 flex-col">
        <LogStream
          streamUrl={streamUrl}
          tail={tail}
          onTailChange={setTail}
          initialStatus={!enabled ? "forbidden" : streamProps?.initialStatus}
          {...streamProps}
        />
      </div>
    </div>
  );
}
