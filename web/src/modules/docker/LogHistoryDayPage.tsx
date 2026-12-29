/**
 * Docker local log history day viewer (`/docker/logs/history/:kind/:ref/:day`,
 * spec 0115, AC-018, AC-019, AC-020, T029).
 *
 * Reads paginated entries for one UTC day (`day=:day` sent only to the API).
 * Text query and stream filter stay strictly in React component state (never in
 * the page URL). Changing a filter restarts from cursor null and aborts/discards
 * any in-flight response from the previous filter. Log lines are third-party
 * untrusted text: rendered strictly as plain text with ANSI escape sequences
 * stripped and safe wrapping for lines up to 16 KiB. Download fetches the exact
 * filtered slice via `api.dockerLogHistoryDownload` without navigating, showing
 * API errors on screen rather than saving an error file.
 */
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, Download, Info, Lock, RefreshCw, ScrollText, Search, Settings, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Input } from "../../components/ui/input.tsx";
import { ErrorNote, Panel, PanelHeader, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerLogHistoryEntry, DockerLogHistoryGap, DockerLogHistoryKind } from "../../lib/types.ts";
import { GapNotice, SensitiveDataNotice, gapReasonText } from "./LogHistoryDialogs.tsx";
import { logHistoryHref, logHistorySourceHref, logsHref, useLogHistoryParams } from "./routes.ts";
import "./log-history-messages.ts";

const TYPING_PAUSE_MS = 250;

type StreamFilter = "all" | "stdout" | "stderr" | "tty";

/** Strips ANSI CSI/OSC escape sequences so third-party log lines stay readable plain text. */
const ANSI_PATTERN = /\x1B(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1B]*(?:\x07|\x1B\\)|[@-Z\\-_])/g;
export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, "");
}

/** The gaps that end between the previous line and this one, so they show where lines are missing. */
function gapsBetween(gaps: readonly DockerLogHistoryGap[], previous: string | null, current: string | null): DockerLogHistoryGap[] {
  if (!previous || !current) return [];
  const from = Date.parse(previous);
  const to = Date.parse(current);
  return gaps.filter((gap) => {
    const end = Date.parse(gap.to_ts);
    return end > from && end <= to;
  });
}

function formatEntryTime(ts: string | null, language: "pt-BR" | "en"): string {
  if (!ts) return "—";
  return dateTime(ts, language) || ts;
}

type ReadState = "loading" | "ready" | "not_found" | "off" | "error";

