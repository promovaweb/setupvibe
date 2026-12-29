/**
 * Live log stream viewer for Docker containers and Swarm services (spec 0087,
 * FR-001, FR-002, FR-003, NFR-001).
 *
 * Connects to the SSE route (`GET /api/v1/docker/logs/stream`) via
 * `EventSource`, buffers at most 5000 lines (dropping the oldest), separates
 * stdout and stderr visually and semantically, displays Swarm task and node
 * origin when present, and supports pause (with queued-line counter), text
 * filtering, initial-line selection (100 / 200 / 1000), clearing and keyboard
 * shortcuts (`Space` to pause/resume, `/` to focus the filter).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Lock, Pause, Play, Search, Settings, Terminal } from "lucide-react";
import { Link } from "wouter";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { DockerLogLine } from "../../lib/types.ts";
import { EmptyNote } from "../state/RegionState.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Button, buttonVariants } from "../ui/button.tsx";
import { Input } from "../ui/input.tsx";
import { ErrorNote, Panel, Skeleton } from "../ui/misc.tsx";

export const MAX_LOG_LINES = 5000;
export const TAIL_OPTIONS = [100, 200, 1000] as const;

export type LogStreamStatus = "loading" | "live" | "ended" | "error" | "forbidden";

export interface LogStreamProps {
  /** SSE URL to connect with `EventSource`; omit for static/fixture rendering. */
  streamUrl?: string;
  /** Currently selected initial tail count (100, 200 or 1000). */
  tail?: number;
  /** Called when the user switches the initial tail count. */
  onTailChange?: (tail: number) => void;
  /** Static or preloaded lines (used by stories, mockups and unit tests). */
  initialLines?: readonly DockerLogLine[];
  /** Initial state before SSE events arrive or when rendering statically. */
  initialStatus?: LogStreamStatus;
  /** Error detail when `initialStatus === "error"`. */
  initialError?: string;
  /** Starts paused (for visual states and stories). */
  initialPaused?: boolean;
  /** Simulated count of queued lines while paused (for visual states and stories). */
  initialPendingCount?: number;
  /** Link to Docker access permissions when `status === "forbidden"`. */
  settingsHref?: string;
  /** Extra handler invoked on retry after an error. */
  onRetry?: () => void;
  className?: string;
}

function trimLines(lines: DockerLogLine[]): DockerLogLine[] {
  return lines.length > MAX_LOG_LINES ? lines.slice(lines.length - MAX_LOG_LINES) : lines;
}

function formatTs(ts: string | null): string | null {
  if (!ts) return null;
  if (ts.length >= 19 && ts.includes("T")) return ts.slice(11, 19);
  return ts;
}

function matchesQuery(entry: DockerLogLine, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  if (entry.line.toLowerCase().includes(needle)) return true;
  if (entry.task && entry.task.toLowerCase().includes(needle)) return true;
  if (entry.node && entry.node.toLowerCase().includes(needle)) return true;
  return false;
}

