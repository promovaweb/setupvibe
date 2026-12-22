/**
 * Live logs screen for a Docker container or Swarm service
 * (`/docker/logs/:kind/:ref`, spec 0087, T020).
 *
 * Uses `PageHeader`, breadcrumb (`SetupVibe › Docker › Logs de <name>`), and
 * `LogStream` wired to `GET /api/v1/docker/logs/stream`. When Docker access is
 * disabled in Settings, shows the permission state without opening a stream.
 */
import { useState } from "react";
import { ArrowLeft, ScrollText } from "lucide-react";
import { Link, useRoute, useSearch } from "wouter";
import { useApp } from "../../app/state.tsx";
import { LogStream, type LogStreamProps } from "../../components/data/log-stream.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { buttonVariants } from "../../components/ui/button.tsx";
import { API_PREFIX } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";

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
  const [, params] = useRoute<{ kind: string; ref: string }>("/docker/logs/:kind/:ref");
  const search = useSearch();
  const searchParams = new URLSearchParams(search);

  const rawKind = kindProp ?? params?.kind ?? "container";
  const kind: "container" | "service" = rawKind === "service" ? "service" : "container";
  const ref = refProp ?? decodeURIComponent(params?.ref ?? "");
  const name = nameProp ?? (searchParams.get("name") || ref);
  const backHref = kind === "service" ? "/docker/services" : "/docker";
  const enabled = session?.dockerEnabled ?? false;

  const [tail, setTail] = useState<number>(200);
  const streamUrl =
    !streamProps && enabled && ref
      ? `${API_PREFIX}/docker/logs/stream?kind=${encodeURIComponent(kind)}&ref=${encodeURIComponent(ref)}&tail=${tail}&timestamps=true`
      : undefined;

  const title = t("dk.logs.title", { name });

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-1 flex-col gap-gutter">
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
          <Link href={backHref} data-hit className={buttonVariants({ className: "no-underline" })}>
            <ArrowLeft size={16} aria-hidden="true" />
            {t("dk.logs.back")}
          </Link>
        }
      />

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