export function LogHistoryDayPage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const { kind, ref, day } = useLogHistoryParams();
  const enabled = session?.dockerEnabled ?? false;

  const filterId = useId();
  const listHeadingId = useId();

  const [queryText, setQueryText] = useState("");
  const [stream, setStream] = useState<StreamFilter>("all");
  // Each search reads the file of the day in the service, so it waits for a pause in the typing.
  const [query, setQuery] = useState("");
  useEffect(() => {
    const next = queryText.trim();
    const timer = setTimeout(() => setQuery(next), next ? TYPING_PAUSE_MS : 0);
    return () => clearTimeout(timer);
  }, [queryText]);
  const [turn, setTurn] = useState(0);

  const [state, setState] = useState<ReadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [sourceKey, setSourceKey] = useState(ref);
  const [entries, setEntries] = useState<DockerLogHistoryEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [gaps, setGaps] = useState<DockerLogHistoryGap[]>([]);
  const [corruptLines, setCorruptLines] = useState(0);
  const [warning, setWarning] = useState<string>();
  const [loadingMore, setLoadingMore] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string>();

  // Monotonic sequence number ensures late responses from an older filter never overwrite current state.
  const seqRef = useRef(0);

  useEffect(() => {
    setSourceKey(ref);
  }, [ref]);

  useEffect(() => {
    if (!enabled) {
      setState("off");
      return;
    }
    const seq = ++seqRef.current;
    const controller = new AbortController();
    setState("loading");
    setErrorMessage(undefined);
    setEntries([]);
    setNextCursor(null);
    setLoadingMore(false);
    setDownloadError(undefined);

    api
      .dockerLogHistoryEntries(
        kind,
        ref,
        {
          day,
          ...(query ? { query } : {}),
          ...(stream !== "all" ? { stream } : {}),
          limit: 200,
        },
        controller.signal,
      )
      .then(
        (data) => {
          if (seq !== seqRef.current) return;
          setSourceKey(data.source_key || ref);
          setEntries(data.entries);
          setNextCursor(data.next_cursor);
          setGaps(data.gaps);
          setCorruptLines(data.corrupt_lines);
          setWarning(data.sensitive_data_warning);
          setState("ready");
        },
        (error: unknown) => {
          if (seq !== seqRef.current || controller.signal.aborted) return;
          const code = error instanceof ApiError ? error.code : "";
          const status = error instanceof ApiError ? error.status : 0;
          if (code === "docker_disabled") {
            setState("off");
          } else if (status === 404 || code === "not_found") {
            setState("not_found");
          } else {
            setErrorMessage(error instanceof ApiError ? error.message : undefined);
            setState("error");
          }
        },
      );

    return () => {
      controller.abort();
    };
  }, [enabled, kind, ref, day, query, stream, turn]);

  const loadMore = () => {
    if (!nextCursor || loadingMore) return;
    const seq = seqRef.current;
    setLoadingMore(true);
    setErrorMessage(undefined);
    api
      .dockerLogHistoryEntries(kind, ref, {
        day,
        ...(query ? { query } : {}),
        ...(stream !== "all" ? { stream } : {}),
        limit: 200,
        cursor: nextCursor,
      })
      .then(
        (data) => {
          if (seq !== seqRef.current) return;
          setEntries((prev) => [...prev, ...data.entries]);
          setNextCursor(data.next_cursor);
          setCorruptLines((prev) => Math.max(prev, data.corrupt_lines));
          setLoadingMore(false);
        },
        (error: unknown) => {
          if (seq !== seqRef.current) return;
          setLoadingMore(false);
          setErrorMessage(error instanceof ApiError ? error.message : t("dk.lh.error"));
        },
      );
  };

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError(undefined);
    const trimmed = queryText.trim();
    try {
      const result = await api.dockerLogHistoryDownload(kind, ref, {
        day,
        ...(trimmed ? { query: trimmed } : {}),
        ...(stream !== "all" ? { stream } : {}),
      });
      const blobUrl = URL.createObjectURL(result.blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = result.filename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (error: unknown) {
      setDownloadError(error instanceof ApiError ? error.message : t("dk.lh.downloadError"));
    } finally {
      setDownloading(false);
    }
  };

  const title = t("dk.lh.dayTitle", { source: sourceKey, day });
  const hasFilters = Boolean(queryText.trim()) || stream !== "all";

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-1 flex-col gap-gutter">
      <PageHeader
        title={title}
        icon={CalendarDays}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="ok">{t(`dk.lh.kind.${kind}`)}</StatusBadge>
            <span className="font-mono text-xs text-ink-2">{day} UTC</span>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={logHistorySourceHref(kind, sourceKey)}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.lh.backToSource")}
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={logsHref(kind, sourceKey)}>
                <ScrollText size={16} aria-hidden="true" />
                <ActionText>{t("dk.lh.liveLogs")}</ActionText>
              </Link>
            </Button>
            {enabled && state !== "off" && state !== "not_found" ? (
              <>
                <Button variant="primary" busy={downloading} disabled={downloading} onClick={() => void download()}>
                  <Download size={16} aria-hidden="true" />
                  {downloading ? t("dk.lh.downloading") : t("dk.lh.download")}
                </Button>
                <Button type="button" onClick={() => setTurn((v) => v + 1)}>
                  <RefreshCw size={16} aria-hidden="true" />
                  <ActionText>{t("mod.reload")}</ActionText>
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {!enabled || state === "off" ? (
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
      ) : state === "not_found" ? (
        <EmptyNote
          className="max-w-none"
          icon={CalendarDays}
          title={t("dk.lh.notFoundTitle")}
          body={t("dk.lh.notFoundBody", { ref })}
          action={
            <Link href={logHistoryHref()} data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.lh.backToList")}
            </Link>
          }
        />
      ) : (
        <>
          <SensitiveDataNotice warning={warning} />

          <p className="flex items-center gap-2 text-xs text-ink-2">
            <Info size={14} aria-hidden="true" className="shrink-0" />
            <span>{t("dk.lh.utcNote", { day })}</span>
          </p>

          {downloadError ? (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-error-line bg-error-soft px-3.5 py-2.5 text-sm text-error">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold">{t("dk.lh.downloadError")} </span>
                <span className="break-words">{downloadError}</span>
              </div>
            </div>
          ) : null}

          {corruptLines > 0 ? (
            <p role="status" className="flex items-center gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-xs text-warn">
              <TriangleAlert size={14} aria-hidden="true" className="shrink-0" />
              <span>{t("dk.lh.corruptNotice", { count: corruptLines })}</span>
            </p>
          ) : null}

          <GapNotice gaps={gaps} />

          <Panel aria-labelledby={listHeadingId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-1 flex-col">
            <PanelHeader id={listHeadingId} title={t("dk.lh.linesShown", { count: entries.length })} icon={ScrollText} />

            <div className="flex flex-wrap items-end gap-3 border-b border-rule px-4 py-3">
              <div className="min-w-0 flex-1 basis-56">
                <label htmlFor={filterId} className="mb-1 block text-xs font-medium text-ink-2">
                  {t("dk.lh.filterLabel")}
                </label>
                <div className="relative">
                  <Search size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
                  <Input
                    id={filterId}
                    type="search"
                    value={queryText}
                    placeholder={t("dk.lh.filterPlaceholder")}
                    className="pl-8"
                    onChange={(event) => setQueryText(event.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-ink-2">{t("dk.lh.streamLabel")}</span>
                <Segmented<StreamFilter>
                  label={t("dk.lh.streamLabel")}
                  value={stream}
                  onChange={setStream}
                  options={[
                    { value: "all", label: t("dk.lh.stream.all") },
                    { value: "stdout", label: "stdout" },
                    { value: "stderr", label: "stderr" },
                    { value: "tty", label: "tty" },
                  ]}
                />
              </div>
            </div>

            {state === "loading" ? (
              <div role="status" aria-busy="true" className="flex flex-col gap-2 p-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-5 w-full" />
                ))}
              </div>
            ) : state === "error" ? (
              <div className="p-4">
                <ErrorNote message={t("dk.lh.error")} hint={errorMessage} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} />
              </div>
            ) : entries.length === 0 ? (
              <div className="p-4">
                <EmptyNote
                  framed={false}
                  className="max-w-none"
                  icon={ScrollText}
                  title={t("dk.lh.emptyDayTitle")}
                  body={t("dk.lh.emptyDayBody")}
                  action={
                    hasFilters ? (
                      <Button
                        onClick={() => {
                          setQueryText("");
                          setStream("all");
                        }}
                      >
                        {t("dk.lh.clearFilters")}
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <div role="log" aria-label={title} className="divide-y divide-rule/60 overflow-x-auto font-mono text-xs leading-relaxed">
                  {entries.map((entry, idx) => {
                    const isErr = entry.stream === "stderr";
                    const origin = entry.task ? (entry.node ? `${entry.task}@${entry.node}` : entry.task) : null;
                    const between = gapsBetween(gaps, entries[idx - 1]?.ts ?? null, entry.ts);
                    return (
                      <Fragment key={`${entry.ts ?? "na"}-${idx}`}>
                        {between.map((gap) => (
                          <p key={`gap-${gap.id}`} data-gap={gap.id} className="flex items-start gap-2 bg-warn-soft px-4 py-2 font-body text-warn">
                            <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                            <span className="min-w-0 break-words">
                              {t("dk.lh.gapItem", {
                                from: dateTime(gap.from_ts, language) || gap.from_ts,
                                to: dateTime(gap.to_ts, language) || gap.to_ts,
                                reason: gapReasonText(t, gap.reason),
                              })}
                            </span>
                          </p>
                        ))}
                        <div
                          data-stream={entry.stream}
                          className={`flex flex-col gap-1 px-4 py-2 2xl:flex-row 2xl:items-baseline 2xl:gap-3 ${isErr ? "bg-error-soft/40" : ""}`}
                        >
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <time dateTime={entry.ts ?? undefined} className="num text-ink-2">
                              {formatEntryTime(entry.ts, language)}
                            </time>
                            <StatusBadge tone={isErr ? "error" : "ok"}>{entry.stream}</StatusBadge>
                            {origin ? (
                              <span className="max-w-[28ch] truncate rounded-sm border border-rule bg-well px-1.5 py-0.5 text-ink-2" title={origin}>
                                {origin}
                              </span>
                            ) : null}
                            {entry.truncated ? <StatusBadge tone="warn">{t("dk.lh.truncatedTag")}</StatusBadge> : null}
                          </div>
                          <span className="min-w-0 flex-1 break-all whitespace-pre-wrap text-ink">{stripAnsi(entry.line)}</span>
                        </div>
                      </Fragment>
                    );
                  })}
                </div>

                {nextCursor ? (
                  <div className="flex flex-col items-center gap-2 border-t border-rule px-4 py-3">
                    {errorMessage ? (
                      <p role="alert" className="flex items-center gap-2 text-sm text-error">
                        <TriangleAlert size={14} aria-hidden="true" className="shrink-0" />
                        <span className="min-w-0 break-words">{errorMessage}</span>
                      </p>
                    ) : null}
                    <Button variant="outline" busy={loadingMore} disabled={loadingMore} onClick={loadMore}>
                      {loadingMore ? t("dk.lh.loadingMore") : t("dk.lh.loadMore")}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