export function LogStream({
  streamUrl,
  tail = 200,
  onTailChange,
  initialLines = [],
  initialStatus,
  initialError,
  initialPaused = false,
  initialPendingCount = 0,
  settingsHref = "/settings#acessos",
  onRetry,
  className,
}: LogStreamProps) {
  const { t } = useI18n();
  const [lines, setLines] = useState<DockerLogLine[]>(() => trimLines([...initialLines]));
  const [paused, setPaused] = useState(initialPaused);
  const [pendingCount, setPendingCount] = useState(initialPendingCount);
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState<LogStreamStatus>(() => initialStatus ?? (streamUrl ? "loading" : "live"));
  const [errorMessage, setErrorMessage] = useState<string | undefined>(initialError);
  const [attempt, setAttempt] = useState(0);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const pendingRef = useRef<DockerLogLine[]>([]);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const logBoxRef = useRef<HTMLDivElement>(null);

  // Sync static props when no live streamUrl is provided.
  useEffect(() => {
    if (streamUrl) return;
    setLines(trimLines([...initialLines]));
    setStatus(initialStatus ?? "live");
    setErrorMessage(initialError);
  }, [streamUrl, initialLines, initialStatus, initialError]);

  // Open SSE connection when streamUrl is active and not forbidden.
  useEffect(() => {
    if (!streamUrl || initialStatus === "forbidden") return;
    setLines([]);
    pendingRef.current = [];
    setPendingCount(0);
    setStatus("loading");
    setErrorMessage(undefined);

    let closed = false;
    const source = new EventSource(streamUrl, { withCredentials: true });

    const onOpen = () => {
      if (!closed) setStatus((current) => (current === "loading" ? "live" : current));
    };

    const onLine = (event: MessageEvent) => {
      if (closed) return;
      let parsed: DockerLogLine;
      try {
        parsed = JSON.parse(String(event.data)) as DockerLogLine;
      } catch {
        return;
      }
      setStatus("live");
      if (pausedRef.current) {
        pendingRef.current = trimLines([...pendingRef.current, parsed]);
        setPendingCount(pendingRef.current.length);
      } else {
        setLines((prev) => trimLines([...prev, parsed]));
      }
    };

    const onEnd = (event: MessageEvent) => {
      if (closed) return;
      closed = true;
      source.close();
      try {
        const payload = JSON.parse(String(event.data)) as { reason?: string };
        if (payload.reason && payload.reason !== "eof" && payload.reason !== "closed") {
          setErrorMessage(payload.reason);
        }
      } catch {
        // Ignore malformed end payload.
      }
      setStatus("ended");
    };

    const onError = () => {
      if (closed) return;
      closed = true;
      source.close();
      setStatus("error");
    };

    source.addEventListener("open", onOpen);
    source.addEventListener("line", onLine as EventListener);
    source.addEventListener("end", onEnd as EventListener);
    source.addEventListener("error", onError);

    return () => {
      closed = true;
      source.close();
    };
  }, [streamUrl, initialStatus, attempt]);

  const togglePause = () => {
    setPaused((wasPaused) => {
      if (wasPaused && pendingRef.current.length > 0) {
        const queued = pendingRef.current;
        pendingRef.current = [];
        setPendingCount(0);
        setLines((prev) => trimLines([...prev, ...queued]));
      } else if (wasPaused) {
        setPendingCount(0);
      }
      return !wasPaused;
    });
  };

  const clearLines = () => {
    setLines([]);
    pendingRef.current = [];
    setPendingCount(0);
  };

  const retry = () => {
    setAttempt((n) => n + 1);
    onRetry?.();
  };

  // Keyboard shortcuts: Space pauses/resumes, / focuses the filter.
  useEffect(() => {
    if (status === "forbidden") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === " ") {
        event.preventDefault();
        togglePause();
      } else if (event.key === "/") {
        event.preventDefault();
        filterInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status]);

  const visibleLines = useMemo(() => lines.filter((entry) => matchesQuery(entry, filter.trim())), [lines, filter]);

  // Follow the tail automatically while not paused.
  useEffect(() => {
    if (paused) return;
    const node = logBoxRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [visibleLines.length, paused]);

  if (status === "forbidden") {
    return (
      <EmptyNote
        icon={Lock}
        title={t("dk.off")}
        body={t("module.dockerOffHint")}
        action={
          <Link href={settingsHref} data-hit className={buttonVariants({ className: "no-underline" })}>
            <Settings size={16} aria-hidden="true" />
            {t("module.openSettings")}
          </Link>
        }
      />
    );
  }

  return (
    <Panel data-log-stream="" className={cn("flex min-h-[26rem] min-w-0 flex-1 flex-col overflow-hidden", className)}>
      {/* Controls bar: wraps cleanly on narrow viewports (390 px). */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper-2 px-3 py-2.5">
        <div className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 sm:basis-0">
          <Button
            type="button"
            variant={paused ? "primary" : "outline"}
            aria-pressed={paused}
            onClick={togglePause}
          >
            {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
            {t(paused ? "dk.logs.resume" : "dk.logs.pause")}
          </Button>

          <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
            <Input
              ref={filterInputRef}
              type="search"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label={t("dk.logs.filter")}
              placeholder={t("dk.logs.filterPlaceholder")}
              className="pl-8 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t("dk.logs.tail")} className="inline-flex items-center gap-0.5 rounded-md border border-rule bg-well p-0.5">
            {TAIL_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={tail === option}
                onClick={() => onTailChange?.(option)}
                className="num h-8 rounded-sm border border-transparent px-2 text-xs font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink aria-pressed:border-rule aria-pressed:bg-raised aria-pressed:text-ink"
              >
                {option}
              </button>
            ))}
          </div>

          <Button type="button" variant="ghost" onClick={clearLines}>
            <Eraser size={15} aria-hidden="true" />
            {t("dk.logs.clear")}
          </Button>
        </div>
      </div>

      {/* Status strip: live / paused counter / ended / line counts. */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-raised px-3 py-1.5 text-xs text-ink-2">
        <div className="flex flex-wrap items-center gap-2">
          {paused ? (
            <StatusBadge tone="warn">{t("dk.logs.pausedCount", { n: pendingCount })}</StatusBadge>
          ) : status === "ended" ? (
            <StatusBadge tone="warn">{t("dk.logs.ended")}</StatusBadge>
          ) : status === "error" ? (
            <StatusBadge tone="error">{t("dk.logs.error")}</StatusBadge>
          ) : status === "loading" ? (
            <StatusBadge tone="off">{t("dk.logs.loading")}</StatusBadge>
          ) : (
            <StatusBadge tone="ok">{t("dk.logs.live")}</StatusBadge>
          )}
        </div>
        <span className="num text-ink-2">{t("dk.logs.linesCount", { visible: visibleLines.length, total: lines.length })}</span>
      </div>

      {/* Log output surface. */}
      {status === "error" ? (
        <div className="p-4">
          <ErrorNote message={t("dk.logs.error")} hint={errorMessage} retryLabel={t("app.retry")} onRetry={retry} />
        </div>
      ) : (
        <div
          ref={logBoxRef}
          role="log"
          aria-label={t("dk.logs.area")}
          aria-live={paused ? "polite" : "off"}
          tabIndex={0}
          className="min-h-[20rem] flex-1 overflow-y-auto bg-paper p-3 text-xs leading-5 text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        >
          {status === "loading" && visibleLines.length === 0 ? (
            <div role="status" aria-busy="true" className="flex flex-col gap-2 py-2">
              <p className="font-sans text-sm text-ink-2">{t("dk.logs.loading")}</p>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : visibleLines.length === 0 ? (
            <div className="flex items-center gap-2 py-6 font-sans text-sm text-ink-2">
              <Terminal size={16} aria-hidden="true" className="shrink-0 text-muted" />
              <span>{t(filter.trim() ? "dk.logs.noMatch" : "dk.logs.empty")}</span>
            </div>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
              {visibleLines.map((entry, index) => {
                const time = formatTs(entry.ts);
                const origin = [entry.task, entry.node].filter(Boolean).join("@");
                const isStderr = entry.stream === "stderr";
                return (
                  <li
                    key={`${entry.ts ?? ""}-${index}`}
                    data-stream={entry.stream}
                    className={cn(
                      "flex min-w-0 flex-wrap items-baseline gap-x-2 rounded-xs px-1.5 py-0.5 whitespace-pre-wrap break-words sm:flex-nowrap",
                      isStderr && "border-l-2 border-error bg-error-soft/50 text-error",
                    )}
                  >
                    {time ? <span className="num shrink-0 text-muted select-none">{time}</span> : null}
                    {origin ? (
                      <span className="shrink-0 rounded-xs bg-well px-1 font-mono text-[11px] font-medium text-accent">
                        {origin}
                      </span>
                    ) : null}
                    {isStderr ? (
                      <span className="shrink-0 text-xs font-semibold text-error select-none">
                        stderr
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1 basis-full font-mono break-words sm:basis-0">{entry.line}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </Panel>
  );
}
